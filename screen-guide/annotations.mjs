const FONT = '"IBM Plex Sans Arabic", Tahoma, Arial, sans-serif';
const DEFAULT_COLOR = '#0b53cc';
const MASK_COLOR = '#111827';
const TEXT_DEFAULT = 0.045;

export const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));

function finite(value, fallback = 0) {
  return Number.isFinite(value) ? value : fallback;
}

export function normalizeBox(box) {
  const left = clamp(finite(box.x));
  const top = clamp(finite(box.y));
  const right = clamp(left + Math.max(0, finite(box.width)));
  const bottom = clamp(top + Math.max(0, finite(box.height)));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

function normalizedArrow(arrow) {
  const x = clamp(finite(arrow.x));
  const y = clamp(finite(arrow.y));
  const x2 = clamp(finite(arrow.x2, x + finite(arrow.width)));
  const y2 = clamp(finite(arrow.y2, y + finite(arrow.height)));
  return { x, y, x2, y2 };
}

export function boundsFor(item) {
  if (item.type !== 'arrow') return normalizeBox(item);
  const { x, y, x2, y2 } = normalizedArrow(item);
  return {
    x: Math.min(x, x2), y: Math.min(y, y2),
    width: Math.abs(x2 - x), height: Math.abs(y2 - y),
  };
}

export function withBounds(item, bounds) {
  if (item.type !== 'arrow') return { ...item, ...normalizeBox(bounds) };
  const old = normalizedArrow(item);
  const box = normalizeBox(bounds);
  const x = old.x <= old.x2 ? box.x : box.x + box.width;
  const y = old.y <= old.y2 ? box.y : box.y + box.height;
  const x2 = old.x <= old.x2 ? box.x + box.width : box.x;
  const y2 = old.y <= old.y2 ? box.y + box.height : box.y;
  return { ...item, x, y, x2, y2, width: x2 - x, height: y2 - y };
}

function pixels(box, width, height) {
  const safe = normalizeBox(box);
  const left = Math.floor(safe.x * width);
  const top = Math.floor(safe.y * height);
  return {
    x: left, y: top,
    width: Math.ceil((safe.x + safe.width) * width) - left,
    height: Math.ceil((safe.y + safe.height) * height) - top,
  };
}

function opaqueColor(value, fallback) {
  return /^#[0-9a-f]{6}$/i.test(value || '') ? value : fallback;
}

export async function openImage(blob) {
  if (!(blob instanceof Blob)) throw new TypeError('Missing frame image');
  if (typeof createImageBitmap === 'function') {
    try {
      const image = await createImageBitmap(blob);
      return { image, width: image.width, height: image.height, close: () => image.close() };
    } catch {
      // A decoded image element covers browsers with partial bitmap support.
    }
  }

  const image = new Image();
  const url = URL.createObjectURL(blob);
  try {
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error('تعذّر عرض صورة اللقطة.'));
      image.src = url;
    });
    return { image, width: image.naturalWidth, height: image.naturalHeight, close: () => { image.removeAttribute('src'); } };
  } finally {
    image.onload = null;
    image.onerror = null;
    URL.revokeObjectURL(url);
  }
}

function surface(width = 1, height = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function boxBlur(image, radius) {
  const { data, width, height } = image;
  const temporary = new Uint8ClampedArray(data.length);
  for (let y = 0; y < height; y++) {
    for (let channel = 0; channel < 3; channel++) {
      let sum = 0;
      for (let x = -radius; x <= radius; x++) {
        sum += data[(y * width + clamp(x, 0, width - 1)) * 4 + channel];
      }
      for (let x = 0; x < width; x++) {
        temporary[(y * width + x) * 4 + channel] = sum / (radius * 2 + 1);
        sum += data[(y * width + clamp(x + radius + 1, 0, width - 1)) * 4 + channel]
          - data[(y * width + clamp(x - radius, 0, width - 1)) * 4 + channel];
      }
    }
  }
  for (let x = 0; x < width; x++) {
    for (let channel = 0; channel < 3; channel++) {
      let sum = 0;
      for (let y = -radius; y <= radius; y++) {
        sum += temporary[(clamp(y, 0, height - 1) * width + x) * 4 + channel];
      }
      for (let y = 0; y < height; y++) {
        data[(y * width + x) * 4 + channel] = sum / (radius * 2 + 1);
        sum += temporary[(clamp(y + radius + 1, 0, height - 1) * width + x) * 4 + channel]
          - temporary[(clamp(y - radius, 0, height - 1) * width + x) * 4 + channel];
      }
    }
  }
}

function drawEffect(context, box, kind, strength) {
  const canvas = context.canvas;
  const x = Math.max(0, box.x), y = Math.max(0, box.y);
  const width = Math.min(canvas.width, box.x + box.width) - x;
  const height = Math.min(canvas.height, box.y + box.height) - y;
  if (width < 1 || height < 1) return;

  const slight = clamp(finite(strength, 55), 1, 100) / 100;
  const pixelate = kind === 'pixelate';
  const block = pixelate ? 3 + slight * Math.max(canvas.width, canvas.height) / 24 : 2;
  const scale = pixelate ? 1 / block : Math.min(1, 190 / Math.max(width, height));
  const small = surface(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
  try {
    const smallContext = small.getContext('2d', { willReadFrequently: !pixelate });
    smallContext.drawImage(canvas, x, y, width, height, 0, 0, small.width, small.height);
    if (!pixelate) {
      const sample = smallContext.getImageData(0, 0, small.width, small.height);
      boxBlur(sample, Math.max(1, Math.round((2 + slight * 20) * Math.max(small.width, small.height) / 190)));
      smallContext.putImageData(sample, 0, 0);
    }
    context.save();
    context.imageSmoothingEnabled = !pixelate;
    context.drawImage(small, x, y, width, height);
    context.restore();
  } finally {
    small.width = small.height = 1;
  }
}

function lineBreaks(context, text, maximum) {
  const lines = [];
  const paragraphs = String(text || '').slice(0, 360).replace(/\r/g, '').split('\n');
  for (const paragraph of paragraphs) {
    let line = '';
    for (const word of paragraph.split(/\s+/u)) {
      const combined = line ? `${line} ${word}` : word;
      if (context.measureText(combined).width <= maximum) {
        line = combined;
        continue;
      }
      if (line) lines.push(line);
      line = '';
      for (const character of word.match(/\P{Mark}\p{Mark}*|\p{Mark}+/gu) || []) {
        if (line && context.measureText(line + character).width > maximum) {
          lines.push(line);
          line = '';
        }
        line += character;
      }
    }
    lines.push(line);
  }
  return lines;
}

function drawText(context, annotation, box, base) {
  const text = String(annotation.text || '').slice(0, 360);
  if (!text.trim()) return;
  let size = Math.max(5, clamp(finite(annotation.fontSize, TEXT_DEFAULT), 0.012, 0.16) * base);
  const firstStrong = text.match(/\p{Letter}/u)?.[0] ?? 'a';
  const rtl = /[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(firstStrong);
  context.save();
  context.direction = rtl ? 'rtl' : 'ltr';
  context.textAlign = rtl ? 'right' : 'left';
  context.textBaseline = 'top';
  let lines, margin, lineHeight;
  do {
    context.font = `600 ${size}px ${FONT}`;
    lineHeight = size * 1.40;
    margin = Math.min(Math.max(2, size * 0.16), box.width * 0.12);
    lines = lineBreaks(context, text, Math.max(2, box.width - margin * 2));
    if (margin + lines.length * lineHeight <= box.height || size <= 3) break;
    size = Math.max(3, size * 0.85);
  } while (true);
  context.beginPath();
  context.rect(box.x, box.y, box.width, box.height);
  context.clip();
  context.fillStyle = opaqueColor(annotation.color, '#111827');
  const x = rtl ? box.x + box.width - margin : box.x + margin;
  let y = box.y + margin;
  for (const line of lines) {
    context.fillText(line, x, y);
    y += lineHeight;
  }
  context.restore();
}

function drawMark(context, annotation, box, field, base) {
  const brush = Math.max(2, base * 0.005);
  context.strokeStyle = context.fillStyle = opaqueColor(annotation.color, DEFAULT_COLOR);
  context.lineWidth = brush;
  context.lineCap = 'round';
  context.lineJoin = 'round';

  if (annotation.type === 'arrow') {
    const arrow = normalizedArrow(annotation);
    const x1 = arrow.x * field.width - field.left;
    const y1 = arrow.y * field.height - field.top;
    const x2 = arrow.x2 * field.width - field.left;
    const y2 = arrow.y2 * field.height - field.top;
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const head = Math.max(brush * 2.5, Math.min(base * 0.030, Math.hypot(x2 - x1, y2 - y1) * 0.40));
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.moveTo(x2 - head * Math.cos(angle - Math.PI / 5), y2 - head * Math.sin(angle - Math.PI / 5));
    context.lineTo(x2, y2);
    context.lineTo(x2 - head * Math.cos(angle + Math.PI / 5), y2 - head * Math.sin(angle + Math.PI / 5));
    context.stroke();
  } else if (annotation.type === 'ellipse') {
    context.beginPath();
    context.ellipse(box.x + box.width / 2, box.y + box.height / 2, box.width / 2, box.height / 2, 0, 0, Math.PI * 2);
    context.stroke();
  } else if (annotation.type === 'rect') {
    context.strokeRect(box.x, box.y, box.width, box.height);
  } else if (annotation.type === 'number') {
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    const radius = Math.max(1, Math.min(box.width, box.height) * 0.48);
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.direction = 'ltr';
    const font = Math.min(radius * 1.45, Math.max(radius * 0.55, finite(annotation.fontSize, TEXT_DEFAULT) * base));
    context.font = `700 ${font}px ${FONT}`;
    context.fillStyle = '#ffffff';
    context.fillText(String(annotation.text || '1').slice(0, 4), x, y, radius * 1.6);
  } else if (annotation.type === 'text') {
    drawText(context, annotation, box, base);
  }
}

export function renderFrame(source, step, { maxSide = 1600, canvas = surface() } = {}) {
  const crop = step.crop ? pixels(step.crop, source.width, source.height) : {
    x: 0, y: 0, width: source.width, height: source.height,
  };
  if (crop.width < 1 || crop.height < 1) throw new RangeError('منطقة القص صغيرة جدًا.');
  const scale = Math.min(1, clamp(finite(maxSide, 1600), 1, 2000) / Math.max(crop.width, crop.height));
  const width = Math.max(1, Math.round(crop.width * scale));
  const height = Math.max(1, Math.round(crop.height * scale));
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) throw new Error('تعذّر تجهيز مساحة الرسم.');

  context.drawImage(source.image, crop.x, crop.y, crop.width, crop.height, 0, 0, width, height);
  const field = {
    width: source.width * width / crop.width,
    height: source.height * height / crop.height,
    left: crop.x * width / crop.width,
    top: crop.y * height / crop.height,
  };
  const base = Math.max(field.width, field.height);

  function displayBox(annotation, integer) {
    const normalized = normalizeBox(annotation);
    const x = normalized.x * field.width - field.left;
    const y = normalized.y * field.height - field.top;
    const width = normalized.width * field.width;
    const height = normalized.height * field.height;
    if (!integer) return { x, y, width, height };
    return {
      x: Math.floor(x), y: Math.floor(y),
      width: Math.ceil(x + width) - Math.floor(x),
      height: Math.ceil(y + height) - Math.floor(y),
    };
  }

  const annotations = step.annotations || [];
  const masks = annotations.filter(annotation => annotation.type === 'solid');
  function coverMasks() {
    for (const annotation of masks) {
      const box = displayBox(annotation, true);
      if (box.width < 1 || box.height < 1) continue;
      const allowance = scale < 0.99 ? 1 : 0;
      context.fillStyle = opaqueColor(annotation.color, MASK_COLOR);
      context.fillRect(box.x - allowance, box.y - allowance, box.width + allowance * 2, box.height + allowance * 2);
    }
  }
  // Effects cannot spread masked source pixels into nearby visible pixels.
  coverMasks();
  for (const annotation of annotations) {
    if (annotation.type === 'blur' || annotation.type === 'pixelate') {
      drawEffect(context, displayBox(annotation, true), annotation.type, annotation.strength);
    }
  }
  for (const annotation of annotations) {
    if (annotation.type === 'blur' || annotation.type === 'pixelate' || annotation.type === 'solid') continue;
    const bounds = displayBox(annotation, false);
    if (annotation.type === 'arrow' || (bounds.width > 0 && bounds.height > 0)) {
      context.save();
      drawMark(context, annotation, bounds, field, base);
      context.restore();
    }
  }
  // Fill complete output pixels after all other effects and marks. There is no
  // source image layer left under an exported privacy block.
  coverMasks();
  return canvas;
}

export async function renderAnnotated(step, { maxSide = 1600 } = {}) {
  const source = await openImage(step.blob);
  try {
    await document.fonts?.ready;
    return renderFrame(source, step, { maxSide });
  } finally {
    source.close();
  }
}
