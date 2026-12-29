import {hasCard,resultCard,drawCard} from '../result-card.mjs';
import {countedParts} from '../counted.mjs';
import '../number-field.mjs';
import '../show-error.mjs';
const get = id => document.getElementById(id);
const tool = document.body.dataset.tool;
const form = get('task');
const value = id => get(id).value.trim();
const number = id => get(id).valueAsNumber;
const format = new Intl.NumberFormat('ar-SA-u-nu-latn',{maximumSignificantDigits:12});
const fmt = n => {
  if (!Number.isFinite(n)) throw Error('راجع الأرقام المدخلة.');
  return format.format(n);
};

function randomIndex(count) {
  const limit = 2 ** 32 - (2 ** 32 % count);
  const bytes = new Uint32Array(1);
  do { crypto.getRandomValues(bytes); } while (bytes[0] >= limit);
  return bytes[0] % count;
}
function password() {
  const sets = ['abcdefghijkmnopqrstuvwxyz','ABCDEFGHJKLMNPQRSTUVWXYZ','23456789'];
  if (get('symbols').checked) sets.push('!@#$%&*+-_?');
  const pool = sets.join('');
  let result;
  do {
    result = Array.from({length:number('length')}, () => pool[randomIndex(pool.length)]);
  } while (!sets.every(set => result.some(c => set.includes(c))));
  return result.join('');
}

function cleanLink() {
  const url = new URL(value('text'));
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw Error('أدخل رابط ويب كاملًا دون بيانات دخول.');
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_.+|fbclid|gclid|msclkid|igshid|ttclid|mc_eid|mc_cid)$/i.test(key)) url.searchParams.delete(key);
  }
  return url.href;
}
function age() {
  const start = get('birth').valueAsDate, end = get('end').valueAsDate;
  if (start > end) throw Error('تاريخ الميلاد بعد تاريخ الحساب.');
  function anniversary(months) {
    const date = new Date(start);
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth()+months+1,0);
    date.setUTCDate(Math.min(date.getUTCDate(),start.getUTCDate()));
    return date;
  }
  let months = (end.getUTCFullYear()-start.getUTCFullYear())*12 + end.getUTCMonth()-start.getUTCMonth();
  if (anniversary(months) > end) months--;
  const days = (end-anniversary(months))/86400000;
  return countedParts([[Math.floor(months/12),'سنة'],[months%12,'شهر'],[days,'يوم']])+'\nمجموع الأيام '+fmt((end-start)/86400000);
}
const units = {
  length:{متر:1,كيلومتر:1000,سنتيمتر:.01,ميل:1609.344,قدم:.3048,بوصة:.0254},
  mass:{كيلوغرام:1,غرام:.001,طن:1000,رطل:.45359237},
  volume:{لتر:1,ملليلتر:.001,'متر مكعّب':1000,'غالون أمريكي':3.785411784},
  temperature:{'مئوية':1,'فهرنهايت':1,'كلفن':1}
};
function setUnits() {
  const names = Object.keys(units[value('kind')]);
  for (const id of ['from','to']) get(id).replaceChildren(...names.map(name => new Option(name,name)));
  get('to').selectedIndex = 1;
  showSign();
}
// Number keypads on iPhone have no minus sign, and only temperatures go below zero.
const sign = document.createElement('button');
sign.type = 'button';
sign.className = 'xba-btn xba-btn--soft';
sign.onclick = () => {
  const field = get('amount');
  field.value = field.value.startsWith('-') ? field.value.slice(1) : '-' + field.value;
  field.dispatchEvent(new Event('input', {bubbles:true}));
  field.focus();
};
function showSign() {
  sign.hidden = value('kind') !== 'temperature';
  sign.textContent = value('amount').startsWith('-') ? 'اجعل الدرجة فوق الصفر' : 'اجعل الدرجة تحت الصفر';
}
function convert() {
  const n = number('amount'), from = value('from'), to = value('to');
  const factors = units[value('kind')];
  let result = n * factors[from] / factors[to];
  if (value('kind') === 'temperature') {
    const c = { 'مئوية':n,'فهرنهايت':(n-32)*5/9,'كلفن':n-273.15 }[from];
    if (c < -273.1500001) throw Error('درجة الحرارة أقل من الصفر المطلق.');
    result = { 'مئوية':c,'فهرنهايت':c*9/5+32,'كلفن':c+273.15 }[to];
  }
  return fmt(n)+' '+from+' = '+fmt(result)+' '+to;
}
function colors() {
  const hex = value('color');
  const rgb = hex.slice(1).match(/../g).map(c => parseInt(c,16));
  const linear = rgb.map(c => c/255 <= .04045 ? c/3294.6 : ((c/255+.055)/1.055)**2.4);
  const lum = linear[0]*.2126 + linear[1]*.7152 + linear[2]*.0722;
  return hex.toUpperCase()+'\nrgb('+rgb.join(', ')+')\nتباين النص الأبيض '+(1.05/(lum+.05)).toFixed(2)+':1\nتباين النص الأسود '+((lum+.05)/.05).toFixed(2)+':1';
}
const actions = {
  password,
  'clean-link':cleanLink,
  uuid:()=>Array.from({length:number('length')},()=>crypto.randomUUID()).join('\n'),
  digest:async()=> {
    const bytes = new TextEncoder().encode(get('text').value);
    const hash = await crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(hash), n=>n.toString(16).padStart(2,'0')).join('');
  },
  age, units:convert, colors,
  percent:()=> {
    const amount = number('amount'), part = amount * number('rate') / 100;
    return 'قيمة النسبة '+fmt(part)+'\nبعد الخصم '+fmt(amount-part)+'\nبعد الإضافة '+fmt(amount+part);
  },
  draw:()=> {
    const names = [...new Set(value('text').split(/\r?\n/).map(s=>s.trim()).filter(Boolean))];
    const count = number('length');
    if (names.length < count) throw Error('عدد الفائزين أكبر من عدد الأسماء المختلفة.');
    return Array.from({length:count},()=>names.splice(randomIndex(names.length),1)[0]).join('\n');
  },
  duration:()=> {
    const minutes = id => {
      const [h,m] = value(id).split(':').map(Number);
      return h*60+m;
    };
    let diff = minutes('end') - minutes('start');
    if (diff < 0) diff += 1440;
    diff -= number('pause');
    if (diff < 0) throw Error('مدة الاستراحة أطول من الفترة.');
    return countedParts([[Math.floor(diff/60),'ساعة'],[diff%60,'دقيقة']])+'\nالساعات بالصيغة العشرية '+fmt(diff/60);
  }
};
if (tool === 'units') {
  get('kind').onchange = setUnits;
  get('amount').parentElement.after(sign);
  get('amount').addEventListener('input', showSign);
  setUnits();
}
function setToday() {
  if (tool !== 'age') return;
  const now = new Date();
  get('end').value = new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
}
setToday();
let revision = 0;
const card = document.createElement('div');
card.className = 'result-card';
card.hidden = true;
get('output').prepend(card);
get('output').setAttribute('aria-live','polite');
function clear() {
  revision++;
  get('output').hidden = true;
  drawCard(card,null);
  get('answer').value = '';
  get('error').textContent = '';
  get('copy').textContent = 'انسخ النتيجة';
}
form.oninput = clear;
form.onsubmit = async event => {
  event.preventDefault();
  clear();
  const version = revision;
  try {
    const result = await actions[tool]();
    if (version !== revision) return;
    get('answer').value = result;
    get('answer').parentElement.hidden = hasCard(tool) && drawCard(card,resultCard(tool,result));
    get('output').hidden = false;
    get('output').scrollIntoView({block:'nearest'});
  } catch (error) {
    get('error').textContent = /[ء-ي]/.test(error.message) ? error.message : 'راجع المدخلات وحاول مرة ثانية.';
  }
};
get('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(get('answer').value);
    get('copy').textContent = 'تم النسخ';
  } catch {
    get('answer').parentElement.hidden = false;
    get('answer').select();
    get('copy').textContent = 'انسخ النص المحدد';
  }
};
get('clear').onclick = () => {
  form.reset();
  clear();
  if (tool === 'units') setUnits();
  setToday();
};
get('example').onclick = () => {
  get('clear').click();
  for (const field of form.querySelectorAll('[data-example]')) field.value = field.dataset.example;
  form.querySelector('button:not([type])').click();
};
