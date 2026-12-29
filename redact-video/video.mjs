import { loadScript } from '../assets/load-script.mjs';
import '../assets/number-field.mjs';
import '../assets/show-error.mjs';
import { FFmpeg } from './vendor/wrapper/index.js';
import { blurRadius, filterTimeline, videoFilter } from './filters.mjs';
import { timeLeft, timeText } from './time-left.mjs';
import { encodeClip, fastVideoAvailable, greyFrames, Unsupported } from './fast-video.mjs';
import { maskPainter } from './paint.mjs';
import { exportFps, firstUncertainRange, firstUncertainTime, isMaskActive, maskRectAt, positionAt, trackingFrameSize } from './tracking.mjs';

const el = (id) => document.getElementById(id);
const file = el('video-file');
const video = el('preview');
const overlay = el('overlay');
const editor = el('editor');
const pick = el('pick');
const demo = el('example');
const download = el('download');
const rendered = el('rendered');
const renderPreview = el('render-preview');
function discardPreview() {
  if (!rendered.hasAttribute('src')) return;
  rendered.pause();
  URL.revokeObjectURL(rendered.src);
  rendered.removeAttribute('src');
  rendered.load();
  rendered.hidden = true;
  updateExportNote();
}
el('mute').addEventListener('change', discardPreview);
const undo = el('undo');
const play = el('play');
const seek = el('seek');
const frameBack = el('frame-back');
const frameForward = el('frame-forward');
const modes = [...document.querySelectorAll('input[name="effect"]')];
const strength = el('strength');
const strengthValue = el('strength-value');
const strengthPanel = el('strength-panel');
const coordinates = ['left', 'top', 'width', 'height'].map(el);
const error = el('error');
const progress = el('progress');
const progressText = el('progress-text');
const progressTime = el('progress-time');
const progressAdvice = el('progress-advice');
const progressBlock = el('progress-block');
const progressAnchor = progressBlock.previousElementSibling;
const fileStatus = el('file-status');
const stageStatus = el('stage-status');
const autoTrack = el('auto-track');
const trackWarning = el('track-warning');
const correctionPanel = el('correction-panel');
const correctionRegion = el('correction-region');
const correctionHint = el('correction-hint');
const correctHere = el('correct-here');
const jumpReview = el('jump-review');
const coverRange = el('cover-range');
const addButton = el('add');

const maxMiB = 150;
const maxMinutes = 10;
const maxBytes = maxMiB * 1024 * 1024;
const maxSeconds = maxMinutes * 60;
const maxPixels = 12_000_000;
const maxBoxes = 12;
const longWait = 45;
// The opened copy is processed once more on export, so it keeps extra detail. The final file stays small to share.
const openBitrate = 4_000_000;
const exportBitrate = 2_500_000;
const onTouch = matchMedia('(pointer: coarse)').matches;

const core = './vendor/core/ffmpeg-core';
const encoding = ['-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '18', '-maxrate', '2200k', '-bufsize', '4400k', '-pix_fmt', 'yuv420p'];
const outputArgs = ['-map_metadata', '-1', '-map_chapters', '-1', '-sn', '-dn', '-movflags', '+faststart'];
const normalizedScale = "scale=w='if(gte(iw,ih),min(iw,1280),min(iw,720))':h='if(gte(iw,ih),min(ih,720),min(ih,1280))':force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1,fps=30";

let engine;
let job = null;
let source = null;
let sourceUrl = '';
let boxes = [];
let drag = null;
let mode = 'solid';
let tracker = null;
let trackingPending = null;
let videoFrame = null;
let correction = null;
let undoHistory = [];
let estimate = timeLeft();
let stage = null;
let openSeconds = 0;
let screenLock = null;
// Messages appear where the user acted: under the video, or beside the form and download buttons.
let noticeAt = el('mask-status');

function report(node, message) {
  node.textContent = message;
  node.hidden = !message;
}

function redraw(seconds = video.currentTime) {
  overlay.replaceChildren();
  if (!source) return;
  const scaleX = 100 / video.videoWidth;
  const scaleY = 100 / video.videoHeight;
  const ratio = overlay.clientWidth / video.videoWidth;
  const visible = boxes.filter((box, index) => index !== correction?.region && isMaskActive(box, seconds));
  const ordered = [...visible.filter((box) => box.mode === 'blur'), ...visible.filter((box) => box.mode === 'solid')];
  if (drag?.draft) ordered.push(drag.draft);
  for (const box of ordered) {
    const region = document.createElement('span');
    region.className = 'vd-mask vd-mask--' + box.mode;
    const rect = maskRectAt(box, seconds);
    Object.assign(region.style, { left: rect.x * scaleX + '%', top: rect.y * scaleY + '%', width: rect.w * scaleX + '%', height: rect.h * scaleY + '%' });
    if (box.mode === 'blur') {
      const filter = 'blur(' + Math.max(.5, blurRadius({ ...rect, strength: box.strength }) * ratio) + 'px)';
      region.style.backdropFilter = filter;
      region.style.webkitBackdropFilter = filter;
    }
    overlay.append(region);
  }
}

function updateCorrectionChoices() {
  const selected = correctionRegion.value;
  const tracked = boxes.map((box, index) => ({ box, index })).filter(({ box }) => box.path);
  if (correctionRegion.options.length !== tracked.length ||
      tracked.some(({ index }, i) => correctionRegion.options[i]?.value !== String(index))) {
    const options = tracked.map(({ box, index }) => new Option(
      (box.mode === 'blur' ? 'تغبيش' : 'طمس') + ' ' + (index + 1), String(index)
    ));
    correctionRegion.replaceChildren(...options);
    if (tracked.some(({ index }) => String(index) === selected)) correctionRegion.value = selected;
  }
  correctionPanel.hidden = !tracked.length;
}

function selectedBox() {
  return correctionRegion.value === '' ? null : boxes[Number(correctionRegion.value)];
}

function reviewRequired() {
  return boxes.some((box) => box.path && firstUncertainTime(box, video.duration) !== null);
}

function syncControls(message) {
  const busy = Boolean(job);
  progressBlock.hidden = !busy;
  [pick, demo, strength, autoTrack, el('mute'), ...modes].forEach((item) => { item.disabled = busy; });
  play.disabled = seek.disabled = frameBack.disabled = frameForward.disabled = busy || Boolean(correction);
  addButton.disabled = busy || (!correction && boxes.length >= maxBoxes);
  undo.disabled = busy || Boolean(correction) || !undoHistory.length;
  const needsReview = reviewRequired();
  download.disabled = busy || Boolean(correction) || !boxes.length || needsReview;
  renderPreview.disabled = download.disabled;
  updateExportNote();
  el('detect').disabled = busy || Boolean(correction) || boxes.length >= maxBoxes;
  updateCorrectionChoices();
  report(trackWarning, needsReview ?
    'فقد التتبّع موقع منطقة. قبل التنزيل، صحّح التتبّع أو غطّ الجزء المطلوب خلال هذه الفترة.' : '');
  const chosen = selectedBox();
  const range = chosen ? firstUncertainRange(chosen, video.duration) : null;
  const selectedTime = range?.first ?? null;
  const marker = el('review-range');
  marker.hidden = !range;
  if (range) {
    marker.firstElementChild.style.left = 100 * range.from / video.duration + '%';
    marker.firstElementChild.style.width = 100 * (range.to - range.from) / video.duration + '%';
    marker.setAttribute('aria-label', 'فترة المراجعة بالثواني من ' + range.from.toFixed(2) + ' إلى ' + range.to.toFixed(2));
  }
  jumpReview.hidden = coverRange.hidden = selectedTime === null;
  jumpReview.disabled = busy || Boolean(correction);
  coverRange.disabled = jumpReview.disabled || boxes.length >= maxBoxes;
  if (selectedTime !== null) jumpReview.textContent = 'انتقل إلى لقطة تحتاج إلى مراجعة (' + selectedTime.toFixed(2) + ' ث)';
  correctionRegion.disabled = busy || Boolean(correction);
  correctHere.disabled = busy || video.seeking;
  correctHere.textContent = correction ? 'ألغِ التصحيح' : 'صحّح هنا';
  const onStage = message && noticeAt === stageStatus;
  report(stageStatus, onStage ? message : '');
  el('mask-status').textContent = (!onStage && message) || (needsReview ? 'صحّح التتبّع أو غطّ الجزء المطلوب لتتمكن من التنزيل.' : boxes.length ? 'المناطق المعدّلة: ' + boxes.length : 'أضف منطقة لتتمكن من تنزيل المقطع.');
  // Keep the message in view, unless the finished clip is on screen.
  if (message && rendered.hidden) noticeAt.scrollIntoView({ block: 'nearest' });
}

// The clip has to be processed again for download, so tell the visitor how slow this device was.
function updateExportNote() {
  report(el('export-time'), openSeconds < 15 || rendered.hasAttribute('src') ? '' :
    'احتاج فتح المقطع إلى ' + timeText(Math.round(openSeconds / 10) * 10) + ' على هذا الجهاز. قد يحتاج تجهيز الملف إلى وقت مماثل أو أطول.');
}

function showTimeLeft(value) {
  const now = performance.now();
  const seconds = estimate(value, now);
  if (seconds === null || now - stage.shown < 2000) return;
  stage.shown = now;
  report(progressTime, 'الوقت المتبقي: ' + timeText(seconds));
  if (progressAdvice.textContent || (now - stage.started) / 1000 + seconds <= longWait) return;
  report(progressAdvice, 'أبقِ هذه الصفحة مفتوحة حتى تنتهي المعالجة.' + (!job.opening ? '' :
    ' لوقت أقل، ألغِ المعالجة واختر مقطعًا أقصر' + (onTouch ? '، أو افتح الأداة من الكمبيوتر.' : '.')));
}

// A phone that locks its screen pauses the work. Browsers without this feature keep working as before.
async function keepScreenOn() {
  if (!job || screenLock || !navigator.wakeLock || document.visibilityState !== 'visible') return;
  try {
    const lock = await navigator.wakeLock.request('screen');
    if (!job || screenLock) return void lock.release();
    screenLock = lock;
    lock.addEventListener('release', () => { if (screenLock === lock) screenLock = null; });
  } catch {
    // The system may refuse, for example in low power mode.
  }
}
function letScreenSleep() {
  screenLock?.release().catch(() => {});
  screenLock = null;
}
document.addEventListener('visibilitychange', keepScreenOn);

function step(message, measured = false) {
  progressText.textContent = message;
  estimate = timeLeft();
  stage = { started: performance.now(), shown: -Infinity };
  report(progressTime, '');
  report(progressAdvice, '');
  if (measured) progress.value = 0;
  else progress.removeAttribute('value');
}

async function getEngine(task) {
  if (engine?.loaded) return engine;
  step('جارٍ تجهيز محرّر الفيديو المحلي…');
  const processor = new FFmpeg();
  engine = processor;
  processor.on('progress', ({ progress: value }) => showProgress(value));
  await processor.load({
    coreURL: new URL(core + '.js', import.meta.url).href,
    wasmURL: new URL(core + '.wasm', import.meta.url).href
  });
  if (job !== task) throw new Error('cancelled');
  return processor;
}

function showProgress(value) {
  // The engine may first repeat the end of its previous run, so a finished value is ignored.
  if (job && progress.hasAttribute('value') && value >= 0 && value < 1) {
    progress.value = Math.min(99, Math.round(value * 100));
    showTimeLeft(value);
  }
}

// Tries the device's own video chip. Null means the caller should use FFmpeg instead.
// A second try covers a phone that took the chip away while the page was in the background.
async function quickly(task, work) {
  for (let attempt = 0; attempt < 2 && fastVideoAvailable(); attempt++) {
    try {
      return await work({ alive: () => job === task, onProgress: showProgress });
    } catch (issue) {
      ensureCurrent(task);
      if (issue instanceof Unsupported) return null;
    }
  }
  return null;
}

// Puts the new picture together with the sound of the clip, without processing the picture again.
function join(processor, picture, clip, audio, output) {
  return withVideoInput(processor, clip, (clipPath, picturePath) => run(processor, [
    '-protocol_whitelist', 'file,pipe', '-i', picturePath,
    '-protocol_whitelist', 'file,pipe', '-i', clipPath,
    '-map', '0:v:0', ...audio, '-c:v', 'copy', ...outputArgs, output
  ]), picture);
}

function openFailure(message) {
  report(error, source ? message + ' ما زال المقطع السابق مفتوحًا بتعديلاته.' : message);
}

async function process(work, exportJob = false) {
  if (job) return;
  const task = {};
  job = task;
  (exportJob ? noticeAt : progressAnchor).after(progressBlock);
  video.pause();
  cancelDrag();
  report(error, '');
  syncControls();
  keepScreenOn();
  let message = '';
  try {
    const processor = await getEngine(task);
    message = await work(processor, task);
  } catch (issue) {
    if (job !== task) return;
    const explanation = /[\u0600-\u06ff]/.test(issue.message) ? issue.message :
      'تعذّرت معالجة هذا المقطع. جرّب ملفًا أصغر أو نسخة بصيغة أخرى.';
    if (exportJob) message = explanation;
    else if (task.opening) openFailure(explanation);
    else report(error, explanation);
  } finally {
    if (job === task) {
      job = null;
      letScreenSleep();
      syncControls(message);
      if (task.opened) editor.scrollIntoView({ block: 'start' });
    }
  }
}

el('cancel').addEventListener('click', () => {
  if (!job) return;
  job = null;
  letScreenSleep();
  engine?.terminate();
  engine = null;
  resetTracker();
  if (source) report(error, 'تم إلغاء المعالجة. المقطع الحالي ما زال مفتوحًا.');
  else report(fileStatus, 'تم إلغاء المعالجة.');
  syncControls();
});

async function erase(processor, names) {
  try {
    await Promise.all(names.map((name) => processor.deleteFile(name).catch(() => {})));
  } catch {
    // A cancelled worker has already released its temporary files.
  }
}

function ensureCurrent(task) {
  if (job !== task) throw new Error('cancelled');
}

async function withVideoInput(processor, input, work, picture) {
  const directory = '/video-input';
  const name = 'clip.media';
  const pictureName = 'picture.mp4';
  const blobs = [{ name, data: input }];
  if (picture) blobs.push({ name: pictureName, data: picture });
  await processor.createDir(directory);
  let mounted = false;
  try {
    mounted = await processor.mount('WORKERFS', { blobs }, directory);
    if (!mounted) throw new Error('تعذّرت قراءة الملف مباشرة في هذا المتصفح.');
    return await work(directory + '/' + name, directory + '/' + pictureName);
  } finally {
    if (mounted) await processor.unmount(directory).catch(() => {});
    await processor.deleteDir(directory).catch(() => {});
  }
}

async function run(processor, args) {
  const exit = await processor.exec(args);
  if (exit !== 0) throw new Error('لم تكتمل المعالجة. تأكد من سلامة المقطع أو جرّب مقطعًا أقصر.');
}

async function inspect(processor, inputPath) {
  const result = await processor.ffprobe([
    '-v', 'error', '-protocol_whitelist', 'file,pipe', '-show_entries',
    'format=duration,start_time:stream=codec_type,codec_name,channels,start_time,duration,width,height:stream_disposition=attached_pic',
    '-of', 'json', inputPath, '-o', 'probe.json'
  ], 25_000);
  let info;
  try {
    // This WASM build can return -1 even after writing a valid probe result.
    if (result !== 0 && result !== -1) throw new Error('probe failed');
    info = JSON.parse(await processor.readFile('probe.json', 'utf8'));
  } catch {
    throw new Error('تعذّرت قراءة صيغة المقطع أو أن الملف تالف.');
  }
  const track = info.streams?.find((stream) => stream.codec_type === 'video' && !stream.disposition?.attached_pic);
  if (!track || !(track.width > 0 && track.height > 0)) throw new Error('اختر ملفًا فيه مسار فيديو.');
  const duration = Number(info.format?.duration) || Number(track.duration);
  if (!Number.isFinite(duration) || duration <= 0) throw new Error('تعذّر تحديد مدة المقطع. افتح نسخة محفوظة بصيغة مثل MP4 أو MOV.');
  if (duration > maxSeconds) throw new Error('الحد الحالي للمدة ' + maxMinutes + ' دقائق. افتح مقطعًا أقصر.');
  if (track.width * track.height > maxPixels || Math.max(track.width, track.height) > 4096) {
    throw new Error('أبعاد المقطع كبيرة للمعالجة على المتصفح. افتح نسخة بدقّة أقل.');
  }
  const sound = info.streams.find((stream) => stream.codec_type === 'audio');
  return {
    // How long the sound plays before the first picture.
    lead: (Number(track.start_time) || 0) - (Number(info.format?.start_time) || 0),
    readySound: sound?.codec_name === 'aac' && sound.channels <= 2
  };
}

async function openClip(fileToOpen) {
  if (!fileToOpen || job) return;
  if (fileToOpen.size > maxBytes) {
    openFailure('الحد الحالي لحجم المقطع ' + maxMiB + ' ميغابايت. افتح نسخة أصغر.');
    return;
  }
  await process(async (processor, task) => {
    task.opening = true;
    const temporary = ['probe.json', 'preview.mp4'];
    try {
      const opened = performance.now();
      step('جارٍ قراءة المقطع…');
      const { lead, readySound } = await withVideoInput(processor, fileToOpen, (inputPath) => {
        ensureCurrent(task);
        return inspect(processor, inputPath);
      });
      ensureCurrent(task);
      step('جارٍ تجهيز المعاينة…', true);
      const picture = lead >= 0 && lead < 1 ?
        await quickly(task, (hooks) => encodeClip(fileToOpen, { fps: exportFps, bitrate: openBitrate, lead, ...hooks })) : null;
      const sound = ['-c:a', 'aac', '-ac', '2'];
      if (picture) {
        step('جارٍ تجهيز المعاينة…');
        await join(processor, picture, fileToOpen, ['-map', '1:a:0?', ...(readySound ? ['-c:a', 'copy'] : sound)], 'preview.mp4');
      } else {
        step('جارٍ تجهيز المعاينة…', true);
        await withVideoInput(processor, fileToOpen, (inputPath) => run(processor, [
          '-protocol_whitelist', 'file,pipe', '-i', inputPath,
          '-map', '0:V:0', '-map', '0:a:0?', '-vf', normalizedScale,
          ...encoding, ...sound, ...outputArgs, 'preview.mp4'
        ]));
      }
      ensureCurrent(task);
      await setPreview(new Blob([await processor.readFile('preview.mp4')], { type: 'video/mp4' }), fileToOpen.name, task);
      openSeconds = (performance.now() - opened) / 1000;
    } finally {
      await erase(processor, temporary);
    }
  });
}

function waitForClip(player, url) {
  return new Promise((resolve, reject) => {
    const controller = new AbortController();
    const opts = { once: true, signal: controller.signal };
    const timer = setTimeout(() => finish(new Error('تعذّر فتح معاينة المقطع في هذا المتصفح.')), 10000);
    function finish(problem) {
      clearTimeout(timer);
      controller.abort();
      if (problem) reject(problem);
      else resolve();
    }
    player.addEventListener('loadeddata', () => finish(), opts);
    player.addEventListener('error', () => finish(new Error('تعذّر تشغيل معاينة MP4 في هذا المتصفح.')), opts);
    player.src = url;
    player.load();
  });
}

async function setPreview(blob, name, task) {
  ensureCurrent(task);
  const url = URL.createObjectURL(blob);
  try {
    await waitForClip(video, url);
    ensureCurrent(task);
  } catch (problem) {
    URL.revokeObjectURL(url);
    if (video.src === url && sourceUrl) video.src = sourceUrl;
    throw problem;
  }
  if (sourceUrl) URL.revokeObjectURL(sourceUrl);
  resetTracker();
  clearFaces();
  source = blob;
  sourceUrl = url;
  boxes = [];
  undoHistory = [];
  finishCorrection();
  discardPreview();
  el('from-time').value = '0';
  el('to-time').value = video.duration;
  seek.max = video.duration;
  seek.value = '0';
  const width = video.videoWidth;
  const height = video.videoHeight;
  coordinates[0].max = width - 2;
  coordinates[1].max = height - 2;
  coordinates[2].max = width;
  coordinates[3].max = height;
  coordinates[0].value = coordinates[1].value = '0';
  coordinates[2].value = Math.max(2, Math.round(width / 4));
  coordinates[3].value = Math.max(2, Math.round(height / 4));
  el('coordinates-help').textContent = 'من الزاوية العلوية اليسرى. أبعاد المعاينة ' + width + ' × ' + height + ' بكسل.';
  report(fileStatus, name + ' · ' + formatTime(video.duration));
  editor.hidden = false;
  task.opened = true;
  // لا يعرض Safari على الآيفون أول لقطة وحده، فننتقل إليها ليرى الزائر أين يحدد.
  if (onTouch) video.currentTime = .001;
  redraw();
  updateTime();
}

pick.addEventListener('click', () => file.click());
file.addEventListener('change', () => {
  openClip(file.files[0]);
  file.value = '';
});
demo.addEventListener('click', () => process(async (processor, task) => {
  task.opening = true;
  try {
    step('جارٍ تجهيز مقطع المثال…', true);
    await run(processor, ['-f', 'lavfi', '-i', 'color=c=0x1f3347:s=480x270:r=30',
      '-f', 'lavfi', '-i', 'testsrc2=size=96x72:rate=30',
      '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100',
      '-filter_complex', '[0:v][1:v]overlay=x=40+80*t:y=85+15*t[v]',
      '-map', '[v]', '-map', '2:a:0', '-t', '3',
      ...encoding, '-c:a', 'aac', '-af', 'volume=0.08', ...outputArgs, 'demo.mp4']);
    ensureCurrent(task);
    await setPreview(new Blob([await processor.readFile('demo.mp4')], { type: 'video/mp4' }), 'مقطع مثال من ألوان وأشكال', task);
    openSeconds = 0;
  } finally {
    await erase(processor, ['demo.mp4']);
  }
}));

function formatTime(seconds) {
  const time = Math.max(0, Math.floor(seconds || 0));
  return Math.floor(time / 60) + ':' + String(time % 60).padStart(2, '0');
}

function updateTime() {
  seek.value = video.currentTime;
  const hundredths = Math.floor((video.currentTime % 1) * 100 + 1e-5);
  el('time').textContent = formatTime(video.currentTime) + '.' + String(hundredths).padStart(2, '0') + ' / ' + formatTime(video.duration);
}

play.addEventListener('click', async () => {
  if (!video.paused) video.pause();
  else {
    try { await video.play(); }
    catch { report(error, 'تعذّر تشغيل المعاينة. جرّب إعادة فتح المقطع.'); }
  }
});
seek.addEventListener('input', () => { video.currentTime = Number(seek.value); });
function currentFrame() {
  return Math.floor(video.currentTime * exportFps + 1e-5);
}

let classifyFace;
function clearFaces() {
  el('face-choices').replaceChildren();
  report(el('face-message'), '');
}
video.addEventListener('seeking', clearFaces);
video.addEventListener('play', clearFaces);
el('detect').addEventListener('click', async () => {
  if (!source || video.seeking || job || correction) return;
  video.pause();
  clearFaces();
  if (!classifyFace) {
    const clip = source, time = video.currentTime;
    const button = el('detect');
    button.disabled = true;
    report(el('face-message'), 'جارٍ تجهيز اكتشاف الوجوه…');
    try {
      await Promise.all([loadScript('./vendor/pico.js'), loadScript('./vendor/facefinder.js')]);
      classifyFace = pico.unpack_cascade(Int8Array.from(atob(faceModel), c => c.charCodeAt(0)));
    } catch {
      if (source === clip) report(el('face-message'), 'تعذّر تحميل كاشف الوجوه. أعد المحاولة أو حدّد المنطقة يدويًا.');
      return;
    } finally {
      button.disabled = Boolean(job || correction || boxes.length >= maxBoxes);
    }
    if (source !== clip || video.currentTime !== time || job || correction || video.seeking || !video.paused) return;
  }
  // Force a decoded presentation frame on browsers that initially paint a blank poster.
  if (video.currentTime === 0) {
    const clip = source;
    await new Promise(resolve => {
      const finish = () => {
        clearTimeout(timer);
        video.removeEventListener('seeked', finish);
        resolve();
      };
      const timer = setTimeout(finish, 2000);
      video.addEventListener('seeked', finish);
      video.currentTime = Math.min(.001, video.duration / 2);
    });
    if (source !== clip || job || correction || video.seeking || !video.paused) return;
  }
  const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
  const canvas = document.createElement('canvas');
  const width = canvas.width = Math.round(scale * video.videoWidth);
  const height = canvas.height = Math.round(scale * video.videoHeight);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(video, 0, 0, width, height);
  const rgba = ctx.getImageData(0, 0, width, height).data;
  const pixels = new Uint8Array(width * height);
  for (let i = 0; i < pixels.length; i++) {
    pixels[i] = (2 * rgba[4*i] + 7 * rgba[4*i+1] + rgba[4*i+2]) / 10;
  }
  const detections = pico.run_cascade({ pixels, nrows: height, ncols: width, ldim: width },
    classifyFace, { shiftfactor: .1, minsize: 24, maxsize: Math.min(width, height), scalefactor: 1.1 });
  const faces = pico.cluster_detections(detections, .2).filter(face => face[3] > 5);
  report(el('face-message'), faces.length ?
    'اختر الوجه لتطبيق التأثير. راجع التتبّع عند الالتفات وتغيّر المشهد.' :
    'لا يظهر وجه واضح. حدّد المنطقة يدويًا أو جرّب لقطة أخرى.');
  faces.forEach(([row, col, size], index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', 'اختيار الوجه ' + (index + 1));
    const thumb = document.createElement('canvas');
    thumb.width = thumb.height = 72;
    thumb.getContext('2d').drawImage(canvas, col-size/2, row-size/2, size, size, 0, 0, 72, 72);
    button.append(thumb);
    button.onclick = () => {
      if (job || correction || video.seeking) return;
      const side = Math.min(video.videoWidth, video.videoHeight, Math.ceil(size / scale));
      const x = Math.max(0, Math.min(video.videoWidth - side, Math.round(col / scale - side / 2)));
      const y = Math.max(0, Math.min(video.videoHeight - side, Math.round(row / scale - side / 2)));
      clearFaces();
      noticeAt = stageStatus;
      addBox({ x, y, w: side, h: side });
    };
    el('face-choices').append(button);
  });
});

function stepFrame(direction) {
  if (!source || correction || job) return;
  video.pause();
  const last = Math.max(0, Math.ceil(video.duration * exportFps) - 1);
  const index = Math.max(0, Math.min(last, currentFrame() + direction));
  // Seek inside the frame to avoid rounding down at a decoder timestamp boundary.
  video.currentTime = Math.min(video.duration, index / exportFps + .0001);
}

frameBack.addEventListener('click', () => stepFrame(-1));
frameForward.addEventListener('click', () => stepFrame(1));
video.addEventListener('timeupdate', () => {
  updateTime();
  if (!video.requestVideoFrameCallback && boxes.some((box) => box.path || box.interval)) redraw();
});
function watchVideoFrame(_now, frame) {
  videoFrame = null;
  if (boxes.some((box) => box.path || box.interval)) redraw(frame?.mediaTime);
  if (!video.paused && video.requestVideoFrameCallback) videoFrame = video.requestVideoFrameCallback(watchVideoFrame);
}
video.addEventListener('seeking', () => { correctHere.disabled = true; });
video.addEventListener('seeked', () => {
  correctHere.disabled = Boolean(job);
  redraw();
});
video.addEventListener('play', () => { play.textContent = 'أوقف المعاينة'; watchVideoFrame(); });
video.addEventListener('pause', () => {
  play.textContent = 'شغّل المعاينة';
  if (videoFrame !== null) video.cancelVideoFrameCallback(videoFrame);
  videoFrame = null;
  redraw();
});
new ResizeObserver(() => redraw()).observe(overlay);

function point(event) {
  const bounds = overlay.getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(video.videoWidth, (event.clientX - bounds.left) * video.videoWidth / bounds.width)),
    y: Math.max(0, Math.min(video.videoHeight, (event.clientY - bounds.top) * video.videoHeight / bounds.height))
  };
}

function rectangle(a, b) {
  const x = Math.floor(Math.min(a.x, b.x));
  const y = Math.floor(Math.min(a.y, b.y));
  return { x, y, w: Math.ceil(Math.max(a.x, b.x)) - x, h: Math.ceil(Math.max(a.y, b.y)) - y };
}

function cancelDrag() {
  if (!drag) return;
  const id = drag.id;
  drag = null;
  if (overlay.hasPointerCapture(id)) overlay.releasePointerCapture(id);
  redraw();
}

function resetTracker() {
  if (trackingPending) trackingPending.reject(new Error('cancelled'));
  trackingPending = null;
  tracker?.terminate();
  tracker = null;
}

function createTracker() {
  const worker = new Worker(new URL('./tracking-worker.mjs', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    const pending = trackingPending;
    trackingPending = null;
    if (!pending) return;
    if (data.failure) pending.reject(new Error(data.failure));
    else pending.resolve(data.result);
  };
  worker.onerror = () => {
    if (trackingPending) trackingPending.reject(new Error('تعذّر تتبّع المنطقة في هذا المتصفح.'));
    trackingPending = null;
    worker.terminate();
    tracker = null;
  };
  return worker;
}

async function prepareFrames(processor, task) {
  const { videoWidth, videoHeight, duration } = video;
  const { width, height, frameCount, fps } = trackingFrameSize(videoWidth, videoHeight, duration);
  const output = 'tracking.gray';
  const quick = await quickly(task, (hooks) => greyFrames(source, { width, height, fps, frameCount, ...hooks }));
  if (quick) return { pixels: quick, width, height, videoWidth, videoHeight, fps };
  try {
    await withVideoInput(processor, source, (inputPath) => run(processor, [
      '-protocol_whitelist', 'file,pipe', '-i', inputPath, '-map', '0:v:0', '-an',
      '-vf', 'fps=' + fps + ',scale=' + width + ':' + height + ',format=gray',
      '-frames:v', String(frameCount), '-c:v', 'rawvideo', '-pix_fmt', 'gray', '-f', 'rawvideo', output
    ]));
    const pixels = await processor.readFile(output);
    ensureCurrent(task);
    return { pixels, width, height, videoWidth, videoHeight, fps };
  } finally {
    await erase(processor, [output]);
  }
}

async function matchBox(processor, task, box, seconds, forwardOnly = false) {
  step('جارٍ تجهيز اللقطات لتتبّع المنطقة…', !tracker);
  const frames = tracker ? null : await prepareFrames(processor, task);
  ensureCurrent(task);
  if (!tracker) tracker = createTracker();
  step(forwardOnly ? 'جارٍ تصحيح التتبّع من هذه اللقطة…' : 'جارٍ تتبّع حركة المنطقة…');
  const matched = await new Promise((resolve, reject) => {
    trackingPending = { resolve, reject };
    tracker.postMessage({ frames, box, seconds, forwardOnly }, frames ? [frames.pixels.buffer] : []);
  });
  ensureCurrent(task);
  return matched;
}

function saveBox(box) {
  discardPreview();
  el('from-time').value = '0';
  el('to-time').value = video.duration;
  const index = boxes.push(box) - 1;
  undoHistory.push({ index });
  redraw();
  if (box.path) {
    updateCorrectionChoices();
    correctionRegion.value = String(index);
  }
}

async function addBox(rect) {
  if (rect.w < 2 || rect.h < 2 || boxes.length >= maxBoxes || job) return;
  const box = { ...rect, mode, strength: Number(strength.value) };
  const from = el('from-time').valueAsNumber;
  const to = el('to-time').valueAsNumber;
  if (!(from >= 0 && to > from && to <= video.duration)) {
    syncControls('راجع البداية والنهاية ضمن مدة المقطع.');
    return;
  }
  if (from > 0 || to < video.duration) {
    const frame = currentFrame() / exportFps;
    if (frame < from || frame >= to) {
      syncControls('انتقل إلى لقطة داخل الفترة أولًا ثم حدّد المنطقة.');
      return;
    }
    box.interval = { from, to, frameHeight: video.videoHeight };
  }
  if (autoTrack.checked) {
    const seconds = currentFrame() / exportFps;
    await process(async (processor, task) => {
      const matched = await matchBox(processor, task, box, seconds);
      saveBox({ ...box, ...matched });
    }, true);
  } else {
    saveBox(box);
    syncControls(boxes.length === maxBoxes ? 'أضفت الحد الأقصى: 12 منطقة.' : '');
  }
}

function finishCorrection() {
  if (!correction) return;
  coordinates.forEach((field, index) => { field.value = correction.previousCoordinates[index]; });
  coordinates[2].readOnly = coordinates[3].readOnly = false;
  addButton.textContent = 'طبّق على المنطقة';
  correction = null;
  overlay.classList.remove('is-correcting');
  correctionHint.hidden = true;
}

function startCorrection(range) {
  const box = selectedBox();
  if (job || !box || (video.seeking && !range)) return;
  video.pause();
  cancelDrag();
  // Use the presentation clock used by the MP4 exporter.
  const time = currentFrame() / exportFps;
  correction = { region: Number(correctionRegion.value), time, range, previousCoordinates: coordinates.map((field) => field.value) };
  const { x, y } = positionAt(box, time);
  [x, y, box.w, box.h].forEach((value, index) => { coordinates[index].value = value; });
  coordinates[2].readOnly = coordinates[3].readOnly = !range;
  const effect = box.mode === 'blur' ? 'تغبيش' : 'طمس';
  addButton.textContent = range ? 'طبّق ' + effect + ' الفترة' : 'طبّق التصحيح';
  const span = range && range.from.toFixed(2) + '–' + range.to.toFixed(2);
  report(correctionHint, range ?
    'اسحب حول كل مواضع الهدف خلال الفترة (' + span + ' ث) لتغطيتها بـ' + effect + ' ثابت.' :
    'اضغط وسط الموقع الصحيح في هذه اللقطة، أو اكتب الإحداثيات أدناه.');
  overlay.classList.add('is-correcting');
  redraw();
  syncControls();
}

async function applyCorrection(x, y) {
  if (!correction || job) return;
  const { region, time } = correction;
  const original = boxes[region];
  const rect = { x, y, w: original.w, h: original.h };
  await process(async (processor, task) => {
    const matched = await matchBox(processor, task, rect, time, true);
    const previous = original.corrections || [];
    const next = [...previous.filter((entry) => entry.time !== time), { ...matched, time }]
      .sort((a, b) => a.time - b.time);
    discardPreview();
    const baseMask = original.baseMask || original.mask;
    const mask = { ...baseMask };
    for (const patch of next) {
      mask.w = Math.max(mask.w, patch.mask.w);
      mask.h = Math.max(mask.h, patch.mask.h);
    }
    undoHistory.push({ index: region, beforeCorrection: original });
    boxes[region] = { ...original, baseMask, mask, corrections: next };
    finishCorrection();
    redraw();
    return 'تم تصحيح التتبّع من هذه اللقطة.';
  }, true);
}

correctionRegion.addEventListener('change', () => syncControls());
correctHere.addEventListener('click', () => {
  if (correction) {
    finishCorrection();
    redraw();
    syncControls();
  } else startCorrection();
});
jumpReview.addEventListener('click', () => {
  const box = selectedBox();
  if (!box || job || correction) return;
  const time = firstUncertainTime(box, video.duration);
  if (time === null) return;
  video.pause();
  video.currentTime = time;
  updateTime();
});

coverRange.addEventListener('click', () => {
  const box = selectedBox();
  if (!box || job || correction || boxes.length >= maxBoxes) return;
  const range = firstUncertainRange(box, video.duration);
  if (!range) return;
  if (video.currentTime < range.from || video.currentTime >= range.to) video.currentTime = range.first;
  startCorrection(range);
});

function saveRangeCover(rect) {
  if (rect.w < 2 || rect.h < 2 || video.seeking) return;
  const { region, range } = correction;
  const box = boxes[region];
  const interval = { from: range.from, to: range.to, frameHeight: video.videoHeight };
  boxes[region] = { ...box, covered: [...(box.covered || []), interval] };
  discardPreview();
  boxes.push({ ...rect, mode: box.mode, strength: box.strength, interval });
  undoHistory.push({ index: region, beforeCover: box });
  finishCorrection();
  redraw();
  syncControls('طُبّق التعديل على الجزء المحدّد خلال هذه الفترة.');
}

function correctionRect(center) {
  const { w, h } = boxes[correction.region];
  return {
    x: Math.max(0, Math.min(video.videoWidth - w, Math.round(center.x - w / 2))),
    y: Math.max(0, Math.min(video.videoHeight - h, Math.round(center.y - h / 2))),
    w, h
  };
}

overlay.addEventListener('pointerdown', (event) => {
  if (!source || job || drag || event.button !== 0 || (!correction && boxes.length >= maxBoxes)) return;
  video.pause();
  drag = { id: event.pointerId, start: point(event) };
  overlay.setPointerCapture(event.pointerId);
});
overlay.addEventListener('pointermove', (event) => {
  if (event.pointerId !== drag?.id) return;
  const bounds = correction && !correction.range ? correctionRect(point(event)) : rectangle(drag.start, point(event));
  drag.draft = { ...bounds, mode: 'draft' };
  redraw();
});
overlay.addEventListener('pointerup', (event) => {
  if (event.pointerId !== drag?.id) return;
  const end = point(event);
  const start = drag.start;
  cancelDrag();
  noticeAt = stageStatus;
  if (correction?.range) saveRangeCover(rectangle(start, end));
  else if (correction) {
    const { x, y } = correctionRect(end);
    applyCorrection(x, y);
  } else addBox(rectangle(start, end));
});
for (const name of ['pointercancel', 'lostpointercapture']) {
  overlay.addEventListener(name, (event) => {
    if (event.pointerId === drag?.id) cancelDrag();
  });
}
for (const input of modes) {
  input.addEventListener('change', () => {
    if (!input.checked) return;
    mode = input.value;
    strengthPanel.hidden = mode !== 'blur';
    cancelDrag();
  });
}
strength.addEventListener('input', () => {
  strengthValue.textContent = strength.value + '%';
  const last = boxes.at(-1);
  if (last?.mode === 'blur') {
    discardPreview();
    last.strength = Number(strength.value);
    redraw();
  }
});
el('coordinates').addEventListener('submit', (event) => {
  event.preventDefault();
  if (!source || job) return;
  noticeAt = el('mask-status');
  const [x, y, w, h] = coordinates.map((input) => input.valueAsNumber);
  if (x + w > video.videoWidth || y + h > video.videoHeight) {
    syncControls('المنطقة خارج حدود المقطع. عدّل الإحداثيات وحاول مرة ثانية.');
    return;
  }
  if (correction?.range) saveRangeCover({ x, y, w, h });
  else if (correction) applyCorrection(x, y);
  else addBox({ x, y, w, h });
});
undo.addEventListener('click', () => {
  discardPreview();
  const previous = undoHistory.pop();
  if (!previous) return;
  if (previous.beforeCover) {
    boxes[previous.index] = previous.beforeCover;
    boxes.pop();
  } else if (previous.beforeCorrection) boxes[previous.index] = previous.beforeCorrection;
  else boxes.pop();
  redraw();
  syncControls();
});

function saveRendered() {
  const link = document.createElement('a');
  link.href = rendered.src;
  link.download = 'xba-redacted.mp4';
  link.click();
}
function exportVideo(previewOnly) {
  if (!source || !boxes.length || job || correction || reviewRequired()) return;
  if (rendered.hasAttribute('src')) {
    if (previewOnly) rendered.scrollIntoView({ block: 'center' });
    else saveRendered();
    return;
  }
  noticeAt = el('mask-status');
  process(async (processor, task) => {
    const temp = ['redacted.mp4', 'track.txt'];
    try {
      step('جارٍ تصدير المقطع المعدّل…', true);
      const audio = (input) => el('mute').checked ? ['-an'] : ['-map', input + ':a:0?', '-c:a', 'copy'];
      const picture = await quickly(task, (hooks) => encodeClip(source, {
        fps: exportFps, bitrate: exportBitrate, paint: maskPainter(boxes), ...hooks
      }));
      if (picture) {
        step('جارٍ تصدير المقطع المعدّل…');
        await join(processor, picture, source, audio(1), 'redacted.mp4');
      } else {
        step('جارٍ تصدير المقطع المعدّل…', true);
        const timeline = filterTimeline(boxes, video.duration);
        if (timeline) await processor.writeFile('track.txt', new TextEncoder().encode(timeline));
        await withVideoInput(processor, source, (inputPath) => run(processor, [
          '-protocol_whitelist', 'file,pipe', '-i', inputPath,
          '-filter_complex', videoFilter(boxes, Boolean(timeline)), '-map', '[masked]', ...audio(0),
          ...encoding, ...outputArgs, 'redacted.mp4'
        ]));
      }
      const payload = await processor.readFile('redacted.mp4');
      ensureCurrent(task);
      rendered.src = URL.createObjectURL(new Blob([payload], { type: 'video/mp4' }));
      rendered.hidden = false;
      if (previewOnly) {
        rendered.scrollIntoView({ block: 'center' });
        return 'راجع النسخة النهائية ثم نزّلها.';
      }
      saveRendered();
      return 'تم تجهيز المقطع المعدّل للتنزيل.';
    } finally {
      await erase(processor, temp);
    }
  }, true);
}
download.addEventListener('click', () => exportVideo(false));
renderPreview.addEventListener('click', () => exportVideo(true));

el('phone-note').hidden = !onTouch || fastVideoAvailable();

if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
}
syncControls();
