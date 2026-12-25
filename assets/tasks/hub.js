const search = document.querySelector('#search');
const filter = document.querySelector('#category');
const list = document.querySelector('.hub-list');
const wheel = document.getElementById('wheel');
const layout = document.getElementById('layout');
const home = document.getElementById('home-tools');
const heading = document.querySelector('.xba-title');
const originalHeading = heading.innerHTML;
let listMode = false;
const group = {
  new: ["packing", "hotel", "exchange", "baggage", "travel-budget", "flashcards", "self-quiz", "revision", "reading-plan", "attendance"],
  media: [...new Set([...tabs.pdf.flatMap(id=>sections[id][4]),'csv-ar','split-sheet','inspect'])],
  ...Object.fromEntries(Object.entries(sections).map(([key, section]) => [key, section[4]]))
};
function read(key) {
  try {
    const value = JSON.parse(localStorage.getItem('xba-' + key));
    if (Array.isArray(value)) return value;
  } catch {}
  return [];
}
function write(key, values) {
  try { localStorage.setItem('xba-' + key, JSON.stringify(values)); }
  catch { document.querySelector('#storage-note').textContent = 'تعذّر حفظ اختياراتك في هذا المتصفح.'; }
}
function normalize(value) {
  return value.toLowerCase().replace(/[ًٌٍَُِّْـ]/g,'').replace(/[آأإ]/g,'ا').replace(/ة/g,'ه')
    .replace(/فديو/g,'فيديو').replace(/بي\s*دي\s*اف/g,'pdf');
}
const aliases={
 tafqeet:'تفقيط المبلغ تحويل الأرقام إلى كلمات كتابة المبالغ بالحروف',
 metadata:'إزالة حذف مسح بيانات الصورة الموقع الجغرافي',
 'images-pdf':'تحويل صورة إلى pdf تحويل الصور الى pdf',
 'pdf-images':'تحويل pdf إلى صورة تحويل pdf الى صور',
 packing:'وش احط بشنطة السفر اغراض الشنطه قائمة شنطة السفر تجهيز الشنط',
 hotel:'كم ليلة ليالي الحجز تكلفة السكن الفندق',
 exchange:'احول عملة عملات دولار ريال سعر الصرف اللي عندك تحويل العملات',
 baggage:'وزن العفش الشنطة شنط السفر زيادة الوزن',
 'travel-budget':'كم تكلف السفرة ميزانية الرحلة تكلفة السفر',
 flashcards:'فلاش كارد بطاقات حفظ مراجعة الاسئلة',
 'self-quiz':'اختبرني اسئلة اختبار اختيارات كويز',
 revision:'متى اراجع دروسي مراجعة متباعدة',
 'reading-plan':'كم صفحة اقرا باليوم توزيع صفحات الكتاب',
 attendance:'نسبة الغياب كم باقي غياب كم اقدر اغيب',

 'hourly-rate':'كم سعر ساعتي كم تسوى ساعة شغلي ساعة شغلك فريلانسر مستقل سعر الساعة اجر الساعة',
 'project-cost':'بكم اسعر شغلي اسعر مشروعي تسعير خدمة احسب تكلفة المشروع فريلانسر',
 milestones:'اقسم المبلغ على دفعات تقسيم الدفعات دفعة مقدمة عربون',
 delivery:'متى اخلص الشغل متى اسلم المشروع موعد التسليم',
 'client-offers':'قارن عرضين مشاريع فريلانسر مستقل',
 invitation:'دعوة زواج عرس عزيمة حفلة كرت دعوة تخرج دعوه واتساب',
 guests:'كم عدد الضيوف المعازيم المدعوين تاكيد الحضور',
 seating:'وزع المعازيم توزيع الضيوف على طاولات العرس ترتيب الجلوس',
 'event-cost':'تكلفة الزواج ميزانية الحفلة كم تكلف العزيمة',
 agenda:'جدول الحفل برنامج الحفلة تنظيم الفقرات',
 'redact-video':'اغبش وجه بالفيديو تغبيش الوجوه طمس وجه في الفيديو اخفي وجهي',
 'redact-image':'اغبش صورة اخفي وجه بالصورة اخفي وجهي تمويه الوجوه',
 'redact-pdf':'اخفي بيانات ملف بي دي اف طمس الكلام',
 'merge-pdf':'اجمع ملفات بي دي اف ادمج ملفين pdf',
 'compress-pdf':'اصغر حجم ملف pdf تصغير بي دي اف اضغط',
 'compress-images':'اصغر حجم الصورة ضغط صور',
 'scan-qr':'افتح باركود قراءة باركود امسح كود qr',
 qr:'اسوي باركود انشاء كود qr رابط واي فاي شبكة وايفاي',
 wa:'افتح واتس واتساب بدون ما احفظ الرقم واتس اب',
 'wa-link':'اسوي رابط واتس اب رقمي',
 age:'كم عمري بالميلادي',
 dates:'احول هجري لميلادي ميلادي لهجري',
 bill:'نقسم الحساب قطه قطة المطعم نقسم الفاتورة بيننا',
 trip:'مين يدفع لمين مصاريف السفر قطه الرحلة',
 depart:'متى اطلع من البيت عشان اوصل',
 commute:'مشوار مشاوير الدوام تكلفة المشاوير بنزين الدوام',
 'free-shipping':'يستاهل الشحن المجاني',
 restore:'رجع جدولك',
 shopping:'مقاضي السوبرماركت قائمة مشتريات',
 'floor-area':'كم مساحة الغرفة بالمتر احسب مساحة البيت',
 keyboard:'كتبت عربي بالانجليزي كيبورد غلط لغة الكتابة',
 'clean-link':'شيل التتبع من الرابط',
 scam:'رسالة نصب احتيال نصب واحتيال',
 password:'باسورد كلمة سر قوية توليد',
 'fuel':'كم يكلف البنزين مشوار بنزين',
 discounts:'خصم فوق خصم',
};
function searchTerms(query){
 const words=normalize(query).replace(/[؟?!،.,:؛]/g,' ').trim().split(/\s+/);
 const meaningful=words.filter(w=>!['ابي','ابغي','ابغى','ودي','كيف','وش','لو','سمحت','ممكن','علي','على','في','الي','الى','لي','اداه','عندي','اللي','واحد','من'].includes(w));
 return meaningful.length?meaningful:words;
}
function matchesTool(text,word){
 return text.includes(word)||(word.length>=5&&word.startsWith('ال')&&text.includes(word.slice(2)));
}
const knownKeys = new Set([...list.querySelectorAll('.hub-card')].map(a=>a.pathname.split('/')[1]));
const storedTools = key => [...new Set(read(key).filter(item=>knownKeys.has(item)))];
const favorites = new Set(storedTools('favorites'));
let recent = storedTools('recent').slice(0,8);
const cards = [...list.querySelectorAll('.hub-card')].map(link => {
  const key = link.pathname.split('/')[1];
  const name = link.querySelector('.hub-name').textContent;
  const wrap = document.createElement('div');
  wrap.className = 'tool-row';
  link.replaceWith(wrap);
  const star = document.createElement('button');
  star.className = 'star';
  function updateStar() {
    star.textContent = favorites.has(key) ? '★' : '☆';
    star.setAttribute('aria-pressed', favorites.has(key));
    star.setAttribute('aria-label', 'المفضلة · ' + name);
  }
  updateStar();
  star.onclick = () => {
    if (favorites.has(key)) favorites.delete(key);
    else favorites.add(key);
    write('favorites', [...favorites]);
    updateStar();
    const position = results().indexOf(link);
    render();
    if (wrap.hidden) {
      const remaining = results();
      (remaining[Math.min(position,remaining.length-1)]?.nextElementSibling || filter).focus();
    }
  };

  wrap.append(link, star);
  const keywords = {
    'merge-pdf': 'دمج بي دي اف', 'split-pdf': 'تقسيم استخراج بي دي اف',
    'compress-pdf': 'ضغط تصغير بي دي اف', 'pdf-images': 'تحويل PDF JPG PNG',
    'images-pdf': 'تحويل صور PDF', 'join-images': 'دمج الصور', 'split-image': 'قص تقطيع الصور',
    'compress-images': 'ضغط تصغير الصور', 'convert-images': 'تحويل صور jpeg png webp',
    'zip-files': 'ضغط ارشيف', merge: 'دمج جداول اكسل Excel CSV', lists: 'مكرر فرق قوائم', emails: 'ايميل email',
    digits: 'ارقام عربي انجليزي', count: 'عداد حروف كلمات word count',
    check: 'iban هوية ضريبة اكسل', restore: 'اكسل ماركداون', names: 'اسماء اكسل',
    'redact-image': 'صور تغبيش تمويه jpg png', 'redact-video': 'فيديو وجه وجوه تمويه mp4',
    document: 'وورد docx', invoice: 'باركود فاتورة ضريبة', metadata: 'موقع الكاميرا exif',
    compare: 'اكسل مقارنة', dates: 'هجري ميلادي تاريخ', rename: 'ضغط zip'
  };
  return { wrap, key, title:normalize(name), text: normalize([name, link.querySelector('.hub-desc')?.textContent, key, shortcuts[key]?.[0], keywords[key], aliases[key]].join(' ')) };
});
const results = () => [...list.querySelectorAll('.tool-row:not([hidden]) .hub-card')];
let savedPage=0;
const prevPage=document.querySelector('#fav-prev'),nextPage=document.querySelector('#fav-next');
prevPage.onclick=()=>{savedPage--;render();if(prevPage.disabled)nextPage.focus()};
nextPage.onclick=()=>{savedPage++;render();if(nextPage.disabled)prevPage.focus()};
const openFavorites=document.querySelector('#open-favorites');
openFavorites.onclick=()=>go('saved');
function render() {
  let count = 0;
  const type = filter.value;
  const searching = !!search.value.trim();
  document.body.classList.toggle('searching',searching);
  document.querySelector('#clear-query').hidden=!searching;
  if(type!=='saved')savedPage=0;
  const pages=Math.ceil(favorites.size/8);
  openFavorites.hidden=type==='saved'||!favorites.size;
  openFavorites.textContent='★ المفضلة ('+favorites.size+')';
  if(type==='saved'){
    const keys=[...favorites];
    if(keys.length>=2){
      savedPage=Math.max(0,Math.min(savedPage,pages-1));
      const begin=Math.floor(savedPage*keys.length/pages);
      const end=Math.floor((savedPage+1)*keys.length/pages);
      sections.saved=['المفضلة','spark','#C2B6E4','#4B3F7E',keys.slice(begin,end)];
      document.querySelector('#fav-position').textContent='دائرة '+(savedPage+1)+' من '+pages;
      prevPage.disabled=savedPage===0;
      nextPage.disabled=savedPage===pages-1;
      tabs.saved=[];
      delete wheel.dataset.category;
    }else delete sections.saved;
    renderOrder(keys);
  }
  document.querySelector('#saved-order').hidden=searching||type!=='saved'||favorites.size<2;
  const section = sections[type];
  const canShow = (type === 'all' || section) && !search.value.trim();
  const showWheel = canShow && !listMode;
  document.querySelector('#fav-pages').hidden=type!=='saved'||pages<2||!showWheel;
  wheel.toggleAttribute('hidden', !showWheel);
  list.hidden = showWheel;
  document.body.classList.toggle('dial-open', Boolean(showWheel));
  layout.hidden = !canShow;
  layout.textContent = showWheel ? 'عرض كقائمة' : 'عرض دائري';
  home.hidden = Boolean(showWheel) || (type === 'all' && !search.value);
  if (section) heading.textContent = 'أدوات ' + section[0];
  else if(type!=='all') heading.textContent=filter.selectedOptions[0].textContent;
  else heading.innerHTML = originalHeading;
  document.querySelector('#count').hidden = showWheel;
  const switches=document.querySelector('#switches');
  switches.hidden=searching||!section||!tabs[type].length;
  if (section && switches.dataset.current!==type) {
    switches.dataset.current=type;
    switches.replaceChildren(...tabs[type].map(id=>{
      const button=document.createElement('button');
      button.type='button';
      button.textContent=sections[id][0];
      button.setAttribute('aria-pressed',String(id===type));
      button.onclick=()=>{go(id);switches.querySelector('[aria-pressed=true]').focus({preventScroll:true})};
      return button;
    }));
  }
  if (showWheel) drawWheel(type);
  const words = searchTerms(search.value);
  let outside=0;
  const order = type==='saved' ? [...favorites] : type==='recent' ? recent : [];
  const ranking = new Map(order.map((key,i)=>[key,i]));
  const ordered = [...cards];
  if(order.length)ordered.sort((a,b)=>(ranking.get(a.key)??cards.length)-(ranking.get(b.key)??cards.length));
  else if(searching){
    const query=normalize(search.value.trim());
    const score=card=>Number(card.title.includes(query))*4+Number(card.key===query)*3+
      words.filter(word=>matchesTool(card.title,word)).length;
    ordered.sort((a,b)=>score(b)-score(a));
  }
  // Keep Tab and screen reader navigation in the same order as the visible list.
  let cursor=list.firstElementChild;
  for (const {wrap, key, text} of ordered) {
    if(cursor!==wrap)list.insertBefore(wrap,cursor);
    cursor=wrap.nextElementSibling;
    const included = type === 'all' || group[type]?.includes(key) ||
      (type === 'saved' && favorites.has(key)) || (type === 'recent' && recent.includes(key));
    const match=(!(showWheel&&type==='saved')||section[4].includes(key))&&words.every(word=>matchesTool(text,word));
    if(!included&&match)outside++;
    wrap.hidden = !included || !match;
    if (!wrap.hidden) count++;
  }
  const visible = new Set(cards.filter(card=>!card.wrap.hidden).map(card=>card.key));
  for (const link of document.querySelectorAll('#guides a')) {
    link.parentElement.hidden = !visible.has(link.pathname.split('/')[2]);
  }
  document.querySelector('#guides').hidden = !count;
  document.querySelector('#guideCount').textContent = count;
  document.querySelector('#count').textContent = count ? 'الأدوات المعروضة ' + count :
    searching ? 'لا توجد أداة بهذا الاسم. جرّب كلمة أقصر.' :
    type === 'saved' ? 'افتح قائمة الأدوات واضغط النجمة بجانب الأداة لحفظها هنا.' :
    type === 'recent' ? 'تظهر هنا آخر 8 أدوات فتحتها من الصفحة الرئيسية.' : 'لا توجد نتائج. جرّب تصنيفًا آخر.';
  const expand=document.querySelector('#search-all');
  expand.hidden=!search.value.trim()||!outside;
  expand.textContent='ابحث في كل الأقسام · '+(count+outside)+' نتيجة';
  document.querySelector('#forget').hidden = type !== 'recent' || !recent.length;
}
document.querySelector('#forget').onclick = () => {
  recent = [];
  write('recent', recent);
  render();
};
// Restore only launcher state on Back. Never copy smart suggestions or files to history.
function rememberView(){
  history.replaceState({listMode,savedPage,query:search.value},'');
}
function restoreView(){
  const requested = new URLSearchParams(location.search).get('show');
  filter.value = [...filter.options].some(option => option.value === requested) ? requested : 'all';
  const state=history.state;
  search.value=typeof state?.query==='string'?state.query:'';
  listMode=!!state?.listMode;
  savedPage=Number.isInteger(state?.savedPage)?state.savedPage:0;
  render();
}
function go(type,query='') {
  rememberView();
  const url = new URL(location.href);
  if (type === 'all') url.searchParams.delete('show');
  else url.searchParams.set('show', type);
  history.pushState({query}, '', url);
  filter.value = type;
  search.value = query;
  listMode = false;
  render();
}
document.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const url = new URL(link.getAttribute('href'), location.href);
  if (wheel.contains(link) && url.pathname === '/') {
    event.preventDefault();
    go(url.searchParams.get('show') || 'all');
    if (event.detail === 0) wheel.querySelector('a').focus();
    return;
  }
  const key = url.pathname.split('/')[1];
  if(url.origin!==location.origin)return;
  if (url.pathname!==location.pathname)rememberView();
  if (knownKeys.has(key)) {
    recent = [key, ...recent.filter(item => item !== key)].slice(0, 8);
    write('recent', recent);
  }
});
window.addEventListener('popstate',restoreView);
layout.onclick = () => { listMode = !listMode; render(); };
home.onclick = () => {go('all');search.focus()};
document.querySelector('#search-all').onclick=()=>{
 go('all',search.value);
 search.focus();
};
search.oninput = () => {
  if(search.value.trim()&&!smart.hidden){
    smart.hidden=true;
    document.getElementById('smart-toggle').setAttribute('aria-expanded','false');
  }
  render();
};
search.addEventListener('keydown',event=>{
  if(event.isComposing)return;
  if(event.key==='Escape' && search.value){
    event.preventDefault();
    search.value='';
    render();
    return;
  }
  if(!search.value.trim()){
    if(event.key==='ArrowDown'){
      event.preventDefault();
      (list.hidden?wheel.querySelector('a'):results()[0])?.focus();
    }
    return;
  }
  const matches=results();
  if(event.key==='ArrowDown'||event.key==='Enter'){
    event.preventDefault();
    if(event.key==='Enter'&&matches.length===1)matches[0].click();
    else (matches[0]||document.querySelector('#search-all:not([hidden])'))?.focus();
  }
});
list.addEventListener('keydown',event=>{
  if(!event.target.matches('.hub-card')||event.altKey||event.metaKey||event.ctrlKey)return;
  const links=results(),i=links.indexOf(event.target);
  if(event.key==='ArrowUp'||event.key==='ArrowDown'||event.key==='Escape'){
    event.preventDefault();
    const next=event.key==='Escape'?-1:i+(event.key==='ArrowDown'?1:-1);
    (next<0?search:links[Math.min(next,links.length-1)]).focus();
  }
});
wheel.addEventListener('keydown',event=>{
  if(event.altKey||event.metaKey||event.ctrlKey)return;
  const links=[...wheel.querySelectorAll('a')],i=links.indexOf(event.target);
  if(i<0)return;
  if(event.key==='Escape'&&filter.value!=='all'){
    event.preventDefault();
    go('all');
    wheel.querySelector('a').focus();
    return;
  }
  const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1}[event.key];
  if(step){
    event.preventDefault();
    links[(i+step+links.length)%links.length].focus();
  }
});
document.querySelector('#clear-query').onclick=()=>{
  search.value='';
  render();
  search.focus();
};
filter.onchange = () => go(filter.value,search.value);
window.addEventListener('pageshow',event=>{if(event.persisted)restoreView()});
restoreView();

document.addEventListener('keydown', event=>{
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase()==='k') {
    event.preventDefault();
    search.focus();
    search.select();
  }
});

function toolName(key){
  return list.querySelector('a[href="/'+key+'/"] .hub-name').textContent;
}
function renderOrder(keys){
  const root=document.getElementById('saved-order');
  root.replaceChildren();
  const details=document.createElement('details');
  const summary=document.createElement('summary');
  summary.textContent='ترتيب المفضلة ('+keys.length+')';
  details.append(summary);
  keys.forEach((key,i)=>{
    const row=document.createElement('div');
    row.append(toolName(key));
    for(const offset of [-1,1]){
      const button=document.createElement('button');
      button.textContent=offset===1?'تأخير':'تقديم';
      button.setAttribute('aria-label',button.textContent+' '+toolName(key));
      button.disabled=!keys[i+offset];
      button.onclick=()=>{
        keys.splice(i+offset,0,...keys.splice(i,1));
        favorites.clear();
        keys.forEach(x=>favorites.add(x));
        write('favorites',keys);
        render();
        root.firstChild.open=true;
        root.querySelectorAll('div')[i+offset].querySelector('button:enabled').focus({preventScroll:true});
      };
      row.append(button);
    }
    details.append(row);
  });
  root.append(details);
}
const smart=document.getElementById('smart'), suggestion=document.getElementById('suggest');
const sample=document.getElementById('sample-input'), picture=document.getElementById('sample-image');
document.getElementById('smart-toggle').onclick=function(){
  smart.hidden=!smart.hidden;
  this.setAttribute('aria-expanded',String(!smart.hidden));
  if(smart.hidden){
    sample.value=picture.value='';
    suggestion.replaceChildren();
  }
  if(!smart.hidden)sample.focus();
};
function suggest(keys){
  suggestion.replaceChildren(...keys.map(key=>{
    const a=document.createElement('a');
    a.href='/'+key+'/';
    a.textContent=toolName(key);
    return a;
  }));
}
sample.oninput=()=>{
  picture.value='';
  const v=sample.value.trim().replace(/[٠-٩۰-۹]/g,x=>x.charCodeAt(0)&15);
  suggest(!v?[]:/^https?:\/\//i.test(v)?['url-check','clean-link','qr']:
    /^(?:05|(?:\+|00)?9665)\d{8}$/.test(v.replace(/[ ()-]/g,''))?['wa','sa-phone','qr']:
    /^\d+(?:[.٫]\d+)?$/.test(v)?['tafqeet','vat','bill']:['clean','diff','count','keyboard']);
};
function suggestImage(file){
  sample.value='';
  suggest(file?.type.startsWith('image/')?['compress-images','redact-image','convert-images','metadata','scan-qr']:[]);
}
picture.onchange=()=>suggestImage(picture.files[0]);
smart.ondragover=e=>e.preventDefault();
smart.ondrop=e=>{e.preventDefault();suggestImage(e.dataTransfer.files[0])};
sample.onpaste=e=>{if(e.clipboardData.files.length){e.preventDefault();suggestImage(e.clipboardData.files[0])}};

// Check actual cached pages rather than assuming every tool is ready offline.
const offlineStatus=document.getElementById('offline-status');
let statusRevision=0;
async function refreshOfflineStatus(){
  const revision=++statusRevision;
  offlineStatus.hidden=navigator.onLine;
  if(navigator.onLine)return;
  const message=offlineStatus.querySelector('p');
  const details=offlineStatus.querySelector('details');
  details.hidden=true;
  message.textContent='أنت دون اتصال. قد تحتاج بعض الأدوات إلى تحميل مكوّنات إضافية.';
  try{
    const names=await caches.keys();
    const pages=new Set();
    for(const name of names.filter(name=>name.startsWith('xba-'))){
      if(!await caches.has(name))continue;
      const cache=await caches.open(name);
      for(const request of await cache.keys()){
        pages.add(new URL(request.url).pathname.replace(/index\.html$/,''));
      }
    }
    if(revision!==statusRevision||navigator.onLine)return;
    const missing=cards.filter(({key})=>!pages.has('/'+key+'/'));
    message.textContent='أنت دون اتصال. صفحات الأدوات المحفوظة على جهازك '+(cards.length-missing.length)+' من '+cards.length+'، وقد تحتاج بعض الأدوات إلى تحميل مكوّنات إضافية.';
    details.hidden=!missing.length;
    details.querySelector('ul').replaceChildren(...missing.map(({key})=>{
      const item=document.createElement('li');
      item.textContent=toolName(key);
      return item;
    }));
  }catch{ /* Keep the general notice if browser storage is unavailable. */ }
}
for(const event of ['online','offline','pageshow'])window.addEventListener(event,refreshOfflineStatus);
refreshOfflineStatus();
