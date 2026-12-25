import {check} from './logic.mjs'
export function random(n){
 const v=new Uint32Array(1)
 do{crypto.getRandomValues(v)}while(v[0]>=2**32-2**32%n)
 return v[0]%n
}
const utf=new TextEncoder()
const bytes=n=>crypto.getRandomValues(new Uint8Array(n))
async function crypt(text,pass,decrypt){
 check(pass.length>=12,'استخدم عبارة من 12 حرفًا على الأقل.')
 check(text.length<200000,'النص طويل جدًا.')
 let salt,iv,payload
 if(decrypt){
  check(text.startsWith('XBA1.'),'تأكد من بداية النص المشفّر.')
  const data=Uint8Array.from(atob(text.slice(5)),x=>x.charCodeAt(0))
  salt=data.slice(0,16);iv=data.slice(16,28);payload=data.slice(28)
 }else{
  salt=bytes(16);iv=bytes(12);payload=utf.encode(text)
 }
 const material=await crypto.subtle.importKey('raw',utf.encode(pass),'PBKDF2',false,['deriveKey'])
 const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
 const algorithm={name:'AES-GCM',iv}
 if(decrypt)return new TextDecoder().decode(await crypto.subtle.decrypt(algorithm,key,payload))
 const cipher=await crypto.subtle.encrypt(algorithm,key,payload)
 return 'XBA1.'+btoa([...salt,...iv,...new Uint8Array(cipher)].map(x=>String.fromCharCode(x)).join(''))
}
export async function secure(k,[a,b]){
 switch(k){
 case 'encrypt':return crypt(a,b,false)
 case 'decrypt':
  try{return await crypt(a,b,true)}
  catch{throw Error('تعذّر فك التشفير. راجع النص كاملًا وعبارة المرور.')}
 case 'permissions':{
  const results=[]
  for(const [name,title] of Object.entries({camera:'الكاميرا',microphone:'الميكروفون',geolocation:'الموقع الجغرافي',notifications:'الإشعارات','clipboard-read':'قراءة الحافظة'})){
   try{
    const {state}=await navigator.permissions.query({name})
    results.push(title+' · '+({granted:'مسموح',denied:'محظور',prompt:'يتطلب سؤالًا'}[state]||state))
   }catch{results.push(title+' · الحالة غير متاحة')}
  }
  return results.join('\n')
 }
 case 'phrase':{
  check(a>=8&&a<=16,'اختر من 8 إلى 16 كلمة.')
  const words='بحر نهر موج جبل وادي شجر ورق رمل غيم مطر رعد برق ثلج شمس قمر نجمة ليل صبح فجر ورد عطر ضوء نور ظل شروق زهر ربيع صيف شتاء خريف قلم حبر دفتر كتاب باب جسر طريق ميناء قارب سفينة صقر نسر حصان غزال نخلة تمر رمان عنب تفاح توت قهوة شاي تمرين ملح سكر عسل سماء مرجان لؤلؤ زمرد ذهب فضة نحاس حجر'.split(' ')
  return Array.from({length:a},()=>words[random(words.length)]+String(random(100)).padStart(2,'0')).join('-')
 }
 case 'url-check':case 'domain':{
  check(/^https?:\/\//i.test(a),'أدخل رابطًا يبدأ بـ https:// أو http://')
  const u=new URL(a),h=u.hostname
  const warnings=[]
  if(u.username||u.password)warnings.push('يوجد جزء قبل @ ليس اسم المضيف.')
  if(h.includes('xn--'))warnings.push('اسم دولي مشفّر، قارن تهجئته بالمصدر.')
  if(u.protocol==='http:')warnings.push('الاتصال HTTP غير مشفّر.')
  if(/^(\d+\.){3}\d+$|^\[/.test(h))warnings.push('عنوان شبكي رقمي.')
  if(h.split('.').length>=5)warnings.push('مستويات فرعية عديدة.')
  if(/^(bit\.ly|t\.co|tinyurl\.com|is\.gd)$/.test(h))warnings.push('رابط مختصر، الوجهة النهائية غير معروفة.')
  return ['المضيف الفعلي',h,'البروتوكول '+u.protocol,'المنفذ '+(u.port||'الافتراضي'),...warnings,'هذا تحليل للصيغة فقط. تحقق من المصدر قبل الفتح.'].join('\n')
 }
 case 'scam':{
  const flags=[[/عاجل|فور[ًا]*|خلال ساعة|urgent/i,'ضغط زمني'],[/تعليق|إيقاف|ايقاف|تجميد|حظر|suspend/i,'تهديد بإيقاف الخدمة'],[/رمز|تحقق|كلمة (المرور|السر)|otp|password/i,'إشارة لبيانات الدخول'],[/ربحت|جائزة|هدية|prize/i,'إغراء بمكافأة'],[/حوّل|تحويل|ادفع|رسوم|بطاقة|payment/i,'طلب مالي محتمل'],[/https?:|www\.|اضغط/i,'دعوة لفتح رابط']].filter(([r])=>r.test(a)).map(x=>'• '+x[1])
  return (flags.join('\n')||'لم تُرصد العبارات المعروفة، وقد تظل الرسالة مضللة.')+'\nتحقّق عبر القنوات الرسمية بشكل مستقل.'
 }
 case 'strength':{
  const flags=[]
  if([...a].length<16)flags.push('جرّب عبارة أطول.')
  if(/password|qwerty|1234|abcd|admin|كلمة المرور|0123|١٢٣٤/i.test(a))flags.push('نمط شائع.')
  if(/(.)\1{2,}|^(.{1,8})\1+$/u.test(a))flags.push('تكرار واضح.')
  return 'عدد الأحرف '+[...a].length+'\n'+(flags.join('\n')||'لم تظهر الأنماط البسيطة المفحوصة. هذا لا يضمن القوة أو يكشف التسريبات.')
 }
 case 'invisible':return [...a].map((x,i)=>/[\p{Cf}\p{Cc}\u00a0\u034f\u2000-\u200a\u2028\u2029\ufe00-\ufe0f]/u.test(x)?'الموضع '+(i+1)+' · U+'+x.codePointAt(0).toString(16).toUpperCase().padStart(4,'0'):'').filter(Boolean).join('\n')||'لم نجد محارف من الأنواع المفحوصة.'
 case 'hash-match':{
  const hashes=[a,b].map(x=>x.replace(/\s/g,'').toLowerCase())
  check(hashes.every(x=>/^(?:[a-f0-9]{2}){16,64}$/.test(x)),'راجع طول البصمة والحروف السداسية.')
  return hashes[0]===hashes[1]?'متطابقتان':'مختلفتان'
 }
 }
}
