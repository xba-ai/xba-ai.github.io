// اختيار الأسماء باللمس: يلمس المستخدم كلمة فتُخفى أينما وردت، وما يكتشفه المحرك اقتراح يراجعه.
import {detect,tokensIn,keyOf,light,latinDigits,isName,isPlain,matches} from './engine.mjs'

// اسم الحساب كلمة واحدة: «@noura_77»
const WORD=/@[A-Za-z0-9_](?:[A-Za-z0-9_.]*[A-Za-z0-9_])?|(?:[\p{L}\p{M}\p{N}]*\p{N}[.,٫٬\/:\-](?=\p{N}))*[\p{L}\p{M}\p{N}]+/gu
const MARK=/[\u064B-\u065F\u0670\u0640\u200B-\u200F]/
// «علي» اسم، و«على» حرف جر. أما «هدى» و«هدي» فواحد
const norm=raw=>{const n=light(latinDigits(raw)).toLowerCase();return n==='على'?n:n.replace(/ى$/,'ي')}
const LINK=/^(?:بن|ابن|بنت|bin|bint|al|el)$/
const GAP=/^[ \t\u00A0\u200B-\u200F]{1,3}$/
const JOIN=/^(?:[ \t\u00A0\u200B-\u200F]{1,3}|-|[ \t\u00A0](?:بن|ابن|بنت|آل|bin|bint|al|el)[ \t\u00A0\-])$/i
// كلمة كاملة بذاتها: «وليد» و«كمال» لا تبدآن بحرف عطف أو جر
const whole=n=>isName(n)||isPlain(n)

export function wordsOf(text){return matches(WORD,text,(m,before)=>m[0][0]==='@'&&/[\w.%+\-]$/.test(before)).map(m=>({s:m.index,e:m.index+m[0].length,raw:m[0],n:norm(m[0]),num:m[0][0]!=='@'&&/\p{N}/u.test(m[0])}))}

// صور الكلمة: «ومشعل» و«لمشعل» و«للعتيبي» و«محمدًا»، مع عدد الحروف الملتصقة قبلها
function forms(w){
 const out=[[w.n,0]]
 if(w.num||!/^[\u0621-\u064A]/.test(w.n))return out
 if(/\u064B/.test(w.raw)&&/ا$/.test(w.n))out.push([w.n.slice(0,-1),0])
 if(whole(w.n))return out
 const lam=w.n.match(/^([وف]?ل)ل(.{3,})$/)
 if(lam)out.push(['ال'+lam[2],lam[1].length])
 for(const cut of[1,2])if(w.n.length-cut>1&&/^(?:[وفبلك]|[وف][بلك])$/.test(w.n.slice(0,cut)))out.push([w.n.slice(cut),cut])
 return out
}
// موضع بداية الاسم بعد الحروف الملتصقة والتطويل
function skip(w,count){
 let i=0
 for(let left=count;left>0&&i<w.raw.length;i++)if(!MARK.test(w.raw[i]))left--
 while(count&&i<w.raw.length&&MARK.test(w.raw[i]))i++
 return w.s+i
}

export function createSelection(text){
 const found=detect(text),tokens=tokensIn(text),words=wordsOf(text).filter(w=>!tokens.some(t=>t.s<w.e&&w.s<t.e))
 const near=i=>i>=0&&i+1<words.length&&GAP.test(text.slice(words[i].e,words[i+1].s))
 let picks=[],shown=new Set(),past=[],cache=null

 function match(pick,i){
  const w=words[i],first=(w.forms??=forms(w)).find(f=>f[0]===pick.seq[0])
  if(!first)return null
  for(let k=1;k<pick.seq.length;k++)if(!near(i+k-1)||words[i+k].n!==pick.seq[k])return null
  // «Al-Yazidi» اسم واحد
  const al=/^[a-z]/.test(w.n)&&text.slice(Math.max(0,w.s-4),w.s).match(/(?:^|[^\p{L}])((?:al|el)[- ])$/iu)
  return{s:al?w.s-al[1].length:skip(w,first[1]),e:words[i+pick.seq.length-1].e,picks:[pick],keys:[]}
 }
 function items(){
  if(cache)return cache
  const fixed=found.filter(f=>f.type!=='name'&&!shown.has(f.key)).map(f=>({...f,picks:[],keys:[f.key]}))
  const names=found.filter(f=>f.type==='name'&&!shown.has(f.key)).map(f=>({s:f.s,e:f.e,picks:[],keys:[f.key]}))
  const busy=new Uint8Array(text.length);for(const f of fixed)busy.fill(1,f.s,f.e)
  for(const pick of picks)for(let i=0;i<words.length;i++){
   const hit=match(pick,i)
   if(!hit||busy.subarray(hit.s,hit.e).some(Boolean))continue
   if(pick.num){busy.fill(1,hit.s,hit.e);fixed.push({...hit,type:'ref'})}
   else names.push(hit)
  }
  names.sort((a,b)=>a.s-b.s||b.e-a.e)
  const merged=[]
  for(const n of names){
   const p=merged.at(-1)
   // الكلمات المتجاورة اسم واحد: «فارس» ثم «العمودي»
   if(p&&(n.s<p.e||(p.picks.length||n.picks.length)&&JOIN.test(text.slice(p.e,n.s)))){p.e=Math.max(p.e,n.e);p.picks=[...new Set([...p.picks,...n.picks])];p.keys=[...new Set([...p.keys,...n.keys])]}
   else merged.push({...n,type:'name'})
  }
  return cache=[...fixed,...merged].sort((a,b)=>a.s-b.s).map(i=>{const value=text.slice(i.s,i.e);return{...i,value,key:keyOf(i.type,value)}})
 }
 // الكلمة وما يلزمها: «عبد» مع «الله»، و«أبو» مع ما بعدها، والكلمة العادية مع الاسم المجاور
 function phrase(i){
  const w=words[i]
  if(w.num)return[w.n]
  let root=w.n
  for(const[n]of forms(w).slice(1))if(isName(n)||!isPlain(n)&&words.some(x=>x.n===n)){root=n;break}
  const n=k=>words[k].n
  if(/^(?:عبد|ابو|ابا)$/.test(root)&&near(i)&&(root!=='عبد'||/^(?:ال|رب)/.test(n(i+1))))return[root,n(i+1)]
  if(near(i-1)&&(/^[وفبلك]?عبد$/.test(n(i-1))&&/^(?:ال|رب)/.test(root)||/^[وفبلك]?ابو$/.test(n(i-1))))return[n(i-1).replace(/^[وفبلك](?=عبد$|ابو$)/,''),root]
  if(isName(root)||!isPlain(root)&&!LINK.test(root)&&root.length>2)return[root]
  const hidden=items().filter(x=>x.type==='name'),inside=k=>hidden.some(x=>x.s<words[k].e&&words[k].s<x.e)
  let a=i,b=i
  while(near(a-1)&&inside(a-1))a--
  while(near(b)&&inside(b+1))b++
  if(a===b)return LINK.test(root)&&near(i)?[root,n(i+1)]:[root]
  const seq=words.slice(a,b+1).map(x=>x.n)
  if(a===i)seq[0]=root
  else{const first=hidden.find(x=>x.s<words[a].e&&words[a].s<x.e);if(first.s>words[a].s)seq[0]=norm(text.slice(first.s,words[a].e))}
  return seq
 }
 const save=()=>past.push({picks:[...picks],shown:new Set(shown)})
 return{
  items,
  // يبدل حالة الكلمة أو العنصر عند هذا الموضع في النص
  toggle(at){
   const item=items().find(x=>x.s<=at&&at<x.e)
   if(item){
    save();picks=picks.filter(p=>!item.picks.includes(p));for(const k of item.keys)shown.add(k)
    const before=items();cache=null
    const after=new Set(items().map(x=>x.s+':'+x.e))
    return{hidden:false,value:item.value,count:before.filter(x=>!after.has(x.s+':'+x.e)).length}
   }
   const i=words.findIndex(w=>w.s<=at&&at<w.e)
   if(i<0)return null
   const seq=phrase(i),pick={seq,num:words[i].num}
   save();picks=[...picks,pick];cache=null
   const hit=items().find(x=>x.s<words[i].e&&words[i].s<x.e)
   if(!hit){const back=past.pop();picks=back.picks;shown=back.shown;cache=null;return null}
   return{hidden:true,value:hit.value,count:items().filter(x=>x.picks.includes(pick)).length}
  },
  undo(){const back=past.pop();if(!back)return false;picks=back.picks;shown=back.shown;cache=null;return true},
  get canUndo(){return past.length>0}
 }
}
