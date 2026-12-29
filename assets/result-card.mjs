// يعرض نتيجة الأداة في بطاقة: الرقم الأهم أولًا ثم التفاصيل.
// يقرأ نص النتيجة نفسه ولا يحسب شيئًا. إذا لم يتعرّف على النص يعيد null ويبقى مربع النص.
const dot=' · '
const parsers={
 // «عنوان 12 وحدة». العناوين هنا من الأداة نفسها ولا تحتوي أرقامًا.
 first(line){
  if(line.endsWith('.'))return null
  const m=line.match(/^(\D*?[^\d\s×-])\s+((?:× |-)?\d.*)$/)
  return m&&[m[1],m[2]]
 },
 // «اسم كتبه المستخدم 12». الاسم قد يحتوي أرقامًا، فنأخذ آخر رقم فقط.
 last(line){
  const m=line.match(/^(.*\S)\s+(-?[\d,]+(?:\.\d+)?)$/)
  return m&&[m[1],m[2]]
 },
 // «اسم · قيمة»
 dot(line){
  const i=line.lastIndexOf(dot)
  return i>0?[line.slice(0,i),line.slice(i+dot.length)]:parsers.first(line)
 },
 // «اسم · قيمة · قيمة»
 dots(line){
  const i=line.indexOf(dot)
  return i>0?[line.slice(0,i),line.slice(i+dot.length)]:parsers.first(line)
 },
 equals(line){
  const i=line.indexOf(' = ')
  return i>0?[line.slice(0,i),line.slice(i+3)]:null
 },
 trip:(line,i)=>i<2?parsers.first(line):line.includes(dot)?parsers.dots(line):parsers.last(line)
}
// main: بداية السطر الأهم أو موضعه. name: عنوان بديل له. prefix: كلمة قبل عنوانه. names: عناوين لأسطر بلا عنوان.
const cards={
 hotel:{main:'إجمالي الحجز'},
 exchange:{main:2,name:'المبلغ بعد التحويل'},
 baggage:{main:-1,parse:'dot'},
 'travel-budget':{main:'الإجمالي'},
 attendance:{main:['الحضور الحالي','المطلوب حضوره من المتبقي']},
 'hourly-rate':{main:'سعر الساعة المقترح'},
 'project-cost':{main:'قيمة المشروع'},
 delivery:{main:'موعد التسليم'},
 'client-offers':{parse:'dots'},
 guests:{main:'الحد الأعلى للحضور',parse:'dot'},
 'event-cost':{main:'الإجمالي'},
 'order-profit':{main:['الربح','الخسارة']},
 'free-shipping':{main:'ينقص السلة'},
 reorder:{main:'نقطة الطلب'},
 parcel:{main:'الأكبر قبل التقريب'},
 'ad-return':{main:'عائد الإنفاق ROAS'},
 funnel:{main:'نسبة التحويل الكلية',parse:'dots'},
 aspect:{main:args=>args[2]==='العرض'?'الارتفاع':'العرض'},
 engagement:{main:'نسبة التفاعل بالوصول'},
 'floor-area':{main:-1,parse:'dot'},
 tiles:{main:'عدد الكراتين'},
 paint:{main:'عدد العبوات'},
 appliance:{main:'تكلفة الفترة'},
 stock:{main:'أول يوم لا تكفي فيه الكمية'},
 arrival:{main:'الوصول'},
 mileage:{main:1,name:'كفاءة الوقود',names:{2:'معدل الاستهلاك'}},
 'ride-share':{main:['حصة كل شخص','الإجمالي']},
 transport:{parse:'dots'},
 'service-date':{main:'الموعد التقديري'},
 recipe:{parse:'dot'},
 'shift-time':{main:0,name:'الوقت الجديد'},
 'sum-time':{main:0,name:'المجموع'},
 playback:{main:'وقت المشاهدة'},
 depart:{main:'موعد الخروج'},
 parking:{main:'الرسوم'},
 commute:{main:'إجمالي الشهر'},
 discounts:{main:-3,prefix:'السعر النهائي',parse:'dot'},
 'transfer-time':{main:'الوقت التقريبي'},
 'exam-time':{main:'لكل سؤال'},
 bill:{main:-1,parse:'last'},
 trip:{main:'متوسط الحصة',parse:'trip'},
 countdown:{main:0,parse:'dot'},
 fuel:{main:'التكلفة'},
 prices:{main:0,prefix:'الأقل',parse:'dot'},
 zones:{parse:'dot'},
 sleep:{main:'المدة'},
 vat:{main:args=>args[2]==='شامل'?'قبل الضريبة':'الإجمالي'},
 pricing:{main:'سعر البيع'},
 offers:{main:0,prefix:'الأقل',parse:'dot'},
 budget:{main:'المتبقي'},
 savings:{main:'شهريًا'},
 subs:{main:'شهريًا'},
 'break-even':{main:0,name:'نقطة التعادل'},
 commission:{main:'الصافي'},
 leave:{main:'أيام العمل'},
 gpa:{main:'التراكمي'},
 jobs:{parse:'dots'},
 lateness:{main:0,name:'إجمالي التأخير'},
 grades:{main:0},
 reading:{main:1,name:'وقت القراءة',split:dot},
 age:{main:0,name:'العمر'},
 percent:{main:'قيمة النسبة'},
 units:{main:0,parse:'equals'},
 duration:{main:0,name:'المدة'},
 'url-check':{main:'الموقع الحقيقي',parse:'dot'},
 domain:{main:'الموقع الحقيقي',parse:'dot'}
}
export const cardTools=Object.keys(cards)
export const hasCard=key=>Object.hasOwn(cards,key)
export function resultCard(key,text,args=[]){
 if(!text||!hasCard(key))return null
 const {main,name,names={},parse='first',split='\n',prefix}=cards[key]
 const lines=text.split(split).map(line=>line.trim()).filter(Boolean)
 if(lines.length>60)return null
 let at=-1,known=''
 if(typeof main==='number')at=main<0?lines.length+main:main
 else if(main)for(const start of [typeof main==='function'?main(args):main].flat()){
  at=lines.findIndex(line=>line.startsWith(start+' '))
  if(at>=0){known=start;break}
 }
 if(main!==undefined&&!lines[at])return null
 const cells=lines.map((line,i)=>{
  if(names[i])return {label:names[i],value:line}
  const pair=parsers[parse](line,i)
  return pair?{label:pair[0],value:pair[1]}:{text:line}
 })
 if(main===undefined)return cells.some(cell=>cell.label)?{rows:cells}:null
 let {label,value=lines[at]}=cells[at]
 // «نقطة الطلب قطعتان»: لا رقم يفصل العنوان عن قيمته، فنفصل بالعنوان المعروف.
 if(!label&&known){label=known;value=lines[at].slice(known.length+1)}
 if(prefix&&label)label=prefix+dot+label.replace(/^\d+\. /,'')
 if(name)label=name
 if(!label)return null
 // «01:45 · اليوم التالي»: الرقم كبير والملاحظة تحته. «495 يورو»: الوحدة أصغر من الرقم.
 const cut=value.indexOf(dot),note=cut<0?'':value.slice(cut+dot.length)
 if(cut>=0)value=value.slice(0,cut)
 const measured=value.match(/^((?:× )?-?\d[\d,.:/-]*٪?)\s+(\D+)$/)
 return {
  main:{label,value:measured?measured[1]:value,unit:measured?measured[2]:'',note},
  rows:cells.filter((_,i)=>i!==at)
 }
}
export function drawCard(box,data){
 box.replaceChildren()
 box.hidden=!data
 if(!data)return false
 const add=(parent,tag,text='',className='')=>{
  const el=document.createElement(tag)
  if(className)el.className=className
  el.textContent=text
  parent.append(el)
  return el
 }
 // نعزل الرقم حتى تبقى إشارة السالب قبله وعلامة ٪ بعده في السطر العربي.
 const put=(parent,tag,text,className)=>{
  const el=add(parent,tag,'',className)
  const [,number='',rest=text]=text.match(/^(-[\d,.]+|[\d,.]+(?=٪))([\s\S]*)$/)||[]
  if(number)add(el,'bdi',number).dir='ltr'
  el.append(rest)
  return el
 }
 let list
 if(data.main){
  const {label,value,unit,note}=data.main
  list=add(box,'dl')
  const row=add(list,'div','','card-main')
  add(row,'dt',label).dir='auto'
  const dd=add(row,'dd')
  // اسم الموقع بخط أصغر حتى لا ينكسر، فلا يُقرأ example.com على أنه example.co.
  put(dd,'strong',value,value.length>14||/[a-z]\.[a-z]/i.test(value)?'long':'')
  if(unit)dd.append(' '),add(dd,'span',unit)
  if(note)add(row,'dd',note,'card-note')
 }
 for(const {label,value,text} of data.rows){
  if(text){add(box,'p',text);list=null;continue}
  list??=add(box,'dl')
  const row=add(list,'div')
  add(row,'dt',label).dir='auto'
  put(row,'dd',value)
 }
 return true
}
