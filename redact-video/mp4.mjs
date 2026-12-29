// يقرأ فهرس ملف MP4 أو MOV: مواضع الإطارات وأزمنتها وإعدادات قراءتها. أي شكل غير مألوف يُرفض ليتولاه المحرك الآخر.
const mostSamples = 200_000;

export class Unsupported extends Error {}

const name = (view, at) => String.fromCharCode(view.getUint8(at), view.getUint8(at + 1), view.getUint8(at + 2), view.getUint8(at + 3));

function children(view, start, end) {
  const found = {};
  for (let at = start; at + 8 <= end;) {
    let size = view.getUint32(at), head = 8;
    if (size === 1) { size = Number(view.getBigUint64(at + 8)); head = 16; }
    if (size === 0) size = end - at;
    if (size < head || at + size > end) throw new Unsupported('box size');
    (found[name(view, at + 4)] ??= []).push({ start: at + head, end: at + size });
    at += size;
  }
  return found;
}

async function readIndex(file) {
  for (let at = 0; at + 8 <= file.size;) {
    const head = new DataView(await file.slice(at, at + 16).arrayBuffer());
    let size = head.getUint32(0);
    if (size === 1) size = Number(head.getBigUint64(8));
    if (size === 0) size = file.size - at;
    if (size < 8) break;
    if (name(head, 4) === 'moov') return new DataView(await file.slice(at, at + size).arrayBuffer());
    at += size;
  }
  throw new Unsupported('no index');
}

function codecName(type, box) {
  const hex = (n) => n.toString(16).padStart(2, '0');
  if (type === 'avcC') return 'avc1.' + hex(box[1]) + hex(box[2]) + hex(box[3]);
  let flags = 0;
  for (let i = 0; i < 32; i++) if (box[2 + (i >> 3)] & (128 >> (i & 7))) flags += 2 ** i;
  const limits = [...box.subarray(6, 12)];
  while (limits.length && !limits[limits.length - 1]) limits.pop();
  return ['hvc1', ['', 'A', 'B', 'C'][box[1] >> 6] + (box[1] & 31), flags.toString(16),
    (box[1] & 32 ? 'H' : 'L') + box[12], ...limits.map((n) => n.toString(16))].join('.');
}

// الدوران وحده مدعوم. القلب والإمالة نادران، ويتركان للمحرك الآخر.
function quarterTurns(view, tkhd) {
  const at = tkhd.start + (view.getUint8(tkhd.start) === 1 ? 52 : 40);
  const [a, b, c, d] = [0, 4, 12, 16].map((offset) => view.getInt32(at + offset) / 65536);
  const turn = [[1, 0], [0, 1], [-1, 0], [0, -1]].findIndex(([x, y]) => a === x && b === y && c === -y && d === x);
  if (turn < 0) throw new Unsupported('matrix');
  return turn;
}

// يعيد الجزء المعروض من المسار بعد القص في تطبيق الصور مثلًا.
function shownRange(view, edts, scale, movieScale) {
  if (!edts) return { from: -Infinity, to: Infinity };
  const elst = children(view, edts.start, edts.end).elst?.[0];
  if (!elst) return { from: -Infinity, to: Infinity };
  const long = view.getUint8(elst.start) === 1, step = long ? 20 : 12, edits = [];
  for (let i = 0, n = view.getUint32(elst.start + 4); i < n; i++) {
    const at = elst.start + 8 + i * step;
    const length = long ? Number(view.getBigUint64(at)) : view.getUint32(at);
    const time = long ? Number(view.getBigInt64(at + 8)) : view.getInt32(at + 4);
    if (view.getInt32(at + step - 4) !== 65536) throw new Unsupported('edit rate');
    if (time >= 0) edits.push({ from: time, to: length ? time + length * scale / movieScale : Infinity });
  }
  if (edits.length !== 1) throw new Unsupported('edits');
  return edits[0];
}

function videoTrack(view, trak, mdia, movieScale, tkhd, edts, file) {
  const mdhd = mdia.mdhd[0].start;
  const scale = view.getUint32(mdhd + (view.getUint8(mdhd) === 1 ? 20 : 12));
  const minf = children(view, mdia.minf[0].start, mdia.minf[0].end);
  const table = children(view, minf.stbl[0].start, minf.stbl[0].end);
  if (view.getUint32(table.stsd[0].start + 4) !== 1) throw new Unsupported('several formats');
  const entry = table.stsd[0].start + 8;
  const parts = children(view, entry + 86, entry + view.getUint32(entry));
  const type = parts.avcC ? 'avcC' : parts.hvcC ? 'hvcC' : null;
  if (!type || !scale) throw new Unsupported(name(view, entry + 4));
  if (parts.pasp && view.getUint32(parts.pasp[0].start) !== view.getUint32(parts.pasp[0].start + 4)) throw new Unsupported('pixel shape');
  const description = new Uint8Array(view.buffer.slice(parts[type][0].start, parts[type][0].end));

  const sizes = table.stsz[0].start, fixed = view.getUint32(sizes + 4), count = view.getUint32(sizes + 8);
  if (!count || count > mostSamples) throw new Unsupported('samples');
  const expand = (box, signed) => {
    const list = [];
    if (box) for (let i = 0, n = view.getUint32(box.start + 4); i < n && list.length < count; i++) {
      const at = box.start + 8 + i * 8, value = signed ? view.getInt32(at + 4) : view.getUint32(at + 4);
      for (let k = view.getUint32(at); k > 0 && list.length < count; k--) list.push(value);
    }
    return list;
  };
  const steps = expand(table.stts[0]), shifts = expand(table.ctts?.[0], true);
  const wide = !table.stco, places = (table.stco ?? table.co64)[0].start, chunkCount = view.getUint32(places + 4);
  const chunkAt = (i) => wide ? Number(view.getBigUint64(places + 8 + i * 8)) : view.getUint32(places + 8 + i * 4);
  const keys = table.stss && new Set();
  if (keys) for (let i = 0, n = view.getUint32(table.stss[0].start + 4); i < n; i++) keys.add(view.getUint32(table.stss[0].start + 8 + i * 4) - 1);

  const samples = [], map = table.stsc[0].start, groups = view.getUint32(map + 4);
  let time = 0;
  for (let g = 0; g < groups && samples.length < count; g++) {
    const last = Math.min(chunkCount, g + 1 < groups ? view.getUint32(map + 8 + (g + 1) * 12) - 1 : chunkCount);
    for (let chunk = view.getUint32(map + 8 + g * 12) - 1; chunk < last && samples.length < count; chunk++) {
      let offset = chunkAt(chunk);
      for (let k = view.getUint32(map + 12 + g * 12); k > 0 && samples.length < count; k--) {
        const i = samples.length, size = fixed || view.getUint32(sizes + 12 + i * 4);
        if (!size || offset + size > file.size || steps[i] === undefined) throw new Unsupported('sample');
        samples.push({ offset, size, key: !keys || keys.has(i), at: time + (shifts[i] ?? 0), length: steps[i] });
        offset += size;
        time += steps[i];
      }
    }
  }
  if (samples.length !== count || !samples[0].key) throw new Unsupported('sample table');

  const range = shownRange(view, edts, scale, movieScale);
  const shown = samples.filter((x) => x.at >= range.from && x.at < range.to);
  if (!shown.length) throw new Unsupported('nothing shown');
  const first = shown.reduce((least, x) => Math.min(least, x.at), Infinity);
  const end = shown.reduce((most, x) => Math.max(most, x.at + x.length), 0);
  for (const x of samples) x.time = (x.at - first) / scale;
  return {
    file, samples, turn: quarterTurns(view, tkhd), duration: (Math.min(end, range.to) - first) / scale,
    config: { codec: codecName(type, description), description,
      codedWidth: view.getUint16(entry + 32), codedHeight: view.getUint16(entry + 34) }
  };
}

// أزمنة الإطارات بالثواني من أول إطار معروض. الإطارات ذات الزمن السالب تُقرأ ولا تُعرض.
export async function readClip(file) {
  try {
    const view = await readIndex(file);
    const moov = children(view, 8, view.byteLength);
    if (moov.mvex) throw new Unsupported('fragments');
    const movie = moov.mvhd[0].start, movieScale = view.getUint32(movie + (view.getUint8(movie) === 1 ? 20 : 12));
    for (const trak of moov.trak ?? []) {
      const inside = children(view, trak.start, trak.end), mdia = children(view, inside.mdia[0].start, inside.mdia[0].end);
      if (name(view, mdia.hdlr[0].start + 8) === 'vide') {
        return videoTrack(view, trak, mdia, movieScale, inside.tkhd[0], inside.edts?.[0], file);
      }
    }
    throw new Unsupported('no video');
  } catch (issue) {
    throw issue instanceof Unsupported ? issue : new Unsupported(String(issue?.message));
  }
}

function box(type, ...contents) {
  const parts = contents.map((part) => typeof part === 'number' ? [part >>> 24, part >>> 16 & 255, part >>> 8 & 255, part & 255] : part);
  const bytes = new Uint8Array(8 + parts.reduce((sum, part) => sum + part.length, 0));
  new DataView(bytes.buffer).setUint32(0, bytes.length);
  for (let i = 0; i < 4; i++) bytes[4 + i] = type.charCodeAt(i);
  let at = 8;
  for (const part of parts) { bytes.set(part, at); at += part.length; }
  return bytes;
}

const pair = (first, second) => [first >> 8 & 255, first & 255, second >> 8 & 255, second & 255];
const letters = (text) => Array.from(text, (letter) => letter.charCodeAt(0));
const words = (list) => {
  const view = new DataView(new ArrayBuffer(list.length * 4));
  list.forEach((value, i) => view.setUint32(i * 4, value));
  return new Uint8Array(view.buffer);
};
const zeros = (count) => new Uint8Array(count);
const matrix = words([65536, 0, 0, 0, 65536, 0, 0, 0, 1073741824]);

// يكتب ملف MP4 فيه صورة H.264 فقط، بمعدل إطارات ثابت وتوقيت دقيق لكل إطار.
export function writeClip(frames, { width, height, fps, description }) {
  const count = frames.length;
  const sizes = frames.map((frame) => frame.data.length);
  const keys = frames.flatMap((frame, i) => frame.key ? [i + 1] : []);
  const build = (offset) => {
    const entry = box('avc1', zeros(6), [0, 1], zeros(16), pair(width, height), 0x480000, 0x480000, 0, [0, 1], zeros(32), [0, 24, 255, 255],
      box('avcC', description));
    const table = box('stbl',
      box('stsd', 0, 1, entry),
      box('stts', 0, 1, count, 1),
      box('stss', 0, keys.length, words(keys)),
      box('stsc', 0, 1, 1, count, 1),
      box('stsz', 0, 0, count, words(sizes)),
      box('stco', 0, 1, offset));
    const media = box('mdia',
      box('mdhd', 0, 0, 0, fps, count, pair(0x55c4, 0)),
      box('hdlr', 0, 0, letters('vide'), zeros(12), letters('video\0')),
      box('minf', box('vmhd', 1, zeros(8)), box('dinf', box('dref', 0, 1, box('url ', 1))), table));
    return box('moov',
      box('mvhd', 0, 0, 0, fps, count, 65536, [1, 0], zeros(10), matrix, zeros(24), 2),
      box('trak', box('tkhd', 7, 0, 0, 1, 0, count, zeros(16), matrix, width * 65536, height * 65536), media));
  };
  const head = box('ftyp', letters('isom'), 512, letters('isomiso2avc1mp41'));
  const offset = head.length + build(0).length + 8;
  const size = sizes.reduce((sum, value) => sum + value, 8);
  return new Blob([head, build(offset), words([size]), new Uint8Array(letters('mdat')), ...frames.map((frame) => frame.data)], { type: 'video/mp4' });
}
