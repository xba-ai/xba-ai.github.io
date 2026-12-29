const roots = {"daily": ["يوميات", "date", "#E3C58C", "#6B4A12"], "money": ["المال", "coin", "#9CCFB3", "#1E5C45"], "work": ["عمل ودراسة", "spark", "#C2B6E4", "#4B3F7E"], "social": ["التواصل", "mail", "#8CC7D0", "#1F5866"], "texts": ["النصوص", "edit", "#E3C58C", "#6B4A12"], "security": ["الأمان", "shield", "#9CCFB3", "#1E5C45"], "pdf": ["الملفات", "paper", "#C2B6E4", "#4B3F7E"], "tables": ["الجداول", "table", "#8CC7D0", "#1F5866"]};
const tabs = {"daily": ["daily", "house", "time", "travel", "road", "journey"], "time": ["daily", "house", "time", "travel", "road", "journey"], "travel": ["daily", "house", "time", "travel", "road", "journey"], "money": ["money", "trade", "store"], "trade": ["money", "trade", "store"], "work": ["work", "study-tools", "productivity", "freelance", "practice"], "study-tools": ["work", "study-tools", "productivity", "freelance", "practice"], "productivity": ["work", "study-tools", "productivity", "freelance", "practice"], "social": ["social", "posts", "content", "events"], "posts": ["social", "posts", "content", "events"], "texts": ["texts", "extract"], "extract": ["texts", "extract"], "security": ["security", "protect", "privacy"], "protect": ["security", "protect", "privacy"], "privacy": ["security", "protect", "privacy"], "pdf": ["pdf", "images", "other-files"], "images": ["pdf", "images", "other-files"], "other-files": ["pdf", "images", "other-files"], "tables": ["tables", "sheet-tools"], "sheet-tools": ["tables", "sheet-tools"], "house": ["daily", "house", "time", "travel", "road", "journey"], "road": ["daily", "house", "time", "travel", "road", "journey"], "store": ["money", "trade", "store"], "content": ["social", "posts", "content", "events"], "freelance": ["work", "study-tools", "productivity", "freelance", "practice"], "events": ["social", "posts", "content", "events"], "practice": ["work", "study-tools", "productivity", "freelance", "practice"], "journey": ["daily", "house", "time", "travel", "road", "journey"]};
const sections = {"daily": ["يوميات", "date", "#E3C58C", "#6B4A12", ["choose", "shopping", "sleep", "focus", "units", "draw", "colors", "recipe"]], "time": ["الوقت والتاريخ", "date", "#E3C58C", "#6B4A12", ["countdown", "age", "dates", "zones", "duration", "shift-time", "sum-time", "playback"]], "travel": ["السفر", "date", "#E3C58C", "#6B4A12", ["trip", "bill", "fuel", "prices", "zones", "depart", "parking", "commute"]], "money": ["الميزانية", "coin", "#9CCFB3", "#1E5C45", ["budget", "savings", "subs", "percent", "bill", "prices", "offers", "discounts"]], "trade": ["التجارة", "coin", "#9CCFB3", "#1E5C45", ["vat", "pricing", "break-even", "commission", "quote", "receipt", "tafqeet", "invoice"]], "work": ["العمل", "spark", "#C2B6E4", "#4B3F7E", ["jobs", "shifts", "leave", "lateness", "assign", "meeting", "priority", "duration"]], "study-tools": ["الدراسة", "spark", "#C2B6E4", "#4B3F7E", ["study", "gpa", "grades", "focus", "reading", "countdown", "exam-time"]], "productivity": ["الإنتاجية", "spark", "#C2B6E4", "#4B3F7E", ["prompt", "screen-guide", "rename", "zip-files", "uuid", "transfer-time"]], "social": ["التواصل", "mail", "#8CC7D0", "#1F5866", ["wa", "wa-link", "qr", "scan-qr", "vcard", "format-message", "sa-phone"]], "posts": ["المنشورات", "mail", "#8CC7D0", "#1F5866", ["thread", "post", "bio", "decorate", "count", "colors"]], "texts": ["الكتابة", "edit", "#E3C58C", "#6B4A12", ["keyboard", "diff", "marks", "stretch", "bullets", "replace-all", "reading", "count"]], "extract": ["الاستخراج", "edit", "#E3C58C", "#6B4A12", ["phones", "links", "emails", "names", "digits", "sa-phone", "invisible"]], "security": ["الفحص", "shield", "#9CCFB3", "#1E5C45", ["url-check", "domain", "scam", "strength", "permissions", "invisible", "clean-link"]], "protect": ["الحماية", "shield", "#9CCFB3", "#1E5C45", ["password", "phrase", "encrypt", "decrypt", "digest", "hash-match", "uuid"]], "privacy": ["الخصوصية", "shield", "#9CCFB3", "#1E5C45", ["clean", "sheet", "document", "inspect", "redact-video", "redact-image", "redact-pdf", "metadata"]], "pdf": ["PDF", "paper", "#C2B6E4", "#4B3F7E", ["organize-pdf", "ocr-pdf", "merge-pdf", "split-pdf", "compress-pdf", "pdf-images", "images-pdf", "redact-pdf"]], "images": ["الصور", "paper", "#C2B6E4", "#4B3F7E", ["join-images", "split-image", "compress-images", "convert-images", "metadata", "redact-image"]], "other-files": ["ملفات أخرى", "paper", "#C2B6E4", "#4B3F7E", ["zip-files", "rename", "document", "redact-video", "screen-guide"]], "tables": ["الجداول", "table", "#8CC7D0", "#1F5866", ["rattib", "check", "compare", "merge", "lists", "split-sheet", "csv-ar", "restore"]], "sheet-tools": ["تنظيف وفحص", "table", "#8CC7D0", "#1F5866", ["sheet", "inspect", "names", "check", "digits"]], "house": ["المنزل", "date", "#E3C58C", "#6B4A12", ["floor-area", "tiles", "paint", "appliance", "stock"]], "road": ["السيارة", "date", "#E3C58C", "#6B4A12", ["arrival", "mileage", "ride-share", "transport", "service-date"]], "store": ["المتجر", "coin", "#9CCFB3", "#1E5C45", ["order-profit", "free-shipping", "reorder", "parcel", "ad-return", "funnel"]], "content": ["المحتوى", "mail", "#8CC7D0", "#1F5866", ["campaign-link", "tags", "publish-plan", "chapters", "aspect", "engagement"]], "freelance": ["العمل الحر", "spark", "#C2B6E4", "#4B3F7E", ["hourly-rate", "project-cost", "milestones", "delivery", "client-offers"]], "events": ["المناسبات", "mail", "#8CC7D0", "#1F5866", ["invitation", "guests", "seating", "event-cost", "agenda"]], "practice": ["المراجعة", "spark", "#C2B6E4", "#4B3F7E", ["flashcards", "self-quiz", "revision", "reading-plan", "attendance"]], "journey": ["تجهيز السفر", "date", "#E3C58C", "#6B4A12", ["packing", "hotel", "exchange", "baggage", "travel-budget"]]};
const shortcuts = {
  'packing':['الحقيبة','list'],
  'hotel':['الفندق','date'],
  'exchange':['الصرف','swap'],
  'baggage':['الأمتعة','table'],
  'travel-budget':['الميزانية','coin'],
  'flashcards':['البطاقات','paper'],
  'self-quiz':['اختبار','check'],
  'revision':['المراجعة','date'],
  'reading-plan':['الصفحات','list'],
  'attendance':['الحضور','person'],

  'hourly-rate':['سعر الساعة','coin'],
  'project-cost':['المشروع','list'],
  'milestones':['الدفعات','table'],
  'delivery':['التسليم','date'],
  'client-offers':['العروض','swap'],
  'invitation':['الدعوة','mail'],
  'guests':['الحضور','person'],
  'seating':['الطاولات','table'],
  'event-cost':['التكاليف','coin'],
  'agenda':['البرنامج','date'],

  'order-profit':['ربح الطلب','coin'],
  'free-shipping':['شحن مجاني','add'],
  'reorder':['إعادة الطلب','table'],
  'parcel':['وزن الشحنة','swap'],
  'ad-return':['عائد الإعلان','spark'],
  'funnel':['التحويل','person'],
  'campaign-link':['رابط حملة','mail'],
  'tags':['الوسوم','edit'],
  'publish-plan':['التقويم','date'],
  'chapters':['الفصول','video'],
  'aspect':['الأبعاد','photo'],
  'engagement':['التفاعل','list'],

  'floor-area':['المساحات','table'],
  'tiles':['البلاط','add'],
  'paint':['الدهان','edit'],
  'appliance':['الكهرباء','coin'],
  'stock':['المخزون','list'],
  'arrival':['الوصول','date'],
  'mileage':['الكفاءة','swap'],
  'ride-share':['المشوار','coin'],
  'transport':['المواصلات','sort'],
  'service-date':['الصيانة','date'],

  'recipe':['الوصفة','edit'],
  'shift-time':['فرق وقت','date'],
  'sum-time':['جمع الساعات','list'],
  'playback':['المشاهدة','video'],
  'depart':['موعد الخروج','date'],
  'parking':['المواقف','coin'],
  'commute':['التنقل','swap'],
  'discounts':['خصومات','coin'],
  'transfer-time':['التحميل','screen'],
  'exam-time':['وقت الاختبار','date'],

  'bill':['تقسيم فاتورة','coin'],
  'countdown':['كم باقي؟','date'],
  'fuel':['الوقود','coin'],
  'prices':['الأسعار','sort'],
  'choose':['اختر لي','spark'],
  'trip':['الرحلة','coin'],
  'focus':['التركيز','date'],
  'zones':['التوقيت','date'],
  'shopping':['مشترياتي','list'],
  'sleep':['النوم','date'],
  'wa':['واتساب','mail'],
  'wa-link':['رابط واتساب','mail'],
  'qr':['إنشاء QR','scan'],
  'scan-qr':['قراءة QR','scan'],
  'thread':['سلسلة','list'],
  'format-message':['تنسيق','edit'],
  'bio':['النبذة','person'],
  'decorate':['زخرفة','spark'],
  'post':['معاينة','screen'],
  'vcard':['بطاقتي','person'],
  'vat':['الضريبة','coin'],
  'pricing':['التسعير','coin'],
  'offers':['العروض','sort'],
  'budget':['الميزانية','table'],
  'savings':['الادخار','coin'],
  'subs':['اشتراكات','list'],
  'break-even':['التعادل','coin'],
  'commission':['العمولة','coin'],
  'quote':['عرض سعر','paper'],
  'receipt':['إيصال','paper'],
  'leave':['الإجازة','date'],
  'gpa':['المعدل','table'],
  'jobs':['الوظائف','swap'],
  'shifts':['المناوبات','date'],
  'lateness':['التأخير','date'],
  'grades':['الدرجات','check'],
  'assign':['التوزيع','person'],
  'meeting':['اجتماع','paper'],
  'priority':['الأولويات','list'],
  'study':['المذاكرة','list'],
  'keyboard':['الكيبورد','edit'],
  'diff':['المقارنة','swap'],
  'sa-phone':['توحيد الجوال','person'],
  'marks':['التشكيل','erase'],
  'stretch':['التطويل','erase'],
  'links':['الروابط','list'],
  'phones':['أرقام الجوال','person'],
  'reading':['القراءة','date'],
  'bullets':['قائمة','list'],
  'replace-all':['استبدال','edit'],
  'url-check':['فحص رابط','shield'],
  'scam':['الاحتيال','shield'],
  'strength':['القوة','shield'],
  'domain':['المضيف','scan'],
  'encrypt':['تشفير','shield'],
  'decrypt':['فك التشفير','shield'],
  'invisible':['رموز خفية','scan'],
  'hash-match':['بصمتان','check'],
  'phrase':['عبارة مرور','spark'],
  'permissions':['الأذونات','shield'],

  'password':['كلمة مرور','shield'],
  'clean-link':['إزالة التتبّع','erase'],
  'uuid':['معرّفات','list'],
  'digest':['بصمة نص','scan'],
  'age':['العمر','person'],
  'duration':['الدوام','date'],
  'units':['الوحدات','swap'],
  'colors':['الألوان','edit'],
  'draw':['قرعة','spark'],
  'percent':['النسبة','coin'],
  'split-sheet':['تقسيم','cut'],
  'csv-ar':['فتح CSV','table'],
  'inspect':['فحص Excel','table'],
  'organize-pdf':['ترتيب','sort'],
  'ocr-pdf':['قراءة نص','scan'],

  'merge-pdf':['دمج','add'], 'split-pdf':['تقسيم','cut'], 'compress-pdf':['ضغط','shrink'],
  'pdf-images':['PDF إلى صور','photo'], 'images-pdf':['صور إلى PDF','paper'], 'redact-pdf':['طمس PDF','mask'],
  'join-images':['دمج','add'], 'split-image':['تقسيم','cut'], 'compress-images':['ضغط','shrink'],
  'convert-images':['تحويل','swap'], metadata:['بيانات الصورة','erase'], 'redact-image':['طمس صورة','mask'],
  rattib:['ترتيب','sort'], check:['فحص','check'], compare:['مقارنة','swap'], merge:['دمج','add'],
  lists:['قائمتان','list'], names:['الأسماء','person'], restore:['جدول إلى Excel','table'],
  tafqeet:['تفقيط','coin'], invoice:['قراءة فاتورة','scan'], dates:['التاريخ','date'],
  prompt:['جهّز أمرك','spark'], emails:['البريد','mail'], count:['عدّ الكلمات','list'],
  digits:['شكل الأرقام','swap'], rename:['تسمية','edit'], 'zip-files':['ضغط ZIP','shrink'],
  clean:['إخفاء من نص','list'], sheet:['إخفاء من جدول','table'], document:['إخفاء من Word','paper'],
  'redact-video':['طمس فيديو','video'], 'screen-guide':['حوّل شرحك','screen']
};
const icons = {
  paper:'M5 3h9l5 5v13H5z M14 3v6h5 M9 13h6 M9 17h4',
  photo:'M3 4h18v16H3z M3 16l5-5 5 5 3-3 5 5 M15 8a1.3 1.3 0 1 0 .01 0',
  table:'M3 4h18v16H3z M3 9h18 M3 14h18 M10 9v11',
  coin:'M12 2a10 10 0 1 0 .01 0 M16 8h-6a2 2 0 0 0 0 4h4a2 2 0 0 1 0 4H8 M12 6v12',
  spark:'M10 3Q10 12 2 12Q10 12 10 21Q10 12 18 12Q10 12 10 3Z M19 2v6 M16 5h6',
  shield:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5z M8 12l3 3 5-6',
  add:'M8 7V3h10l3 3v11h-4 M3 7h10l3 3v11H3z M6 14h7 M9.5 10.5v7',
  cut:'M6 14a3.5 3.5 0 1 0 .01 0 M18 14a3.5 3.5 0 1 0 .01 0 M8 15L20 3 M16 15L4 3',
  shrink:'M3 3l6 6V4 M9 9H4 M21 3l-6 6V4 M15 9h5 M3 21l6-6v5 M9 15H4 M21 21l-6-6v5 M15 15h5',
  mask:'M5 19H3V3h15v7 M7 7h7 M7 11h4 M7 14h15v6H7z M8 17h13',
  swap:'M3 7h17l-4-4 M21 17H4l4 4',
  erase:'M3 14l11-11 7 7-10 11H9z M8 9l7 7 M10 21h11',
  sort:'M3 5h12 M3 11h9 M3 17h6 M18 6v14l-4-4 M18 20l4-4',
  check:'M12 2a10 10 0 1 0 .01 0 M7 12l3 3 7-7',
  list:'M3 6h1 M8 6h13 M3 12h1 M8 12h13 M3 18h1 M8 18h13',
  person:'M12 3a4 4 0 1 0 .01 0 M4 21q0-7 8-7t8 7',
  scan:'M3 9V3h6 M15 3h6v6 M3 15v6h6 M15 21h6v-6 M7 8v8 M11 8v8 M16 8v8',
  date:'M3 5h18v16H3z M3 10h18 M8 3v4 M16 3v4 M8 15h2 M14 15h2',
  mail:'M2 5h20v14H2z M2 5l10 8L22 5',
  edit:'M4 15L16 3l5 5L9 20l-6 1z M13 6l5 5',
  video:'M2 5h13v14H2z M15 10l7-4v12l-7-4',
  screen:'M2 3h20v15H2z M12 18v3 M8 21h8 M10 7l5 3-5 3z',
  back:'M3 12h18 M14 5l7 7-7 7'
};

function sector(angle) {
  const point = (radius, degrees) => {
    const radians = degrees * Math.PI / 180;
    return [180 + radius * Math.sin(radians), 180 - radius * Math.cos(radians)].join(' ');
  };
  const edge = angle / 2;
  const outer = edge - 2.7, inner = edge - 7;
  return 'M' + point(176,-outer) + ' A176 176 0 0 1 ' + point(176,outer) +
    ' Q' + point(176,edge-.8) + ' ' + point(170,edge-.8) +
    ' L' + point(65,edge-2.3) + ' Q' + point(59,edge-2.3) + ' ' + point(59,inner) +
    ' A59 59 0 0 0 ' + point(59,-inner) + ' Q' + point(59,-edge+2.3) + ' ' +
    point(65,-edge+2.3) + ' L' + point(170,-edge+.8) + ' Q' + point(176,-edge+.8) + ' ' + point(176,-outer) + 'Z';
}
function symbol(name, y) {
  return '<path class="dial-icon" transform="translate(-15 '+y+') scale(1.25)" d="'+icons[name]+'"/>';
}
function drawWheel(category) {
  const selected = sections[category];
  const items = selected ? selected[4] : Object.keys(roots);
  const angle = 360 / items.length;
  const wheel = document.getElementById('wheel');
  if (wheel.dataset.category === category) return;
  wheel.dataset.category = category;
  wheel.setAttribute('aria-label', selected ? selected[0] : 'أقسام الأدوات');
  const shapes = items.map((key, index) => {
    const [label, icon] = selected ? shortcuts[key] : roots[key];
    const [, , tint, ink] = selected || roots[key];
    const degrees = index * angle;
    const x = 180 + 118 * Math.sin(degrees * Math.PI / 180);
    const y = 180 - 118 * Math.cos(degrees * Math.PI / 180);
    const href = selected ? '/'+key+'/' : '?show='+key;
    const name = selected ? list.querySelector('a[href="'+href+'"] .hub-name').textContent : label;
    return '<a href="'+href+'" aria-label="'+name+'" style="--tint:'+tint+';--ink:'+ink+'">' +
      '<path class="segment" transform="rotate('+degrees+' 180 180)" d="'+sector(angle)+'"/>' +
      '<g transform="translate('+x+' '+y+')">'+symbol(icon,-27)+
      '<text y="22" font-size="'+(label.length > 8 ? 12 : label.length > 6 ? 13 : 15)+'">'+label+'</text></g></a>';
  });
  shapes.push(selected ? '<a href="/" aria-label="رجوع إلى الأقسام"><circle cx="180" cy="180" r="54"/><g transform="translate(180 180)">'+symbol('back',-26)+'<text y="21" font-size="13">الأقسام</text></g></a>' :
    '<circle cx="180" cy="180" r="54"/><text x="180" y="187" font-size="21" direction="ltr">[XBA]</text>');
  wheel.innerHTML = shapes.join('');
}

const profiles = {
 employee:['موظف','leave duration lateness jobs shifts meeting priority'],
 student:['طالب','gpa grades focus study flashcards self-quiz revision attendance'],
 merchant:['تاجر','pricing vat quote receipt commission wa-link qr break-even'],
 traveler:['مسافر','trip packing hotel travel-budget baggage zones exchange depart'],
 creator:['صانع محتوى','post bio thread colors compress-images screen-guide qr'],
 general:['استخدام عام','wa scan-qr bill age percent keyboard choose']
};
for(const [key,[title,items]] of Object.entries(profiles)){
  sections[key]=[title,'person','#8CC7D0','#1F5866',items.split(' ')];
  tabs[key]=[];
}
