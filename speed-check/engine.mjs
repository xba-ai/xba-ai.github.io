// تجربة: قراءة المقطع وتغطية منطقة وإعادة حفظه بمعالج الفيديو في الجهاز (WebCodecs).
const text = (v, at) => String.fromCharCode(v.getUint8(at), v.getUint8(at + 1), v.getUint8(at + 2), v.getUint8(at + 3));

function children(v, start, end) {
  const found = {};
  for (let at = start; at + 8 <= end;) {
    let size = v.getUint32(at), head = 8;
    if (size === 1) { size = Number(v.getBigUint64(at + 8)); head = 16; }
    if (size === 0) size = end - at;
    if (size < head) break;
    (found[text(v, at + 4)] ??= []).push({ start: at + head, end: Math.min(end, at + size) });
    at += size;
  }
  return found;
}

async function readMoov(file) {
  for (let at = 0; at + 8 <= file.size;) {
    const v = new DataView(await file.slice(at, at + 16).arrayBuffer());
    let size = v.getUint32(0);
    if (size === 1) size = Number(v.getBigUint64(8));
    if (size === 0) size = file.size - at;
    if (size < 8) break;
    if (text(v, 4) === 'moov') return new DataView(await file.slice(at, at + size).arrayBuffer());
    at += size;
  }
  throw Error('الملف ليس MP4 أو MOV');
}

function codecName(type, box) {
  const hex = (n) => n.toString(16).padStart(2, '0');
  if (type === 'avcC') return 'avc1.' + hex(box[1]) + hex(box[2]) + hex(box[3]);
  let flags = 0;
  for (let i = 0; i < 32; i++) if (box[2 + (i >> 3)] & (128 >> (i & 7))) flags += 2 ** i;
  const limits = [...box.subarray(6, 12)];
  while (limits.length && !limits.at(-1)) limits.pop();
  return ['hvc1', ['', 'A', 'B', 'C'][box[1] >> 6] + (box[1] & 31), flags.toString(16),
    (box[1] & 32 ? 'H' : 'L') + box[12], ...limits.map((n) => n.toString(16))].join('.');
}

export async function open(file) {
  const v = await readMoov(file);
  const moov = children(v, 8, v.byteLength);
  for (const trak of moov.trak ?? []) {
    const t = children(v, trak.start, trak.end);
    const mdia = children(v, t.mdia[0].start, t.mdia[0].end);
    if (text(v, mdia.hdlr[0].start + 8) !== 'vide') continue;
    const long = v.getUint8(mdia.mdhd[0].start) === 1;
    const scale = v.getUint32(mdia.mdhd[0].start + (long ? 20 : 12));
    const minf = children(v, mdia.minf[0].start, mdia.minf[0].end);
    const s = children(v, minf.stbl[0].start, minf.stbl[0].end);
    const entry = s.stsd[0].start + 8;
    const parts = children(v, entry + 86, entry + v.getUint32(entry));
    const type = parts.avcC ? 'avcC' : parts.hvcC ? 'hvcC' : null;
    if (!type) throw Error('ترميز غير مدعوم في التجربة: ' + text(v, entry + 4));
    const description = new Uint8Array(v.buffer.slice(parts[type][0].start, parts[type][0].end));

    const sizes = [], at = s.stsz[0].start, fixed = v.getUint32(at + 4), count = v.getUint32(at + 8);
    if (!count) throw Error('ملف مجزأ غير مدعوم في التجربة');
    for (let i = 0; i < count; i++) sizes.push(fixed || v.getUint32(at + 12 + i * 4));
    const runs = (box, signed) => {
      const list = [];
      if (box) for (let i = 0, n = v.getUint32(box.start + 4); i < n; i++) {
        const value = signed ? v.getInt32(box.start + 12 + i * 8) : v.getUint32(box.start + 12 + i * 8);
        for (let k = v.getUint32(box.start + 8 + i * 8); k > 0 && list.length < count; k--) list.push(value);
      }
      return list;
    };
    const deltas = runs(s.stts[0]), shifts = runs(s.ctts?.[0], true);
    const wide = !s.stco, table = (s.stco ?? s.co64)[0].start;
    const chunks = Array.from({ length: v.getUint32(table + 4) }, (_, i) =>
      wide ? Number(v.getBigUint64(table + 8 + i * 8)) : v.getUint32(table + 8 + i * 4));
    const keys = s.stss && new Set(Array.from({ length: v.getUint32(s.stss[0].start + 4) }, (_, i) => v.getUint32(s.stss[0].start + 8 + i * 4) - 1));
    const samples = [], map = s.stsc[0].start, groups = v.getUint32(map + 4);
    let time = 0;
    for (let g = 0; g < groups; g++) {
      const last = g + 1 < groups ? v.getUint32(map + 8 + (g + 1) * 12) - 1 : chunks.length;
      for (let c = v.getUint32(map + 8 + g * 12) - 1; c < last; c++) {
        let offset = chunks[c];
        for (let k = v.getUint32(map + 12 + g * 12); k > 0 && samples.length < count; k--) {
          const i = samples.length;
          samples.push({ offset, size: sizes[i], key: !keys || keys.has(i), time: time + (shifts[i] ?? 0) });
          offset += sizes[i];
          time += deltas[i] ?? 0;
        }
      }
    }
    const first = samples.reduce((least, x) => Math.min(least, x.time), Infinity);
    for (const x of samples) x.time = (x.time - first) / scale;
    const matrix = t.tkhd[0].start + (v.getUint8(t.tkhd[0].start) === 1 ? 52 : 40);
    const turn = (Math.round(Math.atan2(v.getInt32(matrix + 4), v.getInt32(matrix)) / (Math.PI / 2)) + 4) % 4;
    return { file, samples, turn, duration: time / scale, width: v.getUint16(entry + 32), height: v.getUint16(entry + 34),
      config: { codec: codecName(type, description), description, codedWidth: v.getUint16(entry + 32), codedHeight: v.getUint16(entry + 34) } };
  }
  throw Error('لا يوجد مسار فيديو');
}

const waitFor = (codec) => new Promise((done) => {
  const timer = setTimeout(done, 25);
  codec.addEventListener('dequeue', () => { clearTimeout(timer); done(); }, { once: true });
});

async function encoderConfig(width, height, framerate) {
  for (const codec of ['avc1.64001f', 'avc1.4d001f', 'avc1.42001f']) {
    const config = { codec, width, height, framerate, bitrate: 2_200_000, latencyMode: 'quality', avc: { format: 'avc' } };
    if ((await VideoEncoder.isConfigSupported(config).catch(() => ({}))).supported) return config;
  }
  throw Error('الجهاز لا يدعم الحفظ بصيغة H.264');
}

// يطبّق الغطاء على كل إطار، ويعيد الإطارات المضغوطة مع زمن كل مرحلة.
export async function cover(clip, { blur = false, seconds = Infinity, fps = 30, onProgress = () => {} } = {}) {
  const started = performance.now();
  if (!(await VideoDecoder.isConfigSupported(clip.config)).supported) throw Error('الجهاز لا يقرأ هذا الترميز: ' + clip.config.codec);
  const sideways = clip.turn % 2 === 1;
  const w = sideways ? clip.height : clip.width, h = sideways ? clip.width : clip.height;
  const ratio = Math.min(1, 720 / Math.min(w, h), 1280 / Math.max(w, h));
  const width = Math.round(w * ratio / 2) * 2, height = Math.round(h * ratio / 2) * 2;
  const box = { x: Math.round(width * .15), y: Math.round(height * .42), w: Math.round(width * .5), h: Math.round(height * .14) };
  const total = Math.min(clip.duration, seconds), wanted = Math.round(total * fps);
  const canvas = new OffscreenCanvas(width, height), ctx = canvas.getContext('2d', { alpha: false });
  const small = new OffscreenCanvas(Math.max(2, box.w >> 5), Math.max(2, box.h >> 5)), tiny = small.getContext('2d', { alpha: false });
  const config = await encoderConfig(width, height, fps);

  const chunks = [], ready = [];
  let fail, output = null, wake = null, firstChunk = 0, decoded = 0;
  const failed = new Promise((_, reject) => { fail = reject; });
  failed.catch(() => {});
  const encoder = new VideoEncoder({ error: fail, output(chunk, meta) {
    firstChunk ||= performance.now() - started;
    if (meta?.decoderConfig) output = meta.decoderConfig;
    const data = new Uint8Array(chunk.byteLength);
    chunk.copyTo(data);
    chunks.push({ type: chunk.type, timestamp: chunk.timestamp, data });
  } });
  const decoder = new VideoDecoder({ error: fail, output(frame) { decoded++; ready.push(frame); wake?.(); } });
  let stop = false, current = null;

  function draw(frame) {
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate(clip.turn * Math.PI / 2);
    const dw = sideways ? height : width, dh = sideways ? width : height;
    ctx.drawImage(frame, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
    if (blur) {
      tiny.drawImage(canvas, box.x, box.y, box.w, box.h, 0, 0, small.width, small.height);
      ctx.drawImage(small, 0, 0, small.width, small.height, box.x, box.y, box.w, box.h);
    } else {
      ctx.fillStyle = '#000';
      ctx.fillRect(box.x, box.y, box.w, box.h);
    }
  }

  async function feed() {
    let bytes = null, from = 0;
    for (const x of clip.samples) {
      if (stop) return;
      if (x.time > total + 1) break;
      while (!stop && (decoder.decodeQueueSize > 6 || ready.length > 6)) await waitFor(decoder);
      if (!bytes || x.offset < from || x.offset + x.size > from + bytes.length) {
        from = x.offset;
        bytes = new Uint8Array(await clip.file.slice(from, from + Math.max(x.size, 2 ** 21)).arrayBuffer());
      }
      if (stop) return;
      decoder.decode(new EncodedVideoChunk({ type: x.key ? 'key' : 'delta', timestamp: Math.round(x.time * 1e6),
        data: bytes.subarray(x.offset - from, x.offset - from + x.size) }));
    }
    await decoder.flush();
  }

  async function save() {
    let count = 0, drawn = false, finished = false;
    feeding.then(() => { finished = true; wake?.(); }, () => {});
    const emit = async (until) => {
      while (!stop && current && count < wanted && count / fps < until) {
        if (!drawn) { draw(current); drawn = true; }
        while (!stop && encoder.encodeQueueSize > 6) await waitFor(encoder);
        if (stop) return;
        const frame = new VideoFrame(canvas, { timestamp: Math.round(count * 1e6 / fps), duration: Math.round(1e6 / fps) });
        encoder.encode(frame, { keyFrame: count % (fps * 2) === 0 });
        frame.close();
        if (++count % 10 === 0) onProgress(count / wanted);
      }
    };
    while (!stop) {
      if (!ready.length) {
        if (finished) break;
        await new Promise((done) => { wake = done; setTimeout(done, 50); });
        continue;
      }
      const frame = ready.shift();
      await emit(frame.timestamp / 1e6 - .5 / fps);
      current?.close();
      current = frame;
      drawn = false;
    }
    await emit(Infinity);
    await encoder.flush();
  }

  let feeding;
  try {
    decoder.configure(clip.config);
    encoder.configure(config);
    feeding = feed();
    feeding.catch(fail);
    await Promise.race([save(), failed]);
  } finally {
    stop = true;
    current?.close();
    ready.splice(0).forEach((frame) => frame.close());
    for (const codec of [decoder, encoder]) if (codec.state !== 'closed') codec.close();
  }
  return { ms: Math.round(performance.now() - started), firstMs: Math.round(firstChunk), width, height, box, wanted, decoded, chunks, output,
    codec: config.codec, bytes: chunks.reduce((sum, x) => sum + x.data.length, 0),
    ordered: chunks.every((x, i) => !i || x.timestamp > chunks[i - 1].timestamp) };
}

// يعيد قراءة الناتج ليتأكد من عدد الإطارات ومن أن المنطقة مغطاة فعلًا في كل إطار مفحوص.
export async function check(made, canvas, blur) {
  canvas.width = made.width;
  canvas.height = made.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  let frames = 0, worst = 0, looked = 0, fail;
  const failed = new Promise((_, reject) => { fail = reject; });
  failed.catch(() => {});
  const decoder = new VideoDecoder({ error: fail, output(frame) {
    if (frames++ % 30 === 15) {
      ctx.drawImage(frame, 0, 0, made.width, made.height);
      const { x, y, w, h } = made.box, pixels = ctx.getImageData(x + 8, y + 8, w - 16, h - 16).data;
      if (!blur) for (let i = 0; i < pixels.length; i += 4) worst = Math.max(worst, pixels[i], pixels[i + 1], pixels[i + 2]);
      looked++;
    }
    frame.close();
  } });
  try {
    decoder.configure(made.output);
    for (const x of made.chunks) {
      while (decoder.decodeQueueSize > 6) await Promise.race([waitFor(decoder), failed]);
      decoder.decode(new EncodedVideoChunk(x));
    }
    await Promise.race([decoder.flush(), failed]);
  } finally {
    if (decoder.state !== 'closed') decoder.close();
  }
  return { frames, looked, worst };
}
