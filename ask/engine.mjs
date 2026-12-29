// محرك «اسأل بأمان»: يكتشف البيانات الشخصية، ويبدلها برموز، ثم يسترجعها.
// يعمل كله داخل المتصفح دون أي اتصال.
import {GIVEN,FOREIGN,FAMILY,FAMILY_PLAIN,WEAK,COMMON,TITLE,TITLE_SHORT,ROLE,CUE,PLACE,ROYAL,ORG,LABEL,LATIN,LATIN_STOP,LATIN_PLAIN} from './names.mjs'
import {WORDS} from './words.mjs'

export const TYPES={
 name:'اسم',phone:'رقم جوال',id:'رقم هوية',iban:'آيبان',card:'رقم بطاقة',email:'إيميل',
 birth:'تاريخ ميلاد',address:'عنوان سكن',plate:'لوحة سيارة',ref:'رقم مرجعي'
}

/* ---------- تهيئة الحروف ---------- */
const MARKS='\\u064B-\\u065F\\u0670\\u0640',HIDDEN='\\u200B-\\u200F\\u202A-\\u202E\\u2066-\\u2069'
const STRIP=new RegExp('['+MARKS+HIDDEN+']','g')
export const light=word=>word.replace(STRIP,'').replace(/[أإآٱ]/g,'ا').replace(/ة/g,'ه')
// «منتهي» و«هدي» ليستا «منتهى» و«هدى»
const swapYa=word=>word==='منتهي'?word:word.endsWith('ى')?word.slice(0,-1)+'ي':word.endsWith('ي')?word.slice(0,-1)+'ى':word
export const latinDigits=text=>text.replace(/[\u0660-\u0669\u06F0-\u06F9]/g,ch=>String(ch.charCodeAt(0)&15))
const digits=text=>text.replace(/\D/g,'')
export const keyOf=(type,value)=>type+':'+(type==='name'?light(value).replace(/ى/g,'ي').replace(/\s+/g,' ').toLowerCase():value)

const set=words=>new Set([...words].map(light))
const foreign=set(FOREIGN),given=set([...GIVEN,...FOREIGN]),family=set(FAMILY),plain=set(FAMILY_PLAIN),weak=set(WEAK),common=set(COMMON)
const title=set(TITLE),role=set(ROLE),cue=set(CUE),place=set(PLACE),royal=set(ROYAL),org=set(ORG)
const split=text=>text.trim().split(/\s+/)
// صفات ونِسب تصلح عائلة، لكنها ترد كثيرًا وحدها بلا اسم
const familyWeak=set(split('السعيد الشريف الحكيم الشيخ المالك الطويل السالم الخليفة الصباح الفضل الشامي المصري المغربي السوري اللبناني الفلسطيني الاردني اليمني التونسي الجزائري الليبي الهندي السندي الافغاني الكردي البصري البغدادي الاندونيسي العباسي الاموي العلوي الهاشمي الشافعي الراجحي الحبيب الطبيب الصانع القاضي النجار الحداد الخياط الصباغ الحلاق الجزار اللحام السمان الدباغ العطار البيطار الخباز الطحان الطيار الصراف البناي القطان الخطيب الجابر الجبر العقل العقيل المرشد المسند المانع النافع الواصل الوليد الماجد المبارك المحسن المسعود الناجم النعيم الهلال الهلالي الحديثي الشعيبي البدوي الصعيدي الشرقاوي الغربي الجندي المولد الفقير السيف الصقر الجمعة الزيد الحسن الدوس العيد البحر الفارس الغصن الشراري العامر العمر العمار العودة الثقفي الانصاري البسام المشعل السلوم الحمد النمله الخلف الملا الخاطر الهيل النقي الشمالي الجمال النحاس الشاعر الوكيل الحلو الكاس العربي الامام الفار الترك الشرع الجميل الصلح الجسر الحص الحوت الحاج المر المالح السوداني النقيب الصدر الجاف الاحمر الوزير الريفي الطيب الامين الصادق الجراح الكاتب الناظر النقاش الرسام المهندس المعلم الفلاح الطباخ الزجاج البناء التاجر السائق الابيض الاسود الازرق الاصفر القصير الكبير الصغير اليتيم الغريب الاسد الديك الجمل الحصان العصفور النسر الباشا الغزال الطير الاعرج الاخرس الاطرش العجوز النمر اللبان البستاني الصياد المعمار المزين العسال البدر المقبل التركي القصاص الكاشف العزب الوحش المهدي العمران الاعور العقابي المعمر الحواس المغازي الجمالي الملقي المسعد المطوع الدلال الحمال البغال البنا الغنام المحمدي الملاح السقا الفاضل القباني'))
// أفعال تأتي بعد الاسم وترجّح أنه شخص
const verb=set(split('قال قالت يقول تقول ذكر ذكرت طلب طلبت وصل وصلت ارسل ارسلت كتب كتبت اتصل اتصلت رد ردت اخبر اخبرت سال سالت جاء جاءت ذهب ذهبت حضر حضرت غادر غادرت دفع دفعت استلم استلمت سلم سلمت وافق وافقت رفض رفضت وقع وقعت تاخر تاخرت تغيب تغيبت غاب غابت حقق حققت قدم قدمت شارك شاركت اكد اكدت اوضح اوضحت افاد افادت زار زارت وعد وعدت حول حولت سافر سافرت راجع راجعت ابلغ ابلغت يعمل تعمل يريد تريد يطلب تطلب يرغب ترغب يحتاج تحتاج يشكو تشكو يعاني تعاني يقيم تقيم يسكن تسكن يدرس تدرس يستحق تستحق لم لن ليس ليست كان كانت تواصل تواصلت'))
// أقوى القرائن: ما بعدها شخص غالبًا حتى لو صلح كلمة عادية
const strongCue=set(split('يا اسمه اسمها اسمي واسمه واسمها يدعى تدعى المدعو المدعوة سميتي كلم كلمت كلمني كلمتني اخبر اخبرت اخبرني اخبرتني سالت سالني قابلت نقابل نبدا راسلت بلغت ابلغت خل خلي معكم رافقتها رافقته اتصل اتصلت رد ردت بحضور'))
const mine=set(split('عم عمو خال ابلة باسم زميلي زميلتي صديقي صديقتي صاحبي صاحبتي جاري جارتي جارنا اخي اختي اخوي اخوه اخوها اخته اختها اخاه اخاها ابني ابنتي ابنه ابنها ابنته بنتي بنته ولدي ولده ولدها زوجي زوجتي زوجته زوجها والدي والدتي والده والدته امي ابوي عمي عمتي خالي خالتي جدي جدتي جدتها جدها مديري مديرتي مديره محاميها محاميه خطيبتي خطيبي طليقتي طليقي شريكي شريكتي'))
// أفعال يتبعها حرف الجر «علي»: «رد علي بندر»
const takesAla=/^(?:[وف]?(?:رد|ردت|يرد|ترد|اتصل|اتصلت|يتصل|سلم|سلمت|دخل|دخلت|عرض|عرضت|اقترح|اقترحت|ضحك|كذب|احتال|حكم|يجب|صعب|صوته|صوتها|وقع|تاخر|تاخرت|اعتدى|اطلق))$/
// فعل مضارع للغائب: «أسماء تغطي مكانها»
const present=/^(?:س)?[يت][\u0621-\u064A]{2,6}$/
const human=set(split('قال قالت ذكر ذكرت طلب طلبت ارسل ارسلت كتب كتبت اتصل اتصلت رد ردت اخبر اخبرت سال سالت جاء جاءت ذهب ذهبت حضر حضرت غادر غادرت دفع دفعت استلم استلمت وافق وافقت رفض رفضت تغيب تغيبت غاب غابت شارك شاركت افاد افادت زار زارت وعد وعدت سافر سافرت ابلغ ابلغت تواصل تواصلت اخذ اخذت'))
// كلمات شائعة جدًا في الكتابة، ونادرًا ما تكون اسمًا وحدها
const rarely=set(split('تحيه ايه امير قائد كامل باسم خلف شامل فضل عهد ظهور جنه سلام حياه عالم صباح هلال رمضان شعبان رجب خميس ربيع نور كريم طالب مساعد حافظ محفوظ مزيد مفيد ممتاز شديد صديق شاهد مشهور موافق مقبول'))
const notAfterYa=set(split('غالي عزيز حبيب حبيبه حلوه جماعه شباب اخوان ناس رب الله سلام كريم'))
// «يا غالي»: نداء عام، وليس اسمًا
const fond=set(split('غالي حبيب حبيبه حلوه زين جماعه شباب اخوان ناس رب الله سلام'))
// أحياء ومتاجر تشبه العائلات
const town=set(split('المعادي جرير'))
// «عز الدين»، «صفي الدين»: الكلمة الأولى وحدها ليست اسمًا
const deen=set(split('عز صلاح نور علاء بهاء سيف شمس جمال كمال ضياء زين محي محيي شرف تقي صفي نجم فخر تاج حسام عماد بدر برهان ركن شهاب جلال خير سعد نصر ناصر معز معين موفق نظام اسد قطب مجد غياث ظهير'))
// «العبد الله»، «الجار الله»: عائلة من كلمتين
const ofGod=set(split('العبد الجار العطا الضيف الخلف النصر الفتح الجاب المال الفضل الرزق'))
// صفات ومهن: لا نخفيها وحدها حتى لو كانت عائلة شخص في النص
const alone=set(split('القاضي الطبيب الشيخ المالك الخطيب المهندس المعلم الوزير الكاتب الكبير الصغير الطويل القصير الجمعة العيد الاسود الاحمر الابيض الازرق الاصفر المقبل التاجر السائق الوكيل الامام الحاج المبارك الصادق الامين الطيب الفاضل المانع النافع البحر الجميل الشرع الصدر النقاش البناء الرسام المصري المغربي السوري اللبناني الفلسطيني الاردني اليمني التونسي الجزائري الليبي الهندي السوداني العربي التركي الشمالي الغربي الخليفة الفقير السيف'))
// حروف داخل الأسماء الأجنبية: «لوكا دي ماركو»
const turkish=set(split('مسلسل مطعم قهوه فيلم حمام منتج قماش اثاث طراز نادي فريق لاعب مدرب رجل مواطن شاي اكل طعام خبز دوري منتخب شركه مصنع عطر سجاد'))
const particle=set(split('دي دا دو دوس داس ديل ديلا دل فان فون لو لا سان ماك دير اوف'))
const has=(bag,word)=>bag.has(word)||bag.has(swapYa(word))
const isCommon=word=>common.has(word)||common.has('ال'+word)||title.has(word)||role.has(word)||verb.has(word)

const FIELD=new RegExp(light(LABEL.source),'i')

// كلمة عادية: موجودة في قائمة الكلمات بأي صيغة (المشروع، مشروعهم، وللمشروع)
const PRE=['','و','ف','ب','ل','ك','س','ال','وال','فال','بال','كال','لل','ولل','وب','ول','فب','فل','وس','فس'],SUF=['','ها','هم','هما','ه','ي','ك','كم','نا','ني','وا','ون','ين','ان','ات','ت','ته','تها','تي','تين','تان','يه','يا','يات','ا','اتي','اته','اتها','اتهم','وه','وها','ونها','ونه','هن','تم','تهم']
function stems(word){
 const out=new Set()
 for(const p of PRE){
  if(!word.startsWith(p)||word.length-p.length<2)continue
  const w=word.slice(p.length)
  for(const s of SUF){
   if(!w.endsWith(s)||w.length-s.length<2)continue
   const c=w.slice(0,w.length-s.length)
   if(s&&c.length<3&&p)continue
   out.add(c);out.add(c+'ه');if(s)out.add(c+'ى')
   if(/ي$/.test(c))out.add(c.slice(0,-1)+'ى')
   if(/^[يتنا]/.test(c)&&c.length>3){const r=c.slice(1);out.add(r);out.add('ا'+r);out.add(r.replace(/[ويى]$/,'ى'));out.add('ا'+r.replace(/ي$/,'ى'));if(/^.[وي].$/.test(r)||/[وي].$/.test(r)){const h=r.replace(/[وي](.)$/,'ا$1');out.add(h);out.add('ا'+h)}}
  }
 }
 return[...out]
}
// «المدرسي» من «مدرسة»، و«الهجومي» من «هجوم»: صفة وليست عائلة
const adjective=word=>{const b=word.replace(/^ال/,'').replace(/ي$/,'').replace(/ئ$/,'ء');return[b,b+'ه',b+'ا',b+'يا',b+'يه',b+'ات',b.replace(/و$/,'ه')].some(x=>WORDS.has(x))}
const memo=new Map()
// أوزان المصادر والصفات: اعتذار، انطلاق، استعداد، تنظيم، مهذبة
const SHAPE=/^(?:[وف]?(?:ال|لل|[بلك]?))(?:ا.ت.ا.|ان..ا.|است..?ا.|ت..ي.|م...ه|مست...?.|مت....)(?:ه|ات|ي|يه|ا|ين|ون)?$/
function ordinary(word){
 if(SHAPE.test(word))return true
 if(/^ال.{3,}/.test(word)){
  // المعرّف بـ«ال» أدق: «النعيمة» عائلة، و«الأنظمة» كلمة
  const b=word.slice(2)
  return isCommon(word)||[b,b+'ه',b.replace(/(?:يه|ات|ين|ون|ه)$/,''),b.replace(/(?:ات|يه)$/,'ه'),b.replace(/يه$/,'ي')].some(x=>x.length>1&&(WORDS.has(x)||WORDS.has('ال'+x)))
 }
 if(!memo.has(word)){
  if(memo.size>20000)memo.clear()
  memo.set(word,isCommon(word)||cue.has(word)||place.has(word)||org.has(word)||stems(word).some(x=>WORDS.has(x)))
 }
 return memo.get(word)
}

/* ---------- تقسيم النص إلى كلمات ---------- */
const WORD=new RegExp('[A-Za-z\\u00C0-\\u024F\\u0621-\\u063A\\u0641-\\u064A\\u066E-\\u06D3'+MARKS+HIDDEN+'\'’]+','g')
const JUNK=new RegExp('^['+MARKS+HIDDEN+'\'’]+|['+HIDDEN+'\\u0640\'’]+$','g')
function classify(word){
 if(common.has(word)&&!weak.has(word))return''
 if(has(weak,word))return'weak'
 if(has(given,word)||/^عبد.{3,}/.test(word)&&/^عبد(ال|رب)/.test(word))return'given'
 if(has(family,word))return has(familyWeak,word)?'familyWeak':'family'
 return''
}
// «ورقية» من «ورق»، وليست «و» + «رقية». أما «وسامي» فهي «و» + «سامي»
const derived=word=>{const b=word.replace(/(?:يه|ي|ات)$/,'');return b!==word&&WORDS.has(b)&&!classify(b)}
function words(text){
 const out=[]
 for(const m of text.matchAll(WORD)){
  let raw=m[0],s=m.index
  const lead=raw.match(JUNK)?.[0]
  if(lead&&raw.startsWith(lead)){s+=lead.length;raw=raw.slice(lead.length)}
  raw=raw.replace(new RegExp('['+HIDDEN+'\\u0640\'’]+$'),'')
  if(!raw)continue
  // «وPDF»: حرف عربي ملتصق بكلمة لاتينية
  const mixed=raw.match(/^[\u0621-\u064A]{1,3}(?=[A-Za-z])/)
  if(mixed){s+=mixed[0].length;raw=raw.slice(mixed[0].length)}
  const latin=/^[A-Za-z\u00C0-\u024F]/.test(raw)
  const w={s,e:s+raw.length,raw,n:latin?raw.toLowerCase():light(raw),latin,pre:'',tan:/[\u064B\u064C\u064D]/.test(raw)}
  w.cls=latin?'':classify(w.n)
  // حروف تلتصق بالاسم: و ف ب ل، و«للعتيبي»
  const known=w.cls||isCommon(w.n)||has(plain,w.n)||WORDS.has(w.n)||derived(w.n)
  if(!latin&&!known){
   const p=w.n.match(/^([وف]?لل)(.{3,})$/)
   if(p&&(classify('ال'+p[2])||title.has('ال'+p[2])||role.has('ال'+p[2])))Object.assign(w,{pre:p[1],n:'ال'+p[2],cls:classify('ال'+p[2]),lam:true})
   else for(const cut of[1,2]){
    const head=w.n.slice(0,cut),rest=w.n.slice(cut)
    if(!(/^(?:[وفبل]|[وف][بل])$/.test(head))||rest.length<2)continue
    const cls=classify(rest)
    if(cls||isCommon(rest)||mine.has(rest)||place.has(rest)||rest==='ابو'||rest==='ام'||rest==='عبد'){Object.assign(w,{pre:head,n:rest,cls});break}
   }
   if(w.pre){
    // موضع بداية الاسم نفسه بعد الحروف الملتصقة والتطويل
    let need=w.lam?w.pre.length-1:w.pre.length,i=0
    while(need>0&&i<raw.length){if(!new RegExp('['+MARKS+HIDDEN+']').test(raw[i]))need--;i++}
    while(i<raw.length&&new RegExp('['+MARKS+HIDDEN+']').test(raw[i]))i++
    w.s=s+i
   }
  }
  // «ناديًا» كلمة وليست «ناديا»
  if(!latin&&w.cls&&/ا\u064B?$|\u064Bا$/.test(raw)&&/\u064B/.test(raw))w.cls=''
  // «محمدًا»: التنوين لا يغيّر الاسم
  if(!latin&&!w.cls&&/\u064B/.test(raw)&&w.n.endsWith('ا')){const base=w.n.slice(0,-1),cls=classify(base);if(cls==='given'){w.n=base;w.cls=cls}}
  out.push(w)
 }
 return out
}

// للاختيار باللمس: هل الكلمة اسم معروف؟ وهل هي كلمة عادية؟
export const isName=word=>/^(given|family)/.test(classify(word))||has(plain,word)
export const isPlain=word=>WORDS.has(word)||isCommon(word)||cue.has(word)||classify(word)==='weak'

/* ---------- الأسماء ---------- */
function findNames(text,taken){
 const list=words(text),found=[]
 const gap=i=>i<0||i+1>=list.length?null:text.slice(list[i].e,list[i+1].s-(list[i+1].pre?list[i+1].pre.length:0))
 const near=i=>{const g=gap(i);return g!==null&&/^[ \t\u00A0\u200B-\u200F\u2066-\u2069]{1,3}$/.test(g)}
 const before=i=>list[i-1]&&near(i-1)?list[i-1]:null
 const free=(s,e)=>{for(let i=s;i<e;i++)if(taken[i])return false;return true}
 // عنوان الحقل: ما قبل النقطتين في السطر نفسه
 const lineOf=i=>text.lastIndexOf('\n',list[i].s-1)+1
 const label=head=>{const m=head.match(/^[\s\-–•*\d.)]*([^:：]{2,40})[:：]([^:：.؛;]*)$/);return m&&FIELD.test(light(m[1]).trim())?m[2]:null}
 // بنود تحت عنوان مثل «الحضور:»
 const bullet=i=>{
  let end=lineOf(i)
  if(!/^\s*(?:[\-–•*]|\d{1,2}[.)\-])\s*$/.test(text.slice(end,list[i].s)))return false
  for(let n=0;n<40&&end>0;n++){
   const start=text.lastIndexOf('\n',end-2)+1,line=text.slice(start,end-1);end=start
   if(/^\s*(?:[\-–•*]|\d{1,2}[.)\-])/.test(line)||!line.trim())continue
   return label(line.trimEnd())===''
  }
  return false
 }
 // 1: أول كلمة بعد العنوان، 2: اسم آخر في القائمة نفسها
 const field=i=>{
  const tail=label(text.slice(lineOf(i),list[i].s-list[i].pre.length))
  if(tail===null)return bullet(i)?1:0
  if(/^\s*(?:(?:الاستاذ|الأستاذ|السيد|السيدة|د|م|أ)[.\/]?\s+)?$/.test(tail))return 1
  return/[،,]\s*$/.test(tail)||list[i].pre==='و'?2:0
 }
 const lineStart=i=>/^[\s\-–•*\d.)]*$/.test(text.slice(text.lastIndexOf('\n',list[i].s-1)+1,list[i].s))
 const shortTitle=i=>{
  const p=list[i-1]
  return!!p&&!p.latin&&TITLE_SHORT.has(p.raw)&&/^\s*[.\/]\s*$/.test(text.slice(p.e,list[i].s))
 }
 // مكان أو جهة عامة: «شارع أنس بن مالك»، «جامعة الملك سعود»
 const publicPlace=i=>{
  let k=i-1
  for(let n=0;n<3&&k>=0&&near(k);n++,k--){
   const w=list[k].n
   if(place.has(w)||place.has(w.replace(/^ال/,'')))return true
   if(royal.has(w)){if(/^ال(ملك|ملكه|خليفه|رسول|نبي|صحابي|امام)$/.test(w))return true;continue}
   if(title.has(w))continue
   return false
  }
  return false
 }
 const nisba=w=>/^ال.{2,}ي$/.test(w.n)&&!common.has(w.n)&&!title.has(w.n)&&!role.has(w.n)
 // يمد الاسم من الكلمة i إلى آخر كلمة تتبعه
 function extend(i,open){
  let last=i,families=0
  for(let k=i+1;k<list.length&&k-i<16&&near(k-1);k++){
   const w=list[k]
   if(w.latin||w.pre||!free(w.s,w.e))break
   if(/^(بن|ابن|بنت|ال)$/.test(w.n)){
    const next=list[k+1]
    if(next&&next.n==='عبد'&&near(k)&&list[k+2]&&near(k+1)&&/^ال/.test(list[k+2].n)){last=k+=2;continue}
    if(next&&near(k)&&!next.latin&&(w.n==='ال'&&/^آ/.test(w.raw)||!next.pre&&(!common.has(next.n)||next.cls))){last=k+1;k++;if(/^ال/.test(next.n)||w.n==='ال')families++;continue}
    break
   }
   if(w.n==='عبد'&&list[k+1]&&near(k)&&/^ال/.test(list[k+1].n)){last=++k;continue}
   if(/^(ابو|ابا|ابي)$/.test(w.n)&&list[k+1]&&near(k)){last=++k;families++;continue}
   if(ofGod.has(w.n)&&list[k+1]?.n==='الله'&&near(k)){last=++k;families++;continue}
   if(w.n==='السيد'&&!(near(k)&&list[k+1].cls==='given')){last=k;families++;continue}
   if(families&&!/^ال/.test(w.n))break
   if(w.tan&&w.cls==='weak'||!w.cls&&/^[وفبكل]{1,2}[إأ]/.test(w.raw))break
   if(w.cls==='given'||w.cls==='weak'&&!verb.has(w.n)){last=k;continue}
   if(/^family/.test(w.cls)||has(plain,w.n)&&!isCommon(w.n)||has(family,'ال'+w.n)&&!ordinary(w.n)||nisba(w)&&!ordinary(w.n)||has(family,w.n)&&w.n!=='الجمعه'){last=k;families++;continue}
   if(/^(با(?!ل)|بن|بو).{3,}/.test(w.n)&&!isCommon(w.n)&&!w.tan){last=k;families++;continue}
   // «صلاح الدين»، «ضيف الله»
   if(/^(الدين|الله)$/.test(w.n)&&list[k-1].cls){last=k;continue}
   // «فاطمة الزهراء»، «مشعل الأحمد»
   if(/^ال.{3,}/.test(w.n)&&!isCommon(w.n)&&!w.tan&&(has(given,w.n.slice(2))||has(weak,w.n.slice(2)))&&(list[i].cls==='given'||k>i+1)){last=k;families++;continue}
   // كلمة غير معروفة بعد الاسم مباشرة هي عائلة غالبًا
   if(!w.tan&&w.n.length>2&&!ordinary(w.n)&&!present.test(w.n)){last=k;if(/^ال/.test(w.n))families++;continue}
   break
  }
  return last
 }
 function add(i,j,level){
  const s=list[i].s,e=list[j].e
  if(!free(s,e))return false
  found.push({s,e,type:'name',level,from:i,to:j})
  return true
 }
 const rosterEnd=new Map()
 {
  const segs=[];let a=0
  for(let k=0;k<list.length;k++){
   const g=gap(k)
   if(g!==null&&!/[\n،,;؛|•\t(\[]/.test(g))continue
   const line=list.slice(a,k+1);let f=a;a=k+1
   while(f<k&&title.has(list[f].n)&&near(f))f++
   const n=k-f+1,first=list[f]
   let ok=n>1&&n<6&&!line.some(w=>w.latin)
   for(let x=f;ok&&x<=k;x++)if(x<k&&!near(x)||!free(list[x].s,list[x].e)||isCommon(list[x].n)&&!list[x].cls||place.has(list[x].n)||org.has(list[x].n)||cue.has(list[x].n)||x>f&&(list[x].pre||list[x].tan))ok=false
   segs.push({f,k,ok,cls:first.cls,strong:ok&&first.cls==='given'&&(!!list[f+1].cls||has(plain,list[f+1].n)||!ordinary(list[f+1].n))})
  }
  segs.forEach((g,x)=>{
   if(!g.ok||!/^(given|weak)$/.test(g.cls))return
   let near=0;for(let y=Math.max(0,x-8);y<=x+8&&y<segs.length;y++)if(y!==x&&segs[y].strong)near++
   if(near>1)rosterEnd.set(g.f,g.k)
  })
 }
 // اسم أجنبي أو نادر: كلمتان متتاليتان لا نعرفهما
 const odd=w=>!w.latin&&!w.tan&&w.n.length>2&&!/^(?:ال|لل|[وفبك]{1,2}ال)/.test(w.n)&&!isCommon(w.n)&&(w.cls==='given'||w.cls==='weak'&&foreign.has(w.n)||has(plain,w.n)||!w.cls&&!/^و/.test(w.n)&&!ordinary(w.n)&&!present.test(w.n))
 const oddRun=i=>{
  let j=i
  while(j-i<4&&near(j)&&list[j+1]&&!list[j+1].pre){
   if(odd(list[j+1]))j++
   else if(particle.has(list[j+1].n)&&near(j+1)&&list[j+2]&&!list[j+2].pre&&odd(list[j+2]))j+=2
   else break
  }
  return j
 }
 let prevEnd=-1,prevLevel=''
 for(let i=0;i<list.length;i++){
  const w=list[i]
  if(!free(w.s,w.e))continue
  if(w.latin){
   // اسم لاتيني: معروف، أو بعد لقب أو وصف، أو كلمتان بحرف كبير لا نعرفهما
   const cap=x=>x.latin&&/^[A-Z\u00C0-\u00DE]/.test(x.raw)&&!LATIN_STOP.has(x.n)&&!LATIN_PLAIN.has(x.n)
   const p=list[i-1],honor=/^(mr|mrs|ms|miss|dr|eng|prof|sir)$/
   if(!cap(w)||honor.test(w.n)||w.n==='al')continue
   const greeted=p&&p.latin&&(honor.test(p.n)&&/^\.?\s+$/.test(text.slice(p.e,w.s))||/^(dear|hi|hello|hey)$/.test(p.n)&&near(i-1))
   const pointed=!!p&&!p.latin&&(near(i-1)&&(title.has(p.n)||role.has(p.n)||mine.has(p.n)||strongCue.has(p.n))||shortTitle(i))
   let j=i
   while(list[j+1]&&list[j+1].latin&&/^(?:[ \t]|-| ?-)$/.test(text.slice(list[j].e,list[j+1].s))&&j-i<5){
    const n=list[j+1]
    if(/^(al|bin|bint|el|abu|de|van|von|ben)$/.test(n.n)&&list[j+2]?.latin||cap(n))j++
    else break
   }
   const run=list.slice(i,j+1),short=/^[A-Z]{1,4}$/,known=run.some(x=>LATIN.has(x.n))
   const sure=known||greeted||field(i)||pointed&&(j>i||!short.test(w.raw)),guess=run.length>1&&run.length<4&&!run.some(x=>short.test(x.raw))
   if((sure||guess)&&add(i,j,sure?'sure':'maybe')){prevEnd=j;prevLevel=sure?'sure':'maybe';i=j}
   continue
  }
  const p=before(i),pn=p?.n||'',next=near(i)?list[i+1]:null
  if(royal.has(w.n)||publicPlace(i)){
   if(w.cls||royal.has(w.n)){const j=extend(i,false);i=Math.max(i,j)}
   continue
  }
  // الكنية: أبو فلان، أم فلان
  if(/^(ابو|ابا|ابي|ام)$/.test(w.n)&&next&&!next.pre&&!next.latin){
   const kunya=next.cls==='given'||next.cls==='weak'||next.n==='عبد'
   const ok=w.n==='ام'?kunya&&(w.raw[0]==='أ'||w.raw[0]==='ا'):kunya||(w.n==='ابو'&&!common.has(next.n)&&next.n!=='ظبي')
   if(ok&&!(w.n==='ام'&&/^هل|^لا$/.test(next.n))){
    const j=extend(next.n==='عبد'&&near(i+1)?i+2:i+1,false)
    if(add(i,j,'sure')){prevEnd=j;prevLevel='sure';i=j;continue}
   }
  }
  if(w.n==='ابن'&&next&&!next.pre&&!next.latin&&(next.cls||!ordinary(next.n)&&!mine.has(next.n)&&!common.has(next.n))){
   const j=extend(i+1,false)
   if(add(i,j,'sure')){prevEnd=j;prevLevel='sure';i=j;continue}
  }
  const where=field(i),inField=where>0,short=shortTitle(i),titled=title.has(pn)||short
  const beside=prevEnd===i-1&&prevEnd>=0&&(w.pre==='و'||p===null&&/^\s*[،,]\s*$/.test(text.slice(list[i-1]?.e??0,w.s)))
  const joined=beside&&prevLevel==='sure',attached=joined&&!!p&&w.pre==='و'
  const open=where===1
  const sentence=!p&&(lineStart(i)||/[.!؟?:،]\s*$/.test(text.slice(0,w.s-w.pre.length).slice(-4)))
  // «أرسل لي»، «الـ API»، «يا غالي»
  if(!inField&&!titled&&(w.n==='لي'||w.n==='تحيه'&&/^طيب/.test(next?.n||'')||w.n==='ال'&&!/^آ/.test(w.raw)||town.has(w.n)||pn==='يا'&&fond.has(w.n)&&!/^(given|family)/.test(next?.cls||'')))continue
  // «رد علي بندر»: الاسم بندر
  if(w.n==='علي'&&takesAla.test(pn))continue
  // «باسم ناصر»، «ورد الغامدي»: الأولى ليست اسمًا هنا
  if(!inField&&!titled&&!mine.has(pn)&&next&&!next.pre&&(w.n==='باسم'&&next.cls||/^(ورد|وعد|وجد)$/.test(w.n)&&/^family/.test(next.cls)&&!lineStart(i)))continue
  // «مطعم تركي»: صفة وليست اسمًا
  if(w.n==='تركي'&&turkish.has(pn))continue
  if(/^منه$/.test(w.n)&&!/ة$/.test(w.raw)&&!titled&&!inField)continue
  let level='',end=i
  if(w.n==='عبد'&&next&&/^ال/.test(next.n)){end=extend(i+1,open);level='sure'}
  else if(next?.n==='الدين'&&!next.pre&&deen.has(w.n)){end=extend(i+1,open);level='sure'}
  else if(w.cls==='given'){end=extend(i,open);level='sure'}
  else if(w.cls==='weak'){
   end=extend(i,open)
   const tail=list.slice(i+1,end+1),grown=tail.some(x=>/^family|given/.test(x.cls)||/^(بن|بنت|ابن)$/.test(x.n)||/^(الدين|الله)$/.test(x.n)||has(family,x.n)||!ordinary(x.n)&&!x.cls&&(!/^ال/.test(x.n)||nisba(x))),guess=tail.length>0&&!w.tan&&!rarely.has(w.n)
   const follows=next&&!next.pre&&(verb.has(next.n)||present.test(next.n)&&!next.cls&&!common.has(next.n))
   const acts=sentence&&next&&!next.pre&&human.has(next.n)
   const yes=!w.tan&&(acts||inField||titled||mine.has(pn)||strongCue.has(pn)&&!(pn==='يا'&&notAfterYa.has(w.n))||w.pre==='و'&&joined)
   if(grown&&!w.tan||yes)level='sure'
   else if(!w.tan&&(role.has(pn)||org.has(pn))&&follows)level='sure'
   else if(!w.tan&&!(rarely.has(w.n)&&!strongCue.has(pn))&&(role.has(pn)||cue.has(pn)||beside||w.n==='علي'&&!/^ال/.test(next?.n||'')||follows&&(!p||lineStart(i)||w.pre==='و'&&sentence)))level='maybe'
   else if(!w.tan&&!p&&next?.pre==='و'&&next.cls==='weak'&&!next.tan&&lineStart(i))level='maybe'
   else if(lineStart(i)&&!w.tan&&(end>i||/^\s*(?:[:：\n]|$)/.test(text.slice(w.e))))level='maybe'
   // «رجاء أمين»: اسمان يصلحان كلمتين عاديتين
   if(!level&&guess)level='maybe'
   // «لبدر وعبدالله»
   if(!level&&!w.tan&&next?.pre==='و'&&next.cls==='given'&&!next.tan)level='maybe'
   if(!level)end=i
  }
  else if(/^ال.{3,}/.test(w.n)&&!title.has(w.n)&&next?.n==='بن'&&near(i+1)&&list[i+2].cls){end=extend(i,false);level='sure'}
  else if(w.cls==='family'){end=extend(i,open);level='sure'}
  else if(w.cls==='familyWeak'){if(titled||inField||strongCue.has(pn)||mine.has(pn))level='sure'}
  else if(w.n.length>2&&!w.tan&&!ordinary(w.n)){
   // كلمة غير معروفة: القرينة وحدها هي الدليل
   const al=/^ال/.test(w.n)
   end=extend(i,open)
   const named=end>i&&list.slice(i+1,end+1).some(x=>x.cls==='given'||x.cls==='family'||/^(بن|بنت|ابن)$/.test(x.n))
   if(inField||short)level='sure'
   else if(named&&!al)level='sure'
   else if(titled||mine.has(pn)||strongCue.has(pn)||attached&&!present.test(w.n))level=al&&!nisba(w)?'maybe':'sure'
   else if((role.has(pn)||cue.has(pn))&&(!al||nisba(w))&&!present.test(w.n))level='maybe'
   else if(!al&&/^family/.test(next?.cls)&&!next.pre&&!present.test(w.n))level='maybe'
   if(!level&&odd(w)&&!org.has(pn)){const j=oddRun(i);if(j>i){end=j;level='maybe'}}
   if(!level&&/^(?:ال.{4,}ي|بو(?!ابه).{4,})$/.test(w.n)&&!org.has(pn)&&!adjective(w.n))level='maybe'
   if(!level)end=i
  }
  const row=rosterEnd.get(i)
  if(row>end){end=row;level=level==='sure'||w.cls==='given'?'sure':'maybe'}
  if(level&&add(i,end,level)){prevEnd=end;prevLevel=level;i=end}
 }
 // إذا ثبت الاسم مرة، أخفينا أجزاءه في بقية النص
 const parts=new Set()
 for(const f of found)if(f.level==='sure')for(let k=f.from;k<=f.to;k++){const x=list[k];if(x.latin||x.n.length<3||x.n==='منه'||list[k-1]?.n==='عبد')continue;if(x.cls?!rarely.has(x.n):f.to>f.from&&x.n.length>3&&!ordinary(x.n)&&!/^(بن|ابن|بنت|ابو|عبد|الدين|الله)$/.test(x.n))parts.add(x.n)}
 for(const f of found)if(f.level==='maybe'&&f.from===f.to&&parts.has(list[f.from].n))f.level='sure'
 const used=new Uint8Array(text.length)
 for(const f of found)used.fill(1,f.s,f.e)
 list.forEach((w,i)=>{
  if(!w.latin&&!w.tan&&parts.has(w.n)&&!used[w.s]&&free(w.s,w.e)&&!publicPlace(i)&&!alone.has(w.n))found.push({s:w.s,e:w.e,type:'name',level:/eak$/.test(w.cls)?'maybe':'sure'})
 })
 return found.map(({s,e,type,level})=>({s,e,type,level}))
}

/* ---------- الأرقام والبريد (المنطق نفسه في «نظّف نصك») ---------- */
/* >>> كاشف الأرقام والبريد: نسخة واحدة في «اسأل بأمان» و«نظّف نصك» و«نظّف جدولك» و«أخفِ بيانات مستند».
   عدّله في qa/hiding/detector.js وحده، ثم شغّل: node qa/hiding/sync.mjs */
var XBA_NUMBERS = (function () {
  var SPACE = ' \\t\\u00A0\\u2000-\\u200A\\u202F\\u00AD\\u200B-\\u200F\\u202A-\\u202E\\u2060\\u2066-\\u2069\\uFEFF', DASH = '\\-\\u2010-\\u2015\\u2212', S = '[' + SPACE + ']';
  // ما يكتبه الناس بين خانات الرقم الواحد. الفاصلة لا تُقبل إلا ملتصقة بالخانتين
  var ANY = '(?:[' + SPACE + DASH + '._/()\\u066B\\u00B7\\u2022]{1,4}|[,\\u066C])?';
  // الأضيق، للأرقام التي لا نعرف طولها: النقطة أو الشرطة مع مسافة بعدها تنهي الرقم
  var NEAR = '(?:' + S + '{1,2}|' + S + '?[' + DASH + ']' + S + '?|[._/,\\u066B\\u066C]|' + S + '{0,2}\\(|\\)' + S + '{0,2})?';
  var YEAR = '(?:1[34]|19|20)\\d\\d', END = '(?!\\d)';
  function n(count, gap) { return '(?:' + (gap || ANY) + '\\d){' + count + '}'; }
  function re(source) { return new RegExp(source, 'gi'); }

  var D = '(' + S + '?[' + DASH + '/.]' + S + '?)';
  var DATES = [
    re('\\d{1,2}' + D + '\\d{1,2}\\1' + YEAR + END), re(YEAR + D + '\\d{1,2}\\1\\d{1,2}' + END),
    re('\\d{1,2}([' + DASH + '/.])\\d{1,2}\\1\\d\\d' + END), re('\\d{1,2}:\\d\\d(?::\\d\\d)?' + END)
  ];
  var IBAN_LEN = { SA:24, AE:23, EG:29, JO:30, KW:30, QA:29, BH:22, OM:23, LB:28, IQ:23, TN:24, PS:29, LY:25, MR:27, SD:18, DZ:26, MA:28, YE:30, GB:22, DE:22, FR:27, TR:26, PK:24, IT:27, ES:24, NL:18 };
  var IBAN = re('[A-Z]{2}\\d\\d'), GAP = new RegExp('[' + SPACE + DASH + '._/]');
  var CARDS = [re('\\d{4}(?:' + ANY + '\\d{4}){3}' + END), re('3[47]\\d\\d' + ANY + '\\d{6}' + ANY + '\\d{5}' + END)];
  var SAUDI = re('\\(?(?:(?:\\+|00)' + ANY + '966' + ANY + '(?:0' + ANY + ')?|966' + ANY + '0?|0' + ANY + ')5' + n(8) + END);
  var WORLD = re('\\(?(?:\\+|00)' + ANY + '[1-9]' + n('7,13') + END);
  var LOCAL = [
    re('(?:971' + ANY + '5' + n(8) + '|965' + ANY + '[4-9]' + n(7) + '|97[34]' + ANY + '[3-7]' + n(7) + '|968' + ANY + '[79]' + n(7) + ')' + END),   // الخليج دون علامة +
    re('\\(?0' + ANY + '1' + ANY + '[0125]' + n(8) + END), re('\\(?0' + ANY + '7' + ANY + '[3-9]' + n(8) + END), re('\\(?0' + ANY + '7' + ANY + '[789]' + n(7) + END),                                             // مصر والعراق والأردن
    re('\\(?(?:(?:\\+|00)?966' + ANY + ')?0' + ANY + '1' + ANY + '[1-46-7]' + n(7) + END)                                                                              // الهاتف الثابت السعودي
  ];
  var IDS = [
    [re('784' + n(12) + END)], [re('[12]\\d{9}' + END)],
    [re('[23]' + n(13) + END), egypt], [re('[123]' + n(11) + END), kuwait]
  ];
  var ID_WORD = re('(?:(?:رقم\\s*)?(?:ال)?[هبي]وي(?:ة|ه|تي|ته|تك|تها)(?![\\u0621-\\u064A])|الرقم\\s*(?:الوطني|القومي|المدني|الشخصي)|السجل\\s*المدني' +
    '|(?:ال)?بطاقة\\s*(?:ال)?(?:شخصية|مدنية|موحدة|وطنية|ذكية|هوية)|[إا]قام(?:ة|ه|تي|ته|تها)|جواز(?:ي|ه|ها)?|passport|CPR|QID|Civil\\s*ID|National\\s*ID|\\bID\\s*(?:No\\.?|Number|#))' +
    '([^0-9\\n]{0,20}?)([A-Z]{0,2}' + S + '?\\d' + n('5,14', NEAR) + ')' + END);
  var PHONE_WORD = re('(?:جو[\\u0651]?ال|مو?بايل|هاتف|هواتف|تلفون|تليفون|واتس|رقم(?:ي|ه|ها|ك)(?![\\u0621-\\u064A])|تواصل|[إا]?تصل|[إا]تصال|كلمني|\\b(?:mobile|phone|telephone|tel|whats\\s?app|cell|call)\\b)' +
    '([^0-9+\\n]{0,20}?)(\\(?\\d' + n('7,12', NEAR) + ')' + END);
  // كلمات بين «جوالي» والرقم تعني أن الرقم لشيء آخر
  var OTHER = /طلب|فاتور|شحن|تتبع|تاريخ|موعد|ساع[ةه]|مبلغ|سعر|رصيد|قيم[ةه]|حساب|مرجع|تذكر|حجز|عقد|بخصوص|order|invoice|price|date|ref|amount|total/i;
  var PRICE = /(?:سعر|ثمن|قيم[ةه]|شراء|بيع|تكلف[ةه]|رسوم|مبلغ)\s+(?:رقم\s+)?(?:ال)?$/;
  var MONEY = new RegExp('^' + S + '{0,2}(?:ريال|ر\\.?' + S + '?س|﷼|درهم|د\\.?إ|دينار|د\\.?ك|جنيه|دولار|يورو|ليرة|مليون|SAR|SR\\b|AED|KWD|BHD|QAR|OMR|EGP|USD|EUR|[$€£%٪])', 'i');
  var GROUPED = re('\\d(?:[' + SPACE + DASH + '._/]?\\d){8,9}' + END), SHAPES = ' 433 334 343 244 442 55 46 64 37 73 19 1441 ';
  var NEXT = new RegExp('^' + S + '{0,2}(?:[/،,|\\-]|أو|او|و|or|and)?' + S + '{0,2}(\\d{7,9})' + END, 'i');
  var CHAIN = re('\\d(?:(?:' + S + '{1,2}|' + S + '?[' + DASH + '/]' + S + '?|[._(),*\\u066B\\u066C]{1,2})?\\d)+');
  var LINK = re('https?://[^\\s]+'), HANDLE = re('@[A-Z0-9_](?:[A-Z0-9_.]{1,28}[A-Z0-9_])');

  function digits(s) { return s.replace(/\D/g, ''); }
  function groups(s) { return s.match(/\d+/g) || []; }
  function luhn(d) {
    var sum = 0, i, x;
    for (i = 0; i < d.length; i++) { x = +d.charAt(d.length - 1 - i); if (i % 2) x = x > 4 ? x * 2 - 9 : x * 2; sum += x; }
    return sum % 10 === 0;
  }
  function mod97(v) {
    var s = v.slice(4) + v.slice(0, 4), r = 0, i, x;
    for (i = 0; i < s.length; i++) { x = parseInt(s.charAt(i), 36); r = (r * (x > 9 ? 100 : 10) + x) % 97; }
    return r === 1;
  }
  function day(y, m, d) { var t = new Date(Date.UTC(y, m - 1, d)); return m > 0 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d; }
  function egypt(d) { return day((d.charAt(0) === '2' ? 1900 : 2000) + +d.slice(1, 3), +d.slice(3, 5), +d.slice(5, 7)) && / (?:0[1-4]|1[1-9]|2[1-9]|3[1-5]|88) /.test(' ' + d.slice(7, 9) + ' '); }
  function kuwait(d) {
    var w = [2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2], sum = 0, i;
    for (i = 0; i < 11; i++) sum += w[i] * +d.charAt(i);
    return 11 - sum % 11 === +d.charAt(11) && day(1700 + +d.charAt(0) * 100 + +d.slice(1, 3), +d.slice(3, 5), +d.slice(5, 7));
  }
  // «2021 2022 2023» سنوات، و«01 02 03 04» عدّ متسلسل: ليست رقم أحد
  function listed(raw) {
    var g = groups(raw), i, step;
    if (g.length < 2) return false;
    for (i = 0; i < g.length && new RegExp('^' + YEAR + '$').test(g[i]); i++);
    if (i === g.length) return true;
    step = g[1] - g[0];
    for (i = 1; i < g.length && g[i].length === g[0].length && g[i] - g[i - 1] === step; i++);
    return i === g.length && g.length > 3 && step !== 0 && Math.abs(step) <= 100;
  }
  function thousands(raw) { return /^\d{1,3}(?:([.,\u066B\u066C])\d{3})(?:\1\d{3})+$/.test(raw); }
  function dated(raw) {                                          // يوم وشهر معقولان، بأي ترتيب
    var g = groups(raw).map(Number), a = g[0], b = g[1];
    if (raw.indexOf(':') > 0) return true;
    if (a > 1000) return g[1] > 0 && g[1] < 13 && g[2] > 0 && g[2] < 32;
    return a > 0 && b > 0 && a < 32 && b < 32 && (a < 13 || b < 13);
  }

  // البريد: نقف عند كل @ ثم نتمدد إلى الجهتين، فلا يبطؤ النص الطويل
  var LATIN = 'A-Za-z0-9\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u024F\\u0300-\\u036F', ARABIC = '0-9\\u0621-\\u063A\\u0641-\\u0669\\u0670-\\u06D3';
  var UNSEEN = /[\u00AD\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/, WORDY = new RegExp('[' + LATIN + ']'), PLAIN = new RegExp('[' + LATIN + '._%+\\-]');
  var JOINT = /['\u2018\u2019\u02BC\uFF07`\u00B4&]/, ARABIC_WORD = new RegExp('[' + ARABIC + '._\\-]');
  var HOST = new RegExp('^(?:(?:[' + LATIN + '\\-]+\\.)+(?:xn--[a-z0-9\\-]*[a-z0-9]|[a-z\\u00C0-\\u024F]{2,})|(?:[' + ARABIC + '\\-]+\\.)+[\\u0621-\\u064A]{2,})', 'i');
  function mails(norm, taken) {
    var out = [], last = 0, at = norm.indexOf('@'), s, s0, k, m, low;
    function free(i) { return i >= low && !(taken && taken[i]); }
    for (; at !== -1; at = norm.indexOf('@', at + 1)) {
      m = at < last ? null : HOST.exec(norm.slice(at + 1, at + 256));
      if (!m || taken && taken[at]) continue;
      s = at; low = Math.max(last, at - 128);
      while (free(s - 1)) {
        if (PLAIN.test(norm.charAt(s - 1))) { s--; continue; }
        // الفاصلة العليا من العنوان إذا كان قبلها حرف، وإلا فهي علامة اقتباس
        k = s - 1;
        while (free(k) && s - k < 5 && (UNSEEN.test(norm.charAt(k)) || JOINT.test(norm.charAt(k)))) k--;
        if (k === s - 1 || !free(k) || !WORDY.test(norm.charAt(k))) break;
        s = k;
      }
      if (s === at) while (free(s - 1) && ARABIC_WORD.test(norm.charAt(s - 1))) s--;
      s0 = s;
      while (s < at && (last && s0 === last ? /[._%+\-]/ : /\./).test(norm.charAt(s))) s++;
      if (s === at) continue;
      last = at + 1 + m[0].length;
      out.push({ s: s, e: last });
    }
    return out;
  }

  // ينظر إلى النص بعد حجب ما أُخذ منه: الحجب سطر جديد، فلا يمتد رقم عبره
  function reader(norm, taken) {
    var self = { text: norm, spans: [] }, holes = [];
    function flush() {
      if (!holes.length) return;
      var out = '', at = 0;
      holes.sort(function (a, b) { return a[0] - b[0]; });
      holes.forEach(function (h) { if (h[1] <= at) return; var s = Math.max(at, h[0]); out += self.text.slice(at, s) + '\n'.repeat(h[1] - s); at = h[1]; });
      self.text = out + self.text.slice(at); holes = [];
    }
    self.hole = function (s, e) { holes.push([s, e]); };
    self.claim = function (s, e, type, suspect) { self.spans.push({ s: s, e: e, type: type, suspect: !!suspect }); holes.push([s, e]); };
    // يمر على كل تطابق لا يبدأ من وسط رقم. إذا رُفض أكملنا من الحرف التالي
    self.each = function (pattern, take) {
      var m, end;
      flush(); pattern.lastIndex = 0;
      while ((m = pattern.exec(self.text)) !== null) {
        end = /\d/.test(m[0].charAt(0)) && /\d/.test(self.text.charAt(m.index - 1)) ? 0 : take(m, self.text);
        pattern.lastIndex = end ? Math.max(end === true ? 0 : end, m.index + m[0].length) : m.index + 1;
      }
      flush();
    };
    if (taken) for (var i = 0, s; i < taken.length; i++) if (taken[i]) { s = i; while (taken[i]) i++; holes.push([s, i]); }
    return self;
  }
  function dates(r) {
    DATES.forEach(function (pattern) {
      r.each(pattern, function (m, text) {
        var sep = (m[1] || '').trim(), e = m.index + m[0].length;
        if (!dated(m[0]) || sep && (text.charAt(e) === sep && /\d/.test(text.charAt(e + 1)) || text.charAt(m.index - 1) === sep && /\d/.test(text.charAt(m.index - 2)))) return false;
        r.hole(m.index, e); return true;
      });
    });
  }

  function find(norm, taken) {
    var r = reader(norm, taken);
    // يأخذ الرقم دون قوس مفتوح لم يُغلق
    function phone(s, raw, text) {
      if (raw.charAt(0) === '(' && raw.indexOf(')') < 0) { s++; raw = raw.slice(1); }
      var e = s + raw.length, tail = groups(raw).pop().length, m;
      r.claim(s, e, 'phone');
      while (tail > 6 && tail < 10 && (m = NEXT.exec(text.slice(e, e + 24))) && m[1].length === tail && !MONEY.test(text.slice(e + m[0].length, e + m[0].length + 8))) {
        r.claim(e + m[0].length - tail, e + m[0].length, 'phone'); e += m[0].length;
      }
      return e;
    }
    function money(text, e) { return MONEY.test(text.slice(e, e + 10)); }

    r.each(IBAN, function (m, text) {
      var s = m.index, pos = [], v = '', gap = 0, i, k, ch, known, sizes = [], e;
      if (/[A-Za-z0-9]/.test(text.charAt(s - 1)) && !/iban$/i.test(text.slice(Math.max(0, s - 4), s))) return false;
      for (i = s; i < text.length && pos.length < 34; i++) {
        ch = text.charAt(i);
        if (/[A-Za-z0-9]/.test(ch)) { pos.push(i); v += ch.toUpperCase(); gap = 0; } else if (GAP.test(ch) && gap < 3) gap++; else break;
      }
      known = IBAN_LEN[v.slice(0, 2)];
      if (known) sizes = [known]; else for (k = 34; k > 14; k--) sizes.push(k);
      for (k = 0; k < sizes.length; k++) {
        if (v.length < sizes[k]) continue;
        e = pos[sizes[k] - 1] + 1;
        if (!/[A-Za-z0-9]/.test(text.charAt(e)) && mod97(v.slice(0, sizes[k]))) { r.claim(s, e, 'iban'); return e; }
      }
      // رمز دولة نعرفه وبعده أرقام كثيرة: آيبان فيه خطأ، نخفيه كله ونعلّمه
      if (!known || !/^\d{12,}/.test(v.slice(2))) return false;
      k = 2; while (/\d/.test(v.charAt(k))) k++;
      if (k > known && !/[A-Za-z0-9]/.test(text.charAt(pos[known - 1] + 1))) k = known;
      e = pos[k - 1] + 1; while (/[A-Za-z0-9]/.test(text.charAt(e))) e++;
      r.claim(s, e, 'iban', true); return e;
    });
    CARDS.forEach(function (pattern) {
      r.each(pattern, function (m) {
        if (listed(m[0]) || /,|^\d{8}\D+\d{8}$/.test(m[0])) return false;          // «99123456 / 99123457» رقمان، لا بطاقة
        r.claim(m.index, m.index + m[0].length, 'card', !luhn(digits(m[0]))); return true;
      });
    });
    dates(r);
    r.each(SAUDI, function (m, text) {
      if (/^0[.,\u066B]\d+$/.test(m[0]) || listed(m[0]) || /^\d\d?(?:,\d\d?)+$/.test(m[0])) return false;
      return phone(m.index, m[0], text);
    });
    r.each(WORLD, function (m, text) {
      var number = m[0].replace(/^[^\d]*/, '');
      if (m[0].charAt(0) === '0' && /\d[.,:]$/.test(text.slice(Math.max(0, m.index - 2), m.index))) return false;       // «500.00» كسر مبلغ
      if (/^(?:\d\d?|1[0-7]\d|180)[.\u066B]\d{4,8}$/.test(number) || /^\d{1,3}(?:,\d{3})+$/.test(number)) return false;   // إحداثيات أو مبلغ
      return phone(m.index, m[0], text);
    });
    LOCAL.forEach(function (pattern) {
      r.each(pattern, function (m, text) { return listed(m[0]) || /,|^0[.\u066B]\d+$/.test(m[0]) ? false : phone(m.index, m[0], text); });
    });
    IDS.forEach(function (rule) {
      r.each(rule[0], function (m, text) {
        if (listed(m[0]) || rule[1] && !rule[1](digits(m[0])) || /(?:^|\D)0[.,\u066B]$/.test(text.slice(Math.max(0, m.index - 3), m.index))) return false;
        r.claim(m.index, m.index + m[0].length, 'id'); return true;
      });
    });
    // رقم بعد كلمة تدل عليه. إذا كانت أول مجموعة طويلة فهي الرقم كله، وما بعدها لشيء آخر
    function worded(m, text, type) {
      var raw = m[2], e = m.index + m[0].length, s = e - raw.length, first = /^\D*\d+/.exec(raw)[0], size = digits(raw).length;
      if (OTHER.test(m[1]) || PRICE.test(text.slice(Math.max(0, m.index - 16), m.index))) return false;
      if (/^[A-Za-z]/.test(raw) && /[A-Za-z]/.test(text.charAt(s - 1))) return false;
      if (digits(first).length > 7 && !/^\S?\d\d?$/.test(raw.slice(first.length)) && !(type === 'id' ? size === 10 && /^[12]/.test(digits(raw)) : size === 9 && /^5/.test(digits(raw)))) { raw = first; e = s + raw.length; }
      if (/\D/.test(raw.replace(/^\D+/, '')) && (size < 8 || listed(raw) || money(text, e) || thousands(raw) && size !== 10)) return false;
      if (type === 'phone') return money(text, e) ? false : phone(s, raw, text);
      while (/\s/.test(raw.charAt(0))) { s++; raw = raw.slice(1); }
      r.claim(s, e, type); return e;
    }
    r.each(ID_WORD, function (m, text) { return worded(m, text, 'id'); });
    r.each(PHONE_WORD, function (m, text) { return worded(m, text, 'phone'); });
    // دون كلمة قبله: نعرفه من تقسيمه، مثل «55 123 4567» و«1023 456 789»
    r.each(GROUPED, function (m, text) {
      var g = groups(m[0]), shape = g.map(function (x) { return x.length; }).join(''), seps = m[0].replace(/\d/g, ''), e = m.index + m[0].length;
      if (g.length < 2 || g.length === 2 && seps === '.' || seps !== seps.charAt(0).repeat(seps.length) || listed(m[0]) || money(text, e)) return false;
      if (/\d[ ._\/\-]$/.test(text.slice(Math.max(0, m.index - 2), m.index)) || /^[ ._\/\-]\d/.test(text.slice(e, e + 2))) return false;
      if (/^5/.test(m[0]) && (shape === '234' || shape === '27')) return phone(m.index, m[0], text);
      if (!/^[12]/.test(m[0]) || SHAPES.indexOf(' ' + shape + ' ') < 0) return false;
      r.claim(m.index, e, 'id'); return true;
    });
    return r.spans.sort(function (a, b) { return a.s - b.s; });
  }

  // ما بقي ظاهرًا ويستحق نظرة: أرقام طويلة لا نعرف نوعها، وحسابات تبدأ بـ@
  function rest(norm, taken) {
    var r = reader(norm, taken), out = [];
    r.each(LINK, function (m) { r.hole(m.index, m.index + m[0].length); return true; });
    dates(r);
    r.each(HANDLE, function (m, text) {
      if (/[A-Za-z0-9._%+\-]/.test(text.charAt(m.index - 1))) return false;
      out.push({ s: m.index, e: m.index + m[0].length }); r.hole(m.index, m.index + m[0].length); return true;
    });
    r.each(CHAIN, function (m, text) {
      var raw = m[0], e = m.index + raw.length, g = groups(raw), size = digits(raw).length, longest = g.reduce(function (top, x) { return Math.max(top, x.length); }, 0);
      var before = text.slice(Math.max(0, m.index - 2), m.index);
      if (size < 7 || g.length > 1 && longest < 7 && (size < 9 || longest < 3)) return true;
      if (listed(raw) || MONEY.test(text.slice(e, e + 10)) || /[$€£﷼]\s?$/.test(before)) return true;
      if (raw.split(/[\s\-\u2010-\u2015]+/).every(function (x) { return /^\d{1,3}(?:[,\u066C]\d{3})+(?:[.\u066B]\d+)?$/.test(x); }) || /^\d{1,6}[.\u066B]\d+$/.test(raw) || /^\d+[.\u066B]\d\d$/.test(raw)) return true;                 // مبلغ أو كسر
      if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(raw) && g.every(function (x) { return +x < 256; })) return true;                     // عنوان جهاز
      out.push({ s: m.index, e: e }); return true;
    });
    return out.sort(function (a, b) { return a.s - b.s; });
  }
  return { find: find, rest: rest, mails: mails };
})();
/* <<< نهاية كاشف الأرقام */
const REF_KEY=/(?:رقم\s*(?:ال)?(?:ملف|طلب|فاتورة|جواز|عضوية|حساب|وثيقة|بوليصة|معاملة|قضية|شحنة|تتبع|حجز|سجل|عقد|صك|موظف|بلاغ|تذكرة|اشتراك)[^0-9A-Za-z\n]{0,24}|(?:ال)?(?:طلب|فاتورة|ملف|جواز|حجز|شحنة|صك|بلاغ|معاملة)[يهةا]?\s*رقم\s*[:：#]?\s*|(?:order|invoice|passport|file|booking|account|policy|ticket)\s*(?:no\.?|number|#|id)\s*[:：#]?\s*)([A-Za-z]{0,5}[-\/]?\d[\dA-Za-z\-\/]{2,24})/gi
const DATE='(?:\\d{1,4}\\s*[\\/\\-.]\\s*\\d{1,2}\\s*[\\/\\-.]\\s*\\d{1,4}|\\d{1,2}\\s+[\\u0621-\\u064A]{3,8}\\s+\\d{4}|(?:13|14|19|20)\\d{2})'
const BIRTH=new RegExp('(?:(?:تاريخ\\s*)?(?:ال)?ميلاد(?:ي|ه|ها)?|مواليد|ولدت?(?:\\s*في)?|birth(?:\\s*date)?|dob)[^0-9\\n]{0,16}?('+DATE+')(?!\\d)','gi')
const PLATE=/(^|[^\u0621-\u064A])((?:[ابحدرسصطعقكلمنهويىأ]\s){2,3}\s?\d{1,4}|\d{1,4}\s(?:[ابحدرسصطعقكلمنهويىأ]\s){2}[ابحدرسصطعقكلمنهويىأ])(?![\u0621-\u064A\d])/g
const PLATE_KEY=/(?:لوح(?:ة|ه|تي|ته|تها))[^\n0-9]{0,17}?[^\n0-9\u0621-\u064A]((?:[\u0621-\u064A]\s?){3}\d{1,4}|\d{1,4}(?:\s?[\u0621-\u064A]){3}|[A-Z]{3}\s?\d{1,4})(?![\u0621-\u064A\d])/g
const PART='(?:(?:ال)?(?:حي|شارع|طريق|مبنى|عمارة|عماره|شقة|شقه|فيلا|بناية|دور|طابق|بلوك|قطعة|وحدة)|الرمز\\s*البريدي|ص\\.?\\s?ب\\.?)(?:\\s*رقم)?\\s*[:：]?\\s*[^،,.\\n؛;:()]{1,28}?'
const ADDRESS=new RegExp('(^|[^\\u0621-\\u064A])'+PART+'(?:\\s*[،,\\-–]\\s*'+PART+')+(?=\\s*[،,.\\n؛;()]|$)','g')
function findNumbers(text,taken){
 const norm=latinDigits(text),found=[]
 const claim=(s,e,type,level='sure')=>{
  for(let i=s;i<e;i++)if(taken[i])return false
  taken.fill(1,s,e);found.push({s,e,type,level});return true
 }
 for(const m of XBA_NUMBERS.mails(norm,taken))claim(m.s,m.e,'email')
 for(const m of norm.matchAll(BIRTH))claim(m.index+m[0].length-m[1].length,m.index+m[0].length,'birth')
 for(const m of norm.matchAll(REF_KEY))if(!/^\d{1,2}[\/\-]\d/.test(m[1]))claim(m.index+m[0].length-m[1].length,m.index+m[0].length,'ref')
 for(const n of XBA_NUMBERS.find(norm,taken))claim(n.s,n.e,n.type)
 for(const m of norm.matchAll(PLATE_KEY))claim(m.index+m[0].length-m[1].length,m.index+m[0].length,'plate')
 for(const m of norm.matchAll(PLATE)){const s=m.index+m[1].length;claim(s,s+m[2].trimEnd().length,'plate')}
 for(const m of norm.matchAll(ADDRESS))claim(m.index+m[1].length,m.index+m[0].length,'address')
 return found
}

/* ---------- الاكتشاف والإخفاء والاسترجاع ---------- */
// رموز موجودة في النص أصلًا، مثل [اسم 7]. أما «رقم البطاقة 4111» دون قوسين فكلام عادي قد يكون فيه ما يُخفى
export function tokensIn(text){return tokenMatches(text).filter(m=>m[1]&&/^[1-9]\d*$/.test(latinDigits(m[4]))&&parse(m)).map(m=>({s:m.index,e:m.index+m[0].length}))}
// ما بقي ظاهرًا ويستحق نظرة: أرقام طويلة وحسابات تبدأ بـ@
export function leftovers(text,items){
 const taken=new Uint8Array(text.length)
 for(const t of[...tokensIn(text),...items])taken.fill(1,t.s,t.e)
 return[...new Set(XBA_NUMBERS.rest(latinDigits(text),taken).map(x=>text.slice(x.s,x.e)))]
}
export function detect(text){
 text=String(text??'')
 const taken=new Uint8Array(text.length)
 for(const t of tokensIn(text))taken.fill(1,t.s,t.e)
 const found=findNumbers(text,taken)
 found.push(...findNames(text,taken))
 return found.sort((a,b)=>a.s-b.s).map(item=>{const value=text.slice(item.s,item.e);return{...item,value,key:keyOf(item.type,value)}})
}

export const createTable=()=>({byValue:new Map(),byToken:new Map(),next:{}})
function entry(table,type,value,reserved){
 const id=type+':'+value
 if(!table.byValue.has(id)||reserved.has(type+':'+table.byValue.get(id).n)){
  let n=table.next[type]||1
  while(reserved.has(type+':'+n))n++
  table.next[type]=n+1
  const made={type,n,value,token:'['+TYPES[type]+' '+n+']'}
  table.byValue.set(id,made);table.byToken.set(type+':'+n,made)
 }
 return table.byValue.get(id)
}
// «للعتيبي» تأخذ رمز «العتيبي» نفسه، والاسترجاع يعيد اللام. أما «للينا» فاسمها «لينا»
function sameAs(text,item){
 if(item.type!=='name'||!/^ل[^\u064B-\u0652\u0640]/.test(item.value)||!/(?:^|[^\p{L}\p{M}])[وف]?ل$/u.test(text.slice(Math.max(0,item.s-3),item.s)))return item.value
 const full='ال'+item.value.slice(1),first=word=>light(word.split(/\s/)[0])
 return!isName(first(item.value))&&(isName(first(full))||new RegExp('(?:^|[^\\p{L}\\p{M}])'+full+'(?![\\p{L}\\p{M}])','u').test(text))?full:item.value
}
// عبارات مثل «الاسم 1» بقيت في النص كما هي: لا نعطي رقمها لأحد، ولا نستبدلها في الرد
function literals(text,items){return tokenMatches(text).filter(m=>!items.some(x=>x.s<m.index+m[0].length&&m.index<x.e)).map(parse).filter(Boolean).map(t=>t.id)}
// ما نحتاجه عن النص المنسوخ وقت الاسترجاع
export function usage(text,list){
 const hidden=list.filter(p=>p.hidden)
 return{now:new Set(hidden.flatMap(p=>tokenMatches(p.token).map(m=>parse(m).id))),literal:new Set(literals(text,hidden.map(p=>p.item)))}
}
// يقسم النص إلى قطع: كلام عادي، وعناصر مع رمزها. الشاشة والنص الآمن من المصدر نفسه
export function pieces(text,items,isHidden,table){
 const reserved=new Set(),out=[];let at=0
 for(const id of literals(text,items))reserved.add(id)
 for(const item of items){
  if(item.s<at)continue
  if(item.s>at)out.push({text:text.slice(at,item.s)})
  const hidden=isHidden(item)
  out.push({item,hidden,text:item.value,token:hidden?entry(table,item.type,sameAs(text,item),reserved).token:''})
  at=item.e
 }
 if(at<text.length)out.push({text:text.slice(at)})
 return out
}
export const safeText=list=>list.map(p=>p.hidden?p.token:p.text).join('')

const ALIAS={
 name:['اسم','الاسم','name'],phone:['رقم جوال','رقم الجوال','جوال','phone','phone number','mobile','mobile number'],
 id:['رقم هوية','رقم الهوية','هوية','id','id number','national id'],iban:['آيبان','الآيبان','iban'],
 card:['رقم بطاقة','رقم البطاقة','بطاقة','card','card number'],email:['إيميل','الإيميل','email','e-mail'],
 birth:['تاريخ ميلاد','تاريخ الميلاد','birth date','date of birth'],address:['عنوان سكن','عنوان السكن','home address','address'],
 plate:['لوحة سيارة','لوحة السيارة','plate','license plate','car plate'],ref:['رقم مرجعي','الرقم المرجعي','reference number','reference']
}
const labelKey=text=>light(text).replace(/[_\s]+/g,' ').trim().toLowerCase()
const byLabel=new Map(Object.entries(ALIAS).flatMap(([type,names])=>names.map(name=>[labelKey(name),type])))
const TOKEN=(()=>{
 const m='['+MARKS+HIDDEN+']*',d='[0-9\\u0660-\\u0669\\u06F0-\\u06F9]'
 const label=[...byLabel.keys()].sort((a,b)=>b.length-a.length).map(name=>[...name].map(ch=>ch===' '?'[\\s_]+':ch==='ا'?'[اأإآٱ]':ch==='ه'?'[ةه]':ch==='-'?'\\x2d':ch).join(m)).join('|')
 return new RegExp('(\\\\?[\\[({［]|(?=\\S))[ \\t\\u00A0'+HIDDEN+']*('+label+')([ \\t_\\u00A0'+HIDDEN+']*)('+d+'{1,6})'+m+'([ \\t\\u00A0]*\\\\?[\\])}］]|(?![\\p{L}\\p{N}@]))','giu')
})()
// Safari قبل 16.4 لا يدعم فحص المحرف السابق داخل النمط، فنفحصه هنا. إذا رُفض موضع نكمل من الذي يليه
export function matches(re,text,reject){
 const found=[];re.lastIndex=0
 for(let m;(m=re.exec(text));)if(reject(m,text.slice(Math.max(0,m.index-2),m.index)))re.lastIndex=m.index+1;else found.push(m)
 return found
}
// دون قوس، لا يبدأ الرمز من وسط كلمة
const tokenMatches=text=>matches(TOKEN,text,(m,before)=>!m[1]&&/[\p{L}\p{N}]$/u.test(before))
function parse(m){
 const[,open,label,space,num,close]=m,pair={'[':']','［':'］','(':')','{':'}'}
 if(open&&pair[open.slice(-1)]!==close.slice(-1)||!open&&(close||!/[ _\t\u00A0]/.test(space)))return null
 const type=byLabel.get(labelKey(label)),n=+latinDigits(num)
 return type&&n?{type,n,id:type+':'+n}:null
}
export function restore(text,table,use){
 const seen=new Set();let unknown=0,older=0,count=0,out='',at=0
 text=String(text??'')
 for(const m of tokenMatches(text)){
  const t=parse(m);if(!t)continue
  // دون قوسين قد تكون «الاسم 1» كلامًا عاديًا، فلا نقبلها إلا من النص المنسوخ نفسه
  if(use&&(use.literal.has(t.id)||!m[1]&&!use.now.has(t.id)))continue
  const hit=table.byToken.get(t.id)
  if(!hit){unknown++;continue}
  if(use&&!use.now.has(t.id))older++
  let head=text.slice(at,m.index),value=hit.value
  // «ل» + «العتيبي» = «للعتيبي»
  if(/^ال/.test(value)&&/(?:^|[^\p{L}])[وف]?لـ?$/u.test((out+head).slice(-4))&&!/\s$/.test(head)){head=head.replace(/ـ$/,'');value='ل'+value.slice(2)}
  out+=head+value;at=m.index+m[0].length;seen.add(t.id);count++
 }
 return{text:out+text.slice(at),count,unknown,older,seen}
}
