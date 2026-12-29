import { loadScript } from '../load-script.mjs';
import '../number-field.mjs';
import '../show-error.mjs';
import { fit, pageGroups, slices } from './core.mjs';
import { makeZip } from '/screen-guide/zip.mjs';

const get = id => document.getElementById(id);
const tool = document.body.dataset.tool;
const form = get('media');
const picker = get('picker');
const quality = () => Number(get('quality')?.value || 85) / 100;
const formatSize = bytes => bytes < 1024 ? bytes + ' B' : bytes < 1048576 ?
  (bytes / 1024).toFixed(1) + ' KB' : (bytes / 1048576).toFixed(2) + ' MB';
const numbered = n => String(n).padStart(3, '0');
let files = [];
let urls = [];
let busy = false;
let reduced = false;

function clearResult() {
  get('output').hidden = true;
  get('results').replaceChildren();
  get('status').textContent = '';
  get('error').textContent = '';
  for (const url of urls) URL.revokeObjectURL(url);
  urls = [];
}

function link(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  urls.push(a.href);
  a.download = name;
  a.textContent = 'نزّل ' + name + ' · ' + formatSize(blob.size);
  a.className = 'xba-btn xba-btn--soft';
  return a;
}

function update() {
  clearResult();
  const list = get('selection');
  list.replaceChildren();
  files.forEach((file, index) => {
    const row = document.createElement('li');
    const label = document.createElement('bdi');
    label.textContent = file.name + ' · ' + formatSize(file.size);
    row.append(label);
    function action(title, destination) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = title;
      button.setAttribute('aria-label', title + ' ' + file.name);
      button.onclick = () => {
        files.splice(index, 1);
        if (destination !== undefined) files.splice(destination, 0, file);
        update();
      };
      row.append(button);
    }
    if (index > 0) action('↑', index - 1);
    if (index + 1 < files.length) action('↓', index + 1);
    action('إزالة');
    list.append(row);
  });
  get('run').disabled = !files.length;
  showCount();
}
// نعيد الملفات إلى الزر حتى يعرض المتصفح عددها بدل «لم يتم اختيار أي ملف».
function showCount() {
  const chosen = new DataTransfer();
  for (const file of files) chosen.items.add(file);
  picker.files = chosen.files;
}
// نفرّغه عند فتحه، فيمكن اختيار الملف نفسه مرة أخرى.
picker.addEventListener('click', () => { picker.value = ''; });
picker.addEventListener('cancel', showCount);

picker.onchange = () => {
  if (!picker.files.length) return;
  files = picker.multiple ? files.concat([...picker.files]) : [...picker.files];
  update();
};
get('clear').onclick = () => {
  files = [];
  form.reset();
  update();
};
form.oninput = clearResult;

function canvas(width, height, white = false) {
  if (width < 1 || height < 1 || width > 16384 || height > 16384 || width * height > 24000000) {
    throw Error('أبعاد الصورة كبيرة جدًا. قلّل عدد الصور أو دقّة الناتج.');
  }
  const image = document.createElement('canvas');
  image.width = width;
  image.height = height;
  if (white) {
    const ctx = image.getContext('2d');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, width, height);
  }
  return image;
}
// صور الجوالات الحديثة أكبر مما ترسمه بعض المتصفحات، فنصغّرها بدل رفضها.
function photoCanvas(width, height, white) {
  const scale = fit(width, height);
  if (scale < 1) reduced = true;
  const frame = canvas(Math.max(1, Math.floor(width * scale)), Math.max(1, Math.floor(height * scale)), white);
  frame.getContext('2d').imageSmoothingQuality = 'high';
  return { frame, scale };
}
function encode(image, type, q = quality()) {
  return new Promise((resolve, reject) => {
    image.toBlob(blob => {
      if (blob?.type === type) resolve(blob);
      else reject(Error('لا يدعم المتصفح التصدير بهذه الصيغة. جرّب PNG أو JPG.'));
    }, type, q);
  });
}
async function bitmap(file, use) {
  if (!/\.(png|jpe?g|webp)$/i.test(file.name)) throw Error('اختر صورة ثابتة بصيغة JPG أو PNG أو WebP.');
  const image = await createImageBitmap(file);
  try { return await use(image); }
  finally { image.close(); }
}
function entry(name, blob) { return { name, blob }; }
async function pdfEntry(pdf, name) {
  return entry(name, new Blob([await pdf.save()], { type: 'application/pdf' }));
}

async function copyPdf() {
  const { PDFDocument } = window.PDFLib;
  const merged = await PDFDocument.create();
  let total = 0;
  for (const file of files) {
    const source = await PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false });
    total += source.getPageCount();
    if (total > 500) throw Error('اختر حتى 500 صفحة إجمالًا.');
    if (tool === 'split-pdf') {
      const groups = pageGroups(get('ranges').value, total);
      const results = [];
      for (const indexes of groups) {
        const part = await PDFDocument.create();
        for (const page of await part.copyPages(source, indexes)) part.addPage(page);
        const suffix = indexes.length > 1 ? '-' + numbered(indexes.at(-1) + 1) : '';
        results.push(await pdfEntry(part, 'page-' + numbered(indexes[0] + 1) + suffix + '.pdf'));
      }
      return results;
    }
    for (const page of await merged.copyPages(source, source.getPageIndices())) merged.addPage(page);
  }
  return [await pdfEntry(merged, 'merged-' + total + '.pdf')];
}

async function renderPdf() {
  const base = new URL('/redact-pdf/vendor/pdfjs/', location.origin).href;
  const { getDocument, GlobalWorkerOptions } = await import('/redact-pdf/vendor/pdfjs/pdf.min.mjs');
  GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.mjs';
  const task = getDocument({
    data: new Uint8Array(await files[0].arrayBuffer()), cMapUrl: base + 'cmaps/',
    standardFontDataUrl: base + 'standard_fonts/', iccUrl: base + 'iccs/', wasmUrl: base + 'wasm/',
    useWorkerFetch: true, disableFontFace: true, useSystemFonts: false,
    disableWorkerRendering: true, stopAtErrors: true
  });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > 100) throw Error('قسّم الملف إلى أجزاء من 100 صفحة أو أقل أولًا.');
    const compress = tool === 'compress-pdf';
    const result = compress ? await PDFLib.PDFDocument.create() : null;
    const outputs = [];
    const type = get('format')?.value || 'image/jpeg';
    for (let n = 1; n <= pdf.numPages; n++) {
      get('status').textContent = 'الصفحة ' + n + ' من ' + pdf.numPages;
      const page = await pdf.getPage(n);
      const points = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: Number(get('dpi').value) / 72 });
      const image = canvas(Math.ceil(viewport.width), Math.ceil(viewport.height), true);
      await page.render({ canvas: image, canvasContext: image.getContext('2d'), viewport, background: '#fff' }).promise;
      const blob = await encode(image, type);
      if (compress) {
        const embedded = await result.embedJpg(await blob.arrayBuffer());
        result.addPage([points.width, points.height]).drawImage(embedded, {
          x: 0, y: 0, width: points.width, height: points.height
        });
      } else {
        outputs.push(entry('page-' + numbered(n) + (type === 'image/png' ? '.png' : '.jpg'), blob));
      }
      image.width = 0;
      page.cleanup();
    }
    return compress ? [await pdfEntry(result, 'compact.pdf')] : outputs;
  } finally {
    await task.destroy();
  }
}

async function imagesPdf() {
  const pdf = await PDFLib.PDFDocument.create();
  for (const file of files) {
    await bitmap(file, async image => {
      const { frame } = photoCanvas(image.width, image.height, true);
      frame.getContext('2d').drawImage(image, 0, 0, frame.width, frame.height);
      const jpg = await encode(frame, 'image/jpeg', .94);
      const photo = await pdf.embedJpg(await jpg.arrayBuffer());
      const size = get('paper').value === 'a4' ? [595.28, 841.89] : [image.width * .75, image.height * .75];
      const scale = Math.min(size[0] / image.width, size[1] / image.height);
      const width = image.width * scale, height = image.height * scale;
      pdf.addPage(size).drawImage(photo, { width, height, x: (size[0]-width)/2, y: (size[1]-height)/2 });
      frame.width = 0;
    });
  }
  return [await pdfEntry(pdf, 'images.pdf')];
}

async function combineImages() {
  const vertical = get('axis').value === 'vertical';
  const dimensions = [];
  for (const file of files) {
    dimensions.push(await bitmap(file, image => [image.width, image.height]));
  }
  const widths = dimensions.map(d => d[0]), heights = dimensions.map(d => d[1]);
  const sum = values => values.reduce((a,b) => a+b, 0);
  const total = [vertical ? Math.max(...widths) : sum(widths), vertical ? sum(heights) : Math.max(...heights)];
  const { frame, scale } = photoCanvas(...total, true);
  let offset = 0;
  for (const file of files) {
    await bitmap(file, image => {
      const x = vertical ? Math.floor((total[0]-image.width)/2) : offset;
      const y = vertical ? offset : Math.floor((total[1]-image.height)/2);
      // نقرّب الحواف لا الأبعاد، حتى لا يظهر خط بين صورتين متجاورتين.
      const [left, top, right, bottom] = [x, y, x+image.width, y+image.height].map(value => Math.round(value*scale));
      frame.getContext('2d').drawImage(image, left, top, right-left, bottom-top);
      offset += vertical ? image.height : image.width;
    });
  }
  return [entry('combined.png', await encode(frame, 'image/png'))];
}

async function transformImages() {
  const outputs = [];
  for (const [index, file] of files.entries()) {
    await bitmap(file, async image => {
      const type = get('format')?.value || 'image/png';
      const ext = type.split('/')[1].replace('jpeg','jpg');
      if (tool === 'split-image') {
        const vertical = get('axis').value === 'vertical';
        const cuts = slices(vertical ? image.height : image.width, Number(get('parts').value));
        for (const [start, length] of cuts) {
          const frame = canvas(vertical ? image.width : length, vertical ? length : image.height);
          frame.getContext('2d').drawImage(image, vertical ? 0 : -start, vertical ? -start : 0);
          outputs.push(entry('part-' + numbered(outputs.length+1) + '.png', await encode(frame, type)));
          frame.width = 0;
        }
      } else {
        const limit = Number(get('edge')?.value || 0);
        const scale = limit ? Math.min(1, limit / Math.max(image.width, image.height)) : 1;
        const { frame } = photoCanvas(Math.max(1, Math.round(image.width*scale)), Math.max(1, Math.round(image.height*scale)), type === 'image/jpeg');
        frame.getContext('2d').drawImage(image, 0, 0, frame.width, frame.height);
        outputs.push(entry('image-' + numbered(index+1) + '.' + ext, await encode(frame, type)));
        frame.width = 0;
      }
    });
  }
  return outputs;
}

async function archive() {
  const worker = new Worker(new URL('./archive.mjs', import.meta.url), { type: 'module' });
  try {
    const bytes = await new Promise((resolve, reject) => {
      worker.onmessage = event => event.data ? resolve(event.data) : reject(Error('تعذّر ضغط الملفات.'));
      worker.onerror = () => reject(Error('تعذّر تشغيل أداة الضغط.'));
      worker.postMessage(files);
    });
    return [entry('archive.zip', new Blob([bytes], {type:'application/zip'}))];
  } finally { worker.terminate(); }
}

const ensurePdf = () => loadScript('/redact-pdf/vendor/pdflib/pdf-lib.min.js');

const actions = {
  'merge-pdf': copyPdf, 'split-pdf': copyPdf, 'compress-pdf': renderPdf,
  'pdf-images': renderPdf, 'images-pdf': imagesPdf, 'join-images': combineImages,
  'split-image': transformImages, 'compress-images': transformImages,
  'convert-images': transformImages, 'zip-files': archive
};

async function run() {
  if (busy) return;
  clearResult();
  busy = true;
  reduced = false;
  get('controls').disabled = true;
  get('status').textContent = 'جارٍ تجهيز النتيجة على جهازك…';
  try {
    if (!files.length || (['merge-pdf','join-images'].includes(tool) && files.length < 2)) throw Error('اختر ملفّين على الأقل.');
    const original = files.reduce((total, file) => total + file.size, 0);
    if (original > 100 * 1024 ** 2 || files.length > 100) throw Error('اختر حتى 100 ملف بمجموع 100 ميغابايت أو أقل.');
    if (['merge-pdf','split-pdf','compress-pdf','images-pdf'].includes(tool)) await ensurePdf();
    const results = await actions[tool]();
    const total = results.reduce((sum, item) => sum + item.blob.size, 0);
    const container = get('results');
    if (results.length > 1) container.append(link(await makeZip(results), 'results.zip'));
    for (const item of results) {
      const a = link(item.blob, item.name);
      if (item.blob.type.startsWith('image/') && container.childElementCount < 5) {
        const preview = document.createElement('img');
        preview.alt = 'معاينة ' + item.name;
        preview.src = a.href;
        container.append(preview);
      }
      container.append(a);
    }
    const larger = total >= original && (tool.startsWith('compress-') || tool === 'zip-files');
    get('summary').textContent = 'قبل · ' + formatSize(original) + '   بعد · ' + formatSize(total) +
      (larger ? ' — الأصل أصغر أو مساوٍ بالحجم.' : '') +
      (reduced ? ' — صُغّرت أبعاد الصور الكبيرة لتعمل على كل الأجهزة.' : '');
    get('output').hidden = false;
    get('output').scrollIntoView({block:'nearest'});
    get('status').textContent = '';
  } catch (error) {
    clearResult();
    get('error').textContent = /[\u0600-\u06ff]/.test(error.message) ? error.message :
      'تعذّرت قراءة الملف. تأكّد من صيغته وسلامته وأنه غير محمي بكلمة مرور.';
  } finally {
    busy = false;
    get('controls').disabled = false;
  }
}
form.onsubmit = event => { event.preventDefault(); run(); };

async function sampleImage(index) {
  const frame = canvas(720, 480);
  const context = frame.getContext('2d');
  context.fillStyle = index ? '#d4eae5' : '#e5dcff';
  context.fillRect(0, 0, 720, 480);
  context.fillStyle = '#193751';
  context.textAlign = 'center';
  context.font = 'bold 64px sans-serif';
  context.fillText('XBA  ·  ' + (index + 1), 360, 220);
  context.font = '34px sans-serif';
  context.fillText('مثال من جهازك', 360, 300);
  return new File([await encode(frame, 'image/png')], 'sample-' + (index + 1) + '.png', {type:'image/png'});
}
get('example').onclick = async () => {
  clearResult();
  get('controls').disabled = true;
  form.reset();
  try {
    const examples = [];
    if (tool === 'zip-files') {
      for (const name of ['دليل','ملاحظات']) examples.push(new File([name.repeat(500)], name + '.txt'));
    } else if (picker.accept.includes('pdf')) {
      await ensurePdf();
      for (let n = 0; n < (picker.multiple ? 2 : 1); n++) {
        const pdf = await PDFLib.PDFDocument.create();
        for (let i = 0; i < 2; i++) {
          const page = pdf.addPage([360,240]);
          const png = await pdf.embedPng(await (await sampleImage(i)).arrayBuffer());
          page.drawImage(png, {width:360,height:240,x:0,y:0});
          page.drawText('File ' + (n+1) + ' / Page ' + (i+1), {x:20,y:20,size:12});
        }
        examples.push(new File([await pdf.save()], 'example-' + (n+1) + '.pdf', {type:'application/pdf'}));
      }
    } else {
      examples.push(await sampleImage(0));
      if (picker.multiple) examples.push(await sampleImage(1));
    }
    files = examples;
    update();
    await run();
  } catch {
    get('error').textContent = 'تعذّر إنشاء المثال. أعد تحميل الصفحة.';
  } finally { get('controls').disabled = false; }
};
update();
