import { makeZip } from '../../screen-guide/zip.mjs';

// Build a fresh text-only document so source annotations and properties stay out.
export function cleanDocument(text) {
  const paragraphs = text.split(/\r?\n/).map(line => {
    const safe = line.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')
      .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    return '<w:p><w:pPr><w:bidi/></w:pPr><w:r><w:t xml:space="preserve">' + safe + '</w:t></w:r></w:p>';
  });
  const parts = {
    '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    '_rels/.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    'word/document.xml': '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
      '<w:body>' + paragraphs.join('') + '</w:body></w:document>'
  };
  return makeZip(Object.entries(parts).map(([name, xml]) => ({name, blob: new Blob([xml])})));
}

// Read only body paragraphs, ignoring removed revisions and hidden runs.
// Restrict matches to the Word namespace (drawings can also contain p/t nodes).
export function visibleWordText(xml,styles){
 const ns=xml.documentElement.namespaceURI
 if(!ns||xml.documentElement.localName!=='document'||xml.querySelector('parsererror')||
    (styles&&(styles.querySelector('parsererror')||styles.documentElement.namespaceURI!==ns))){
  throw Error('تعذّرت قراءة محتويات المستند أو أنماطه.')
 }
 const attr=(el,key)=>el?.getAttributeNS(ns,key)
 const child=(el,key)=>el&&Array.from(el.children).find(x=>x.namespaceURI===ns&&x.localName===key)
 const nodes=(el,key)=>Array.from(el?.getElementsByTagNameNS(ns,key)||[])
 const hidden=props=>['vanish','webHidden','specVanish'].some(key=>{
  const el=child(props,key)
  return el&&!['0','false','off'].includes(attr(el,'val'))
 })
 const byId=new Map()
 const defaults=new Map()
 for(const style of nodes(styles,'style')){
  const id=attr(style,'styleId')
  byId.set(id,style)
  if(['1','true','on'].includes(attr(style,'default')))defaults.set(attr(style,'type'),id)
 }
 const baseHidden=hidden(child(child(child(styles?.documentElement,'docDefaults'),'rPrDefault'),'rPr'))
 function hiddenStyle(id){
  const seen=new Set()
  while(id&&byId.has(id)){
   if(seen.has(id))return true
   seen.add(id)
   const style=byId.get(id)
   if(hidden(child(style,'rPr')))return true
   id=attr(child(style,'basedOn'),'val')
  }
  return false
 }
 const body=child(xml.documentElement,'body')
 if(!body)throw Error('لا يوجد متن قابل للقراءة.')
 for(const name of ['del','moveFrom','drawing','pict','object','txbxContent','instrText']){
  for(const el of nodes(body,name))el.remove()
 }
 const result=[]
 for(const p of nodes(body,'p')){
  const props=child(p,'pPr')
  if(baseHidden||hiddenStyle(attr(child(props,'pStyle'),'val')||defaults.get('paragraph')))continue
  const parts=[]
  for(const run of nodes(p,'r')){
   const rp=child(run,'rPr')
   if(hidden(rp)||hiddenStyle(attr(child(rp,'rStyle'),'val')||defaults.get('character')))continue
   for(const el of run.children){
    if(el.namespaceURI!==ns)continue
    if(el.localName==='t')parts.push(el.textContent)
    if(['br','cr','tab'].includes(el.localName))parts.push(' ')
   }
  }
  if(parts.length)result.push(parts.join(''))
 }
 const text=result.join('\n')
 if(!text.trim())throw Error('لم نجد نصًا ظاهرًا في متن المستند.')
 return text
}

export function redactText(text,terms){
 const normalize=value=>value.normalize('NFC').replace(/[\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,'')
 let clean=normalize(text).replace(/(?<=\p{N})[\u200c\u200d]+(?=\p{N})/gu,'')
   .replace(/(?<![\p{L}\p{M}\p{N}.+_-])[\p{L}\p{M}\p{N}.+_-]+@[\p{L}\p{M}\p{N}.-]+\.[\p{L}\p{M}]+/gu,'[بريد]')
   .replace(/SA(?:[ \t\u00a0-]*[0-9٠-٩۰-۹]){22}/gi,'[آيبان]')
   .replace(/(?<![\d٠-٩۰-۹])(?:(?:\+|[0٠۰]{2})?[9٩۹][6٦۶]{2}[\/_,]?[0٠۰]?|[0٠۰])[5٥۵](?:[\/_,]?[\d٠-٩۰-۹]){8}(?![\d٠-٩۰-۹])|(?<![\d٠-٩۰-۹])[\d٠-٩۰-۹]{4}(?:[\/_][\d٠-٩۰-۹]{4}){3}(?![\d٠-٩۰-۹])/g,'[رقم]')
   .replace(/\+?[\d٠-٩۰-۹](?:[ .\t\u00a0\u202f()‐‑–-]*[\d٠-٩۰-۹]){8,}/g,'[رقم]')
 const names=normalize(terms).split('\n').map(s=>s.trim()).filter(Boolean).sort((a,b)=>b.length-a.length)
 for(const name of names)clean=clean.replaceAll(name,'[مخفي]')
 return clean
}
