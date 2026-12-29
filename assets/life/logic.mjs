import {cityZone} from './cities.mjs'
import {counted,countedParts} from '../counted.mjs'
export const check=(ok,msg='راجع القيم المدخلة.')=>{if(!ok)throw Error(msg)}
export const digits=s=>s.replace(/[٠-٩۰-۹]/g,x=>x.charCodeAt(0)&15).replaceAll('٫','.')
export const lines=s=>s.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)
export const unique=a=>[...new Set(a)]
export function num(v){
 const value=digits(String(v)).trim()
 check(/^(?:[0-9]+(?:[.][0-9]*)?|[.][0-9]+)$/.test(value),'اكتب رقمًا موجبًا أو صفرًا، واستخدم النقطة للكسور.')
 const n=Number(value)
 check(String(v).trim()!==''&&Number.isFinite(n)&&n>=0&&n<=1e12,'أدخل أرقامًا موجبة أو صفرًا دون فواصل آلاف.')
 return n
}
export function rows(s,n,k=n-1){
 return lines(s).map((line,i)=>{
  const r=line.split(/[,،\t]/).map(v=>v.trim())
  check(r.length===n&&r.every(Boolean),'راجع الحقول والفواصل في السطر '+(i+1))
  return r.map((v,j)=>j>=n-k?num(v):v)
 })
}
export const sum=a=>a.reduce((t,x)=>t+x,0)
export const fmt=n=>{check(Number.isFinite(n),'لا يمكن الحساب بالرقم 0 هنا. اكتب رقمًا أكبر من 0.');return n.toLocaleString('en-US',{maximumFractionDigits:2})}
const join=a=>a.join('\n')
const list=a=>join(a.map((x,i)=>i+1+'. '+x))
const pad=n=>String(n).padStart(2,'0')
export const local=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
export const day=(s,i)=>new Date(Date.parse(s)+i*86400000).toISOString().slice(0,10)
// «2 د و15 ث» دون أجزاء صفرية.
const brief=(...parts)=>{const shown=parts.filter(([n])=>n);return (shown.length?shown:parts.slice(-1)).map(([n,unit])=>n+' '+unit).join(' و')}
const duration=m=>brief([Math.floor(m/60),'س'],[m%60,'د'])
const minutes=s=>Number(s.slice(0,2))*60+Number(s.slice(3))
const ratio=(n,d,msg='لا يمكن الحساب بالرقم 0 هنا. اكتب رقمًا أكبر من 0.')=>{check(d>0,msg);return n/d}
const money=(s,n)=>s+' '+fmt(n)
const payers=n=>counted(n,'شخص')+' يدفع '+(n===1?'':n===2?'كل منهما ':'كل منهم ')
function compare(a,unit){
 check(a.length>=2,'أدخل خيارين على الأقل.')
 return list(a.sort((x,y)=>x[1]-y[1]).map(([name,n])=>name+' · '+Number(n.toPrecision(9))+' '+unit))
}
function settle(a,fee,trip){
 const data=rows(a,2), amounts=data.map(r=>lineCents(r[1])),total=safeCents(sum(amounts))
 check(data.length>=2&&new Set(data.map(r=>r[0])).size===data.length,'استخدم اسمًا مختلفًا لكل شخص، لشخصين على الأقل.')
 check(total>0,'أدخل مبلغًا مدفوعًا.')
 const extra=lineCents(fee)
 safeCents(total+extra)
 let running=0,prev=0
 const parts=amounts.map((x,i)=>{
  running+=x
  const target=safeCents(trip?roundRatio(BigInt(total)*BigInt(i+1),BigInt(data.length)):roundRatio(BigInt(extra)*BigInt(running),BigInt(total)))
  const share=target-prev
  prev=target
  return {name:data[i][0],value:trip?x-share:x+share}
 })
 if(!trip)return join(parts.map(p=>money(p.name,p.value/100)))+'\n'+money('الإجمالي',sum(parts.map(p=>p.value))/100)
 const out=[money('الإجمالي',total/100),money('متوسط الحصة',total/100/data.length)]
 const balances=parts.map((p,i)=>p.name+' · دفع '+fmt(amounts[i]/100)+' · '+(p.value===0?'متوازن':(p.value>0?'يستلم ':'عليه ')+fmt(Math.abs(p.value)/100)))
 const owed=parts.filter(p=>p.value>0)
 for(const p of parts.filter(p=>p.value<0)){
  while(p.value<0){
   const to=owed.at(-1), amount=Math.min(-p.value,to.value)
   out.push(p.name+' يحوّل إلى '+to.name+' مبلغ '+fmt(amount/100))
   p.value+=amount;to.value-=amount
   if(!to.value)owed.pop()
  }
 }
 return join([...out.slice(0,2),...balances,...(out.length===2?['الحساب متوازن']:['','التحويلات',...out.slice(2)])])
}
// جوال كُتب بمفتاح دولته دون + ولا 00. الطول والبداية يمنعان خلطه برقم محلي مثل 501234567.
const WITH_CODE=/^(?:9715\d{8}|965[4569]\d{7}|973[36]\d{7}|974[3-7]\d{7}|968[79]\d{7}|9677\d{8}|9627\d{8}|9639\d{8}|9647\d{9}|961[78]\d{7}|97[02]5\d{8}|201[0125]\d{8}|249[19]\d{8}|212[67]\d{8}|213[5-7]\d{8}|216[2459]\d{7}|2189\d{8}|905\d{9}|447\d{9}|91[6-9]\d{9}|923\d{9}|8801\d{9}|639\d{9})$/
export function phone(s,sa=false){
 const raw=digits(s).replace(/[\s().\-\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,''), full=/^(?:\+|00)/.test(raw)
 let v=raw.replace(/^\+/,'').replace(/^00/,'')
 if(/^05\d{8}$/.test(v))v='966'+v.slice(1)
 v=v.replace(/^9660(?=5\d{8}$)/,'966')
 if(sa)check(/^9665\d{8}$/.test(v),'اكتب رقم جوال سعوديًا مثل 0500000000.')
 else if(v.startsWith('966'))check(/^966(?:[15]\d{8}|9200\d{5}|800\d{7})$/.test(v),'راجع الرقم بعد مفتاح الدولة 966.')
 else check(full?/^[1-9]\d{7,14}$/.test(v)&&!/^5\d{8}$/.test(v):WITH_CODE.test(v),'اكتب رقمًا سعوديًا مثل 0500000000، أو ابدأ بمفتاح الدولة مثل \u2066+971500000000\u2069.')
 return v
}
function saudiPhones(text){
 const found=[]
 text.split(/\r?\n/).forEach((line,i)=>{
  if(!line.trim())return
  try{found.push(phone(line,true))}
  catch{throw Error('الرقم في السطر '+(i+1)+' غير سعودي أو غير مكتمل. اكتبه مثل 0500000000.')}
 })
 return found
}
// المساحات بأعداد صحيحة على مقياس واحد، فلا يظهر فرق 0.01 م² من التقريب.
export function floorArea(text){
 const sides=rows(text,3),[values,scale]=aligned(sides.flatMap(r=>r.slice(1)))
 check(values.every(n=>n>0n),'أدخل أبعادًا أكبر من صفر.')
 const rooms=sides.map(([name],i)=>[name,values[2*i]*values[2*i+1]])
 return {rooms,scale:scale*scale,total:rooms.reduce((t,[,n])=>t+n,0n)}
}
function secondsText(seconds){
 const n=Math.round(seconds)
 check(Number.isSafeInteger(n)&&n>=0,'راجع المدة أو السرعة.')
 return brief([Math.floor(n/3600),'س'],[Math.floor(n/60)%60,'د'],[n%60,'ث'])
}
export function hourlyRate(income,expense,hours,commission){
 check(hours>0&&commission<100,'أدخل ساعات أكبر من صفر وعمولة أقل من 100٪.')
 return Math.ceil(Number(((income+expense)*100/hours/(1-commission/100)).toPrecision(14)))/100
}
// Keep base-10 factors exact until each displayed line is rounded.
function decimal(value){
 const raw=typeof value==='string'?digits(value.trim()):String(value)
 if(typeof value==='string')num(raw)
 const [mantissa,exponent='0']=raw.split('e')
 const [whole,part='']=mantissa.split('.')
 check(whole.length+part.length<=30&&/^[0-9]+$/.test(whole+part),'راجع الأرقام وعدد المنازل العشرية.')
 const shift=Number(exponent)-part.length
 return [BigInt(whole+part)*10n**BigInt(Math.max(shift,0)),10n**BigInt(Math.max(-shift,0))]
}
// decimal() denominators are powers of ten. Align them before adding or comparing.
function aligned(values){
 const parts=values.map(decimal)
 const scale=parts.reduce((max,[,d])=>d>max?d:max,1n)
 return [parts.map(([n,d])=>n*(scale/d)),scale]
}
function wholeRatio(n,d,up=false){
 check(d>0n,'لا يمكن الحساب بالرقم 0 هنا. اكتب رقمًا أكبر من 0.')
 const value=Number((up?n+d-1n:n)/d)
 check(Number.isSafeInteger(value),'النتيجة كبيرة جدًا.')
 return value
}
function roundRatio(n,d){
 check(d>0n,'لا يمكن الحساب بالرقم 0 هنا. اكتب رقمًا أكبر من 0.')
 return (n+d/2n)/d
}
function safeCents(value){
 const cents=Number(value)
 check(Number.isSafeInteger(cents)&&Math.abs(cents)<2**52,'المبلغ كبير جدًا لحسابه بدقة.')
 return cents
}
function quoteLine(quantity,price){
 const [q,qs]=decimal(quantity),[p,ps]=decimal(price)
 return roundRatio(q*p*100n,qs*ps)
}
export const lineCents=(price,quantity=1)=>safeCents(quoteLine(quantity,price))
function percentageOf(cents,rate,discount=false){
 const [n,d]=decimal(rate)
 return safeCents(roundRatio(BigInt(cents)*(discount?100n*d-n:n),100n*d))
}
export function projectCost(rate,stages,expenses,reserve){
 const parts=rows(stages,2).map(r=>decimal(r[1]))
 const scale=parts.reduce((max,[,s])=>s>max?s:max,1n)
 const units=parts.reduce((acc,[v,s])=>acc+v*(scale/s),0n)
 check(units>0n&&rate>0,'أدخل ساعات وسعرًا أكبر من صفر.')
 const [price,ps]=decimal(rate)
 const labor=safeCents(roundRatio(units*price*100n,scale*ps))
 const buffer=percentageOf(labor,reserve)
 return {hours:Number(units)/Number(scale),labor:labor/100,buffer:buffer/100,total:safeCents(labor+buffer+lineCents(expenses))/100}
}
export function hotelCost(start,end,price,rooms,fees){
 const nights=(Date.parse(end)-Date.parse(start))/86400000
 check(nights>0,'يجب أن يكون الخروج بعد تاريخ الدخول.')
 const cost=lineCents(price,nights*rooms)
 return {nights,cost:cost/100,total:safeCents(cost+lineCents(fees))/100}
}
function quoteMoney(cents){
 const fraction=String(cents%100n).padStart(2,'0').replace(/0+$/,'')
 return (cents/100n).toLocaleString('en-US')+(fraction?'.'+fraction:'')
}
// Money in its smallest unit: two decimals, or three when an amount is written in fils.
function smallest(...amounts){
 const parts=amounts.map(decimal)
 check(parts.every(([n,scale])=>n*1000n%scale===0n),'اكتب المبلغ بثلاث منازل عشرية على الأكثر.')
 const unit=parts.every(([n,scale])=>n*100n%scale===0n)?100n:1000n
 return [unit,...parts.map(([n,scale])=>n*unit/scale)]
}
const amountText=(value,unit)=>{
 check(value<2n**52n&&value>-(2n**52n),'المبلغ كبير جدًا لحسابه بدقة.')
 return (Number(value)/Number(unit)).toLocaleString('en-US',{maximumFractionDigits:3})
}
const inFils=/دينار|عماني|KWD|BHD|JOD|OMR/i
export function compute(key,[a,b,c,d,e,f,g]){
 switch(key){
 case 'hotel':{
  const {nights,cost,total}=hotelCost(a,b,c,d,e)
  return join(['عدد الليالي '+nights,money('الإقامة دون الرسوم',cost),money('إجمالي الحجز',total)])
 }
 case 'exchange':{
  check(b>0&&c<=100,'راجع سعر الصرف ونسبة العمولة.')
  const [unit,amount]=smallest(a),[rate,rateScale]=decimal(c),[price,priceScale]=decimal(b)
  const fee=roundRatio(amount*rate,100n*rateScale),net=amount-fee
  const target=inFils.test(d.replace(/[\u064b-\u0652]/g,''))?1000n:100n
  return join(['العمولة بالعملة الأصلية '+amountText(fee,unit),'الصافي قبل التحويل '+amountText(net,unit),amountText(roundRatio(net*price*target,unit*priceScale),target)+' '+d])
 }
 case 'baggage':{
  const data=rows(a,3)
  const [weights,scale]=aligned(data.flatMap(([,weight,limit])=>[weight,limit]))
  const kg=n=>(n/scale).toLocaleString('en-US')+(n%scale?'.'+String(n%scale).padStart(String(scale).length-1,'0').replace(/0+$/,''):'')
  let excess=0n
  const result=data.map(([name],i)=>{
   const delta=weights[2*i]-weights[2*i+1]
   if(delta>0n)excess+=delta
   return name+' · '+(delta>0n?'زيادة ':delta<0n?'متاح ':'عند الحد ')+kg(delta<0n?-delta:delta)+' كجم'
  })
  return join([...result,'إجمالي الوزن الزائد '+kg(excess)+' كجم'])
 }
 case 'travel-budget':{
  const subtotal=a*c+d+a*b*e
  const total=subtotal*(1+f/100)
  return join([money('السفر',a*c),money('الإقامة',d),money('المصاريف اليومية للمجموعة طوال الرحلة',a*b*e),money('الاحتياطي',subtotal*f/100),money('الإجمالي',total),money('متوسط حصة المسافر',total/a)])
 }
 case 'revision':{
  const gaps=unique(digits(c).split(/[,،\s]+/).map(num)).sort((x,y)=>x-y)
  const topics=lines(d)
  check(gaps.every(x=>Number.isInteger(x)&&x>0)&&topics.length*gaps.length<=2000&&(topics.length-1)*b+gaps.at(-1)<=36500,'أدخل أيامًا صحيحة موجبة بحد 2000 موعد خلال 100 سنة.')
  const plan=new Map()
  topics.forEach((topic,i)=>{
   for(const gap of gaps){
    const date=day(a,b*i+gap)
    if(!plan.has(date))plan.set(date,[])
    plan.get(date).push(topic)
   }
  })
  return join([...plan.keys()].sort().map(date=>date+' · '+plan.get(date).join('، ')))
 }
 case 'reading-plan':{
  check(b>=a&&d<=3660,'يجب أن تكون آخر صفحة بعد أول صفحة، والمدة 3660 يومًا أو أقل.')
  const pages=b-a+1,n=Math.min(d,pages)
  let start=a
  const result=Array.from({length:n},(_,i)=>{
   const end=start+Math.floor(pages/n)+(i<pages%n?1:0)-1
   const line=day(c,i)+' · '+(start===end?'صفحة '+start:'من '+start+' إلى '+end)
   start=end+1
   return line
  })
  return join(['إجمالي الصفحات '+pages,...result,...(d>n?['أيام متاحة للمراجعة '+(d-n)]:[])])
 }
 case 'attendance':{
  check([b,c].every(Number.isInteger)&&a>=b&&b>=c&&d<=100,'اكتب أعدادًا صحيحة. يجب ألا يزيد حضورك على المحاضرات المنعقدة، ولا المنعقدة على الإجمالي.')
  const need=Math.max(0,Math.ceil(Number((a*d/100).toPrecision(14)))-c)
  const remaining=a-b
  return join([b?'الحضور الحالي '+fmt(100*c/b)+'٪':'لم تبدأ المحاضرات بعد','المتبقي '+remaining,need>remaining?'لا يمكن بلوغ الهدف حتى بحضور كل المتبقي.':'المطلوب حضوره من المتبقي '+need,'أعلى نسبة ممكنة '+fmt((c+remaining)*100/a)+'٪'])
 }
 case 'hourly-rate':{
  const price=hourlyRate(a,b,c,d)
  return join([money('سعر الساعة المقترح',price),money('إجمالي الفوترة الشهرية',price*c),money('الصافي بعد العمولة والمصاريف',price*c*(1-d/100)-b)])
 }
 case 'project-cost':{
  const {hours,labor,buffer,total}=projectCost(a,b,c,d)
  return join(['ساعات العمل '+fmt(hours),money('تكلفة الوقت',labor),money('الاحتياط',buffer),money('المصاريف',c),money('قيمة المشروع',total)])
 }
 case 'milestones':{
  const stages=rows(b,2),cents=lineCents(a)
  const shares=stages.map(([,x])=>Math.round(x*100))
  check(cents>0&&shares.every((x,i)=>x>0&&Math.abs(x-stages[i][1]*100)<1e-7)&&sum(shares)===10000,'استخدم مبلغًا موجبًا ونسبًا موجبة بمنزلتين على الأكثر، مجموعها 100٪.')
  let cumulative=0,paid=0
  return join(stages.map(([title,rate],i)=>{
   cumulative+=shares[i]
   const next=safeCents(roundRatio(BigInt(cents)*BigInt(cumulative),10000n)),amount=next-paid
   paid=next
   return title+' · '+rate+'٪ · '+fmt(amount/100)
  }).concat(money('الإجمالي',paid/100)))
 }
 case 'delivery':{
  check(c>0&&c<=24&&b>0&&b/c<=3660,'أدخل ساعات موجبة، حتى 24 ساعة في اليوم و3660 يوم عمل.')
  const days=Math.ceil(Number((b/c).toPrecision(14)))
  const off={'الجمعة والسبت':[5,6],'السبت والأحد':[6,0],'الجمعة':[5],'بدون':[]}[d]
  let count=0,i=0
  while(count<days){
   if(!off.includes(new Date(day(a,i)).getUTCDay()))count++
   i++
  }
  return join(['موعد التسليم '+day(a,i-1),'أيام العمل '+days,'ساعات اليوم الأخير '+fmt(b-(days-1)*c)])
 }
 case 'client-offers':{
  const data=rows(a,5)
  check(data.length>=2,'أدخل عرضين على الأقل.')
  return list(data.map(([title,fee,cost,rate,hours])=>{
   check(rate<=100&&hours>0,'راجع نسبة العمولة وساعات العمل.')
   const net=fee*(1-rate/100)-cost
   return {title,net,unit:net/hours}
  }).sort((x,y)=>y.unit-x.unit).map(x=>x.title+' · صافي الساعة '+fmt(x.unit)+' · صافي المشروع '+fmt(x.net)))
 }
 case 'invitation':return join(['يسرّ '+b+' دعوتكم لحضور '+a,'يوم '+new Intl.DateTimeFormat('ar',{weekday:'long',timeZone:'UTC'}).format(new Date(c))+' '+c+' الساعة '+d,'المكان · '+e,f,'نسعد بحضوركم'].filter(Boolean))
 case 'guests':{
  const groups=rows(a,3,0),totals=new Map([['مؤكد',0],['بانتظار الرد',0],['اعتذر',0]])
  for(const [,amount,status] of groups){
   const n=num(amount)
   check(Number.isInteger(n)&&n>0&&totals.has(status),'راجع عدد الأشخاص وحالة الرد لكل دعوة.')
   totals.set(status,totals.get(status)+n)
  }
  return join(['إجمالي المدعوين '+sum([...totals.values()]),...[...totals].map(([state,n])=>state+' · '+n),'الحد الأعلى للحضور '+(totals.get('مؤكد')+totals.get('بانتظار الرد'))])
 }
 case 'seating':{
  const names=lines(a),tables=Math.ceil(names.length/b)
  let pos=0
  const result=['الطاولات المطلوبة '+tables+' · الضيوف '+names.length]
  for(let i=0;i<tables;i++){
   const size=Math.floor(names.length/tables)+(i<names.length%tables?1:0)
   result.push('طاولة '+(i+1)+' ('+size+') · '+names.slice(pos,pos+size).join('، '))
   pos+=size
  }
  return join(result)
 }
 case 'event-cost':{
  const fixed=safeCents(sum(rows(d,2).map(r=>lineCents(r[1])))),food=lineCents(c,b),total=safeCents(fixed+food),budget=lineCents(a)
  return join([money('التكاليف الثابتة',fixed/100),money('الضيافة',food/100),money('الإجمالي',total/100),money('متوسط تكلفة الفرد',total/100/b),money(total>budget?'تجاوز الميزانية':'المتبقي',Math.abs(budget-total)/100)])
 }
 case 'agenda':{
  let cursor=minutes(a)
  const stamp=t=>pad(Math.floor(t/60)%24)+':'+pad(t%60)+(t>=2880?' (بعد '+counted(Math.floor(t/1440),'يوم',true)+')':t>=1440?' (اليوم التالي)':'')
  const plan=rows(b,2).map(([label,n])=>{
   check(Number.isInteger(n)&&n>0&&n<=1440,'اكتب مدة كل فقرة بالدقائق الكاملة بين 1 و1440.')
   const start=stamp(cursor)
   cursor+=n
   return label+' · من '+start+' إلى '+stamp(cursor)
  })
  return join([...plan,'المدة الكلية '+duration(cursor-minutes(a))])
 }
 case 'order-profit':{
  check(e<=100,'راجع نسبة العمولة.')
  const revenue=safeCents(lineCents(a)+lineCents(b)),fees=safeCents(percentageOf(revenue,e)+lineCents(f))
  const net=safeCents(revenue-lineCents(c)-lineCents(d)-fees)
  return join([money('التحصيل',revenue/100),money('العمولة والرسوم',fees/100),money(net<0?'الخسارة':'الربح',Math.abs(net)/100),revenue?'الهامش من التحصيل '+fmt(net*100/revenue)+'٪':'لا يوجد تحصيل لحساب الهامش'])
 }
 case 'free-shipping':{
  const gap=lineCents(b)-lineCents(a),shipping=lineCents(c)
  if(gap<=0)return 'وصلت السلة إلى حد الشحن المجاني.'
  return join([money('ينقص السلة',gap/100),money('الإجمالي مع الشحن',(lineCents(a)+shipping)/100),money('عند بلوغ الحد',b),gap===shipping?'التكلفة متساوية':money(gap<shipping?'التوفير عند بلوغ الحد بالضبط':'الشراء الآن أوفر بمقدار',Math.abs(gap-shipping)/100)])
 }
 case 'reorder':{
  check([a,c,d].every(Number.isInteger)&&b>0,'أدخل أعدادًا صحيحة للقطع والأيام ومتوسط مبيعات أكبر من صفر.')
  const threshold=Math.ceil(Number((b*c+d).toPrecision(14)))
  return join(['نقطة الطلب '+counted(threshold,'قطعة'),a<=threshold?'بلغت نقطة إعادة الطلب.':'المتبقي حتى نقطة الطلب '+counted(a-threshold,'قطعة'),'المخزون يكفي نحو '+counted(a/b,'يوم',true)])
 }
 case 'parcel':{
  check([a,b,c,d,e].every(x=>x>0),'الأبعاد والوزن والمعامل يجب أن تكون أكبر من صفر.')
  const volume=a*b*c/e
  return join(['الوزن الحجمي '+fmt(volume)+' كجم','الوزن الفعلي '+fmt(d)+' كجم','الأكبر قبل التقريب '+fmt(Math.max(d,volume))+' كجم'])
 }
 case 'ad-return':{
  check(a>0&&Number.isInteger(c),'أدخل إنفاقًا أكبر من صفر وعدد طلبات صحيحًا.')
  return join(['عائد الإنفاق ROAS × '+fmt(b/a),c?money('تكلفة الطلب',a/c):'لا توجد طلبات لحساب تكلفتها.'])
 }
 case 'funnel':{
  check([b,c,d].every(Number.isInteger)&&a>=b&&b>=c&&c>=d,'يجب ألا تزيد أعداد الزوار في مرحلة عن المرحلة السابقة.')
  const stages=[a,b,c,d]
  const labels=['الإضافة للسلة','بدء الدفع','إتمام الطلب']
  const drops=labels.map((_,i)=>stages[i]-stages[i+1])
  const highest=Math.max(...drops)
  const note=highest?'أكبر فقد بالعدد قبل '+labels.filter((_,i)=>drops[i]===highest).join(' و')+' · '+fmt(highest):'جميع الزوار أكملوا الطلب'
  return join(['نسبة التحويل الكلية '+fmt(d*100/a)+'٪',note,...labels.map((name,i)=>name+' · لم ينتقل '+(stages[i]-stages[i+1])+' · '+(stages[i]?'نسبة الانتقال '+fmt(stages[i+1]*100/stages[i])+'٪':'لا زوار في المرحلة السابقة'))])
 }
 case 'campaign-link':{
  check(/^https?:\/\//i.test(a),'أدخل رابط ويب يبدأ بـ https أو http.')
  const url=new URL(a)
  check(!url.username&&!url.password,'احذف بيانات الدخول من الرابط.')
  for(const [key,value] of Object.entries({utm_source:b,utm_medium:c,utm_campaign:d,utm_content:e})){
   url.searchParams.delete(key)
   if(value)url.searchParams.set(key,value)
  }
  return url.href
 }
 case 'tags':{
  const tags=unique(a.split(/[\n،,#]+/u).map(s=>s.trim().replace(/[^\p{L}\p{N}\p{M}]+/gu,'_').replace(/^_+|_+$/g,'')).filter(Boolean))
  check(tags.length,'أدخل كلمات للوسوم.')
  return tags.map(t=>'#'+t).join(' ')
 }
 case 'publish-plan':{
  const topics=lines(c)
  check((topics.length-1)*b<=36500,'اختر فترة أقصر من 100 سنة.')
  const weekday=new Intl.DateTimeFormat('ar',{timeZone:'UTC',weekday:'long'})
  return join(topics.map((title,i)=>{
   const date=day(a,i*b)
   return date+' · '+weekday.format(new Date(date))+' · '+title
  }))
 }
 case 'chapters':{
  const seen=new Set()
  const chapters=lines(a).map((line,i)=>{
   const m=digits(line).match(/^(?:(\d{1,4}):)?(\d{1,4}):([0-5]\d)\s+(.+)$/)
   check(m&&(!m[1]||+m[2]<60),'راجع توقيت السطر '+(i+1)+' واكتب عنوانًا بعده.')
   const seconds=Number(m[1]||0)*3600+Number(m[2])*60+Number(m[3])
   check(!seen.has(seconds),'تكرّر التوقيت في السطر '+(i+1))
   seen.add(seconds)
   return [seconds,line.slice(m[0].length-m[4].length)]
  }).sort((x,y)=>x[0]-y[0])
  check(seen.has(0),'أضف فصلًا يبدأ عند 00:00.')
  return join(chapters.map(([s,title])=>(s>=3600?pad(Math.floor(s/3600))+':':'')+pad(Math.floor(s/60)%60)+':'+pad(s%60)+' '+title))
 }
 case 'aspect':{
  const gcd=(x,y)=>y?gcd(y,x%y):x
  const factor=gcd(a,b)
  const width=c==='العرض'?d:Math.round(d*a/b),height=c==='الارتفاع'?d:Math.round(d*b/a)
  check(width>=1&&height>=1&&Number.isSafeInteger(width)&&Number.isSafeInteger(height),'راجع الأبعاد المطلوبة.')
  return join(['العرض '+width+' بكسل','الارتفاع '+height+' بكسل','النسبة الأصلية '+a/factor+':'+b/factor])
 }
 case 'engagement':{
  check([b,c,d,e].every(Number.isInteger),'أدخل أعدادًا صحيحة للتفاعلات.')
  const total=b+c+d+e
  return join(['إجمالي التفاعلات '+fmt(total),'نسبة التفاعل بالوصول '+fmt(total*100/a)+'٪'])
 }
 case 'floor-area':{
  const {rooms,scale,total}=floorArea(a),show=n=>fmt(Number(roundRatio(n*100n,scale))/100)+' م²'
  return join([...rooms.map(([name,n])=>name+' · '+show(n)),'المجموع '+show(total)])
 }
 case 'tiles':{
  check(a>0&&b>0,'اكتب مساحة أكبر من 0، والمساحة التي يغطيها الكرتون كما في العبوة.')
  const area=a*(1+c/100),packs=Math.ceil(Number((area/b).toPrecision(14)))
  return join(['المساحة مع الهدر '+fmt(area)+' م²','عدد الكراتين '+packs,'التغطية '+fmt(packs*b)+' م²',money('التكلفة',packs*d)])
 }
 case 'paint':{
  const area=2*(a+b)*c-d
  check(a>0&&b>0&&c>0&&area>0,'اكتب أبعادًا أكبر من 0، ومساحة أبواب ونوافذ أقل من مساحة الجدران.')
  check(f>0&&g>0,'راجع حجم العبوة وتغطية اللتر.')
  const liters=area*e/f
  return join(['صافي الجدران '+fmt(area)+' م²','الدهان '+fmt(liters)+' لتر','عدد العبوات '+Math.ceil(Number((liters/g).toPrecision(14)))])
 }
 case 'appliance':{
  check(b<=24,'ساعات اليوم لا تتجاوز 24.')
  const energy=a*b*c/1000
  return join(['الاستهلاك '+fmt(energy)+' كيلوواط ساعة','تكلفة اليوم '+fmt(a*b*d/1000)+' ريال','تكلفة الفترة '+fmt(energy*d)+' ريال'])
 }
 case 'stock':{
  const [[available,daily]]=aligned([b,c])
  const days=wholeRatio(available,daily)
  check(Number.isInteger(d)&&days<=36500,'اكتب مدة توصيل بأيام كاملة ومخزونًا لا يتجاوز 100 سنة.')
  return join(['أيام كاملة '+days,'أول يوم لا تكفي فيه الكمية '+day(a,days),days<=d?'أعد الطلب اليوم':'اطلب بحلول '+day(a,days-d)])
 }
 case 'arrival':{
  const road=Math.ceil(Number((ratio(b,c)*60).toPrecision(14)))
  check(Number.isInteger(d),'أدخل التوقف بالدقائق الكاملة.')
  return 'الوصول '+compute('shift-time',[a,'إضافة',0,road+d])+'\nمدة الرحلة '+duration(road+d)
 }
 case 'mileage':{
  check(b>a&&c>0,'يجب أن يزيد العداد الحالي عن السابق وأن تكون اللترات أكبر من صفر.')
  return join(['المسافة '+fmt(b-a)+' كم',fmt((b-a)/c)+' كم لكل لتر',fmt(c*100/(b-a))+' لتر لكل 100 كم'])
 }
 case 'ride-share':{
  check(b>0&&Number.isSafeInteger(e)&&e>0,'راجع كفاءة الوقود وعدد المشاركين.')
  // Keep distance / efficiency * price + fees exact until the final cent.
  const [distance,ds]=decimal(a),[efficiency,es]=decimal(b)
  const [price,ps]=decimal(c),[fees,fs]=decimal(d)
  const denominator=ds*efficiency*ps
  const total=safeCents(roundRatio((distance*es*price*fs+fees*denominator)*100n,denominator*fs))
  const each=Math.floor(total/e),extra=total%e
  return join([money('الإجمالي',total/100),...(extra?[payers(extra)+fmt((each+1)/100),payers(e-extra)+fmt(each/100)]:[money('حصة كل شخص',each/100)])])
 }
 case 'transport':{
  const choices=rows(a,3)
  check(choices.length>=2,'أدخل وسيلتين على الأقل.')
  const minCost=Math.min(...choices.map(r=>r[1])),minTime=Math.min(...choices.map(r=>r[2]))
  return join(choices.sort((x,y)=>x[1]-y[1]||x[2]-y[2]).map(([name,cost,time])=>[name,money('التكلفة',cost),counted(time,'دقيقة'),cost===minCost?'الأوفر':'',time===minTime?'الأسرع':''].filter(Boolean).join(' · ')))
 }
 case 'service-date':{
  if(c<=b||Date.parse(e)<=Date.parse(a))return 'بلغت أحد الحدّين أو تجاوزته. راجع موعد الصيانة الآن.'
  const deadline=(Date.parse(e)-Date.parse(a))/86400000
  const days=d?Math.floor(Number(((c-b)/d).toPrecision(14))):Infinity
  return join(['المتبقي '+fmt(c-b)+' كم','الموعد التقديري '+day(a,Math.min(days,deadline)),days<deadline?'بحسب المسافة':days===deadline?'يتزامن الحدّان في اليوم نفسه':'بحسب التاريخ'])
 }
 case 'recipe':return join(rows(c,2).map(([name,q])=>name+' · '+Number((q*b/a).toPrecision(10))))
 case 'shift-time':case 'depart':{
  const total=key==='depart'?minutes(a)-b-c:minutes(a)+(b==='طرح'?-1:1)*(c*60+d)
  check(Number.isSafeInteger(total),'أدخل الساعات والدقائق كأعداد صحيحة.')
  const days=Math.floor(total/1440),clock=total-days*1440
  return (key==='depart'?'موعد الخروج ':'')+pad(Math.floor(clock/60))+':'+pad(clock%60)+' · '+(days===0?'اليوم نفسه':days===1?'اليوم التالي':days===-1?'اليوم السابق':(days<0?'قبل ':'بعد ')+counted(Math.abs(days),'يوم',true))
 }
 case 'sum-time':{
  const total=sum(lines(digits(a)).map((line,i)=>{
   check(/^\d{1,8}:[0-5]\d(?::[0-5]\d)?$/.test(line),'راجع المدة في السطر '+(i+1)+' مثل 1:30 أو 1:30:15.')
   const [h,m,s=0]=line.split(':').map(Number)
   return h*3600+m*60+s
  }))
  return secondsText(total)+'\nالساعات بالصيغة العشرية '+fmt(total/3600)
 }
 case 'playback':{
  const actual=ratio(a*60,b)
  return 'وقت المشاهدة '+secondsText(actual)+'\n'+(b>=1?'الوقت الموفر ':'الوقت الإضافي ')+secondsText(Math.abs(a*60-actual))
 }
 case 'parking':{
  check(Number.isInteger(c),'أدخل الدقائق كعدد صحيح.')
  const span=(minutes(b)-minutes(a)+1440)%1440
  const hours=Math.ceil(Math.max(0,span-c)/60)
  return 'مدة الوقوف '+duration(span)+'\nساعات مدفوعة '+hours+'\nالرسوم '+fmt(hours*d)
 }
 case 'commute':{
  check(b<=31,'أيام الحضور الشهرية لا تتجاوز 31.')
  const km=2*a*b,liters=ratio(km,c)
  return 'المسافة '+fmt(km)+' كم\nالوقود '+fmt(liters)+' لتر\nتكلفة الوقود '+fmt(liters*d)+'\nإجمالي الشهر '+fmt(liters*d+b*e)
 }
 case 'discounts':{
  check(a>0,'أدخل سعرًا أكبر من صفر.')
  const original=lineCents(a)
  check(original>0,'السعر أقل من أصغر وحدة نقدية.')
  let amount=original
  const result=lines(b).map(line=>{
   const rate=num(line.replace(/[%٪]$/,''))
   check(rate<=100,'لا يمكن أن تتجاوز النسبة 100٪.')
   amount=percentageOf(amount,rate,true)
   return 'بعد خصم '+rate+'٪ · '+fmt(amount/100)
  })
  return join([...result,'التوفير '+fmt((original-amount)/100),'الخصم الفعلي '+fmt((original-amount)*100/original)+'٪'])
 }
 case 'transfer-time':{
  const [[size,speed]]=aligned([a,c])
  const bits=size*8n*({MB:1n,GB:1000n,TB:1000000n})[b]
  const rate=speed*({Mbps:1n,MBps:8n,Gbps:1000n})[d]
  return 'الوقت التقريبي '+secondsText(wholeRatio(bits,rate,true))
 }
 case 'exam-time':{
  check(c<a,'مدة المراجعة يجب أن تكون أقل من مدة الاختبار.')
  const per=Math.floor((a-c)*60/b)
  check(per>0,'الوقت المتاح أقل من ثانية لكل سؤال.')
  return 'لكل سؤال '+secondsText(per)+'\nابدأ المراجعة بعد '+counted(a-c,'دقيقة',true)+' من بداية الاختبار.'
 }
 case 'bill':return settle(a,b,false)
 case 'trip':return settle(a,0,true)
 case 'countdown':{
  const delta=Math.round((Date.parse(b)-Date.parse(local(new Date())))/86400000)
  return a+' · '+(delta===0?'اليوم':(delta<0?'مضى ':'باقٍ ')+counted(Math.abs(delta),'يوم'))
 }
 case 'fuel':return money('اللترات',ratio(a,b,'لا يمكن الحساب بالرقم 0. اكتب كم كيلومترًا تقطع السيارة بكل لتر.'))+'\n'+money('التكلفة',a/b*c)
 case 'prices':return compare(rows(a,3).map(([name,p,q])=>[name,ratio(p,q)]),'للوحدة')
 case 'zones':return join(lines(b).map(city=>city+' · '+new Date(a).toLocaleString('ar-EG-u-nu-latn',{timeZone:cityZone(city),dateStyle:'medium',timeStyle:'short'})))
 case 'sleep':{
  check(c<=24&&c>0,'اكتب مدة نوم أكبر من 0 ولا تزيد على 24 ساعة.')
  const m=(minutes(a)+Math.round(c*60))%1440
  return 'المدة '+duration((minutes(b)-minutes(a)+1440)%1440)+'\nللمدة المطلوبة استيقظ عند '+pad(Math.floor(m/60))+':'+pad(m%60)
 }
 case 'wa':case 'wa-link':return 'https://wa.me/'+phone(a)+(b?'?text='+encodeURIComponent(b):'')
 case 'thread':{
  check(b>=15,'اختر حدًا لا يقل عن 15.')
  const chars=Array.from(a),out=[]
  for(let i=0;i<chars.length;){
   const prefix=(out.length+1)+'. ',max=b-prefix.length
   let length=Math.min(max,chars.length-i)
   if(i+length<chars.length){
    const space=chars.slice(i,i+length).lastIndexOf(' ')
    if(space>max/2)length=space
   }
   out.push(prefix+chars.slice(i,i+length).join('').trim());i+=length
   while(chars[i]===' ')i++
  }
  return out.join('\n\n')
 }
 case 'format-message':{
  const token=['*','_','~',String.fromCharCode(96).repeat(3)][['عريض','مائل','مشطوب','ثابت العرض'].indexOf(b)]
  return token+a+token
 }
 case 'bio':{
  const text=lines(a).join(b==='سطر'?'\n':b==='نقطة'?' • ':' — ')
  check([...text].length<=c,'النص أطول من الحد. عدد الأحرف الزائدة: '+([...text].length-c))
  return text
 }
 case 'decorate':return join(['【 '+a+' 】','✦ '+a+' ✦','༺ '+a+' ༻','♡ '+a+' ♡','⌜ '+a+' ⌟',a.replace(/[A-Za-z]/g,x=>String.fromCodePoint(x.charCodeAt(0)+(x<'a'?119743:119737)))])
 case 'post':return '@'+a+'\n\n'+b
 case 'vcard':return ['BEGIN:VCARD','VERSION:3.0','FN:'+a.replace(/[\\;,]/g,'\\$&'),'TEL:+'+phone(b),'EMAIL:'+c,'END:VCARD',''].join('\r\n')
 case 'vat':{
  const amount=lineCents(a)
  const [rate,scale]=decimal(b)
  const tax=safeCents(roundRatio(BigInt(amount)*rate,100n*scale+(c==='شامل'?rate:0n)))
  const total=c==='شامل'?amount:safeCents(amount+tax)
  return join([money('قبل الضريبة',(total-tax)/100),money('الضريبة',tax/100),money('الإجمالي',total/100)])
 }
 case 'pricing':{
  check(c<100,'الهامش أقل من 100٪.')
  const p=(a+b)/(1-c/100)
  return money('سعر البيع',p)+'\n'+money('ربح الوحدة',p-a-b)
 }
 case 'offers':return compare(rows(a,4).map(([name,p,r,s])=>{check(r<=100,'اكتب نسبة خصم لا تزيد على 100٪.');return [name,(percentageOf(lineCents(p),r,true)+lineCents(s))/100]}),'شامل الشحن')
 case 'budget':{
  const costs=safeCents(sum(rows(b,2).map(r=>lineCents(r[1]))))
  return money('المصروفات',costs/100)+'\n'+money('المتبقي',(lineCents(a)-costs)/100)
 }
 case 'savings':{
  const [[goal,saved],scale]=aligned([a,b])
  check(Number.isSafeInteger(c)&&c>0,'اكتب عدد أشهر صحيحًا أكبر من 0.')
  return money('شهريًا',goal<=saved?0:wholeRatio((goal-saved)*100n,scale*BigInt(c),true)/100)
 }
 case 'subs':{
  const yearly=sum(rows(a,3,0).map(([,v,t])=>{check(['شهري','سنوي'].includes(t),'اكتب شهري أو سنوي.');return num(v)*(t==='شهري'?12:1)}))
  return money('شهريًا',yearly/12)+'\n'+money('سنويًا',yearly)
 }
 case 'break-even':{
  const margin=lineCents(b)-lineCents(c)
  check(margin>0,'سعر البيع يجب أن يتجاوز تكلفة الوحدة بمقدار 0.01 على الأقل.')
  return counted(Math.ceil(lineCents(a)/margin),'وحدة')
 }
 case 'commission':{
  check(b<=100,'اكتب نسبة عمولة لا تزيد على 100٪.')
  const [unit,amount,fixed]=smallest(a,c),[rate,scale]=decimal(b)
  const fee=roundRatio(amount*rate,100n*scale)+fixed
  return 'العمولة والرسوم '+amountText(fee,unit)+'\nالصافي '+amountText(amount-fee,unit)
 }
 case 'quote':{
  let total=0n
  const items=rows(d,3,0).map(([name,quantity,price])=>{
   const cents=quoteLine(quantity,price)
   total+=cents
   return name+'     '+digits(quantity)+' × '+digits(price)+' = '+quoteMoney(cents)
  })
  return join(['عرض سعر رقم '+c,a+'   ·   '+local(new Date()),'إلى '+b,'',...items,'','الإجمالي '+quoteMoney(total)+' '+e])
 }
 case 'receipt':{
  const [unit,amount]=smallest(c)
  return join(['إيصال استلام رقم '+g,f,'','أقر أنا '+a+' باستلام مبلغ '+amountText(amount,unit)+' '+d+' من '+b,'وذلك مقابل '+e,'','توقيع المستلم __________________'])
 }
 case 'leave':{
  const n=(Date.parse(b)-Date.parse(a))/86400000
  check(n>=0&&n<3660,'اختر نهاية بعد البداية أو في يومها، ومدة لا تزيد على عشر سنوات.')
  const excluded=d?digits(d).split(/[,،\t]/).map(x=>x.trim()):[]
  check(excluded.every(x=>/^\d{4}-\d\d-\d\d$/.test(x)&&Number.isFinite(Date.parse(x))&&day(x,0)===x),'اكتب كل عطلة بهذا الشكل 2026-09-23، وافصل بين العطلات بفاصلة.')
  const off={'الجمعة والسبت':[5,6],'السبت والأحد':[6,0],'الجمعة':[5],'بدون':[]}[c]
  const days=Array.from({length:n+1},(_,i)=>day(a,i)).filter(x=>!excluded.includes(x)&&!off.includes(new Date(x).getUTCDay()))
  return 'أيام العمل '+days.length+' من '+(n+1)
 }
 case 'gpa':{
  const courses=rows(b,3)
  check(courses.every(r=>r[2]>0),'اكتب لكل مقرر ساعات أكبر من 0.')
  check(c<=+a&&courses.every(r=>r[1]<=+a),'اكتب النقاط والمعدل السابق من '+a+'، وليس من 100.')
  const points=sum(courses.map(r=>r[1]*r[2])),hours=sum(courses.map(r=>r[2]))
  return money('الفصلي',points/hours)+'\n'+money('التراكمي',(points+c*d)/(hours+d))
 }
 case 'jobs':{
  const jobs=rows(a,5);check(jobs.length===2,'أدخل وظيفتين.')
  return join(jobs.map(([n,p,x,t,h])=>n+' · الصافي بعد النقل '+fmt(p+x-t)+' · لكل ساعة '+fmt(ratio(p+x-t,h))))
 }
 case 'shifts':case 'study':{
  check(b<=366,'الحد 366 يومًا.')
  const items=lines(c)
  return join(Array.from({length:b},(_,i)=>day(a,i)+' · '+(key==='shifts'?items[i%items.length]:items.slice(Math.ceil(i*items.length/b),Math.ceil((i+1)*items.length/b)).join('، ')||'مراجعة')))
 }
 case 'lateness':{
  const [parts,scale]=aligned(lines(a))
  const total=parts.reduce((n,x)=>n+x,0n)
  return brief([total/(60n*scale),'س'],[Number(total%(60n*scale))/Number(scale),'د'])
 }
 case 'grades':{
  const [[earned,left,target],scale]=aligned([a,b,c])
  const max=earned+left
  check(b>0,'اكتب درجة للاختبار النهائي أكبر من 0.')
  check(c<=100,'اكتب هدفًا لا يزيد على 100.')
  check(max<=100n*scale,'مجموع درجاتك ودرجة الاختبار النهائي أكبر من 100. راجع الرقمين.')
  const need=target>earned?target-earned:0n
  return target>max?'يتجاوز الهدف الحد الممكن '+Number(max)/Number(scale):'المطلوب '+fmt(Number(need)/Number(scale))+' من '+b+' · '+fmt(Number(need)*100/Number(left))+'٪'
 }
 case 'assign':{
  const names=unique(lines(a))
  return join(lines(b).map((t,i)=>names[i%names.length]+' · '+t))
 }
 case 'meeting':return join(['محضر '+a,b,'الحضور '+c,'','جدول الأعمال',list(lines(d)),'','القرارات والمسؤوليات',list(lines(e))])
 case 'priority':{
  const buckets=[[],[],[],[]]
  for(const [t,p,u] of rows(a,3,0)){
   check(['مهمة','عادية'].includes(p)&&['عاجلة','لاحقة'].includes(u),'استخدم مهمة أو عادية، ثم عاجلة أو لاحقة.')
   buckets[(p==='مهمة'?0:2)+(u==='عاجلة'?0:1)].push(t)
  }
  return ['أنجز الآن','خطّط','فوّض','أجّل'].map((x,i)=>x+'\n'+(list(buckets[i])||'—')).join('\n\n')
 }
 case 'keyboard':{
  let en=String.fromCharCode(96)+"qwertyuiop[]asdfghjkl;'zxcvbnm,./",ar='ذضصثقفغعهخحجدشسيبلاتنمكطئءؤرﻻىةوزظ'
  const back=b==='إلى الإنجليزية'
  if(back)[en,ar]=[ar,en]
  return [...(back?a.replaceAll('لا','ﻻ'):a.toLowerCase())].map(x=>ar[en.indexOf(x)]||x).join('').replaceAll('ﻻ','لا')
 }
 case 'sa-phone':return join(unique(saudiPhones(a).map(x=>b==='محلية'?'0'+x.slice(3):b==='دولية'?'+'+x:x)))
 case 'marks':return a.replace(/[\u064b-\u0652\u0670]/g,'')
 case 'stretch':return a.replace(/ـ/g,'')
 case 'links':return join(unique((a.match(/https?:\/\/[^\s<>"']+/gi)||[]).map(s=>s.replace(/[،؛.,!؟)]+$/,''))))||'لم نجد روابط.'
 case 'phones':return join(unique([...digits(a).matchAll(/(?:^|\D)((?:\(?0|(?:\+|00)?966[ -]?\(?)5[ -]?[0-9]\)?(?:[ -]?\d){7})(?!\d)/g)].map(m=>'+'+phone(m[1],true))))||'لم نجد أرقامًا.'
 case 'reading':{
  const words=a.split(/\s+/).length,time=Math.ceil(words*60/b)
  return 'عدد الكلمات '+words+' · '+countedParts([[Math.floor(time/3600),'ساعة'],[Math.floor(time/60)%60,'دقيقة'],[time%60,'ثانية']])
 }
 case 'bullets':return join(a.split(/[\n،,]/).map(x=>x.trim()).filter(Boolean).map((x,i)=>(b==='مرقمة'?i+1+'. ':b==='نقاط'?'• ':'☐ ')+x))
 case 'replace-all':{
  const pairs=new Map(lines(b).map(x=>{const i=x.indexOf('=');check(i>0,'اكتب كل بديل بالشكل قديم=جديد');return [x.slice(0,i),x.slice(i+1)]}))
  check(b.length<=4000&&a.length<=50000,'الحد 50 ألف حرف للنص، و4 آلاف حرف لقائمة الكلمات.')
  const pattern=[...pairs.keys()].sort((x,y)=>y.length-x.length).map(x=>x.replace(/[.*+?^$()|[\]\\]/g,'\\$&')).join('|')
  let length=0
  return a.replace(new RegExp(pattern,'gu'),x=>{const v=pairs.get(x);length+=v.length;check(length<=1000000,'الناتج كبير جدًا.');return v})
 }
 default:throw Error('الأداة غير متاحة.')
 }
}

export function questionPairs(text,quiz){
 const pairs=lines(text).map((line,i)=>{
  const pos=line.indexOf('=')
  const q=line.slice(0,pos).trim(),answer=line.slice(pos+1).trim()
  check(pos>0&&q&&answer,'راجع السؤال والجواب في السطر '+(i+1))
  return [q,answer]
 })
 check(pairs.length>0&&pairs.length<=500,'استخدم من بطاقة واحدة إلى 500 بطاقة.')
 check(unique(pairs.map(x=>x[0])).length===pairs.length,'تكرّر سؤال. ميّز كل سؤال عن الآخر.')
 if(quiz)check(unique(pairs.map(x=>x[1])).length>=3,'أدخل ثلاثة أجوبة مختلفة على الأقل لتوليد الخيارات.')
 return pairs
}
