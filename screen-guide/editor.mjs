import { boundsFor, clamp, openImage, renderFrame, withBounds } from './annotations.mjs';
import { numberField } from '../assets/number-field.mjs';
import { watchError } from '../assets/show-error.mjs';

const TOOLS = {
  select: 'تحريك',
  arrow: 'سهم',
  ellipse: 'دائرة',
  rect: 'مستطيل',
  number: 'رقم',
  text: 'نص',
  crop: 'قصّ',
  solid: 'تغطية معتمة',
  blur: 'تغبيش',
  pixelate: 'مربعات',
};
const COORDINATES = { x: 'من اليسار', y: 'من الأعلى', width: 'العرض', height: 'الارتفاع' };
const MIN_SIZE = 0.015;
const HISTORY_LIMIT = 80;

function clone(state) {
  return { crop: state.crop ? { ...state.crop } : null, annotations: state.annotations.map(item => ({ ...item })) };
}

function boxBetween(first, second) {
  return {
    x: Math.min(first.x, second.x), y: Math.min(first.y, second.y),
    width: Math.abs(first.x - second.x), height: Math.abs(first.y - second.y),
  };
}

function keptInside(box) {
  const width = clamp(box.width, MIN_SIZE, 1);
  const height = clamp(box.height, MIN_SIZE, 1);
  return { x: clamp(box.x, 0, 1 - width), y: clamp(box.y, 0, 1 - height), width, height };
}

function strokeArea(point, box, margin) {
  return point.x >= box.x - margin && point.x <= box.x + box.width + margin
    && point.y >= box.y - margin && point.y <= box.y + box.height + margin;
}

function distanceToArrow(point, item) {
  const end = { x: item.x2 ?? item.x + item.width, y: item.y2 ?? item.y + item.height };
  const dx = end.x - item.x, dy = end.y - item.y;
  const progress = clamp(((point.x - item.x) * dx + (point.y - item.y) * dy) / (dx * dx + dy * dy || 1));
  return Math.hypot(point.x - item.x - dx * progress, point.y - item.y - dy * progress);
}

function newItem(type, first, second, state, aspect) {
  const minimum = Math.hypot(first.x - second.x, first.y - second.y) < MIN_SIZE;
  const sizes = {
    text: [0.48, 0.20], number: [0.16, 0.16], crop: [0.76, 0.76],
    arrow: [0.27, 0.18], ellipse: [0.28, 0.22], rect: [0.30, 0.24],
    solid: [0.28, 0.14], blur: [0.28, 0.18], pixelate: [0.28, 0.18],
  };
  let [width, height] = sizes[type];
  if (type === 'number' && aspect > 0) {
    width = 0.16 * Math.min(1, 1 / aspect);
    height = 0.16 * Math.min(1, aspect);
  }
  const bounds = keptInside(minimum ? {
    x: first.x - width / 2, y: first.y - height / 2, width, height,
  } : boxBetween(first, second));
  if (type === 'crop') return bounds;
  if (type === 'arrow') {
    const from = minimum ? { x: bounds.x, y: bounds.y + bounds.height } : first;
    const to = minimum ? { x: bounds.x + bounds.width, y: bounds.y } : second;
    return {
      type, x: from.x, y: from.y, x2: to.x, y2: to.y,
      width: to.x - from.x, height: to.y - from.y, color: '#0b53cc',
    };
  }
  const item = { type, ...bounds };
  if (type === 'solid' || type === 'text') item.color = '#111827';
  if (type === 'blur' || type === 'pixelate') item.strength = 55;
  if (type === 'text') {
    item.text = 'اكتب تعليقك';
    item.fontSize = 0.04;
  }
  if (type === 'number') {
    item.text = String(state.annotations.filter(entry => entry.type === 'number').length + 1);
    item.fontSize = 0.055;
  }
  return item;
}

function markup() {
  return `
    <div class="sg-editor__heading">
      <h2 class="xba-card-title" id="sg-editor-title" tabindex="-1">عدّل اللقطة</h2>
      <button type="button" class="xba-btn xba-btn--soft" id="sg-editor-done">تم</button>
    </div>
    <div class="sg-editor__toolbar" role="group" aria-label="أدوات تعديل اللقطة">
      ${Object.entries(TOOLS).map(([value, label]) => `
        <button type="button" class="xba-btn xba-btn--soft" data-editor-tool="${value}" aria-pressed="${value === 'select'}">${label}</button>
      `).join('')}
    </div>
    <p class="sg-editor__hint" id="sg-editor-hint">حدّد عنصرًا على الصورة واسحبه. اسحب زاويته لتغيير حجمه.</p>
    <p class="sg-editor__privacy" id="sg-editor-privacy" hidden>التغبيش والمربعات للعرض فقط. اختر تغطية معتمة لإخفاء معلومة حساسة.</p>
    <div class="sg-editor__board">
      <canvas id="sg-editor-canvas" tabindex="0" role="img" aria-label="معاينة تعديل اللقطة" aria-describedby="sg-editor-hint"></canvas>
    </div>
    <div class="sg-editor__actions">
      <button type="button" class="xba-btn xba-btn--soft" id="sg-editor-add" hidden>أضف في المنتصف</button>
      <button type="button" class="xba-btn xba-btn--soft" id="sg-editor-undo" disabled>تراجع</button>
      <button type="button" class="xba-btn xba-btn--soft" id="sg-editor-redo" disabled>إعادة</button>
      <button type="button" class="xba-btn xba-btn--soft" id="sg-editor-delete" disabled>احذف العنصر</button>
    </div>
    <div class="sg-editor__controls" id="sg-editor-controls" hidden>
      <label>العنصر المحدد
        <select id="sg-editor-items">
          <option value="">اختر عنصرًا</option>
        </select>
      </label>
      <div id="sg-editor-style" class="sg-editor__style" hidden>
        <label id="sg-editor-color-label" hidden>اللون<input type="color" id="sg-editor-color" value="#0b53cc"></label>
        <label id="sg-editor-text-label" hidden>النص<textarea id="sg-editor-text" rows="2" maxlength="200" dir="auto"></textarea></label>
        <label id="sg-editor-font-label" hidden>حجم النص<input type="range" id="sg-editor-font" min="1.2" max="13" step="0.1" value="4"></label>
        <label id="sg-editor-strength-label" hidden>القوة<input type="range" id="sg-editor-strength" min="1" max="100" value="55"></label>
      </div>
      <details id="sg-editor-coordinates" hidden>
        <summary>اضبط الموضع والحجم بالأرقام</summary>
        <p>النسبة من الصورة الأصلية. على اللوحة استخدم الأسهم للتحريك، ومع Shift لتغيير الحجم.</p>
        <div class="sg-editor__coordinates">
          ${Object.entries(COORDINATES).map(([name, label]) => `
            <label>${label} (%)<input type="number" min="0" max="100" step="0.5" data-editor-coordinate="${name}" inputmode="decimal" dir="ltr"></label>
          `).join('')}
        </div>
      </details>
    </div>
    <p class="sg-editor__status" id="sg-editor-status" role="status"></p>
    <p class="sg-editor__error" id="sg-editor-error" role="alert" hidden></p>
  `;
}

export function createEditor(root, { onChange }) {
  root.classList.add('sg-editor', 'xba-card', 'xba-glass');
  root.setAttribute('aria-labelledby', 'sg-editor-title');
  root.innerHTML = markup();
  root.hidden = true;
  const get = (name) => root.querySelector(`#sg-editor-${name}`);
  watchError(get('error'));
  const canvas = get('canvas');
  const toolbar = [...root.querySelectorAll('[data-editor-tool]')];
  const coordinateInputs = [...root.querySelectorAll('[data-editor-coordinate]')].map(numberField);
  const listeners = new AbortController();
  const listen = (target, event, callback) => target.addEventListener(event, callback, { signal: listeners.signal });
  let active;
  let source;
  let mode = 'select';
  let selected = null;
  let gesture;
  let history = [];
  let index = 0;
  let generation = 0;
  let pendingDraw = 0;
  let previousFocus = null;

  const state = () => history[index];
  const itemAt = (key, current = state()) => key === 'crop' ? current?.crop : current?.annotations[key];
  const describe = (item, position) => `${TOOLS[item.type]} ${position + 1}`;

  function feedback(text = '') {
    get('status').textContent = text;
  }

  function error(text = '') {
    get('error').textContent = text;
    get('error').hidden = !text;
  }

  function setMode(value) {
    mode = value;
    for (const button of toolbar) button.setAttribute('aria-pressed', String(button.dataset.editorTool === value));
    get('add').hidden = value === 'select';
    get('add').textContent = value === 'crop' ? 'حدد قصًّا في المنتصف' : 'أضف في المنتصف';
    get('hint').textContent = value === 'select'
      ? 'حدّد عنصرًا على الصورة واسحبه. اسحب زاويته لتغيير حجمه.'
      : value === 'crop' ? 'اسحب حول الجزء الذي تريد الاحتفاظ به.' : 'اسحب على الصورة لتحدد مكان العنصر وحجمه.';
    const selectedType = itemAt(selected)?.type;
    get('privacy').hidden = ![value, selectedType].some(type => type === 'blur' || type === 'pixelate');
    canvas.classList.toggle('sg-editor__canvas--draw', value !== 'select');
  }

  function redraw() {
    pendingDraw = 0;
    if (!source || !state()) return;
    const visible = gesture?.draft ?? state();
    renderFrame(source, { ...visible, crop: null }, { maxSide: 860, canvas });
    const context = canvas.getContext('2d');
    const { width, height } = canvas;
    if (visible.crop) {
      const crop = visible.crop;
      const left = crop.x * width, top = crop.y * height;
      const right = left + crop.width * width, bottom = top + crop.height * height;
      context.fillStyle = 'rgba(17, 24, 39, 0.46)';
      context.fillRect(0, 0, width, top);
      context.fillRect(0, bottom, width, height - bottom);
      context.fillRect(0, top, left, bottom - top);
      context.fillRect(right, top, width - right, bottom - top);
      context.strokeStyle = '#ffffff';
      context.lineWidth = Math.max(2, Math.max(width, height) * 0.003);
      context.strokeRect(left, top, right - left, bottom - top);
    }
    const key = gesture?.key ?? selected;
    const item = itemAt(key, visible);
    if (!item) return;
    const box = boundsFor(item);
    const x = box.x * width, y = box.y * height, w = box.width * width, h = box.height * height;
    const unit = Math.max(2, Math.max(width, height) * 0.004);
    context.save();
    context.strokeStyle = '#111827';
    context.lineWidth = unit * 2;
    context.strokeRect(x, y, w, h);
    context.strokeStyle = '#ffffff';
    context.lineWidth = unit;
    context.setLineDash([unit * 2, unit * 1.5]);
    context.strokeRect(x, y, w, h);
    context.setLineDash([]);
    const size = unit * 4.8;
    context.fillStyle = '#0b53cc';
    context.fillRect(x + w - size / 2, y + h - size / 2, size, size);
    context.strokeRect(x + w - size / 2, y + h - size / 2, size, size);
    context.restore();
  }

  function queueDraw() {
    if (!pendingDraw) pendingDraw = requestAnimationFrame(redraw);
  }

  function sync() {
    const current = state();
    if (!current) return;
    const item = itemAt(selected);
    if (!item) selected = null;
    const items = get('items');
    items.replaceChildren(new Option('اختر عنصرًا', ''));
    if (current.crop) items.append(new Option(TOOLS.crop, 'crop'));
    current.annotations.forEach((entry, position) => items.append(new Option(describe(entry, position), String(position))));
    items.value = selected === null ? '' : String(selected);
    get('controls').hidden = !current.crop && !current.annotations.length;
    get('coordinates').hidden = !item;
    get('style').hidden = !item || selected === 'crop';
    const needsText = item?.type === 'text' || item?.type === 'number';
    const needsStrength = item?.type === 'blur' || item?.type === 'pixelate';
    get('privacy').hidden = !needsStrength && mode !== 'blur' && mode !== 'pixelate';
    const needsColor = !!item && selected !== 'crop' && !needsStrength;
    get('text-label').hidden = !needsText;
    get('font-label').hidden = !needsText;
    get('color-label').hidden = !needsColor;
    get('strength-label').hidden = !needsStrength;
    if (needsText) {
      get('text').value = item.text || '';
      get('text').maxLength = item.type === 'number' ? 4 : 200;
      get('font').value = String((item.fontSize ?? 0.04) * 100);
    }
    if (needsColor) get('color').value = item.color || '#0b53cc';
    if (needsStrength) get('strength').value = String(item.strength ?? 55);
    if (item) {
      const box = boundsFor(item);
      for (const input of coordinateInputs) input.value = String(Math.round(box[input.dataset.editorCoordinate] * 1000) / 10);
    }
    get('undo').disabled = index < 1;
    get('redo').disabled = index >= history.length - 1;
    get('delete').disabled = !item;
    queueDraw();
  }

  function commit(next, text) {
    if (JSON.stringify(next) !== JSON.stringify(state())) {
      history = history.slice(0, index + 1).concat(next).slice(-HISTORY_LIMIT);
      index = history.length - 1;
      onChange(active.id, clone(state()));
    }
    sync();
    feedback(text);
  }

  function replace(current, key, item) {
    const next = clone(current);
    if (key === 'crop') next.crop = item;
    else next.annotations[key] = item;
    return next;
  }

  function add(current, type, from, to) {
    const item = newItem(type, from, to, current, source.width / source.height);
    const next = clone(current);
    if (type === 'crop') {
      next.crop = item;
      return { next, key: 'crop' };
    }
    next.annotations.push(item);
    return { next, key: next.annotations.length - 1 };
  }

  function historyMove(delta) {
    if (!state() || gesture || index + delta < 0 || index + delta >= history.length) return;
    index += delta;
    selected = null;
    onChange(active.id, clone(state()));
    sync();
    feedback(delta < 0 ? 'تم التراجع.' : 'تمت الإعادة.');
  }

  function deleteSelected() {
    if (!itemAt(selected)) return;
    const next = clone(state());
    if (selected === 'crop') next.crop = null;
    else next.annotations.splice(selected, 1);
    selected = null;
    commit(next, 'حُذف العنصر.');
  }

  function location(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: clamp((event.clientX - rect.left) / rect.width), y: clamp((event.clientY - rect.top) / rect.height) };
  }

  function under(point) {
    const current = state();
    const margin = 0.025;
    const closest = (item) => item.type === 'arrow'
      ? distanceToArrow(point, item) <= margin : strokeArea(point, boundsFor(item), margin);
    const lastMask = current.annotations.findLastIndex(item => item.type === 'solid' && closest(item));
    if (lastMask >= 0) return lastMask;
    const lastShape = current.annotations.findLastIndex(closest);
    if (lastShape >= 0) return lastShape;
    return current.crop && strokeArea(point, current.crop, margin) ? 'crop' : null;
  }

  function drag(event) {
    if (!gesture || gesture.pointer !== event.pointerId) return;
    const point = location(event);
    const { start, operation, initial, shape, key } = gesture;
    if (Math.hypot(point.x - start.x, point.y - start.y) > 0.003) gesture.moved = true;
    if (operation === 'draw') {
      const { next, key: draftKey } = add(initial, mode, start, point);
      gesture.draft = next;
      gesture.key = draftKey;
    } else if (gesture.moved) {
      const box = boundsFor(shape);
      if (operation === 'resize') {
        box.width = clamp(box.width + point.x - start.x, MIN_SIZE, 1 - box.x);
        box.height = clamp(box.height + point.y - start.y, MIN_SIZE, 1 - box.y);
      } else {
        box.x = clamp(box.x + point.x - start.x, 0, 1 - box.width);
        box.y = clamp(box.y + point.y - start.y, 0, 1 - box.height);
      }
      gesture.draft = replace(initial, key, withBounds(shape, box));
    }
    queueDraw();
  }

  listen(canvas, 'pointerdown', (event) => {
    if (!active || !source || gesture || event.button !== 0) return;
    const point = location(event);
    const initial = state();
    if (mode === 'select') {
      const current = itemAt(selected);
      const box = current && boundsFor(current);
      const rect = canvas.getBoundingClientRect();
      const handle = box && Math.abs(point.x - box.x - box.width) * rect.width < 16
        && Math.abs(point.y - box.y - box.height) * rect.height < 16;
      const key = handle ? selected : under(point);
      selected = key;
      sync();
      if (key === null) return;
      gesture = { start: point, initial, key, shape: itemAt(key), operation: handle ? 'resize' : 'move', pointer: event.pointerId };
    } else {
      gesture = { start: point, initial, key: null, operation: 'draw', pointer: event.pointerId };
    }
    canvas.setPointerCapture(event.pointerId);
    event.preventDefault();
    canvas.focus({ preventScroll: true });
  });
  listen(canvas, 'pointermove', drag);
  listen(canvas, 'pointerup', (event) => {
    if (!gesture || gesture.pointer !== event.pointerId) return;
    drag(event);
    const result = gesture;
    gesture = null;
    if (!result.draft) return;
    selected = result.key;
    const added = result.operation === 'draw';
    if (added) setMode('select');
    commit(result.draft, added ? 'أُضيف التعديل.' : 'حُدّث موضع العنصر.');
  });
  listen(canvas, 'pointercancel', () => { gesture = null; queueDraw(); });
  listen(canvas, 'lostpointercapture', () => { gesture = null; queueDraw(); });

  listen(canvas, 'keydown', (event) => {
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      deleteSelected();
      return;
    }
    if (event.key === 'Escape' && gesture) {
      gesture = null;
      queueDraw();
      return;
    }
    const delta = { ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, -0.01], ArrowDown: [0, 0.01] }[event.key];
    const item = itemAt(selected);
    if (!delta || !item) return;
    event.preventDefault();
    const box = boundsFor(item);
    if (event.shiftKey) {
      box.width = clamp(box.width + delta[0], MIN_SIZE, 1 - box.x);
      box.height = clamp(box.height + delta[1], MIN_SIZE, 1 - box.y);
    } else {
      box.x = clamp(box.x + delta[0], 0, 1 - box.width);
      box.y = clamp(box.y + delta[1], 0, 1 - box.height);
    }
    commit(replace(state(), selected, withBounds(item, box)), 'حُدّث موضع العنصر.');
  });

  for (const button of toolbar) listen(button, 'click', () => { if (source && !gesture) setMode(button.dataset.editorTool); });
  listen(get('add'), 'click', () => {
    if (!source || mode === 'select' || gesture) return;
    const center = { x: 0.5, y: 0.5 };
    const { next, key } = add(state(), mode, center, center);
    selected = key;
    setMode('select');
    commit(next, 'أُضيف التعديل.');
    get('items').focus({ preventScroll: true });
  });
  listen(get('items'), 'change', (event) => {
    const value = event.target.value;
    selected = !value ? null : value === 'crop' ? value : Number(value);
    setMode('select');
    sync();
  });
  listen(get('undo'), 'click', () => historyMove(-1));
  listen(get('redo'), 'click', () => historyMove(1));
  listen(get('delete'), 'click', deleteSelected);
  function update(property, value) {
    const item = itemAt(selected);
    if (item) commit(replace(state(), selected, { ...item, [property]: value }), 'تحدّث العنصر.');
  }
  for (const [name, key, convert] of [
    ['text', 'text', (value) => value.trim()], ['color', 'color', (value) => value],
    ['font', 'fontSize', (value) => Number(value) / 100], ['strength', 'strength', Number],
  ]) listen(get(name), 'change', (event) => update(key, convert(event.target.value)));
  for (const input of coordinateInputs) listen(input, 'change', () => {
    const item = itemAt(selected);
    if (!item) return;
    const box = boundsFor(item);
    box[input.dataset.editorCoordinate] = clamp((input.valueAsNumber || 0) / 100);
    commit(replace(state(), selected, withBounds(item, keptInside(box))), 'حُدّث موضع العنصر.');
  });

  function close(restoreFocus = true) {
    generation++;
    active = null;
    source?.close();
    source = null;
    gesture = null;
    history = [];
    selected = null;
    if (pendingDraw) cancelAnimationFrame(pendingDraw);
    pendingDraw = 0;
    canvas.width = canvas.height = 1;
    get('text').value = '';
    get('items').replaceChildren(new Option('اختر عنصرًا', ''));
    for (const input of coordinateInputs) input.value = '';
    get('controls').hidden = true;
    feedback();
    error();
    root.hidden = true;
    root.ariaBusy = 'false';
    if (restoreFocus && previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    previousFocus = null;
  }
  listen(get('done'), 'click', () => close());

  return {
    async open(step) {
      close(false);
      previousFocus = document.activeElement;
      const request = generation;
      root.hidden = false;
      root.ariaBusy = 'true';
      get('title').focus({ preventScroll: true });
      error();
      feedback('تجهيز اللقطة…');
      try {
        const decoded = await openImage(step.blob);
        if (generation !== request) {
          decoded.close();
          return;
        }
        source = decoded;
        active = step;
        history = [clone({ crop: step.crop, annotations: step.annotations || [] })];
        index = 0;
        setMode('select');
        sync();
        feedback();
      } catch (failure) {
        if (generation === request) {
          feedback();
          error(failure.message || 'تعذّر تجهيز اللقطة للتعديل.');
        }
      } finally {
        if (generation === request) root.ariaBusy = 'false';
      }
    },
    close,
    destroy() {
      close(false);
      listeners.abort();
      root.replaceChildren();
    },
  };
}
