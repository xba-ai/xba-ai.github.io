// المنطقة الزمنية، ثم المدن والدول التي تتبعها. الدول التي فيها أكثر من توقيت لا تُكتب باسمها.
const table=`Asia/Riyadh:الرياض،السعودية،جدة،مكة،مكة المكرمة،المدينة،المدينة المنورة،الدمام،الخبر،الظهران،الأحساء،الهفوف،الجبيل،الطائف،تبوك،أبها،خميس مشيط،جازان،جيزان،نجران،حائل،بريدة،القصيم،عنيزة،ينبع،الباحة،عرعر،سكاكا،نيوم
Asia/Dubai:دبي،الإمارات،أبوظبي،أبو ظبي،الشارقة،عجمان،العين،رأس الخيمة،الفجيرة،أم القيوين
Asia/Kuwait:الكويت،مدينة الكويت
Asia/Qatar:الدوحة،قطر
Asia/Bahrain:المنامة،البحرين،المحرق
Asia/Muscat:مسقط،عمان السلطنة،سلطنة عمان،صلالة،صحار
Asia/Aden:صنعاء،اليمن،عدن،تعز،المكلا
Asia/Baghdad:بغداد،العراق،البصرة،أربيل،الموصل،النجف،كربلاء
Asia/Amman:عمّان،الأردن،إربد،الزرقاء،العقبة
Asia/Damascus:دمشق،سوريا،سورية،حلب،حمص
Asia/Beirut:بيروت،لبنان،طرابلس لبنان
Asia/Hebron:فلسطين،رام الله،الخليل،نابلس
Asia/Gaza:غزة
Asia/Jerusalem:القدس
Africa/Cairo:القاهرة،مصر،الإسكندرية،الجيزة،شرم الشيخ،الغردقة،الأقصر،أسوان
Africa/Khartoum:الخرطوم،السودان،أم درمان،بورتسودان
Africa/Tripoli:ليبيا،طرابلس ليبيا،بنغازي
Africa/Tunis:تونس،صفاقس،سوسة
Africa/Algiers:الجزائر،وهران،قسنطينة
Africa/Casablanca:الدار البيضاء،المغرب،الرباط،مراكش،طنجة،فاس،أغادير
Africa/Nouakchott:نواكشوط،موريتانيا
Africa/Mogadishu:مقديشو،الصومال
Africa/Djibouti:جيبوتي
Indian/Comoro:جزر القمر،موروني
Africa/Addis_Ababa:أديس أبابا،إثيوبيا
Africa/Nairobi:نيروبي،كينيا
Africa/Lagos:لاغوس،نيجيريا،أبوجا
Africa/Johannesburg:جوهانسبرغ،جنوب أفريقيا،كيب تاون
Europe/Istanbul:إسطنبول،اسطنبول،تركيا،أنقرة،طرابزون،أنطاليا،إزمير،بورصة
Asia/Tehran:طهران،إيران
Asia/Kabul:كابول،أفغانستان
Asia/Karachi:كراتشي،باكستان،إسلام آباد،لاهور
Asia/Kolkata:الهند،دلهي،نيودلهي،مومباي،بومباي،بنغالور،كولكاتا
Asia/Colombo:كولومبو،سريلانكا
Asia/Dhaka:دكا،بنغلاديش
Asia/Kathmandu:كاتماندو،نيبال
Indian/Maldives:المالديف،ماليه
Asia/Bangkok:بانكوك،تايلاند،بوكيت
Asia/Ho_Chi_Minh:فيتنام،هانوي،هو تشي منه
Asia/Kuala_Lumpur:كوالالمبور،ماليزيا،لنكاوي
Asia/Singapore:سنغافورة
Asia/Jakarta:جاكرتا
Asia/Makassar:بالي
Asia/Manila:مانيلا،الفلبين
Asia/Hong_Kong:هونغ كونغ،هونج كونج
Asia/Shanghai:بكين،الصين،شنغهاي،شنغهاى،قوانغتشو،غوانزو،شنزن
Asia/Seoul:سيول،كوريا،كوريا الجنوبية
Asia/Tokyo:طوكيو،اليابان،أوساكا
Asia/Tashkent:طشقند،أوزبكستان
Asia/Baku:باكو،أذربيجان
Asia/Tbilisi:تبليسي،جورجيا
Asia/Yerevan:يريفان،أرمينيا
Europe/London:لندن،بريطانيا،إنجلترا،مانشستر،برمنغهام،إدنبرة،المملكة المتحدة
Europe/Dublin:دبلن،أيرلندا
Europe/Paris:باريس،فرنسا،نيس،ليون،مرسيليا
Europe/Berlin:برلين،ألمانيا،ميونخ،ميونيخ،فرانكفورت،هامبورغ
Europe/Madrid:مدريد،إسبانيا،برشلونة
Europe/Rome:روما،إيطاليا،ميلانو،ميلان،البندقية
Europe/Amsterdam:أمستردام،هولندا
Europe/Brussels:بروكسل،بلجيكا
Europe/Zurich:زيورخ،زيوريخ،سويسرا،جنيف
Europe/Vienna:فيينا،النمسا
Europe/Prague:براغ،التشيك
Europe/Budapest:بودابست،المجر
Europe/Warsaw:وارسو،بولندا
Europe/Stockholm:ستوكهولم،السويد
Europe/Oslo:أوسلو،النرويج
Europe/Copenhagen:كوبنهاغن،الدنمارك
Europe/Helsinki:هلسنكي،فنلندا
Europe/Athens:أثينا،اليونان
Europe/Lisbon:لشبونة،البرتغال
Europe/Sarajevo:سراييفو،البوسنة
Europe/Bucharest:بوخارست،رومانيا
Europe/Kiev:كييف،أوكرانيا
Europe/Moscow:موسكو
America/New_York:نيويورك،واشنطن،بوسطن،ميامي،أتلانتا،أورلاندو،فيلادلفيا
America/Chicago:شيكاغو،هيوستن،دالاس
America/Denver:دنفر
America/Phoenix:فينيكس
America/Los_Angeles:لوس أنجلوس،لوس انجلس،سان فرانسيسكو،سياتل،لاس فيغاس،سان دييغو
America/Toronto:تورنتو،مونتريال،أوتاوا
America/Vancouver:فانكوفر
America/Mexico_City:مكسيكو سيتي
America/Sao_Paulo:ساو باولو،ريو دي جانيرو
America/Argentina/Buenos_Aires:بوينس آيرس،الأرجنتين
Australia/Sydney:سيدني،ملبورن
Australia/Brisbane:بريزبن
Australia/Perth:بيرث
Pacific/Auckland:أوكلاند،نيوزيلندا
UTC:غرينتش،جرينتش،التوقيت العالمي`

const plain=name=>name.normalize('NFKC').toLowerCase().replace(/[\u064b-\u0652\u0640\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,'')
 .replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[_\s-]+/g,' ').trim()
const short=name=>plain(name).split(' ').map(word=>word.length>4?word.replace(/^ال/,''):word).join(' ')
const cities=new Map()
for(const line of table.split('\n')){
 const at=line.indexOf(':')
 for(const name of line.slice(at+1).split('،'))cities.set(short(name),line.slice(0,at))
}
// أسماء لمكانين مختلفي التوقيت. لا نختار أحدهما بدل الزائر.
const twice=new Map([['عمان','«الأردن» أو «مسقط»'],['طرابلس','«ليبيا» أو «لبنان»']])
for(const name of twice.keys())cities.delete(name)

let english
function byEnglishName(name){
 if(!english){
  english=new Map()
  let zones=[]
  try{zones=Intl.supportedValuesOf('timeZone')}catch{}
  for(const zone of [...zones,...table.split('\n').map(line=>line.slice(0,line.indexOf(':')))])english.set(plain(zone.split('/').at(-1)),zone)
 }
 return english.get(plain(name))
}
function valid(zone){
 try{new Intl.DateTimeFormat('en',{timeZone:zone});return true}catch{return false}
}
export function cityZone(name){
 const key=short(name)
 // التشكيل يحسم الاسم: «عُمان» السلطنة، و«عمّان» عاصمة الأردن.
 if(key==='عمان'&&/\u0651/.test(name))return 'Asia/Amman'
 if(key==='عمان'&&/\u064f/.test(name))return 'Asia/Muscat'
 if(twice.has(key))throw Error('اسم «'+name+'» لمكانين. اكتب '+twice.get(key)+'.')
 const zone=cities.get(key)||byEnglishName(name)||(/^[a-z0-9_+:/-]+$/i.test(name)&&name)
 if(!zone||!valid(zone))throw Error('لم تُعرف المدينة «'+name+'». اكتب مدينة كبيرة قريبة منها، أو الاسم بالإنجليزية مثل Riyadh.')
 return zone
}
