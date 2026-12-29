import '../show-error.mjs';
import {pageGroups} from '../media/core.mjs';
import {getDocument,GlobalWorkerOptions} from '/redact-pdf/vendor/pdfjs/pdf.min.mjs';
const base='/redact-pdf/vendor/pdfjs/';
GlobalWorkerOptions.workerSrc=base+'pdf.worker.min.mjs';
const $=id=>document.getElementById(id);
const ocr=document.body.dataset.tool==='ocr-pdf';
let pdf, loadingTask, source, url, drag, pages=[], history=[];
function invalidate(){
  if(url) URL.revokeObjectURL(url);
  $('save').hidden=true;
  $('error').textContent='';
}
function save(blob,name){
  invalidate();
  url=URL.createObjectURL(blob);
  $('save').href=url;
  $('save').download=name;
  $('save').hidden=false;
}
async function busy(fn){
  $('controls').disabled=true;
  invalidate();
  try { await fn(); }
  catch(e){
    $('info').textContent='';
    $('error').textContent=/[ء-ي]/.test(e.message)?e.message:'تعذّرت المعالجة. تحقق من الملف وأنه غير محمي، ثم حاول مرة أخرى.';
  } finally { $('controls').disabled=false; }
}
async function preview(index,size){
  const page=await pdf.getPage(index+1);
  const {width,height}=page.getViewport({scale:1});
  const viewport=page.getViewport({scale:size/Math.max(width,height)});
  const canvas=document.createElement('canvas');
  canvas.width=Math.ceil(viewport.width);
  canvas.height=Math.ceil(viewport.height);
  await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
  page.cleanup();
  return canvas;
}
function move(from,to){
  if(from===to || from<0 || to<0 || to>=pages.length)return;
  history.push(pages.slice());
  pages.splice(to,0,pages.splice(from,1)[0]);
  draw();
}
function draw(){
  invalidate();
  $('undo').disabled=!history.length;
  $('pages').replaceChildren(...pages.map((item,i)=>{
    const box=document.createElement('article');
    box.draggable=true;
    box.ondragstart=()=>drag=i;
    box.ondragend=()=>drag=undefined;
    box.ondragover=e=>e.preventDefault();
    box.ondrop=e=>{e.preventDefault();if(Number.isInteger(drag))move(drag,i)};
    item.canvas.style.transform='rotate('+item.angle+'deg)';
    const caption=document.createElement('span');caption.textContent='الصفحة '+(item.index+1);box.append(item.canvas,caption);
    function button(title,fn,disabled=false){
      const b=document.createElement('button');
      b.textContent=title;
      b.type='button';
      b.disabled=disabled;
      b.onclick=fn;
      box.append(b);
    }
    button('تقديم',()=>move(i,i-1),!i);
    button('تأخير',()=>move(i,i+1),i===pages.length-1);
    button('تدوير',()=>{history.push(pages.slice());pages[i]={...item,angle:(item.angle+90)%360};draw()});
    button('احذف',()=>{history.push(pages.slice());pages.splice(i,1);draw()},pages.length===1);
    return box;
  }));
}
async function reset(){
  $('options').hidden=true;
  $('info').textContent='';
  $('pages').replaceChildren();
  pages=[]; history=[]; source=null;
  if(ocr){$('ranges').value='';$('textActions').hidden=true}
  const previous=loadingTask;
  pdf=null;
  loadingTask=null;
  if(previous)await previous.destroy();
}
async function open(bytes){
  if(bytes.byteLength>30*1024**2)throw Error('اختر ملفًا حتى 30 ميغابايت.');
  const task=getDocument({data:bytes.slice(),standardFontDataUrl:base+'standard_fonts/',cMapUrl:base+'cmaps/',iccUrl:base+'iccs/',wasmUrl:base+'wasm/',useWorkerFetch:true,disableFontFace:true,stopAtErrors:true});
  let protectedFile=false;
  task.onPassword=()=>{ protectedFile=true; task.destroy(); };
  try { pdf=await task.promise; loadingTask=task; }
  catch(error) {
    if(!task.destroyed)await task.destroy().catch(()=>{});
    if(protectedFile) throw Error('اختر ملفًا غير محمي بكلمة مرور.');
    throw error;
  }
  if(pdf.numPages>30)throw Error('قسّم الملف إلى أجزاء من 30 صفحة أو أقل.');
  if(!ocr){
    source=await PDFLib.PDFDocument.load(bytes);
    for(let index=0;index<pdf.numPages;index++)pages.push({index,angle:0,canvas:await preview(index,300)});
    draw();
  }
  $('options').hidden=false;
  $('info').textContent='عدد الصفحات '+pdf.numPages;
}
$('clear').onclick=()=>busy(async()=>{$('file').value='';await reset()});
$('file').onchange=()=>busy(async()=>{
  const file=$('file').files[0];
  await reset();
  if(file){
    if(file.size>30*1024**2)throw Error('اختر ملفًا حتى 30 ميغابايت.');
    await open(new Uint8Array(await file.arrayBuffer()));
  }
});
$('example').onclick=()=>busy(async()=>{
  await reset();
  $('file').value='';
  const doc=await PDFLib.PDFDocument.create();
  for(let i=1;i<=3;i++){
    const c=document.createElement('canvas');c.width=900;c.height=600;
    const ctx=c.getContext('2d');
    ctx.fillStyle='white';ctx.fillRect(0,0,900,600);
    ctx.fillStyle='#182e45';ctx.font='64px Arial';ctx.textAlign='center';
    ctx.fillText('أدوات عربية',450,240);ctx.fillText('Sample page '+i,450,360);
    doc.addPage([900,600]).drawImage(await doc.embedPng(c.toDataURL()));
  }
  await open(await doc.save());
});
if(!ocr){
  $('undo').onclick=()=>{pages=history.pop();draw()};
  $('run').onclick=()=>busy(async()=>{
    const doc=await PDFLib.PDFDocument.create();
    const copied=await doc.copyPages(source,pages.map(p=>p.index));
    copied.forEach((page,i)=>{
      page.setRotation(PDFLib.degrees(page.getRotation().angle+pages[i].angle));
      doc.addPage(page);
    });
    save(new Blob([await doc.save()],{type:'application/pdf'}),'ordered.pdf');
  });
}else{
  function clearText(){
    invalidate();
    $('pages').replaceChildren();
    $('textActions').hidden=true;
  }
  $('ranges').oninput=clearText;
  $('lang').onchange=clearText;
  const text=()=>Array.from($('pages').querySelectorAll('textarea'),t=>t.value).join('\n\n');
  $('copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(text());$('info').textContent='تم النسخ'}
    catch{$('error').textContent='انسخ النص من مربعات المراجعة.'}
  };
  $('txt').onclick=()=>save(new Blob([text()],{type:'text/plain'}),'pages.txt');
  $('run').onclick=()=>busy(async()=>{
    clearText();
    const selected=pageGroups($('ranges').value,pdf.numPages).flat();
    $('info').textContent='جارٍ تجهيز محرّك القراءة…';
    const root=location.origin+'/clean/';
    const worker=await Tesseract.createWorker($('lang').value.split('+'),1,{workerBlobURL:false,workerPath:root+'worker.min.js',corePath:root,langPath:root});
    try{
      for(const index of selected){
        $('info').textContent='قراءة الصفحة '+(index+1);
        const c=await preview(index,1800);
        const result=await worker.recognize(c);
        const box=document.createElement('article'), area=document.createElement('textarea');
        area.value=result.data.text;area.dir='auto';area.rows=9;area.oninput=invalidate;
        area.setAttribute('aria-label','نص الصفحة '+(index+1));
        const caption=document.createElement('span');caption.textContent='صفحة '+(index+1);box.append(caption,c,area);$('pages').append(box);
      }
      $('info').textContent='راجع النص وصحّحه قبل النسخ.';
      $('textActions').hidden=false;
    }finally{await worker.terminate()}
  });
}
