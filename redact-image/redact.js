'use strict';

const byId = (id) => document.getElementById(id);
const canvas = byId('preview');
const context = canvas.getContext('2d');
const fileInput = byId('image-file');
const pick = byId('pick');
const example = byId('example');
const download = byId('download');
const undo = byId('undo');
const addBox = byId('add-box');
const outputFormat = byId('output-format');
const editor = byId('editor');
const drop = byId('drop');
const error = byId('error');
const imageStatus = byId('image-status');
const maskStatus = byId('mask-status');
const selection = byId('selection');
const modeInputs = [...document.querySelectorAll('input[name="effect"]')];
const strengthInput = byId('strength');
const strengthValue = byId('strength-value');
const strengthPanel = byId('strength-panel');
const blurSurface = document.createElement('canvas');
const blurContext = blurSurface.getContext('2d', { willReadFrequently: true });
const fields = ['left', 'top', 'width', 'height'].map(byId);
const maxBytes = 40 * 1024 * 1024;
// نفتح صور كاميرات الجوال حتى 48 ميغابكسل، ثم نعمل على نسخة ترسمها كل إصدارات Safari (دون 4096 × 4096).
const maxPixels = 50_000_000;
const workPixels = 16_000_000;
const maxSide = 16384;

let source = null;
let boxes = [];
let gesture = null;
let exporting = false;
let loading = false;
let revision = 0;
let mode = 'solid';
let strength = Number(strengthInput.value);
let strengthFrame = 0;

function report(node, message) {
  node.textContent = message;
  node.hidden = !message;
}

function updateControls(message) {
  pick.disabled = exporting;
  example.disabled = exporting;
  addBox.disabled = exporting || !source;
  undo.disabled = exporting || !boxes.length;
  download.disabled = exporting || loading || !boxes.length;
  modeInputs.forEach((input) => { input.disabled = exporting; });
  strengthInput.disabled = exporting;
  outputFormat.disabled = exporting;
  maskStatus.textContent = message || (boxes.length ? 'المناطق المعدّلة: ' + boxes.length : 'أضف منطقة لتتمكن من تنزيل الصورة.');
}

function blurPass(input, output, width, height, radius, vertical) {
  const lines = vertical ? width : height;
  const length = vertical ? height : width;
  const stride = vertical ? width * 4 : 4;
  const startStride = vertical ? 4 : width * 4;
  const windowSize = radius * 2 + 1;
  for (let line = 0; line < lines; line++) {
    const start = line * startStride;
    for (let channel = 0; channel < 4; channel++) {
      const first = start + channel;
      let sum = input[first] * (radius + 1);
      for (let k = 1; k <= radius; k++) sum += input[first + Math.min(k, length - 1) * stride];
      for (let i = 0; i < length; i++) {
        const add = Math.min(i + radius + 1, length - 1);
        const remove = Math.max(i - radius, 0);
        output[first + i * stride] = sum / windowSize;
        sum += input[first + add * stride] - input[first + remove * stride];
      }
    }
  }
}

function blurredRegion(image, rect, solids) {
  const scale = Math.min(1, 600 / Math.max(rect.w, rect.h));
  const w = Math.max(1, Math.round(rect.w * scale));
  const h = Math.max(1, Math.round(rect.h * scale));
  blurSurface.width = w;
  blurSurface.height = h;
  blurContext.drawImage(image, rect.x, rect.y, rect.w, rect.h, 0, 0, w, h);

  blurContext.fillStyle = '#000';
  for (const cover of solids) {
    const left = Math.max(rect.x, cover.x);
    const top = Math.max(rect.y, cover.y);
    const right = Math.min(rect.x + rect.w, cover.x + cover.w);
    const bottom = Math.min(rect.y + rect.h, cover.y + cover.h);
    if (left >= right || top >= bottom) continue;
    const x = Math.floor((left - rect.x) * w / rect.w);
    const y = Math.floor((top - rect.y) * h / rect.h);
    blurContext.fillRect(x, y, Math.ceil((right - rect.x) * w / rect.w) - x, Math.ceil((bottom - rect.y) * h / rect.h) - y);
  }

  const frame = blurContext.getImageData(0, 0, w, h);
  const pixels = frame.data;
  const buffer = new Float32Array(pixels.length);
  const scratch = new Float32Array(pixels.length);
  const radius = Math.max(1, Math.round(Math.min(w, h) * (0.008 + rect.strength * 0.0035)));
  // Keep color premultiplied during filtering so transparent edges cannot expose the original layer.
  for (let i = 0; i < pixels.length; i += 4) {
    const alpha = pixels[i + 3] / 255;
    buffer[i] = pixels[i] * alpha;
    buffer[i + 1] = pixels[i + 1] * alpha;
    buffer[i + 2] = pixels[i + 2] * alpha;
    buffer[i + 3] = pixels[i + 3];
  }
  for (let pass = 0; pass < 2; pass++) {
    blurPass(buffer, scratch, w, h, radius, false);
    blurPass(scratch, buffer, w, h, radius, true);
  }
  for (let i = 0; i < pixels.length; i += 4) {
    const factor = buffer[i + 3] > 0 ? 255 / buffer[i + 3] : 0;
    pixels[i] = buffer[i] * factor;
    pixels[i + 1] = buffer[i + 1] * factor;
    pixels[i + 2] = buffer[i + 2] * factor;
    pixels[i + 3] = buffer[i + 3];
  }
  blurContext.putImageData(frame, 0, 0);
  return blurSurface;
}

function paint(target, image, rectangles) {
  const w = target.canvas.width;
  const h = target.canvas.height;
  const sx = w / image.width;
  const sy = h / image.height;
  target.clearRect(0, 0, w, h);
  target.drawImage(image, 0, 0, w, h);

  // Apply solid covers last. A later blur never reveals pixels inside a solid cover.
  const solids = rectangles.filter((box) => box.mode === 'solid');
  const ordered = [...rectangles.filter((box) => box.mode === 'blur'), ...solids];
  for (const rect of ordered) {
    const x = Math.floor(rect.x * sx);
    const y = Math.floor(rect.y * sy);
    const width = Math.ceil((rect.x + rect.w) * sx) - x;
    const height = Math.ceil((rect.y + rect.h) * sy) - y;
    if (rect.mode === 'solid') {
      target.fillStyle = '#000';
      target.fillRect(x, y, width, height);
    } else {
      target.clearRect(x, y, width, height);
      target.drawImage(blurredRegion(image, rect, solids), x, y, width, height);
    }
  }
}

function render() {
  if (source) paint(context, source, boxes);
}

function showSelection(rect) {
  const sx = canvas.clientWidth / source.width;
  const sy = canvas.clientHeight / source.height;
  selection.style.left = canvas.offsetLeft + rect.x * sx + 'px';
  selection.style.top = canvas.offsetTop + rect.y * sy + 'px';
  selection.style.width = rect.w * sx + 'px';
  selection.style.height = rect.h * sy + 'px';
  selection.hidden = false;
}

function setImage(image, label, original) {
  cancelGesture();
  if (source?.close) source.close();
  else if (source) source.width = source.height = 0;
  source = image;
  boxes = [];
  const scale = Math.min(1, 1500 / Math.max(image.width, image.height));
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  fields[0].max = image.width - 1;
  fields[1].max = image.height - 1;
  fields[2].max = image.width;
  fields[3].max = image.height;
  fields[0].value = fields[1].value = '0';
  fields[2].value = Math.max(1, Math.round(image.width / 4));
  fields[3].value = Math.max(1, Math.round(image.height / 8));
  const info = image.width + ' × ' + image.height + ' بكسل';
  byId('coordinate-help').textContent = 'الإحداثيات من الزاوية العلوية اليسرى. أبعاد الصورة ' + info + '.';
  report(error, '');
  report(imageStatus, label + ' (' + info + ')' + (original ? '. صُغّرت الصورة من ' + original + ' لتعمل على كل الأجهزة.' : ''));
  editor.hidden = false;
  render();
  updateControls();
  editor.scrollIntoView({ block: 'start' });
}

function jpegSize(view) {
  const frames = [0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf];
  for (let pos = 2; pos + 4 <= view.byteLength;) {
    if (view.getUint8(pos++) !== 0xff) return null;
    while (pos < view.byteLength && view.getUint8(pos) === 0xff) pos++;
    if (pos + 3 > view.byteLength) return null;
    const marker = view.getUint8(pos++);
    const length = view.getUint16(pos);
    if (length < 2 || pos + length > view.byteLength || marker === 0xda || marker === 0xd9) return null;
    if (frames.includes(marker) && length >= 8) {
      return { type: 'image/jpeg', width: view.getUint16(pos + 5), height: view.getUint16(pos + 3) };
    }
    pos += length;
  }
  return null;
}

function imageInfo(bytes) {
  const view = new DataView(bytes);
  if (view.byteLength < 24) return null;
  if (view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a && view.getUint32(12) === 0x49484452) {
    for (let pos = 8; pos + 8 <= view.byteLength;) {
      const kind = view.getUint32(pos + 4);
      if (kind === 0x6163544c) return null;
      if (kind === 0x49444154) return { type: 'image/png', width: view.getUint32(16), height: view.getUint32(20) };
      pos += view.getUint32(pos) + 12;
    }
  }
  if (view.getUint16(0) === 0xffd8) return jpegSize(view);
  if (view.getUint32(0) === 0x52494646 && view.getUint32(8) === 0x57454250) {
    const kind = view.getUint32(12);
    if (kind === 0x56503858 && view.byteLength >= 30 && !(view.getUint8(20) & 2)) {
      const uint24 = (offset) => view.getUint16(offset, true) + view.getUint8(offset + 2) * 65536;
      return { type: 'image/webp', width: uint24(24) + 1, height: uint24(27) + 1 };
    }
    if (kind === 0x56503820 && view.byteLength >= 30 && view.getUint16(23) === 0x9d01 && view.getUint8(25) === 0x2a) {
      return { type: 'image/webp', width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff };
    }
    if (kind === 0x5650384c && view.byteLength >= 25 && view.getUint8(20) === 0x2f) {
      const packed = view.getUint32(21, true);
      return { type: 'image/webp', width: (packed & 0x3fff) + 1, height: ((packed >> 14) & 0x3fff) + 1 };
    }
  }
  return null;
}

function validDimensions(image) {
  return image.width > 0 && image.height > 0 &&
    image.width * image.height <= maxPixels && Math.max(image.width, image.height) <= maxSide;
}

const dimensionsError = 'أبعاد الصورة كبيرة أو غير صالحة. اختر صورة حتى 50 مليون بكسل، وألا يتجاوز أي ضلع 16384 بكسل.';

function reduce(image) {
  const scale = Math.sqrt(workPixels / (image.width * image.height));
  if (scale >= 1) return image;
  const smaller = document.createElement('canvas');
  smaller.width = Math.floor(image.width * scale);
  smaller.height = Math.floor(image.height * scale);
  const target = smaller.getContext('2d');
  target.imageSmoothingQuality = 'high';
  target.drawImage(image, 0, 0, smaller.width, smaller.height);
  image.close();
  return smaller;
}

async function openImage(file) {
  if (!file || exporting) return;
  const opening = ++revision;
  report(error, '');
  report(imageStatus, 'جارٍ فتح الصورة…');
  loading = true;
  updateControls();
  try {
    if (file.size > maxBytes) throw new Error('اختر صورة حجمها 40 ميغابايت أو أقل.');
    const bytes = await file.arrayBuffer();
    if (opening !== revision) return;
    const info = imageInfo(bytes);
    if (!info) throw new Error('اختر صورة ثابتة بصيغة PNG أو JPEG أو WebP.');
    if (!validDimensions(info)) throw new Error(dimensionsError);
    let image;
    try {
      image = await createImageBitmap(new Blob([bytes], { type: info.type }));
    } catch {
      throw new Error('تعذّرت قراءة الصورة. جرّب فتح نسخة أخرى منها.');
    }
    if (opening !== revision) {
      image.close();
      return;
    }
    if (!validDimensions(image)) {
      image.close();
      throw new Error(dimensionsError);
    }
    const original = image.width + ' × ' + image.height;
    const working = reduce(image);
    loading = false;
    // صورة الكاميرا بصيغة PNG ثقيلة جدًا، فنقترح الصيغة نفسها التي جاءت بها.
    outputFormat.value = info.type === 'image/jpeg' ? 'jpg' : 'png';
    setImage(working, file.name, working !== image && original);
  } catch (problem) {
    if (opening !== revision) return;
    loading = false;
    updateControls();
    report(imageStatus, '');
    report(error, problem.message + (source ? ' الصورة السابقة باقية في المعاينة.' : ''));
  }
}

function point(event) {
  const bounds = canvas.getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(source.width, (event.clientX - bounds.left) * source.width / bounds.width)),
    y: Math.max(0, Math.min(source.height, (event.clientY - bounds.top) * source.height / bounds.height))
  };
}

function rectangle(a, b) {
  const x = Math.floor(Math.min(a.x, b.x));
  const y = Math.floor(Math.min(a.y, b.y));
  return { x, y, w: Math.ceil(Math.max(a.x, b.x)) - x, h: Math.ceil(Math.max(a.y, b.y)) - y };
}

function appendBox(rect) {
  boxes.push({ ...rect, mode, strength });
  render();
  updateControls();
}

function cancelGesture() {
  if (!gesture) return;
  const id = gesture.id;
  gesture = null;
  selection.hidden = true;
  if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
}

canvas.addEventListener('pointerdown', (event) => {
  if (!source || exporting || gesture || event.button !== 0) return;
  gesture = { id: event.pointerId, start: point(event) };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', (event) => {
  if (event.pointerId !== gesture?.id) return;
  showSelection(rectangle(gesture.start, point(event)));
});
canvas.addEventListener('pointerup', (event) => {
  if (event.pointerId !== gesture?.id) return;
  const end = point(event);
  const moved = end.x !== gesture.start.x && end.y !== gesture.start.y;
  const rect = rectangle(gesture.start, end);
  cancelGesture();
  if (moved) appendBox(rect);
});
for (const name of ['pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(name, (event) => {
    if (event.pointerId !== gesture?.id) return;
    cancelGesture();
  });
}

for (const input of modeInputs) {
  input.addEventListener('change', () => {
    if (!input.checked) return;
    mode = input.value;
    strengthPanel.hidden = mode !== 'blur';
    cancelGesture();
  });
}
strengthInput.addEventListener('input', () => {
  strength = Number(strengthInput.value);
  strengthValue.textContent = strength + '%';
  const last = boxes[boxes.length - 1];
  if (last?.mode !== 'blur') return;
  last.strength = strength;
  cancelAnimationFrame(strengthFrame);
  strengthFrame = requestAnimationFrame(render);
});

pick.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => {
  openImage(fileInput.files[0]);
  fileInput.value = '';
});
for (const name of ['dragenter', 'dragover']) {
  drop.addEventListener(name, (event) => {
    event.preventDefault();
    if (!exporting) drop.classList.add('is-over');
  });
}
drop.addEventListener('dragleave', (event) => {
  if (!drop.contains(event.relatedTarget)) drop.classList.remove('is-over');
});
drop.addEventListener('drop', (event) => {
  event.preventDefault();
  drop.classList.remove('is-over');
  openImage(event.dataTransfer.files[0]);
});

example.addEventListener('click', () => {
  ++revision;
  loading = false;
  const sample = document.createElement('canvas');
  outputFormat.value = 'png';
  sample.width = 960;
  sample.height = 540;
  const ctx = sample.getContext('2d');
  ctx.fillStyle = '#e9eff5';
  ctx.fillRect(0, 0, 960, 540);
  ctx.fillStyle = '#fff';
  ctx.fillRect(40, 38, 880, 464);
  ctx.fillStyle = '#142c45';
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.font = 'bold 47px Arial';
  ctx.fillText('طلب صيانة رقم 1042', 854, 122);
  ctx.font = '34px Arial';
  ctx.fillText('الاسم: خالد المثال', 854, 219);
  ctx.fillText('الجوال: 0500000000', 854, 290);
  ctx.fillText('الموعد: الأربعاء صباحًا', 854, 440);
  setImage(sample, 'صورة مثال ببيانات وهمية');
});

byId('box-form').addEventListener('submit', (event) => {
  event.preventDefault();
  if (!source || exporting) return;
  const [x, y, w, h] = fields.map((field) => field.valueAsNumber);
  if (x + w > source.width || y + h > source.height) {
    updateControls('المنطقة خرجت عن حدود الصورة. عدّل العرض أو الارتفاع.');
    return;
  }
  cancelGesture();
  appendBox({ x, y, w, h });
});
undo.addEventListener('click', () => {
  if (exporting || !boxes.length) return;
  cancelGesture();
  boxes.pop();
  render();
  updateControls();
});

download.addEventListener('click', async () => {
  if (!source || !boxes.length || exporting || loading) return;
  cancelGesture();
  render();
  exporting = true;
  ++revision;
  updateControls('جارٍ تجهيز الصورة…');
  let message = 'تم تجهيز الصورة المعدّلة للتنزيل.';
  const output = document.createElement('canvas');
  try {
    output.width = source.width;
    output.height = source.height;
    const target = output.getContext('2d');
    paint(target, source, boxes);
    const extension = outputFormat.value;
    if (extension === 'jpg') {
      target.globalCompositeOperation = 'destination-over';
      target.fillStyle = '#fff';
      target.fillRect(0, 0, output.width, output.height);
    }
    const mime = extension === 'jpg' ? 'image/jpeg' : 'image/png';
    const blob = await new Promise((resolve) => output.toBlob(resolve, mime, .94));
    if (!blob) throw new Error('image export');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'xba-redacted.' + extension;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
  } catch {
    message = 'تعذّر تنزيل الصورة. جرّب مرة ثانية أو افتح صورة أصغر.';
  } finally {
    output.width = output.height = 0;
    exporting = false;
    updateControls(message);
  }
});
