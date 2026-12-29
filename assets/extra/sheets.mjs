import '../show-error.mjs';
import {firstVisibleIndex,visibleRows,hasCutNumbers,cutNumbersNotice,readExcel,cellCount,checkExcelOutput} from './visible.mjs';
import {csvText} from './csv-text.mjs';
import { makeZip } from '/screen-guide/zip.mjs';
const get = id => document.getElementById(id);
const tool = document.body.dataset.tool;
let rows = [];
let file;
let revision = 0;
let url, cleanUrl;
let exclusions='';
function exportVisible(book) {
  const clean = XLSX.utils.book_new();
  let remaining = 250000;
  book.SheetNames.forEach((name,i)=>{
    if (book.Workbook?.Sheets?.[i]?.Hidden) return;
    const sheet = book.Sheets[name];
    if (!sheet['!ref']) return;
    const {s,e} = XLSX.utils.decode_range(sheet['!ref']);
    remaining -= cellCount({s,e});
    if (remaining<0) throw Error('النسخة المنقّحة تدعم حتى 250 ألف خلية.');
    const data = visibleRows(XLSX,sheet,{s,e});
    checkExcelOutput(data);
    if(data.length && data[0].length) XLSX.utils.book_append_sheet(clean,XLSX.utils.aoa_to_sheet(data),'بيانات '+(clean.SheetNames.length+1));
  });
  if(!clean.SheetNames.length) throw Error('لا توجد بيانات ظاهرة.');
  cleanUrl=URL.createObjectURL(new Blob([XLSX.write(clean,{bookType:'xlsx',type:'array'})]));
  get('cleanSave').href=cleanUrl;
  get('cleanSave').hidden=false;
}
function invalidate() {
  revision++;
  if(tool==='inspect'){
    if(cleanUrl) URL.revokeObjectURL(cleanUrl);
    get('cleanSave').hidden=true;
    get('cleanSave').removeAttribute('href');
    get('sanitize').onclick=null;
  }
  if (url) URL.revokeObjectURL(url);
  url = null;
  get('save').hidden = true;
  get('save').removeAttribute('href');
  get('error').textContent = '';
  get('preview').replaceChildren();
  get('info').textContent = '';
}
function fail(error) {
  get('error').textContent = /[ء-ي]/.test(error.message) ? error.message : 'تعذّر فتح الملف. تأكد من سلامته وصيغته.';
}
function preview(data) {
  const table = get('preview');
  table.replaceChildren();
  for (const row of data.slice(0,51)) {
    const tr = table.insertRow();
    for (const value of row.slice(0,30)) tr.insertCell().textContent = value;
  }
  get('info').textContent = 'عدد الصفوف دون العناوين '+(data.length-1)+' · المعاينة لأول 50 صفًا و30 عمودًا كحد أقصى.';
}
function download(blob, name) {
  const link = get('save');
  if (url) URL.revokeObjectURL(url);
  url = URL.createObjectURL(blob);
  link.href = url;
  link.download = name;
  link.hidden = false;
  link.textContent = 'نزّل '+name;
}
function workbook(data) {
  checkExcelOutput(data);
  const book = XLSX.utils.book_new();
  book.Workbook = { Views:[{RTL:true}] };
  XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet(data),'البيانات');
  return new Blob([XLSX.write(book,{bookType:'xlsx',type:'array',compression:true})],
    {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
function inspect(book) {
  const findings = [['الموقع','العنصر','التفاصيل']];
  for (const [key,title] of [['Author','المؤلف'],['LastAuthor','آخر تعديل بواسطة'],['Company','الشركة'],['Manager','المدير'],['Comments','ملاحظات'],['Title','العنوان']]) {
    if (book.Props?.[key]) findings.push(['خصائص الملف',title,String(book.Props[key])]);
  }
  for (const key of Object.keys(book.Custprops || {})) findings.push(['خصائص مخصّصة',key,String(book.Custprops[key])]);
  book.SheetNames.forEach((name,index)=>{
    const sheet = book.Sheets[name];
    if (book.Workbook?.Sheets?.[index]?.Hidden) findings.push([name,'ورقة مخفية','راجع محتواها']);
    for (const key of Object.keys(sheet)) {
      if (sheet[key]?.c?.length) findings.push([name,'تعليق',key]);
    }
    for (const [key,label] of [['!rows','صفوف مخفية'],['!cols','أعمدة مخفية']]) {
      const count = sheet[key]?.filter(item=>item?.hidden).length;
      if (count) findings.push([name,label,String(count)]);
    }
  });
  get('options').hidden=false;
  get('sanitize').onclick=()=>{
    try { if(cleanUrl) URL.revokeObjectURL(cleanUrl); exportVisible(book); }
    catch(error){ fail(error); }
  };
  preview(findings);
  get('info').textContent = 'العناصر المرصودة '+(findings.length-1)+' · يشمل الفحص الخصائص والتعليقات والإخفاء المتاح للمحرّك.';
  if (findings.length > 1) download(workbook(findings),'inspection.xlsx');
}
let csvNote = '';
function csvBook(bytes) {
  const {text,encoding} = csvText(bytes,get('encoding').value);
  // هذا الترميز تخمين، فنطلب من الزائر أن يتأكد بعينه.
  csvNote = encoding==='Windows-1256' && get('encoding').value==='auto' ? 'قُرئ الملف بترميز Windows-1256. تأكد أن العربية تظهر سليمة في المعاينة.' : '';
  const separator = get('separator').value;
  const settings = {type:'string',raw:true,cellFormula:false};
  if (separator !== 'auto') settings.FS = separator === 'tab' ? '\t' : separator;
  return XLSX.read(text,settings);
}
async function loadFile(next) {
  file = next;
  invalidate();
  const version = revision;
  rows = [];
  get('options').hidden = true;
  if (!file) return;
  try {
    if (file.size > 20*1024**2) throw Error('اختر ملفًا حتى 20 ميغابايت.');
    const bytes = await file.arrayBuffer();
    if (version !== revision) return;
    const book = tool === 'csv-ar' ? csvBook(bytes) :
      readExcel(XLSX,bytes);
    if (tool === 'inspect') return inspect(book);
    const index=firstVisibleIndex(book);
    const sheet = book.Sheets[book.SheetNames[index]];
    if (!sheet?.['!ref']) throw Error('الورقة الأولى فارغة.');
    const range = XLSX.utils.decode_range(sheet['!ref']);
    if (cellCount(range)>250000) throw Error('اختر ورقة لا تتجاوز 250 ألف خلية.');
    if(tool==='split-sheet'){
      const countHidden=(items,start,end)=>items?.slice(start,end+1).filter(item=>item?.hidden).length||0;
      const hiddenRows=countHidden(sheet['!rows'],range.s.r,range.e.r);
      const hiddenCols=countHidden(sheet['!cols'],range.s.c,range.e.c);
      const hidden=[[hiddenRows,'الصفوف'],[hiddenCols,'الأعمدة']].filter(([n])=>n).map(([n,name])=>'عدد '+name+' المخفية المستبعدة '+n+'. ').join('');
      exclusions='قُرئت أول ورقة ظاهرة فقط، وهي «'+book.SheetNames[index]+'». '+hidden+(hasCutNumbers(sheet)?cutNumbersNotice+' ':'');
      rows=visibleRows(XLSX,sheet,range,true);
    }else{
      rows=XLSX.utils.sheet_to_json(sheet,{header:1,raw:false,defval:'',blankrows:false});
    }
    if (rows.length < 2) throw Error('نحتاج عناوين وصف بيانات واحد على الأقل.');
    preview(rows);
    if (tool === 'csv-ar') {
      if (csvNote) get('info').textContent += ' '+csvNote;
      return download(workbook(rows),'arabic.xlsx');
    }
    checkExcelOutput(rows);
    get('column').replaceChildren(...rows[0].map((name,i)=>new Option(name || 'عمود '+(i+1),i)));
    get('options').hidden = false;
    summarize();
  } catch(error) { if(version===revision)fail(error); }
}
function summarize() {
  invalidate();
  const column = Number(get('column').value);
  const groups = new Map();
  for (const row of rows.slice(1)) {
    const label = String(row[column]).trim();
    if (!groups.has(label)) groups.set(label,[]);
    groups.get(label).push(row);
  }
  preview([['المجموعة','عدد الصفوف'], ...Array.from(groups,([label,items])=>[label || '(فارغ)',items.length])]);
  get('info').textContent = exclusions+'عدد المجموعات '+groups.size+' · عدد الصفوف '+(rows.length-1)+'. راجع المجموعات قبل التنزيل.';
  return groups;
}
if (tool === 'split-sheet') {
  get('column').onchange = summarize;
  get('run').onclick = async () => {
    const groups = summarize();
    const version = revision;
    try {
      if (groups.size > 250) throw Error('اختر عمودًا فيه حتى 250 مجموعة.');
      const files = [];
      for (const [name,items] of groups) {
        const safe = name.replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').slice(0,70) || 'فارغ';
        files.push({name:(files.length+1)+'-'+safe+'.xlsx',blob:workbook([rows[0],...items])});
      }
      const blob = await makeZip(files);
      if (version === revision) download(blob,'groups.zip');
    } catch(error) { if (version === revision) fail(error); }
  };
}
if (tool === 'csv-ar') {
  get('encoding').onchange = get('separator').onchange = () => loadFile(file);
}
get('file').onchange = event => loadFile(event.target.files[0]);
get('clear').onclick = () => { get('file').value=''; loadFile(null); };
get('example').onclick = () => {
  get('file').value = '';
  if (tool === 'csv-ar') {
    get('encoding').value='auto';
    get('separator').value='auto';
    return loadFile(new File(['الاسم,الرمز,رقم طويل\nنورة,0012,123456789012345678\nسالم,0043,234567890123456789'],'test.csv'));
  }
  const book = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet([['الفرع','الاسم'],['جدة','نورة'],['الرياض','سالم'],['جدة','عمر']]);
  XLSX.utils.book_append_sheet(book,sheet,'الفريق');
  if (tool === 'inspect') {
    book.Props = {Author:'مؤلف تجريبي'};
    sheet.A2.c = [{a:'XBA',t:'تعليق للمراجعة'}];
    XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([['مثال']]),'أرشيف');
    book.Workbook = {Sheets:[{Hidden:0},{Hidden:1}]};
  }
  return loadFile(new File([XLSX.write(book,{type:'array',bookType:'xlsx'})],'sample.xlsx'));
};
