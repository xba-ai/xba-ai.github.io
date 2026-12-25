// يشارك اسم الأداة وعنوانها العام فقط، من بيانات الصفحة الثابتة. لا يقرأ الحقول ولا النتيجة ولا العنوان الحالي.
const button=document.querySelector('.xba-share')
const status=document.querySelector('.xba-share-note')
const url=document.querySelector('link[rel=canonical]').href
const title=document.querySelector('meta[property="og:title"]').content
let timer
function say(text){
 status.textContent=text
 clearTimeout(timer)
 timer=setTimeout(()=>{status.textContent=''},3000)
}
button.onclick=async()=>{
 if(navigator.share&&matchMedia('(pointer: coarse)').matches){
  try{await navigator.share({title,url});return}
  catch(error){if(error.name==='AbortError')return}
 }
 try{await navigator.clipboard.writeText(url);say('تم نسخ رابط الأداة')}
 catch{say('تعذّر نسخ الرابط. انسخه من شريط العنوان.')}
}
