import { open, cover, check } from './engine.mjs';

const $ = (id) => document.getElementById(id);
const jobs = [
  { clip: 'small', name: 'مقطع 10 ثوانٍ' },
  { clip: 'large', name: 'مقطع عالي الدقة' },
  { clip: 'large', name: 'المقطع نفسه بالتغبيش', blur: true },
  { clip: 'heavy', name: 'مقطع ثقيل' }
];
const limit = (promise, ms) => Promise.race([promise, new Promise((_, no) => setTimeout(() => no(Error('time')), ms))]);
let clips;

async function run(job) {
  const row = document.createElement('li'), name = document.createElement('span'), time = document.createElement('b');
  name.textContent = job.name;
  time.textContent = '…';
  row.append(name, time);
  $('list').append(row);
  try {
    const clip = await open(clips[job.clip]);
    const made = await limit(cover(clip, { blur: job.blur, onProgress: (share) => { time.textContent = Math.round(share * 100) + '%'; } }), 90000);
    time.textContent = (made.ms / 1000).toFixed(1) + ' ثانية';
    const seen = await limit(check(made, document.createElement('canvas'), job.blur), 60000);
    const whole = made.chunks.length === made.wanted && seen.frames === made.wanted && seen.worst < 40 && made.ordered;
    if (!whole) time.textContent += ' (ناقص)';
    return [whole ? 'ok' : 'bad', made.ms, made.firstMs, made.wanted, made.chunks.length, seen.frames, seen.worst, +made.ordered].join('/');
  } catch (e) {
    time.textContent = 'لم ينجح';
    return 'err ' + String(e?.name) + ' ' + String(e?.message).slice(0, 90);
  }
}

$('start').addEventListener('click', async () => {
  $('start').disabled = true;
  $('start').textContent = 'جارٍ القياس…';
  $('status').textContent = '';
  $('list').replaceChildren();
  const codes = [navigator.userAgent.match(/OS [\d_]+|Chrome\/\d+/)?.[0] ?? ''];
  $('code').textContent = '';
  for (const job of jobs) {
    codes.push(await run(job));
    $('code').textContent = codes.join(' | ');
  }
  $('status').textContent = 'اكتمل. أرسل صورة لهذه الشاشة.';
  $('start').textContent = 'أعد القياس';
  $('start').disabled = false;
});

try {
  if (typeof VideoEncoder === 'undefined' || typeof VideoDecoder === 'undefined' || typeof OffscreenCanvas === 'undefined') throw Error('هذا المتصفح لا يدعم الطريقة الجديدة');
  const data = await import('./clips.mjs');
  clips = Object.fromEntries(Object.entries(data).map(([name, text]) =>
    [name, new Blob([Uint8Array.from(atob(text), (c) => c.charCodeAt(0))])]));
  $('start').textContent = 'ابدأ القياس';
  $('start').disabled = false;
} catch (e) {
  $('start').hidden = true;
  $('status').textContent = 'لا يعمل القياس هنا. أرسل صورة لهذه الشاشة.';
  $('code').textContent = navigator.userAgent + ' | ' + String(e?.message ?? e).slice(0, 200);
}
