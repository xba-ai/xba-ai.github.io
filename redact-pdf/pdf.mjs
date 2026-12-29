import '../assets/number-field.mjs';
import '../assets/show-error.mjs';
import { getDocument, GlobalWorkerOptions } from './vendor/pdfjs/pdf.min.mjs';

const node = (id) => document.getElementById(id);
const asset = (path) => new URL('./vendor/pdfjs/' + path, import.meta.url).href;
GlobalWorkerOptions.workerSrc = asset('pdf.worker.min.mjs');

const pick = node('pick');
const example = node('example');
const previous = node('prev');
const next = node('next');
const undo = node('pdf-undo');
const download = node('pdf-download');
const add = node('add');
const canvas = node('pdf-preview');
const context = canvas.getContext('2d');
const selection = node('pdf-selection');
const fileField = node('file');
const notice = node('notice');
const error = node('pdf-error');
const status = node('pdf-status');
const coordinates = ['pdf-left', 'pdf-top', 'pdf-width', 'pdf-height'].map(node);
const masks = new Map();
const maxPages = 30;
const maxFileBytes = 20 * 1024 * 1024;
const maxExportPixels = 50_000_000;

let pdf = null;
let currentTask = null;
let pageNumber = 1;
let original = null;
let busy = false;
let drag = null;

function reportError(message) {
  error.textContent = message;
  error.hidden = !message;
}

function pageBoxes(number = pageNumber) {
  return masks.get(number) || [];
}

function update(message) {
  pick.disabled = busy;
  example.disabled = busy;
  add.disabled = busy || !original;
  previous.disabled = busy || !pdf || pageNumber <= 1;
  next.disabled = busy || !pdf || pageNumber >= pdf.numPages;
  undo.disabled = busy || !pageBoxes().length;
  download.disabled = busy || !masks.size;
  node('page-number').textContent = pdf ? pageNumber + ' من ' + pdf.numPages : '';
  status.textContent = message || (pdf ? 'مناطق الطمس في هذه الصفحة: ' + pageBoxes().length : '');
}

function paintBoxes(target, boxes) {
  target.fillStyle = '#000';
  for (const box of boxes) target.fillRect(box.x, box.y, box.w, box.h);
}

function drawPage() {
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(original, 0, 0);
  paintBoxes(context, pageBoxes());
}

async function rasterize(doc, number) {
  const page = await doc.getPage(number);
  const points = page.getViewport({ scale: 1 });
  if (!Number.isFinite(points.width) || !Number.isFinite(points.height) ||
      points.width < 1 || points.height < 1 || Math.max(points.width, points.height) > 14400) {
    throw new Error('أبعاد الصفحة غير مدعومة.');
  }
  const scale = Math.min(2, 1800 / Math.max(points.width, points.height));
  const viewport = page.getViewport({ scale });
  const raster = document.createElement('canvas');
  raster.width = Math.max(1, Math.ceil(viewport.width));
  raster.height = Math.max(1, Math.ceil(viewport.height));
  const target = raster.getContext('2d', { alpha: false });
  try {
    await page.render({ canvas: raster, canvasContext: target, viewport, background: '#fff' }).promise;
    return { raster, points };
  } finally {
    page.cleanup();
  }
}

function showPage(raster, number) {
  cancelDrag();
  if (original) original.width = original.height = 0;
  original = raster;
  pageNumber = number;
  canvas.width = original.width;
  canvas.height = original.height;
  coordinates[0].max = canvas.width - 1;
  coordinates[1].max = canvas.height - 1;
  coordinates[2].max = canvas.width;
  coordinates[3].max = canvas.height;
  coordinates[0].value = coordinates[1].value = '0';
  coordinates[2].value = Math.max(1, Math.round(canvas.width / 4));
  coordinates[3].value = Math.max(1, Math.round(canvas.height / 10));
  node('coordinates-help').textContent = 'من الزاوية العلوية اليسرى. أبعاد المعاينة ' + canvas.width + ' × ' + canvas.height + ' بكسل.';
  drawPage();
}

async function openPdf(bytesFactory, label) {
  if (busy) return;
  busy = true;
  update();
  reportError('');
  notice.textContent = 'جارٍ فتح الملف…';
  let task = null;
  try {
    const bytes = await bytesFactory();
    task = getDocument({
      data: bytes,
      cMapUrl: asset('cmaps/'),
      standardFontDataUrl: asset('standard_fonts/'),
      wasmUrl: asset('wasm/'),
      iccUrl: asset('iccs/'),
      useWorkerFetch: true,
      disableFontFace: true,
      useSystemFonts: false,
      disableWorkerRendering: true,
      stopAtErrors: true
    });
    const opened = await task.promise;
    if (opened.numPages < 1 || opened.numPages > maxPages) throw new Error('اختر ملفًا فيه من صفحة إلى 30 صفحة.');
    const { raster } = await rasterize(opened, 1);
    const oldTask = currentTask;
    currentTask = task;
    pdf = opened;
    masks.clear();
    showPage(raster, 1);
    node('pdf-editor').hidden = false;
    notice.textContent = label + ' · عدد الصفحات ' + pdf.numPages;
    node('pdf-editor').scrollIntoView({ block: 'start' });
    if (oldTask) await oldTask.destroy().catch(() => {});
  } catch (issue) {
    if (task && task !== currentTask && !task.destroyed) await task.destroy().catch(() => {});
    notice.textContent = pdf ? 'الملف السابق ما زال مفتوحًا.' : '';
    const fallback = 'تعذّرت قراءة هذا الملف. جرّب ملف PDF آخر.';
    reportError(issue.name === 'PasswordException' ? 'الملف محمي بكلمة مرور. افتح نسخة غير محمية منه.' :
      issue.message && /[\u0600-\u06ff]/.test(issue.message) ? issue.message : fallback);
  } finally {
    busy = false;
    update();
  }
}

async function changePage(number) {
  if (!pdf || busy || number < 1 || number > pdf.numPages) return;
  busy = true;
  cancelDrag();
  update('جارٍ فتح الصفحة…');
  reportError('');
  try {
    const { raster } = await rasterize(pdf, number);
    showPage(raster, number);
  } catch {
    reportError('تعذّر عرض هذه الصفحة.');
  } finally {
    busy = false;
    update();
  }
}

function point(event) {
  const bounds = canvas.getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(canvas.width, (event.clientX - bounds.left) * canvas.width / bounds.width)),
    y: Math.max(0, Math.min(canvas.height, (event.clientY - bounds.top) * canvas.height / bounds.height))
  };
}

function rectangle(a, b) {
  const x = Math.floor(Math.min(a.x, b.x));
  const y = Math.floor(Math.min(a.y, b.y));
  return { x, y, w: Math.ceil(Math.max(a.x, b.x)) - x, h: Math.ceil(Math.max(a.y, b.y)) - y };
}

function cancelDrag() {
  if (!drag) return;
  const id = drag.id;
  drag = null;
  selection.hidden = true;
  if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
}

function addBox(box) {
  const list = pageBoxes();
  list.push(box);
  masks.set(pageNumber, list);
  drawPage();
  update();
}

canvas.addEventListener('pointerdown', (event) => {
  if (!original || busy || drag || event.button !== 0) return;
  drag = { id: event.pointerId, start: point(event) };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', (event) => {
  if (event.pointerId !== drag?.id) return;
  const box = rectangle(drag.start, point(event));
  const sx = canvas.clientWidth / canvas.width;
  const sy = canvas.clientHeight / canvas.height;
  selection.style.left = canvas.offsetLeft + box.x * sx + 'px';
  selection.style.top = canvas.offsetTop + box.y * sy + 'px';
  selection.style.width = box.w * sx + 'px';
  selection.style.height = box.h * sy + 'px';
  selection.hidden = false;
});
canvas.addEventListener('pointerup', (event) => {
  if (event.pointerId !== drag?.id) return;
  const end = point(event);
  const moved = end.x !== drag.start.x && end.y !== drag.start.y;
  const box = rectangle(drag.start, end);
  cancelDrag();
  if (moved) addBox(box);
});
for (const name of ['pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(name, (event) => {
    if (event.pointerId === drag?.id) cancelDrag();
  });
}

previous.addEventListener('click', () => changePage(pageNumber - 1));
next.addEventListener('click', () => changePage(pageNumber + 1));
undo.addEventListener('click', () => {
  if (busy || !pageBoxes().length) return;
  cancelDrag();
  const list = pageBoxes();
  list.pop();
  if (!list.length) masks.delete(pageNumber);
  drawPage();
  update();
});
node('coordinates').addEventListener('submit', (event) => {
  event.preventDefault();
  if (!original || busy) return;
  const [x, y, w, h] = coordinates.map((field) => field.valueAsNumber);
  if (x + w > canvas.width || y + h > canvas.height) {
    update('المنطقة خرجت عن حدود الصفحة. عدّل العرض أو الارتفاع.');
    return;
  }
  cancelDrag();
  addBox({ x, y, w, h });
});

pick.addEventListener('click', () => fileField.click());
fileField.addEventListener('change', () => {
  const file = fileField.files[0];
  fileField.value = '';
  if (!file) return;
  openPdf(async () => {
    if (file.size > maxFileBytes) throw new Error('اختر PDF حجمه 20 ميغابايت أو أقل.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const header = new TextDecoder().decode(bytes.subarray(0, 1024));
    if (!header.includes('%PDF-')) throw new Error('اختر ملف PDF صالح.');
    return bytes;
  }, file.name);
});
example.addEventListener('click', () => openPdf(async () => {
  const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
  const exampleDoc = await PDFDocument.create();
  const font = await exampleDoc.embedFont(StandardFonts.Helvetica);
  for (const label of ['Example invoice', 'Example delivery note']) {
    const page = exampleDoc.addPage([520, 370]);
    page.drawRectangle({ x: 24, y: 24, width: 472, height: 322, color: rgb(.91, .94, .97) });
    page.drawText(label, { x: 52, y: 290, font, size: 28 });
    page.drawText('Name: Faisal Example', { x: 52, y: 218, font, size: 20 });
    page.drawText('Phone: 0500000000', { x: 52, y: 182, font, size: 20 });
    page.drawText('Reference: 1042', { x: 52, y: 100, font, size: 18 });
  }
  return exampleDoc.save();
}, 'ملف مثال ببيانات وهمية'));

download.addEventListener('click', async () => {
  if (!pdf || busy || !masks.size) return;
  busy = true;
  cancelDrag();
  reportError('');
  let message = '';
  try {
    const result = await window.PDFLib.PDFDocument.create({ updateMetadata: false });
    let pixels = 0;
    // Build a fresh PDF from rendered bitmaps. No objects from the input PDF are copied.
    for (let i = 1; i <= pdf.numPages; i++) {
      update('جارٍ تجهيز الصفحة ' + i + ' من ' + pdf.numPages + '…');
      const { raster, points } = await rasterize(pdf, i);
      try {
        pixels += raster.width * raster.height;
        if (pixels > maxExportPixels) throw new Error('حجم الصفحات بعد التحويل كبير. قسّم الملف إلى ملفات أصغر.');
        paintBoxes(raster.getContext('2d'), pageBoxes(i));
        const image = await new Promise((resolve) => raster.toBlob(resolve, 'image/png'));
        if (!image) throw new Error('تعذّر تجهيز إحدى الصفحات.');
        const embedded = await result.embedPng(await image.arrayBuffer());
        const page = result.addPage([points.width, points.height]);
        page.drawImage(embedded, { x: 0, y: 0, width: points.width, height: points.height });
      } finally {
        raster.width = raster.height = 0;
      }
    }
    const bytes = await result.save();
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'xba-redacted.pdf';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
    message = 'تم تجهيز PDF المطموس للتنزيل.';
  } catch (issue) {
    message = issue.message && /[\u0600-\u06ff]/.test(issue.message) ? issue.message : 'تعذّر تنزيل الملف. جرّب ملفًا أصغر.';
  } finally {
    busy = false;
    update(message);
  }
});

if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
notice.textContent = '';
update();
