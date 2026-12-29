import '../number-field.mjs';
import '../show-error.mjs';
import { loadScript } from '../load-script.mjs';
import { firstVisibleIndex, visibleRows, hasCutNumbers, cutNumbersNotice, readExcel, cellCount, checkExcelOutput } from '../extra/visible.mjs';
import { csvText } from '../extra/csv-text.mjs';
import { cleanDocument, visibleWordText, redact } from './word.mjs';
import { mergeTables, numericColumns, listCounts, emailList, textStats, numberStyle, digits, check, headerRow, splitName, parseTable, compare, convertDates, invoice } from './logic.mjs';
import { makeZip } from '/screen-guide/zip.mjs';

const get = id => document.getElementById(id);
const tool = document.body.dataset.tool;
const inputs = [...document.querySelectorAll('textarea')];
const form = get('workspace');
let output;
let download;
let revision = 0;
let notice = '';
let title = '';
let warnings = [];
const copy = get('copy');
const copyLabel = copy?.textContent;
function reset() {
  revision++;
  output = download = null;
  notice = title = '';
  warnings = [];
  if (copy) copy.textContent = copyLabel;
  get('result').hidden = true;
  get('error').textContent = '';
  get('table').replaceChildren();
}
form.addEventListener('input', event => {
  event.target.pending = null;
  event.target.cut = event.target.guessed = false;
  // يبقى اسم الملف ظاهرًا ما دام النص منه، ويزول عند تعديل النص.
  if (event.target.matches('textarea')) fileInputs.forEach(input => { if (input.dataset.target === event.target.id) input.value = ''; });
  reset();
});
form.addEventListener('reset', () => inputs.forEach(input => { input.pending = null; input.cut = input.guessed = false; }));
function show(rows) {
  output = rows;
  const table = get('table');
  table.replaceChildren();
  for (const [index, row] of rows.slice(0, 101).entries()) {
    const tr = table.insertRow();
    for (const cell of row.slice(0,30)) {
      const item = document.createElement(index ? 'td' : 'th');
      item.textContent = cell;
      tr.append(item);
    }
  }
  get('summary').textContent = rows.length === 1 ? 'الجدولان متطابقان' :
    'عدد النتائج ' + (rows.length - 1) + (rows.length > 101 ? ' · المعاينة لأول 100 نتيجة' : '');
  if(rows[0]?.length>30)get('summary').textContent+=' · المعاينة لأول 30 عمودًا، والتنزيل يشمل كل الأعمدة.';
  if (notice) get('summary').textContent += ' · ' + notice;
  if (title) get('summary').textContent = title;
  get('warnings')?.replaceChildren(...warnings.map(text => Object.assign(document.createElement('p'), { textContent: text })));
  get('result').hidden = false;
  get('result').scrollIntoView({ block: 'nearest' });
}
function errorMessage(error) {
  get('error').textContent = /[\u0600-\u06FF]/.test(error.message) ? error.message : 'تعذّرت قراءة المدخلات. تأكد من الصيغة وجرب مرة ثانية.';
}
function workbookRows(file, bytes, target) {
  const csv = /\.csv$/i.test(file.name);
  const source = csv && csvText(bytes);
  const book = csv ? XLSX.read(source.text, {type:'string',raw:true,cellFormula:false}) : readExcel(XLSX,bytes,/\.xls$/i.test(file.name));
  const sheet = book.Sheets[book.SheetNames[firstVisibleIndex(book)]];
  const range = XLSX.utils.decode_range(sheet['!ref'] || 'A1');
  if (cellCount(range) > 200000) throw Error('اختر ورقة لا تتجاوز 200 ألف خلية.');
  const values=csv?XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '', blankrows: false }):visibleRows(XLSX,sheet,range,true);
  if(!values.length)throw Error('لا توجد بيانات ظاهرة في الورقة الأولى المتاحة.');
  target.cut = !csv && hasCutNumbers(sheet);
  target.guessed = csv && source.encoding === 'Windows-1256';
  return values
    .map(row => row.map(cell => String(cell).replace(/[\r\n\t]/g, ' ')).join('\t')).join('\n');
}
function wordText(bytes) {
  const archive = XLSX.CFB.read(new Uint8Array(bytes), { type: 'array' });
  const entry = archive.FileIndex[archive.FullPaths.findIndex(path => path.endsWith('/word/document.xml'))];
  if (!entry) throw Error('اختر مستند Word بصيغة DOCX.');
  const xml = new DOMParser().parseFromString(new TextDecoder().decode(entry.content), 'application/xml');
  const styles=archive.FileIndex[archive.FullPaths.findIndex(path=>path.endsWith('/word/styles.xml'))];
  const styleDoc=styles?new DOMParser().parseFromString(new TextDecoder().decode(styles.content),'application/xml'):null;
  return visibleWordText(xml,styleDoc);
}
async function imageFrom(file) {
  const image = await createImageBitmap(file);
  if (image.width * image.height > 32000000) {
    image.close();
    throw Error('اختر صورة أصغر من 32 ميغابكسل.');
  }
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext('2d').drawImage(image, 0, 0);
  image.close();
  return canvas;
}
const fileInputs = [...form.querySelectorAll('input[type=file]:not([data-binary])')];
for (const fileInput of fileInputs) {
  let chosen;
  fileInput.addEventListener('click', () => {
    chosen = new DataTransfer();
    for (const file of fileInput.files) chosen.items.add(file);
    fileInput.value = '';
  });
  fileInput.addEventListener('cancel', () => { fileInput.files = chosen.files; });
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    if (!file) return;
    reset();
    const target = get(fileInput.dataset.target);
    target.value = '';
    target.cut = target.guessed = false;
    const token = Symbol();
    target.pending = token;
    try {
      if (file.size > 20 * 1024 ** 2) throw Error('اختر ملفًا أصغر من 20 ميغابايت.');
      let value;
      if (tool === 'invoice') {
        const canvas = await imageFrom(file);
        const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
        value = jsQR(pixels.data, pixels.width, pixels.height)?.data;
        if (!value) throw Error('تعذّرت قراءة الرمز. قصّ الصورة حوله أو الصق محتواه.');
      } else {
        const bytes = await file.arrayBuffer();
        if (target.pending !== token) return;
        value = tool === 'document' ? wordText(bytes) : workbookRows(file, bytes, target);
      }
      if (target.pending === token) {
        reset();
        target.value = value;
      }
    } catch (error) {
      if (target.pending === token) {
        fileInput.value = '';
        errorMessage(error);
      }
    }
  });
}
async function rowsFor(text, version) {
  const lines = text.split(/\r?\n/).filter(s => s.trim());
  if (tool === 'merge') return numericColumns(mergeTables(parseTable(text), parseTable(get('other').value)));
  if (tool === 'lists') return listCounts(text, get('other').value);
  if (tool === 'emails') return emailList(text);
  if (tool === 'count') return textStats(text);
  if (tool === 'digits') {
    const result = numberStyle(text, get('kind').value);
    download = { name: 'numbers.txt', blob: new Blob([result], { type: 'text/plain;charset=utf-8' }) };
    return [['النص بعد التحويل'], [result]];
  }
  if (tool === 'check') {
    const rows = lines.map(line => line.split('\t'));
    const column = Number(get('column').value) - 1;
    if (!rows.some(row => row[column] !== undefined)) throw Error('اختر رقم عمود موجود في الجدول.');
    // صف العناوين ليس قيمة. يبقى رقم كل صف كما هو في الملف.
    const first = headerRow(rows.map(row => row[column] || '')) ? 1 : 0;
    if (first) notice = 'الصف الأول عناوين، فلم يُفحص.';
    return [['الصف', 'القيمة', 'نتيجة الفحص'], ...rows.slice(first).map((row, i) =>
      [i + 1 + first, row[column] || '', check(row[column] || '', get('kind').value)])];
  }
  if (tool === 'restore') {
    const rows = parseTable(text);
    if (rows.length < 2 || rows[0].length < 2) throw Error('الصق جدولًا فيه عناوين وصف بيانات وعمودان على الأقل.');
    return rows.map((row, i) => row.map(cell => {
      const n = digits(cell);
      return i && /^-?(0|[1-9]\d*)(\.\d+)?$/.test(n) && n.length < 15 ? Number(n) : cell;
    }));
  }
  if (tool === 'names') return [['الأصل', 'الاسم', 'الأسماء الوسطى', 'العائلة'], ...lines.map(splitName)];
  if (tool === 'compare') return compare(parseTable(text), parseTable(get('other').value));
  if (tool === 'dates') {
    const result = convertDates(text, get('kind').value === 'h');
    notice = result.notice;
    return result.rows;
  }
  if (tool === 'invoice') return invoice(text);
  if (tool === 'document') {
    const terms = get('terms').value;
    const { text: clean, total, left } = redact(text, terms);
    const blob = await cleanDocument(clean);
    if (version === revision) {
      download = { name: 'clean.docx', blob };
      title = total ? 'عدد المواضع المخفية: ' + total : 'لم تتعرّف الأداة على بيانات لإخفائها. راجع النص بنفسك.';
      if (left.length) warnings.push('بقي ظاهرًا، راجعه قبل الإرسال: ' + left.slice(0, 5).map(x => '\u2066' + x + '\u2069').join('، ') + (left.length > 5 ? '…' : '') + '. لإخفائه، اكتبه في خانة «عبارات إضافية لإخفائها»، ثم اضغط «نظّف النص» من جديد.');
      if (!terms.trim()) warnings.push('لم تكتب أسماء، فأي اسم في النص سيبقى ظاهرًا. اكتب الأسماء في خانة «عبارات إضافية لإخفائها»، ثم اضغط «نظّف النص» من جديد.');
    }
    return [['النص المنقّح'], [clean]];
  }
  const task = get('kind').value;
  const prompt = [task, 'المطلوب', text, 'طريقة تقديم النتيجة', get('format').value,
    'استخدم المعلومات المرفقة فقط. وضّح أي معلومة ناقصة واسأل عنها قبل الافتراض.'].join('\n');
  download = { name: 'prompt.txt', blob: new Blob([prompt], { type: 'text/plain;charset=utf-8' }) };
  return [['الأمر الجاهز للنسخ'], [prompt]];
}
const EXTENSION = /\.([^./\\]+)$/;
const baseName = name => name.replace(EXTENSION, '') || name;
async function binaryResult() {
  const files = Array.from(get('files').files);
  if (!files.length) throw Error('اختر ملفًا أولًا.');
  if (files.reduce((sum, f) => sum + f.size, 0) > 150 * 1024 ** 2) throw Error('حد الملفات 150 ميغابايت.');
  if (tool === 'metadata') {
    const canvas = await imageFrom(files[0]);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw Error('تعذّر إنشاء الصورة.');
    return { name: 'clean.png', blob, rows: [['الصيغة', 'العرض', 'الارتفاع'], ['PNG', canvas.width, canvas.height]] };
  }
  const prefix = get('prefix').value.trim().replace(/[\\/:*?"<>|\x00-\x1f]/g, '_');
  if (!prefix) throw Error('اكتب بداية الاسم.');
  const entries = files.map((blob, i) => ({
    name: prefix + '-' + String(i + 1).padStart(3, '0') + (blob.name.match(EXTENSION)?.[0] || ''), blob
  }));
  return { name: 'files.zip', blob: await makeZip(entries),
    // الصيغة في عمود مستقل، لأن «ملف-001.txt» يظهر في السطر العربي وكأنه مقلوب.
    rows: [['الاسم الحالي', 'الاسم الجديد', 'الصيغة'], ...entries.map(e => [baseName(e.blob.name), baseName(e.name), e.name.match(EXTENSION)?.[1].toUpperCase() || 'دون صيغة'])] };
}
form.addEventListener('submit', async event => {
  event.preventDefault();
  reset();
  const version = revision;
  try {
    if (get('files')) {
      const result = await binaryResult();
      if (version !== revision) return;
      download = result;
      show(result.rows);
    } else {
      // أول خانة فارغة بالترتيب، حتى ينتقل المؤشر إلى القائمة الأولى قبل الثانية.
      const empty = inputs.find(input => input.id !== 'terms' && !input.value.trim());
      if (empty) {
        empty.focus({ preventScroll: true });
        throw Error((inputs.length > 1 && empty.id === 'other' ? 'الخانة الثانية فارغة.' : 'الخانة فارغة.') + ' الصق بياناتك أو اضغط «جرّب بمثال».');
      }
      const rows = await rowsFor(inputs[0].value, version);
      if (version !== revision) return;
      // الترميز القديم تخمين، فنطلب من الزائر أن يتأكد بعينه.
      notice = [notice, inputs.some(input => input.cut) && cutNumbersNotice, inputs.some(input => input.guessed) && 'ملف CSV بترميز قديم. تأكد أن العربية تظهر سليمة.'].filter(Boolean).join(' ');
      show(rows);
    }
  } catch (error) {
    if (version === revision) errorMessage(error);
  }
});
// مثال الخانة يتبع اتجاه التحويل.
function dateExample() {
  const dates = get('kind').value === 'h' ? ['1447-07-12', '1447-12-29'] : ['2026-01-01', '2026-06-15'];
  inputs[0].placeholder = dates[0];
  inputs[0].dataset.example = dates.join('\n');
}
if (tool === 'dates') {
  get('kind').addEventListener('change', dateExample);
  dateExample();
}
get('example').onclick = async () => {
  reset();
  const direction = tool === 'dates' && get('kind').value;
  form.reset();
  if (direction) {
    get('kind').value = direction;
    dateExample();
  }
  inputs.forEach(input => { input.value = input.dataset.example || ''; });
  if (get('files')) {
    const transfer = new DataTransfer();
    if (tool === 'metadata') {
      const canvas = document.createElement('canvas');
      const logo = document.querySelector('.xba-logo img');
      canvas.width = canvas.height = 128;
      canvas.getContext('2d').drawImage(logo, 0, 0, 128, 128);
      transfer.items.add(new File([await new Promise(done => canvas.toBlob(done))], 'logo.png', {type:'image/png'}));
    } else {
      for (const name of ['أحمد','سارة']) transfer.items.add(new File([name], name + '.txt'));
    }
    get('files').files = transfer.files;
  }
  // requestSubmit غير متاح قبل iOS 16
  form.querySelector('button:not([type])').click();
};
get('clear').onclick = () => { form.reset(); reset(); if (tool === 'dates') dateExample(); };
if (copy) copy.onclick = async () => {
  try {
    await navigator.clipboard.writeText(output[1][0]);
    copy.textContent = 'تم النسخ';
  } catch {
    getSelection().selectAllChildren(get('table').rows[1].cells[0]);
    copy.textContent = 'انسخ النص المحدّد';
  }
};
get('save').onclick = async () => {
  if (download) {
    const link = document.createElement('a');
    link.download = download.name;
    link.href = URL.createObjectURL(download.blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 15000);
  } else {
    const version = revision;
    const save = get('save');
    save.disabled = true;
    const label = save.textContent;
    try {
      checkExcelOutput(output);
      if (!window.XLSX) {
        save.textContent = 'جارٍ تجهيز Excel…';
        await loadScript('/rattib/xlsx.full.min.js');
        if (version !== revision) return;
      }
      const book = XLSX.utils.book_new();
      book.Workbook = { Views: [{ RTL: true }] };
      const sheet = XLSX.utils.aoa_to_sheet(output);
      sheet['!cols'] = output[0].map(() => ({ wch: 26 }));
      XLSX.utils.book_append_sheet(book, sheet, 'النتيجة');
      XLSX.writeFile(book, tool + '.xlsx');
    } catch(error) {
      if (version === revision) errorMessage(error);
    } finally {
      save.disabled = false;
      save.textContent = label;
    }
  }
};
