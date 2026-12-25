import { openImage, renderAnnotated } from './annotations.mjs';
import { makeZip } from './zip.mjs';

const FONT = '"IBM Plex Sans Arabic", Arial, sans-serif';
const PAPER = '#ffffff';
const INK = '#142c45';
const MUTED = '#536479';
const A4_POINTS = [595.28, 841.89];
const LONG_SIDE = 4096;
const LONG_PIXELS = 5_100_000;
const PREVIEW_BYTES = 160 * 1024 * 1024;
const PDF_BYTES = 72 * 1024 * 1024;
const PROFILES = {
  vertical: { width: 960, height: 1500, margin: 48, fixed: false, imageHeight: 1150 },
  separate: { width: 960, height: 1220, margin: 48, fixed: true, imageHeight: 840 },
  social: { width: 1080, height: 1350, margin: 58, fixed: true, imageHeight: 920 },
  a4: { width: 1120, height: 1584, margin: 72, fixed: true, imageHeight: 1100 }
};
const STYLES = {
  brand: { size: 20, weight: 600, height: 34, color: MUTED },
  guideTitle: { size: 46, weight: 600, height: 68, color: INK },
  stepTitle: { size: 36, weight: 600, height: 53, color: INK },
  body: { size: 29, weight: 400, height: 47, color: '#243b53' },
  number: { size: 22, weight: 600, height: 36, color: MUTED }
};
const number = new Intl.NumberFormat('ar', { useGrouping: false });
const grapheme = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('ar', { granularity: 'grapheme' }) : null;

function throwIfAborted(signal) {
  if (signal?.aborted) throw signal.reason || new DOMException('أُلغيت العملية', 'AbortError');
}

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { alpha: false });
  if (!context || canvas.width !== width || canvas.height !== height) {
    throw new Error('تعذّر على جهازك تجهيز لوحة رسم بهذا الحجم.');
  }
  return { canvas, context };
}

function fillPaper(canvas, context) {
  context.fillStyle = PAPER;
  context.fillRect(0, 0, canvas.width, canvas.height);
  // A browser may accept oversized dimensions but fail to allocate a usable
  // raster. A one-pixel read before painting content catches that failure.
  const corner = context.getImageData(canvas.width - 1, canvas.height - 1, 1, 1).data;
  if (corner[0] !== 255 || corner[1] !== 255 || corner[2] !== 255 || corner[3] !== 255) {
    throw new Error('تعذّر على جهازك رسم صورة بهذا الحجم.');
  }
}

function setText(context, style) {
  context.font = `${style.weight} ${style.size}px ${FONT}`;
  context.fillStyle = style.color;
  context.direction = 'rtl';
  context.textAlign = 'right';
  context.textBaseline = 'alphabetic';
}

function wrapText(context, input, width) {
  const lines = [];
  for (const paragraph of input.split(/\r\n?|\n/)) {
    let line = '';
    for (const word of (paragraph.match(/[^\s]+/gu) || [])) {
      const combined = line ? `${line} ${word}` : word;
      if (context.measureText(combined).width <= width) {
        line = combined;
        continue;
      }
      if (line) lines.push(line);
      line = '';
      const glyphs = grapheme ? Array.from(grapheme.segment(word), ({ segment }) => segment) : Array.from(word);
      for (const glyph of glyphs) {
        if (line && context.measureText(line + glyph).width > width) {
          lines.push(line);
          line = '';
        }
        line += glyph;
      }
    }
    lines.push(line);
  }
  return lines;
}

function textRows(context, text, style, width, gap = 0) {
  const value = (text || '').trim();
  if (!value) return [];
  setText(context, style);
  return wrapText(context, value, width).map((line, index) => ({
    line, style, height: style.height, gap: index ? 0 : gap
  }));
}

function imageRow(image, profile, imageSize, gap) {
  const large = imageSize === 'large';
  const usable = profile.width - profile.margin * 2;
  const widthLimit = large ? usable : usable * 0.84;
  const heightLimit = large ? profile.imageHeight : Math.round(profile.imageHeight * 0.86);
  const scale = Math.min(widthLimit / image.width, heightLimit / image.height);
  return {
    image,
    width: Math.max(1, Math.round(image.width * scale)),
    height: Math.max(1, Math.round(image.height * scale)),
    gap
  };
}

function stepRows(step, stepIndex, image, settings, profile, context) {
  const width = profile.width - profile.margin * 2;
  const heading = [];
  if (!stepIndex) {
    if (settings.brand === true) heading.push(...textRows(context, 'XBA', STYLES.brand, width));
    heading.push(...textRows(context, settings.title, STYLES.guideTitle, width, 6));
    heading.push(...textRows(context, settings.description, STYLES.body, width, 9));
  }
  const title = (step.title || '').trim();
  const label = `الخطوة ${number.format(stepIndex + 1)}`;
  const text = [
    ...textRows(context, title ? label : '', STYLES.number, width),
    ...textRows(context, title || label, STYLES.stepTitle, width),
    ...textRows(context, step.instructions, STYLES.body, width, 5)
  ];
  const media = imageRow(image, profile, settings.imageSize, 26);
  if (settings.textPosition === 'above') {
    return [...heading, { ...text[0], gap: 26 }, ...text.slice(1), media];
  }
  return [...heading, media, { ...text[0], gap: 26 }, ...text.slice(1)];
}

function paginate(rows, profile) {
  const groups = [];
  const innerHeight = profile.height - profile.margin * 2;
  let group = [];
  let height = 0;
  function finish() {
    if (!group.length) return;
    groups.push({
      rows: group,
      height: profile.fixed ? profile.height : Math.max(180, height + profile.margin * 2)
    });
    group = [];
    height = 0;
  }
  for (const row of rows) {
    if (height + row.height + row.gap > innerHeight) finish();
    height += (group.length ? row.gap : 0) + row.height;
    group.push(row);
  }
  finish();
  return groups;
}

const PNG_METADATA = new Set(['eXIf', 'iTXt', 'tEXt', 'zTXt', 'tIME']);

async function removePngMetadata(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const view = new DataView(bytes.buffer);
  const error = () => new Error('تعذّر التحقق من سلامة صورة الدليل.');
  if (bytes.length < 20 || view.getUint32(0) !== 0x89504e47 || view.getUint32(4) !== 0x0d0a1a0a) throw error();

  // Canvas encoders can insert metadata of their own. Keep the complete
  // image and color chunks, including their existing checksums.
  const parts = [];
  let start = 0;
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const size = view.getUint32(offset);
    const end = offset + 12 + size;
    if (end > bytes.length) break;
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8));
    if (PNG_METADATA.has(type)) {
      if (offset > start) parts.push(blob.slice(start, offset));
      start = end;
    }
    if (type === 'IEND' && size === 0) {
      if (start === 0 && end === bytes.length) return blob;
      parts.push(blob.slice(start, end));
      return new Blob(parts, { type: 'image/png' });
    }
    offset = end;
  }
  throw error();
}

function encodePng(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob?.size) resolve(blob);
      else reject(new Error('تعذّر إنشاء صورة الدليل بهذا الحجم.'));
    }, 'image/png');
  }).then(removePngMetadata);
}

async function composePage(group, profile, signal) {
  const { canvas, context } = makeCanvas(profile.width, group.height);
  try {
    fillPaper(canvas, context);
    let y = profile.margin;
    for (const [index, row] of group.rows.entries()) {
      if (index) y += row.gap;
      if (row.image) {
        context.drawImage(row.image, Math.round((canvas.width - row.width) / 2), y, row.width, row.height);
      } else if (row.line) {
        setText(context, row.style);
        // Keep a clear descender margin for both Arabic and Latin text.
        context.fillText(row.line, canvas.width - profile.margin, y + Math.ceil(row.style.height * 0.68));
      }
      y += row.height;
    }
    const blob = await encodePng(canvas);
    throwIfAborted(signal);
    return { blob, width: canvas.width, height: canvas.height };
  } finally {
    canvas.width = canvas.height = 1;
  }
}

export async function prepareGuide(steps, settings = {}, { signal, onProgress } = {}) {
  throwIfAborted(signal);
  if (!steps.length) throw new Error('أضف لقطة واحدة على الأقل قبل تجهيز الدليل.');
  const layout = Object.prototype.hasOwnProperty.call(PROFILES, settings.layout) ? settings.layout : 'vertical';
  const profile = PROFILES[layout];
  if (document.fonts?.load) {
    await Promise.allSettled([400, 600].map(weight => document.fonts.load(`${weight} 32px ${FONT}`, 'الخطوة XBA 123')));
  }
  const measurement = makeCanvas(1, 1);
  const pages = [];
  let bytes = 0;
  onProgress?.(0);
  for (const [index, step] of steps.entries()) {
    throwIfAborted(signal);
    const image = await renderAnnotated(step, { maxSide: 1600 });
    try {
      throwIfAborted(signal);
      const rows = stepRows(step, index, image, settings, profile, measurement.context);
      for (const group of paginate(rows, profile)) {
        const page = await composePage(group, profile, signal);
        bytes += page.blob.size;
        if (bytes > PREVIEW_BYTES) throw new Error('حجم الدليل كبير على الجهاز. جرّب تجهيز الخطوات على دفعات.');
        pages.push(page);
      }
    } finally {
      image.width = image.height = 1;
    }
    onProgress?.((index + 1) / steps.length);
  }
  return { pages, layout };
}

function pngFiles(pages, prefix = 'guide') {
  return pages.map(({ blob }, index) => ({
    blob, name: `${prefix}-${String(index + 1).padStart(3, '0')}.png`
  }));
}

function longGroups(pages) {
  const groups = [];
  let group = [];
  let width = 0;
  let height = 0;
  for (const page of pages) {
    const nextWidth = Math.max(width, page.width);
    const nextHeight = height + page.height;
    if (group.length && (nextHeight > LONG_SIDE || nextWidth * nextHeight > LONG_PIXELS)) {
      groups.push(group);
      group = [];
      width = 0;
      height = 0;
    }
    group.push(page);
    width = Math.max(width, page.width);
    height += page.height;
  }
  if (group.length) groups.push(group);
  return groups;
}

async function stitchPages(pages, signal) {
  throwIfAborted(signal);
  if (pages.length === 1) return pages;
  const width = Math.max(...pages.map(page => page.width));
  const height = pages.reduce((total, page) => total + page.height, 0);
  const { canvas, context } = makeCanvas(width, height);
  try {
    fillPaper(canvas, context);
    let y = 0;
    for (const page of pages) {
      throwIfAborted(signal);
      const { image, close } = await openImage(page.blob);
      try {
        throwIfAborted(signal);
        context.drawImage(image, Math.floor((width - page.width) / 2), y);
      } finally {
        close();
      }
      y += page.height;
    }
    const blob = await encodePng(canvas);
    throwIfAborted(signal);
    return [{ blob, width, height }];
  } finally {
    canvas.width = canvas.height = 1;
  }
}

async function addLongGroup(group, output, signal) {
  try {
    output.push(...await stitchPages(group, signal));
  } catch (error) {
    throwIfAborted(signal);
    if (group.length < 2) throw error;
    const half = Math.ceil(group.length / 2);
    await addLongGroup(group.slice(0, half), output, signal);
    await addLongGroup(group.slice(half), output, signal);
  }
}

async function pdfFile(pages, layout, signal) {
  if (!window.PDFLib) throw new Error('تعذّر تجهيز PDF الآن. جرّب تنزيل الصور أو ZIP.');
  if (pages.reduce((sum, page) => sum + page.blob.size, 0) > PDF_BYTES) {
    throw new Error('حجم الدليل كبير لتجهيز PDF. اختر ZIP أو صدّر الخطوات على دفعات.');
  }
  const pdf = await window.PDFLib.PDFDocument.create({ updateMetadata: false });
  for (const { blob, width, height } of pages) {
    throwIfAborted(signal);
    const image = await pdf.embedPng(await blob.arrayBuffer());
    const [pageWidth, pageHeight] = layout === 'a4' ? A4_POINTS : [width * 0.75, height * 0.75];
    const page = pdf.addPage([pageWidth, pageHeight]);
    page.drawImage(image, { x: 0, y: 0, width: pageWidth, height: pageHeight });
  }
  throwIfAborted(signal);
  const bytes = await pdf.save();
  throwIfAborted(signal);
  return { blob: new Blob([bytes], { type: 'application/pdf' }), name: 'screen-guide.pdf' };
}

export async function exportGuide(prepared, format, { signal } = {}) {
  throwIfAborted(signal);
  if (!prepared?.pages?.length) throw new Error('جهّز معاينة الدليل قبل تنزيله.');
  const { pages, layout } = prepared;
  let files;
  let notice = '';
  if (format === 'png') files = pngFiles(pages);
  else if (format === 'zip') files = [{ blob: await makeZip(pngFiles(pages), signal), name: 'screen-guide.zip' }];
  else if (format === 'pdf') files = [await pdfFile(pages, layout, signal)];
  else if (format === 'long') {
    const output = [];
    for (const group of longGroups(pages)) await addLongGroup(group, output, signal);
    files = pngFiles(output, 'screen-guide');
    if (files.length > 1) notice = `توزّع الدليل على ${number.format(files.length)} صور ضمن حدود حجم الصور على الجهاز.`;
  } else {
    throw new Error('اختر صيغة تصدير متاحة.');
  }
  return { files, notice };
}
