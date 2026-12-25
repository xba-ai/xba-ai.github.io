import {createTable,pieces,safeText,restore,leftovers,usage} from './engine.mjs'
import {createSelection} from './select.mjs'

const $=id=>document.getElementById(id)
const EXAMPLE='السلام عليكم، أنا عبدالمحسن الحقباني، وعندي موعد مع د. رائد يوم الأحد. ابنتي ريناد مريضة وأحتاج إلى تغيير الموعد. جوالي 0551234567 ورقم هويتي 1045678912. اكتب لي رسالة اعتذار مهذبة.'
let text='',choice=null,table=createTable(),mode='mine',copied=false,sent=null

function show(section,on){$(section).hidden=!on}
// تمييز العدد: 3 مواضع، 12 موضعًا، 100 موضع
const counted=(n,few,many,one)=>n+' '+(n%100>2&&n%100<11?few:n%100>10?many:one)
function plural(n){return n===0?'لم نخفِ شيئًا بعد':n===1?'أُخفي عنصر واحد':n===2?'أُخفي عنصران':(n<11?'أُخفيت ':'أُخفي ')+counted(n,'عناصر','عنصرًا','عنصر')}
function places(n){return n<2?'':n===2?' في موضعين':' في '+counted(n,'مواضع','موضعًا','موضع')}
// قبل النسخ نرقّم الرموز من جديد. بعده تبقى الأرقام التي نُسخت كما هي
function parts(){if(!copied)table=createTable();return pieces(text,choice.items(),()=>true,table)}

function button(value,at,hidden){
 const b=document.createElement('span')
 b.className=hidden?'ask-hit':'ask-word';b.textContent=value;b.dataset.at=at
 b.setAttribute('role','button');b.setAttribute('aria-pressed',String(hidden));b.tabIndex=-1
 return b
}
function draw(focusAt=-1){
 const list=parts(),paper=$('paper'),nodes=[];let at=0,hidden=0
 list.forEach((p,i)=>{
  const start=at;at+=p.text.length
  if(p.hidden)hidden++
  if(mode==='safe'){
   if(p.hidden){const b=document.createElement('bdi');b.className='ask-token';b.textContent=p.token;nodes.push(b)}
   else nodes.push(p.text)
   return
  }
  if(p.hidden){nodes.push(button(p.text,start,true));return}
  // كل كلمة قابلة للضغط، إلا حرفًا ملتصقًا باسم مخفي مثل «و» و«لـ»
  const bits=p.text.split(/([\p{L}\p{M}\p{N}]+)/u);let s=start
  bits.forEach((bit,k)=>{
   if(k%2&&!(k===bits.length-2&&!bits[k+1]&&list[i+1]))nodes.push(button(bit,s,false))
   else if(bit)nodes.push(bit)
   s+=bit.length
  })
 })
 paper.replaceChildren(...nodes)
 const left=leftovers(text,choice.items())
 $('left').hidden=!left.length
 $('left').textContent=left.length?'بقي ظاهرًا: '+left.slice(0,4).map(x=>'\u2066'+x+'\u2069').join('، ')+(left.length>4?'…':'')+'. اضغط عليه لإخفائه.':''
 $('count').textContent=plural(hidden);$('copy').disabled=!hidden
 $('undo').hidden=!choice.canUndo;$('tip').hidden=mode==='safe'
 $('view-mine').setAttribute('aria-pressed',String(mode==='mine'))
 $('view-safe').setAttribute('aria-pressed',String(mode==='safe'))
 // وقفة واحدة لزر Tab داخل النص، والأسهم تنقل بين الكلمات
 const all=[...paper.querySelectorAll('[data-at]')],target=focusAt<0?null:all.findLast(b=>+b.dataset.at<=focusAt)
 if(target||all[0])(target||all[0]).tabIndex=0
 if(target)target.focus({preventScroll:true})
}
function toggle(at){
 const done=choice.toggle(at);if(!done)return
 $('copy-note').textContent=''
 $('did').textContent=(done.hidden?'أخفينا «':'أظهرنا «')+done.value+'»'+places(done.count)+'.'
 draw(at)
}

async function copy(value,note,done){
 let ok=false
 try{await navigator.clipboard.writeText(value);ok=true}
 catch{
  const box=document.createElement('textarea');box.value=value;box.readOnly=true;box.className='xba-field';document.body.append(box);box.select()
  try{ok=document.execCommand('copy')}catch{}
  box.remove()
 }
 $(note).textContent=ok?done:'تعذر النسخ. افتح «النص الآمن» وانسخه يدويًا.'
 return ok
}

$('hide').addEventListener('click',()=>{
 const value=$('source').value
 if(!value.trim()){$('write-note').textContent='الصق نصًا أولًا.';$('source').focus();return}
 $('write-note').textContent=''
 // العودة بالنص نفسه تحفظ ما اختاره المستخدم
 if(value!==text||!choice){
  text=value;choice=createSelection(text)
  $('reply').value='';$('answer').replaceChildren();$('back-note').textContent='';show('result',false)
 }
 mode='mine';$('did').textContent=$('copy-note').textContent=''
 show('write',false);show('review',true);show('back',copied);draw()
 scrollTo(0,0);$('count').focus({preventScroll:true})
})
$('example').addEventListener('click',()=>{$('source').value=EXAMPLE;$('hide').click()})
$('edit').addEventListener('click',()=>{show('review',false);show('back',false);show('write',true);$('source').focus()})
$('view-mine').addEventListener('click',()=>{mode='mine';draw()})
$('view-safe').addEventListener('click',()=>{mode='safe';draw()})
$('undo').addEventListener('click',()=>{choice.undo();$('did').textContent=$('copy-note').textContent='';mode='mine';draw();if($('undo').hidden)$('count').focus({preventScroll:true})})
$('paper').addEventListener('click',event=>{
 const word=event.target.closest('[data-at]')
 if(word&&!String(getSelection()).trim())toggle(+word.dataset.at)
})
$('paper').addEventListener('keydown',event=>{
 const word=event.target.closest('[data-at]');if(!word)return
 if(event.key==='Enter'||event.key===' '){event.preventDefault();toggle(+word.dataset.at);return}
 const rtl=getComputedStyle($('paper')).direction==='rtl',all=[...$('paper').querySelectorAll('[data-at]')],i=all.indexOf(word)
 const next=event.key==='Home'?all[0]:event.key==='End'?all.at(-1):event.key==='ArrowLeft'?all[i+(rtl?1:-1)]:event.key==='ArrowRight'?all[i+(rtl?-1:1)]:null
 if(!next)return
 event.preventDefault();word.tabIndex=-1;next.tabIndex=0;next.focus()
})
$('copy').addEventListener('click',async()=>{
 const list=parts(),safe=safeText(list)
 if(await copy(safe,'copy-note','نُسخ. الصقه في ChatGPT أو غيره، ثم عد بالرد.')){copied=true;sent=usage(text,list);show('back',true)}
})
$('restore').addEventListener('click',()=>{
 const reply=$('reply').value
 if(!reply.trim()){show('result',false);$('back-note').textContent='الصق الرد أولًا.';$('reply').focus();return}
 const done=restore(reply,table,sent)
 $('answer').textContent=done.text;show('result',true)
 $('back-note').textContent=done.count===0?'لا توجد رموز مثل [اسم 1] في هذا الرد.':done.unknown?'بقيت رموز لا نعرفها. راجع الرد.':done.older?'في الرد رموز من نص نسخته قبل هذا. راجع الرد.':''
 $('answer').focus({preventScroll:true})
})
$('copy-answer').addEventListener('click',()=>copy($('answer').textContent,'back-note','نُسخ الرد.'))
$('fresh').addEventListener('click',()=>{
 text='';choice=null;table=createTable();copied=false;sent=null
 for(const id of['source','reply'])$(id).value=''
 for(const id of['paper','answer'])$(id).replaceChildren()
 for(const id of['copy-note','back-note','write-note','did'])$(id).textContent=''
 show('result',false);show('review',false);show('back',false);show('write',true);$('source').focus()
})
