import {entries} from './entries.mjs'
import {catalog} from './catalog.mjs'
import {floorArea,lineCents,hotelCost,questionPairs,hourlyRate,projectCost,check,lines,rows,num,fmt,compute,phone,local} from './logic.mjs'
import {secure,random} from './security.mjs'
import {hasCard,resultCard,drawCard} from '../result-card.mjs'
import {numberField} from '../number-field.mjs'
import '../show-error.mjs'
const $=s=>document.getElementById(s)
const key=document.body.dataset.tool
const {fields}=catalog[key]
const form=$('task'),visual=$('visual'),answer=$('answer')
let version=0,stream,timer,url
const card=document.createElement('div')
card.className='result-card'
card.hidden=true
$('output').prepend(card)
if(hasCard(key))card.after($('copy'))
function make(tag,text,parent=visual){
 const el=document.createElement(tag)
 el.textContent=text
 parent.append(el)
 return el
}
// النص الظاهر فقط. القيمة المحسوبة تبقى كما هي.
const optionNames={Mbps:'ميغابت في الثانية (Mbps)',MBps:'ميغابايت في الثانية (MBps)'}
const inputs=fields.map(({name,type,sample},i)=>{
 const label=make('label',name,$('fields'))
 const select=type.includes('/')
 const input=make(select?'select':type==='m'?'textarea':'input','',label)
 input.id='field'+i
 if(select)for(const item of type.split('/'))input.add(new Option(optionNames[item]||item,item))
 else if(type==='m'){input.rows=4;input.maxLength=100000}
 else{
  input.type=({n:'number',i:'number',o:'text',t:'text'})[type]||type
  if(type==='i'||type==='n'){input.min=type==='i'?1:0;input.step=type==='i'?1:'any';numberField(input)}
  if(type==='file')input.accept='image/*'
  if(input.type==='password')input.autocomplete='new-password'
 }
 if(type==='d')input.type='date'
 input.required=!['o','file'].includes(type)
 if(!['password','file'].includes(type))input.placeholder=sample
 if(type==='d'||type==='datetime-local')input.defaultValue=sampleValue(type,sample)
 if(type==='i')input.defaultValue=sample
 return input
})
function sampleValue(type,s){
 const now=new Date()
 if(type==='d'){now.setDate(now.getDate()+Number(s));return local(now)}
 if(type==='datetime-local')return local(now)+'T12:00'
 return s
}
function configureQr(){
 if(key!=='qr')return
 const [kind,previous,extra]=inputs
 const multiline=kind.value==='نص أو رابط'
 const main=document.createElement(multiline?'textarea':'input')
 main.id=previous.id
 main.required=true
 previous.replaceWith(main)
 inputs[1]=main
 const wifi=kind.value==='شبكة واي فاي',contact=kind.value==='بطاقة تواصل'
 main.parentElement.firstChild.textContent=wifi?'اسم الشبكة':contact?'اسم الشخص':kind.value==='هاتف'?'رقم الهاتف':'النص أو الرابط'
 if(multiline)main.rows=4
 else main.type=kind.value==='هاتف'?'tel':'text'
 main.placeholder=kind.value==='نص أو رابط'?'https://xba-ai.github.io/':''
 extra.parentElement.hidden=!(wifi||contact)
 extra.parentElement.firstChild.textContent=wifi?'كلمة مرور الشبكة':'رقم الهاتف'
 extra.required=wifi||contact
 extra.type=wifi?'password':'tel'
 extra.autocomplete=wifi?'new-password':'off'
 extra.value=''
}
if(key==='qr'){
 inputs[0].onchange=()=>{inputs[1].value='';configureQr();reset()}
 configureQr()
}
const run=$('run')
run.textContent=({packing:'جهّز القائمة',flashcards:'ابدأ المراجعة','self-quiz':'ابدأ الاختبار',focus:'ابدأ الجلسة',choose:'أدر العجلة',qr:'أنشئ الرمز','scan-qr':'اقرأ الصورة',permissions:'اعرض الأذونات',phrase:'ولّد العبارة',encrypt:'شفّر',decrypt:'فك التشفير',wa:'جهّز المحادثة','wa-link':'أنشئ الرابط',shopping:'ابدأ التسوق',quote:'جهّز العرض',receipt:'جهّز الإيصال'})[key]||'اعرض النتيجة'
function stop(){
 clearInterval(timer)
 stream?.getTracks().forEach(t=>t.stop())
 stream=null
 if(url)URL.revokeObjectURL(url)
}
function reset(){
 stop();version++
 $('output').hidden=true
 $('error').textContent=''
 visual.replaceChildren()
 drawCard(card,null)
 answer.value=''
 $('copy').textContent='انسخ النتيجة'
 run.disabled=false
}
window.addEventListener('pagehide',event=>{
 if(key==='scan-qr'||key==='qr'&&inputs[0].value==='شبكة واي فاي'){reset();if(key==='qr')inputs[2].value=''}
 else if(event.persisted&&(key==='focus'||key==='vcard'))return
 else stop()
})
if(key==='engagement')inputs.slice(1).forEach(el=>el.defaultValue='0')
if(key==='order-profit')for(const i of [1,3,4,5])inputs[i].defaultValue='0'
if(key==='hourly-rate')for(const i of [1,3])inputs[i].defaultValue='0'
if(key==='project-cost')for(const i of [2,3])inputs[i].defaultValue='0'
if(key==='hotel')inputs[4].defaultValue='0'
if(key==='exchange')inputs[2].defaultValue='0'
if(key==='travel-budget')inputs[5].defaultValue='0'
if(key==='bill')inputs[1].defaultValue='0'
if(key==='gpa')for(const i of [2,3])inputs[i].defaultValue='0'
if(key==='parking')inputs[2].defaultValue='0'
if(key==='commute')inputs[4].defaultValue='0'
if(key==='depart')inputs[2].defaultValue='0'
if(key==='shift-time')inputs[2].defaultValue=inputs[3].defaultValue='0'
if(['commission','exam-time'].includes(key))inputs[2].defaultValue='0'
if(['pricing','savings'].includes(key))inputs[1].defaultValue='0'
if(['reorder','paint','arrival','ride-share'].includes(key))inputs[3].defaultValue='0'
// لوحة المفاتيح التي فيها / و.com بدل لوحة الكتابة العادية.
if(['url-check','domain','campaign-link'].includes(key)){inputs[0].inputMode='url';inputs[0].autocapitalize='off';inputs[0].spellcheck=false}
const reloadEntries=entries(key,inputs,reset)
form.oninput=reset
$('clear').onclick=()=>{checkedItems.clear();form.reset();configureQr();reloadEntries();reset()}
$('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(answer.value);$('copy').textContent='تم النسخ'}
 catch{answer.hidden=false;answer.select();$('copy').textContent='انسخ النص المحدّد'}
}
function show(text,args){
 $('output').hidden=false
 answer.value=text||''
 $('copy').hidden=!text
 // المربع يبقى مصدر النسخ حتى عندما تظهر البطاقة بدله.
 answer.hidden=drawCard(card,resultCard(key,text,args))||!text
 answer.rows=Math.min(18,Math.max(3,answer.value.split('\n').length+1))
 // السطر الطويل يلتف على الجوال، فنزيد الارتفاع حتى يظهر النص كاملًا.
 while(answer.rows<18&&answer.scrollHeight>answer.clientHeight)answer.rows++
}
function action(title){
 const b=make('button',title)
 b.className='xba-btn xba-btn--soft'
 return b
}
function link(title,href){
 const a=make('a',title);a.href=href;a.className='xba-btn xba-btn--primary'
 return a
}
function diff(a,b){
 const x=a.split(/\s+/),y=b.split(/\s+/)
 check(x.length*y.length<=1500000&&x.length+y.length<10000,'قسّم النصين إلى مقاطع أصغر.')
 const dp=Array.from({length:x.length+1},()=>new Uint16Array(y.length+1))
 for(let i=x.length-1;i>=0;i--)for(let j=y.length-1;j>=0;j--)
 dp[i][j]=x[i]===y[j]?1+dp[i+1][j+1]:Math.max(dp[i+1][j],dp[i][j+1])
 const p=make('p','')
 let i=0,j=0
 while(i<x.length||j<y.length){
  if(x[i]===y[j]){make('span',x[i++]+' ',p);j++}
  else if(j===y.length||i<x.length&&dp[i+1][j]>=dp[i][j+1])make('del',x[i++]+' ',p)
  else make('ins',y[j++]+' ',p)
 }
}
const checkedItems=new Set()
function packing([kind,vehicle,extras]){
 const base=['وثائق السفر','الهاتف والشاحن','ملابس','أدوات العناية','مفاتيح المنزل']
 const byKind={'سياحة':['خطة الزيارات','حذاء للمشي'],'عمل':['الحاسب وشاحنه','مستندات العمل','محول العرض'],'تخييم':['الخيمة','كيس النوم','مصباح','أدوات الطبخ']}
 const items=[...new Set([...base,...byKind[kind],...(vehicle==='طائرة'?['بطاقة الصعود','بيانات الحجز']:['رخصة القيادة','شاحن السيارة']),...extras.split(/[,،]/).map(s=>s.trim()).filter(Boolean)])]
 const progress=make('strong','')
 const boxes=items.map(item=>{
  const row=make('label',item)
  const box=make('input','',row)
  box.type='checkbox'
  box.checked=checkedItems.has(item)
  box.onchange=update
  return box
 })
 function update(){
  checkedItems.clear()
  const remaining=items.filter((item,i)=>{
   if(boxes[i].checked)checkedItems.add(item)
   return !boxes[i].checked
  })
  progress.textContent='جاهز '+checkedItems.size+' من '+items.length
  show(remaining.length?remaining.map(x=>'☐ '+x).join('\n'):'اكتملت الشنطة')
 }
 update()
}
function practice(source,quiz){
 const pairs=questionPairs(source,quiz)
 const pool=[...new Set(pairs.map(x=>x[1]))]
 function shuffle(values){
  const out=values.slice()
  for(let i=out.length-1;i>0;i--){
   const j=random(i+1)
   const tmp=out[i];out[i]=out[j];out[j]=tmp
  }
  return out
 }
 function round(deck){
  let index=0
  const missed=[]
  function draw(){
   visual.replaceChildren()
   const end=index===deck.length
   const title=make('strong',end?'النتيجة '+(deck.length-missed.length)+' من '+deck.length:'السؤال '+(index+1)+' من '+deck.length)
   title.tabIndex=-1
   title.focus({preventScroll:true})

   if(end){
    show(missed.length?missed.map(([q,a])=>q+' = '+a).join('\n'):'أحسنت، أكملت جميع الأسئلة.')
    if(missed.length)action('أعد الأسئلة الصعبة فقط').onclick=()=>round(missed)
    action('ابدأ من جديد').onclick=()=>round(pairs)
    offerNext(source,[source])
    return
   }
   show()
   const [question,correct]=deck[index]
   make('p',question).dir='auto'
   const advance=ok=>{
    if(!ok)missed.push(deck[index])
    index++
    draw()
   }
   if(quiz){
    const options=shuffle([correct,...shuffle(pool.filter(x=>x!==correct)).slice(0,2)])
    const buttons=options.map(option=>{
     const button=action(option)
     button.onclick=()=>{
      buttons.forEach(b=>b.disabled=true)
      const ok=option===correct
      make('p',ok?'إجابة صحيحة':'الإجابة الصحيحة · '+correct)
      const next=action(index+1===deck.length?'اعرض النتيجة':'السؤال التالي')
      next.onclick=()=>advance(ok)
      next.focus()
     }
     return button
    })
   }else{
    const reveal=action('اكشف الإجابة')
    reveal.onclick=()=>{
     reveal.remove()
     make('p',correct).dir='auto'
     const yes=action('أتقنتها')
     yes.onclick=()=>advance(true)
     action('أحتاج مراجعة').onclick=()=>advance(false)
     yes.focus()
    }
   }
  }
  draw()
  offerNext(source,[source])
 }
 round(pairs)
}

function shop(s){
 const data=rows(s,3)
 const amounts=data.map(([,price,qty])=>lineCents(price,qty))
 check(amounts.reduce((a,b)=>a+b,0)<2**52,'المبلغ كبير جدًا لحسابه بدقة.')
 const counts=new Map()
 const ids=data.map(row=>{
  const id=JSON.stringify(row)
  const occurrence=(counts.get(id)||0)+1
  counts.set(id,occurrence)
  return id+':'+occurrence
 })
 const labels=data.map(([n,p,q],i)=>{
  const l=make('label',n+' × '+q+' · '+fmt(amounts[i]/100))
  const box=make('input','',l);box.type='checkbox';box.checked=checkedItems.has(ids[i]);box.onchange=update
  return box
 })
 function update(){
  checkedItems.clear()
  let total=0,left=0
  const out=data.map(([n,p,q],i)=>{
   if(labels[i].checked)checkedItems.add(ids[i])
   total+=amounts[i]
   if(!labels[i].checked)left+=amounts[i]
   return (labels[i].checked?'☑ ':'☐ ')+n+' × '+q
  })
  show('تم شراء '+checkedItems.size+' من '+data.length+' · الإجمالي '+fmt(total/100)+' · المدفوع '+fmt((total-left)/100)+' · المتبقي '+fmt(left/100)+'\n'+out.join('\n'))
 }
 update()
}
function focusTimer(a,b){
 check(a<=1440&&b<=1440,'اكتب مدة لا تزيد على 1440 دقيقة (24 ساعة).')
 let end=Date.now()+a*60000,paused=0
 const clock=make('strong',''),toggle=action('إيقاف مؤقت')
 toggle.onclick=()=>{
  if(paused){end+=Date.now()-paused;paused=0;toggle.textContent='إيقاف مؤقت'}
  else{paused=Date.now();toggle.textContent='استئناف'}
 }
 function tick(){
  if(paused)return
  const work=Date.now()<end
  const left=Math.ceil((end+(work?0:b*60000)-Date.now())/1000)
  if(left<=0){clock.textContent='انتهت الجلسة';toggle.remove();clearInterval(timer);return}
  clock.textContent=(work?'تركيز ':'استراحة ')+Math.floor(left/60)+':'+String(left%60).padStart(2,'0')
 }
 timer=setInterval(tick,250);tick()
}
function choose(a){
 const options=lines(a),n=options.length
 check(n>=2&&n<=16,'أدخل من خيارين إلى 16 خيارًا.')
 const pick=random(n),angle=2*Math.PI/n
 const c=make('canvas','');c.width=c.height=600
 const ctx=c.getContext('2d');ctx.translate(300,300)
 for(let i=0;i<n;i++){
  ctx.save();ctx.rotate(i*angle-Math.PI/2)
  ctx.fillStyle=['#b3e0dd','#dcd2f7','#f3dbb1','#c1e6ca'][i%4]
  ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,285,-angle/2,angle/2);ctx.closePath();ctx.fill();ctx.strokeStyle='#fff';ctx.stroke()
  ctx.fillStyle='#132b43';ctx.textAlign='center';ctx.font='bold 26px sans-serif'
  ctx.fillText(options[i],175,8,180);ctx.restore()
 }
 visual.prepend(Object.assign(document.createElement('div'),{textContent:'▼'}))
 const angleEnd=1080-360*pick/n
 const animation=c.animate([{transform:'rotate(0deg)'},{transform:'rotate('+angleEnd+'deg)'}],{duration:matchMedia('(prefers-reduced-motion: reduce)').matches?1:1650,fill:'forwards'})
 const v=version
 animation.onfinish=()=>{if(v===version)show(options[pick])}
}
async function qrCanvas(text){
 check(new TextEncoder().encode(text).length<=1500,'النص أطول من سعة الرمز. اختصره إلى نحو 700 حرف عربي.')
 const {qrcode}=await import('./qrcode.mjs')
 qrcode.stringToBytes=s=>Array.from(new TextEncoder().encode(s))
 const qr=qrcode(0,'M')
 qr.addData(text);qr.make()
 const size=qr.getModuleCount(),canvas=document.createElement('canvas')
 canvas.width=canvas.height=(size+8)*8
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height)
 ctx.fillStyle='#11263d'
 for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(qr.isDark(y,x))ctx.fillRect((x+4)*8,(y+4)*8,8,8)
 return canvas
}
function scan(image){
 const w=image.videoWidth||image.width,h=image.videoHeight||image.height
 const scale=Math.min(1,1800/Math.max(w,h))
 const c=document.createElement('canvas')
 c.width=Math.round(w*scale);c.height=Math.round(h*scale)
 const ctx=c.getContext('2d');ctx.drawImage(image,0,0,c.width,c.height)
 return window.jsQR(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.height)?.data
}
if(key==='scan-qr'){
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden && stream)reset()
 })
 const camera=make('button','افتح الكاميرا',$('fields'));camera.className='xba-btn xba-btn--soft';camera.type='button'
 camera.onclick=async()=>{
  reset();const v=version
  try{
   const live=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}})
   if(v!==version||document.hidden){live.getTracks().forEach(t=>t.stop());return}
   stream=live
   live.getVideoTracks()[0].addEventListener('ended',()=>{
    if(v!==version)return
    reset()
    $('error').textContent='توقفت الكاميرا. أعد فتحها أو اختر صورة.'
   })
   const video=make('video','');video.playsInline=true;video.muted=true;video.srcObject=stream
   action('إغلاق الكاميرا').onclick=reset
   show();await video.play()
   if(v!==version)return
   timer=setInterval(()=>{
    if(video.readyState<2)return
    const value=scan(video)
    if(value){reset();show(value)}
   },300)
  }catch{if(v===version){reset();$('error').textContent='تعذّر تشغيل الكاميرا. اختر صورة بدلًا منها.'}}
 }
}
async function execute(example){
 reset();const v=version;run.disabled=true
 try{
  const args=inputs.map((el,i)=>{
   const type=fields[i].type
   const val=el.type==='password'||key==='encrypt'||(key==='qr'&&inputs[0].value==='شبكة واي فاي')?el.value:el.value.trim()
   if(el.required)check(val.length,'أكمل الحقول المطلوبة.')
   return type==='n'||type==='i'?num(val):val
  })
  const [a,b,c,d]=args
  if(key==='encrypt'&&!example)check(b!==fields[1].sample,'استبدل عبارة المثال بعبارة خاصة بك.')
  let text
  if(key==='packing'){packing(args);return}
  if(key==='flashcards'||key==='self-quiz'){practice(a,key==='self-quiz');return}
  if(key==='diff')diff(a,b)
  else if(key==='shopping'){shop(a);return}
  else if(key==='focus')focusTimer(a,b)
  else if(key==='choose')choose(a)
  else if(key==='qr'){
   const escape=x=>x.replace(/[\\;,:"]/g,'\\$&')
   const payload=a==='هاتف'?'tel:+'+phone(b):a==='شبكة واي فاي'?'WIFI:T:WPA;S:'+escape(b)+';P:'+escape(c)+';;':a==='بطاقة تواصل'?'BEGIN:VCARD\r\nVERSION:3.0\r\nFN:'+escape(b)+'\r\nTEL:+'+phone(c)+'\r\nEND:VCARD':b
   if(a==='شبكة واي فاي')check(c,'أدخل كلمة مرور الشبكة.')
   const canvas=await qrCanvas(payload)
   if(v!==version)return
   visual.append(canvas);link('نزّل الصورة',canvas.toDataURL()).download='xba-qr.png'
  }else if(key==='scan-qr'){
   const file=inputs[0].files[0]
   check(example||file&&file.size<=15000000,file?'حجم الصورة أكبر من 15 ميغابايت. اختر صورة أصغر.':'اختر صورة فيها رمز QR أولًا. الحد 15 ميغابايت.')
   const img=example?await qrCanvas('مثال عربي XBA'):await createImageBitmap(file)
   text=scan(img);img.close?.();check(text,'لم يظهر رمز QR واضح في الصورة. قصّ الصورة حول الرمز أو صوّره من قرب.')
  }else{
   text=await secure(key,args)??compute(key,args)
   if(v!==version)return
   if(key==='wa'||key==='wa-link'){
    const anchor=link('افتح واتساب',text);anchor.rel='noreferrer noopener';anchor.target='_blank'
   }
   if(key==='funnel'){
    const graph=make('div','')
    graph.className='conversion'
    args.forEach((value,i)=>{
     const row=make('div','',graph)
     make('span',fields[i].name,row)
     make('b',fmt(value),row)
     const bar=make('progress','',row)
     bar.max=a
     bar.value=value
     bar.setAttribute('aria-label',fields[i].name)
     bar.setAttribute('aria-valuetext',fmt(value)+' من '+fmt(a))
    })
   }
   if(key==='vcard'){
    url=URL.createObjectURL(new Blob([text],{type:'text/vcard;charset=utf-8'}))
    link('احفظ جهة الاتصال',url).download='contact.vcf'
   }
   if(['receipt','quote','meeting','post','agenda','invitation','seating','milestones','reading-plan','revision'].includes(key)){
    make('pre',text)
    if(key!=='post')action('طباعة أو حفظ PDF').onclick=()=>window.print()
   }
   if(key==='bio'||key==='post')make('p',key==='bio'?'المتبقي '+(c-[...text].length):'عدد الأحرف '+[...b].length)
   if(key==='priority'){
    const box=make('div','');box.className='matrix'
    for(const item of text.split('\n\n'))make('pre',item,box)
   }
  }
  if(v===version){show(text,args);offerNext(text,args)}
 }catch(e){
  if(v===version){visual.replaceChildren();$('error').textContent=/[ء-ي]/.test(e.message)?e.message:'تعذّر إكمال الطلب. راجع ما كتبته، ثم حدّث الصفحة وحاول مرة أخرى.'}
 }finally{
  if(v===version){
   run.disabled=false
   const target=$('output')
   if(!target.hidden&&target.getBoundingClientRect().top>innerHeight-110)target.scrollIntoView({block:'start'})
  }
 }
}
form.onsubmit=e=>{e.preventDefault();execute(false)}
$('example').onclick=()=>{
 checkedItems.clear()
 form.reset()
 configureQr()
 inputs.forEach((input,i)=>{const {type,sample}=fields[i];if(type!=='file')input.value=sampleValue(type,sample)})
 reloadEntries()
 execute(true)
}

// Explicit same-tab transfers. Never put the user's text or URL in the address.
const routes={
 hotel:[['travel-budget',3,'أضف الحجز إلى ميزانية الرحلة']],
 flashcards:[['self-quiz',0,'جرّب الأسئلة كاختبار']],
 'self-quiz':[['flashcards',0,'راجع الأسئلة كبطاقات']],
 'hourly-rate':[['project-cost',0,'سعّر مشروعًا بسعر الساعة']],
 'project-cost':[['milestones',0,'قسّم القيمة إلى دفعات']],
 invitation:[['wa-link',1,'جهّز رسالة واتساب'],['qr',1,'حوّل الدعوة إلى QR']],
 agenda:[['wa-link',1,'جهّز رسالة بالبرنامج']],
 'campaign-link':[['qr',1,'حوّل الرابط إلى QR'],['wa-link',1,'جهّز رسالة واتساب بالرابط']],
 'wa-link':[['qr',1,'حوّل رابط المحادثة إلى QR']],
 tags:[['post',1,'عاين الوسوم في منشور'],['thread',0,'جهّز سلسلة بالوسوم']],
 chapters:[['post',1,'عاين الفصول في منشور']],
 keyboard:[['post',1,'عاين النص المصحّح']],
 post:[['thread',0,'قسّم نص المنشور إلى سلسلة']],
 'floor-area':[['tiles',0,'احسب البلاط للمساحة الإجمالية']]
}
const transferKey='xba-next-tool'
const areaText=text=>{const {total,scale}=floorArea(text);return String(Number(total)/Number(scale))}
function offerNext(text,args){
 for(const [target,index,label] of routes[key]||[]){
  action(label).onclick=()=>{
   const value=key==='hotel'?String(hotelCost(...args).total):
    key==='hourly-rate'?String(hourlyRate(...args)):
    key==='project-cost'?String(projectCost(...args).total):
    key==='post'?args[1]:key==='floor-area'?areaText(args[0]):text
   try{
    sessionStorage.setItem(transferKey,JSON.stringify({from:key,target,index,value,created:Date.now()}))
    location.assign('/'+target+'/#continue')
   }catch{
    $('error').textContent='تعذّر نقل النتيجة في هذا المتصفح. انسخها يدويًا.'
   }
  }
 }
}
function acceptTransfer(){
 if(location.hash!=='#continue')return
 history.replaceState(null,'',location.pathname+location.search)
 try{
  const data=sessionStorage.getItem(transferKey)
  sessionStorage.removeItem(transferKey)
  const {from,target,index,value,created}=JSON.parse(data)
  if(target!==key||Date.now()-created>60000||typeof value!=='string'||!routes[from]?.some(([to,i])=>to===target&&i===index))throw Error()
  inputs[index].value=value
  const notice=document.createElement('p')
  notice.textContent='نُقلت النتيجة من «'+catalog[from].title+'». راجعها قبل المتابعة.'
  notice.setAttribute('role','status')
  form.prepend(notice)
  form.addEventListener('reset',()=>notice.remove(),{once:true})
 }catch{
  $('error').textContent='انتهت صلاحية النقل. ارجع إلى الأداة السابقة وأعد المحاولة.'
 }
}
acceptTransfer()
