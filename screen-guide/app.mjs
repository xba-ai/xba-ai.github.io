import '../assets/number-field.mjs';
import '../assets/show-error.mjs';
import { openRecording } from './video.mjs';
import { runAnalysis } from './run-analysis.mjs';
import { createEditor } from './editor.mjs';
import { renderAnnotated } from './annotations.mjs';
import { prepareGuide, exportGuide } from './export.mjs';

const byId = (name) => document.getElementById('sg-' + name);
const video = byId('video');
const stepList = byId('step-list');
const pagePreview = byId('page-preview');
const downloadList = byId('downloads');
const excludedList = byId('excluded-list');
const maxSteps = 100;
const maxStepBytes = 96 * 1024 * 1024;

let recording;
let operation;
let steps = [];
let excluded = [];
let nextStepId = 0;
let manualUrl;
let previewUrls = [];
let downloadUrls = [];
let prepared;
let revision = 0;
const editor = createEditor(byId('editor'), {
  onChange(id, change) {
    const step = steps.find((item) => item.id === id);
    if (!step) return;
    Object.assign(step, change);
    invalidatePreview();
    void updateThumbnail(step);
  },
});

function formatTime(time) {
  const minutes = Math.floor(time / 60);
  return minutes + ':' + (time - minutes * 60).toFixed(2).padStart(5, '0');
}

function showError(message, output = false) {
  const element = byId(output ? 'output-error' : 'error');
  element.textContent = message;
  element.hidden = !message;
}

function controls() {
  for (const name of ['pick', 'file', 'analyze', 'start', 'end', 'mode', 'timeline', 'manual-time',
    'manual-add', 'frame-back', 'frame-forward', 'frame-view', 'preview', 'export',
    'title', 'description', 'layout', 'text-position', 'image-size', 'brand', 'format']) {
    byId(name).disabled = Boolean(operation);
  }
  for (const button of document.querySelectorAll('#sg-step-list button, #sg-excluded-list button')) {
    button.disabled = Boolean(operation) || button.dataset.unavailable === 'true';
  }
  for (const field of stepList.querySelectorAll('input, textarea')) field.disabled = Boolean(operation);
}

function begin(kind) {
  if (operation) return null;
  operation = { kind, controller: new AbortController() };
  showError('', kind === 'output');
  controls();
  return operation;
}

function current(job) {
  return operation === job && !job.controller.signal.aborted;
}

function finish(job) {
  if (operation !== job) return;
  operation = null;
  byId('progress-block').hidden = true;
  byId('cancel-output').hidden = true;
  byId('open-status').hidden = true;
  controls();
  if (job.controller.signal.aborted && job.kind === 'analysis') {
    byId('open-status').textContent = 'أُلغي التحليل. يمكنك إعادة المحاولة أو إضافة لقطة.';
    byId('open-status').hidden = false;
  }
}

function progress(label, fraction) {
  byId('progress-block').hidden = false;
  byId('progress-caption').textContent = label;
  byId('progress').value = Math.max(0, Math.min(100, Math.round(fraction * 100)));
}

function releaseUrls(urls, element) {
  element.replaceChildren();
  for (const url of urls) URL.revokeObjectURL(url);
}

function clearDownloads() {
  releaseUrls(downloadUrls, downloadList);
  downloadUrls = [];
}

function clearManualPreview() {
  byId('manual-preview').hidden = true;
  byId('manual-caption').textContent = '';
  byId('manual-image').removeAttribute('src');
  if (manualUrl) URL.revokeObjectURL(manualUrl);
  manualUrl = null;
}

function invalidatePreview() {
  revision++;
  prepared = null;
  releaseUrls(previewUrls, pagePreview);
  previewUrls = [];
  clearDownloads();
  byId('output-status').textContent = '';
  showError('', true);
}

function releaseStep(step) {
  URL.revokeObjectURL(step.url);
  step.thumbnailVersion++;
}

function clearData() {
  editor.close();
  video.pause();
  video.removeAttribute('src');
  video.load();
  recording?.dispose();
  recording = null;
  clearManualPreview();
  for (const step of steps) releaseStep(step);
  steps = [];
  excluded = [];
  nextStepId = 0;
  invalidatePreview();
  byId('recording').hidden = true;
  byId('review').hidden = true;
  byId('analysis-options').open = false;
  byId('excluded').open = false;
  byId('file-info').textContent = '';
  byId('open-status').textContent = '';
  for (const name of ['start', 'end', 'manual-time', 'timeline']) {
    byId(name).max = '0';
    byId(name).value = '0';
  }
  byId('mode').value = 'balanced';
  byId('title').value = '';
  byId('description').value = '';
  byId('layout').value = 'vertical';
  byId('text-position').value = 'below';
  byId('image-size').value = 'fit';
  byId('brand').checked = false;
  byId('format').value = 'pdf';
  byId('review-status').textContent = '';
  renderSteps();
  renderExcluded();
}

function clearSession() {
  const job = operation;
  job?.controller.abort();
  if (job) finish(job);
  clearData();
  showError('');
  byId('open-status').textContent = 'مُسحت الجلسة. اختر فيديو لتبدأ من جديد.';
  byId('open-status').hidden = false;
  byId('pick').focus();
}

async function chooseFile(file) {
  if (!file || operation) return;
  if (steps.length && !window.confirm('فتح تسجيل جديد يمسح مسودة الشرح الحالية. هل تريد المتابعة؟')) return;
  const job = begin('open');
  byId('open-status').hidden = false;
  byId('open-status').textContent = 'جارٍ فحص التسجيل وقراءة أول لقطة…';
  try {
    const opened = await openRecording(file, job.controller.signal);
    if (!current(job)) {
      opened.dispose();
      return;
    }
    clearData();
    recording = opened;
    video.src = opened.url;
    const meta = byId('file-info');
    const filename = document.createElement('bdi');
    filename.textContent = opened.name;
    const specs = document.createElement('bdi');
    specs.textContent = formatTime(opened.duration) + ' · ' + opened.width + ' × ' + opened.height
      + ' · ' + (opened.size / 1024 / 1024).toFixed(1) + ' MB';
    meta.replaceChildren(filename, ' · ', specs);
    for (const name of ['end', 'start', 'manual-time', 'timeline']) {
      byId(name).max = String(opened.duration);
    }
    byId('start').value = '0';
    byId('end').value = String(opened.duration);
    byId('recording').hidden = false;
    byId('review').hidden = false;
    setPosition(0, false);
    renderSteps();
  } catch (error) {
    if (current(job)) showError(error.message);
  } finally {
    finish(job);
  }
}

function setPosition(time, seekPlayback = true) {
  if (!recording || !Number.isFinite(time)) return;
  const position = Math.max(0, Math.min(recording.duration, time));
  byId('manual-time').value = String(Math.round(position * 1000) / 1000);
  byId('timeline').value = String(position);
  if (seekPlayback && video.readyState >= 1 && Math.abs(video.currentTime - position) > 0.005) {
    video.pause();
    video.currentTime = position;
  }
}

function newStep(image, previous) {
  return {
    ...image, id: previous?.id ?? String(++nextStepId), title: previous?.title || '',
    instructions: previous?.instructions || '', crop: null, annotations: [],
    url: URL.createObjectURL(image.blob), thumbnailVersion: 0,
  };
}

function heldBytes(items) {
  return [...new Set(items.map((step) => step.blob))].reduce((bytes, blob) => bytes + blob.size, 0);
}

function renderSteps() {
  const newList = document.createDocumentFragment();
  const template = byId('step-template');
  steps.forEach((step, index) => {
    const element = template.content.firstElementChild.cloneNode(true);
    const field = (name) => element.querySelector('[data-field="' + name + '"]');
    element.dataset.stepId = step.id;
    field('number').textContent = 'الخطوة ' + (index + 1);
    field('time').textContent = formatTime(step.time);
    field('time').dateTime = 'PT' + step.time.toFixed(3) + 'S';
    field('title').value = step.title;
    field('title').placeholder = 'الخطوة ' + (index + 1);
    field('instructions').value = step.instructions;
    const image = element.querySelector('img');
    if (step.url) image.src = step.url;
    image.hidden = !step.url;
    image.loading = 'lazy';
    image.alt = 'صورة الخطوة ' + (index + 1);
    element.querySelector('[data-action="up"]').dataset.unavailable = String(index === 0);
    element.querySelector('[data-action="down"]').dataset.unavailable = String(index + 1 === steps.length);
    newList.append(element);
  });
  stepList.replaceChildren(newList);
  byId('step-count').textContent = steps.length ? steps.length + ' خطوات' : '';
  if (recording && !steps.length) byId('step-count').textContent = 'أضف لقطة يدويًا أو دع الأداة تقترح اللقطات.';
  byId('output').hidden = !steps.length;
  controls();
}

function drawThumbnail(canvas) {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

async function updateThumbnail(step) {
  const version = ++step.thumbnailVersion;
  URL.revokeObjectURL(step.url);
  step.url = '';
  const imageInList = () => stepList.querySelector('[data-step-id="' + step.id + '"] img');
  const previous = imageInList();
  if (previous) {
    previous.removeAttribute('src');
    previous.hidden = true;
  }
  try {
    const canvas = await renderAnnotated(step, { maxSide: 480 });
    let thumbnail;
    try {
      thumbnail = await drawThumbnail(canvas);
    } finally {
      canvas.width = canvas.height = 1;
    }
    if (!thumbnail || version !== step.thumbnailVersion) return;
    step.url = URL.createObjectURL(thumbnail);
    const image = imageInList();
    if (image) {
      image.src = step.url;
      image.hidden = false;
    }
  } catch {
    if (version === step.thumbnailVersion) {
      byId('review-status').textContent = 'تعذّر تحديث الصورة المصغّرة. يمكنك مراجعتها داخل محرّر الصورة.';
    }
  }
}

function renderExcluded() {
  const labels = {
    movement: 'حركة أو تمرير', repeated: 'مشابهة للقطة قريبة', nearby: 'تغيّر قريب من لقطة أخرى',
    limit: 'لقطة إضافية', capture: 'تحتاج استخراجًا يدويًا',
  };
  const content = document.createDocumentFragment();
  excluded.forEach((candidate, index) => {
    const row = document.createElement('li');
    const note = document.createElement('span');
    const time = document.createElement('bdi');
    time.textContent = formatTime(candidate.time);
    note.append(time, ' · ', labels[candidate.reason] || 'لقطة بديلة');
    row.append(note);
    for (const [action, label] of [['view', 'عاين'], ['restore', 'استرجع']]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'xba-btn xba-btn--soft';
      button.dataset.candidate = String(index);
      button.dataset.action = action;
      button.textContent = label;
      row.append(button);
    }
    content.append(row);
  });
  excludedList.replaceChildren(content);
  byId('excluded').hidden = !excluded.length;
  byId('excluded-title').textContent = 'اللقطات المستبعدة (' + excluded.length + ')';
  controls();
}

async function analyze() {
  if (!recording || operation) return;
  const start = byId('start').valueAsNumber;
  const end = byId('end').valueAsNumber;
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end > recording.duration || end <= start) {
    showError('اضبط البداية والنهاية داخل مدة الفيديو. يجب أن تكون النهاية بعد البداية.');
    byId('analysis-options').open = true;
    return;
  }
  if (steps.length && !window.confirm('التحليل الجديد يستبدل الخطوات الحالية. هل تريد المتابعة؟')) return;
  const job = begin('analysis');
  const source = recording;
  const signal = job.controller.signal;
  const generated = [];
  let accepted = false;
  try {
    video.pause();
    progress('جارٍ تحليل تغيّر الشاشة…', 0);
    const result = await runAnalysis(source, {
      start, end, mode: byId('mode').value, signal,
      onProgress: (value) => { if (current(job)) progress('جارٍ تحليل تغيّر الشاشة…', value * 0.8); },
    });
    const alternatives = [...result.excluded];
    let bytes = 0;
    for (const [index, proposal] of result.steps.entries()) {
      if (!current(job)) return;
      progress('جارٍ تجهيز صور الخطوات…', 0.8 + 0.2 * index / result.steps.length);
      try {
        const image = await source.capture(proposal.time, signal);
        if (!current(job)) return;
        if (bytes + image.blob.size > maxStepBytes) {
          alternatives.push({ ...proposal, reason: 'limit' });
          continue;
        }
        const step = newStep(image);
        generated.push(step);
        bytes += image.blob.size;
      } catch (error) {
        if (signal.aborted) throw error;
        alternatives.push({ ...proposal, reason: 'capture' });
      }
    }
    if (!current(job)) return;
    if (!generated.length) throw new Error('تعذّر استخراج الصور تلقائيًا. جرّب إضافة لقطة من وقت تحدده.');
    editor.close();
    for (const step of steps) releaseStep(step);
    steps = generated;
    accepted = true;
    excluded = alternatives.sort((a, b) => a.time - b.time);
    invalidatePreview();
    renderSteps();
    renderExcluded();
    byId('review-status').textContent = 'اللقطات جاهزة للمراجعة. سمِّ الخطوات وعدّل الصور حسب شرحك.';
    byId('review').scrollIntoView({ block: 'start' });
  } catch (error) {
    if (current(job)) showError(error.message);
  } finally {
    if (!accepted) for (const step of generated) releaseStep(step);
    finish(job);
  }
}

async function manualFrame(kind, step, candidate) {
  if (!recording || operation) return;
  const time = candidate?.time ?? byId('manual-time').valueAsNumber;
  if (!Number.isFinite(time) || time < 0 || time > recording.duration) {
    byId('review-status').textContent = 'اختر وقتًا داخل مدة التسجيل.';
    return;
  }
  if (kind === 'add' && steps.length >= maxSteps) {
    byId('review-status').textContent = 'وصل الشرح إلى 100 خطوة. احذف خطوة قبل الإضافة.';
    return;
  }
  if (kind === 'replace' && (step.annotations.length || step.crop)
    && !window.confirm('تعديلات الصورة الحالية، ومنها التغطية، تُمسح عند الاستبدال. هل تريد المتابعة؟')) return;
  const job = begin('frame');
  byId('review-status').textContent = 'جارٍ تجهيز اللقطة…';
  setPosition(time);
  try {
    const image = await recording.capture(time, job.controller.signal);
    if (!current(job)) return;
    if (kind === 'view') {
      clearManualPreview();
      manualUrl = URL.createObjectURL(image.blob);
      byId('manual-image').src = manualUrl;
      byId('manual-caption').textContent = 'لقطة عند ' + formatTime(image.time);
      byId('manual-preview').hidden = false;
      byId('review-status').textContent = '';
      return;
    }
    if (heldBytes(steps.filter((item) => item !== step)) + image.blob.size > maxStepBytes) {
      throw new Error('حجم صور الدليل كبير. احذف بعض الخطوات قبل إضافة صور جديدة.');
    }
    const item = newStep(image, step);
    if (kind === 'replace') {
      editor.close();
      const index = steps.indexOf(step);
      releaseStep(step);
      steps[index] = item;
    } else {
      steps.push(item);
    }
    if (candidate) excluded = excluded.filter((option) => option !== candidate);
    invalidatePreview();
    renderSteps();
    renderExcluded();
    byId('review-status').textContent = kind === 'replace' ? 'تبدّلت صورة الخطوة.' : 'أُضيفت اللقطة إلى الدليل.';
  } catch (error) {
    if (current(job)) byId('review-status').textContent = error.message;
  } finally {
    finish(job);
  }
}

function editStep(action, step) {
  const index = steps.indexOf(step);
  if (action === 'edit') {
    editor.open(step).then(() => {
      if (!byId('editor').hidden) byId('editor').scrollIntoView({ block: 'start' });
    }).catch((error) => { byId('review-status').textContent = error.message; });
    return;
  }
  if (action === 'replace') {
    void manualFrame('replace', step);
    return;
  }
  let focus = step.id;
  if (action === 'duplicate') {
    if (steps.length >= maxSteps) {
      byId('review-status').textContent = 'وصل الشرح إلى 100 خطوة. احذف خطوة قبل التكرار.';
      return;
    }
    const duplicate = { ...step, id: String(++nextStepId), url: '', thumbnailVersion: 0,
      annotations: step.annotations.map((item) => ({ ...item })), crop: step.crop && { ...step.crop } };
    steps.splice(index + 1, 0, duplicate);
    focus = duplicate.id;
    void updateThumbnail(duplicate);
  } else if (action === 'delete') {
    editor.close();
    releaseStep(step);
    steps.splice(index, 1);
    focus = steps[Math.min(index, steps.length - 1)]?.id;
  } else if (action === 'up' || action === 'down') {
    const other = index + (action === 'up' ? -1 : 1);
    if (!steps[other]) return;
    [steps[index], steps[other]] = [steps[other], steps[index]];
  } else return;
  invalidatePreview();
  renderSteps();
  const item = focus && stepList.querySelector('[data-step-id="' + focus + '"]');
  const original = item && item.querySelector('[data-action="' + action + '"]:not([disabled])');
  (original || item?.querySelector('input') || byId('manual-add')).focus({ preventScroll: true });
}

function getSettings() {
  return {
    title: byId('title').value, description: byId('description').value, layout: byId('layout').value,
    textPosition: byId('text-position').value, imageSize: byId('image-size').value, brand: byId('brand').checked,
  };
}

function displayPages(pages) {
  const content = document.createDocumentFragment();
  pages.forEach((page, index) => {
    const image = document.createElement('img');
    const url = URL.createObjectURL(page.blob);
    previewUrls.push(url);
    image.src = url;
    image.width = page.width;
    image.height = page.height;
    image.loading = 'lazy';
    image.alt = 'صفحة الدليل ' + (index + 1);
    content.append(image);
  });
  pagePreview.replaceChildren(content);
}

async function output(format) {
  if (!steps.length || operation) return;
  editor.close();
  const job = begin('output');
  const signal = job.controller.signal;
  const version = revision;
  byId('cancel-output').hidden = false;
  try {
    if (!prepared) {
      const settings = getSettings();
      const input = steps.map((step) => ({ ...step }));
      const guide = await prepareGuide(input, settings, {
        signal,
        onProgress: (value) => {
          if (current(job) && version === revision) {
            byId('output-status').textContent = 'جارٍ رسم الدليل… ' + Math.round(value * 100) + '%';
          }
        },
      });
      if (!current(job) || version !== revision) return;
      prepared = guide;
      displayPages(guide.pages);
    }
    if (!format) {
      byId('output-status').textContent = 'المعاينة جاهزة. راجع الدليل ثم اختر الصيغة.';
      return;
    }
    clearDownloads();
    byId('output-status').textContent = 'جارٍ تجهيز الملفات…';
    const result = await exportGuide(prepared, format, { signal });
    if (!current(job) || version !== revision) return;
    for (const file of result.files) {
      const link = document.createElement('a');
      const url = URL.createObjectURL(file.blob);
      downloadUrls.push(url);
      link.href = url;
      link.download = file.name;
      link.className = 'xba-btn xba-btn--primary';
      link.textContent = 'نزّل ' + file.name;
      downloadList.append(link);
    }
    byId('output-status').textContent = result.notice || 'الملفات جاهزة للتنزيل.';
  } catch (error) {
    if (current(job) && version === revision) {
      byId('output-status').textContent = '';
      showError(error.message, true);
    }
  } finally {
    finish(job);
  }
}

function cancelOperation() {
  if (!operation) return;
  if (operation.kind === 'output') byId('output-status').textContent = 'أُلغي تجهيز الدليل. يمكنك البدء من جديد.';
  operation.controller.abort();
}

byId('pick').addEventListener('click', () => byId('file').click());
byId('file').addEventListener('change', (event) => {
  void chooseFile(event.target.files[0]);
  event.target.value = '';
});
const drop = byId('drop');
drop.addEventListener('dragover', (event) => {
  event.preventDefault();
  if (!operation) drop.classList.add('is-dragging');
});
drop.addEventListener('dragleave', () => drop.classList.remove('is-dragging'));
drop.addEventListener('drop', (event) => {
  event.preventDefault();
  drop.classList.remove('is-dragging');
  void chooseFile(event.dataTransfer.files[0]);
});
video.addEventListener('timeupdate', () => {
  if (document.activeElement !== byId('manual-time') && document.activeElement !== byId('timeline')) {
    setPosition(video.currentTime, false);
  }
});
byId('timeline').addEventListener('input', (event) => setPosition(event.target.valueAsNumber));
byId('manual-time').addEventListener('change', (event) => setPosition(event.target.valueAsNumber));
for (const [id, delta] of [['frame-back', -0.04], ['frame-forward', 0.04]]) {
  byId(id).addEventListener('click', () => setPosition((byId('manual-time').valueAsNumber || 0) + delta));
}
byId('frame-view').addEventListener('click', () => void manualFrame('view'));
byId('manual-add').addEventListener('click', () => void manualFrame('add'));
byId('analyze').addEventListener('click', () => void analyze());
byId('clear').addEventListener('click', clearSession);
byId('cancel').addEventListener('click', cancelOperation);
byId('cancel-output').addEventListener('click', cancelOperation);
stepList.addEventListener('input', (event) => {
  const field = event.target.dataset.field;
  const step = steps.find((item) => item.id === event.target.closest('[data-step-id]')?.dataset.stepId);
  if (!step || (field !== 'title' && field !== 'instructions')) return;
  step[field] = event.target.value;
  invalidatePreview();
});
stepList.addEventListener('click', (event) => {
  if (operation) return;
  const action = event.target.closest('button')?.dataset.action;
  if (!action) return;
  const step = steps.find((item) => item.id === event.target.closest('[data-step-id]')?.dataset.stepId);
  if (step) editStep(action, step);
});
excludedList.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  const candidate = excluded[Number(button.dataset.candidate)];
  if (!candidate) return;
  void manualFrame(button.dataset.action === 'view' ? 'view' : 'add', undefined, candidate);
});
for (const name of ['title', 'description', 'layout', 'text-position', 'image-size', 'brand']) {
  byId(name).addEventListener('input', invalidatePreview);
}
byId('format').addEventListener('change', clearDownloads);
byId('preview').addEventListener('click', () => void output());
byId('export').addEventListener('click', () => void output(byId('format').value));

window.addEventListener('pagehide', () => {
  operation?.controller.abort();
  if (operation) finish(operation);
  clearData();
  controls();
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/screen-guide/sw.js', { scope: '/screen-guide/' }).catch(() => {});
}
