import { readClip, Unsupported, writeClip } from './mp4.mjs';

// Reads and writes video with the device's own video chip (WebCodecs), which is far faster on a phone
// than the FFmpeg build. Anything unusual throws, and the caller falls back to FFmpeg.
const queued = 6;
const patience = 15000;

export { Unsupported };
export const fastVideoAvailable = () => typeof VideoDecoder === 'function' && typeof VideoEncoder === 'function' &&
  typeof OffscreenCanvas === 'function';

// The slot a frame belongs to at a constant frame rate, the same rounding as FFmpeg's fps filter.
export const slotAt = (seconds, fps) => Math.floor(seconds * fps + .5 + 1e-6);

// Fits the picture inside 1280×720 or 720×1280 without enlarging it. Encoders need even sides.
export function fitted(width, height) {
  const [w, h] = width >= height ? [1280, 720] : [720, 1280];
  const scale = Math.min(1, w / width, h / height);
  return [width, height].map((side) => Math.max(2, Math.round(side * scale) & ~1));
}

function watch(alive, limit = patience) {
  let idle = 0;
  let problem = null;
  return {
    fail(issue) { problem ??= issue; },
    moved() { idle = 0; },
    check() {
      if (problem) throw problem;
      if (!alive()) throw new Error('cancelled');
      if (idle > limit) throw new Error('stalled');
    },
    // Time spent suspended in the background must not count, so one wait never adds more than 100 ms.
    async wait(target, kind = 'dequeue') {
      const from = performance.now();
      await new Promise((resolve) => {
        const timer = setTimeout(done, 25);
        function done() {
          clearTimeout(timer);
          target?.removeEventListener(kind, done);
          resolve();
        }
        target?.addEventListener(kind, done);
      });
      idle += Math.min(100, performance.now() - from);
      this.check();
    },
    async settle(promise) {
      let pending = true;
      promise.then(() => { pending = false; }, (issue) => { pending = false; this.fail(issue); });
      while (pending) await this.wait();
      this.check();
    }
  };
}

const close = (codec) => { if (codec && codec.state !== 'closed') codec.close(); };

// Calls use(frame, slot, fresh) for every output slot, repeating or skipping frames to keep the rate constant.
async function eachFrame(clip, { fps, slots, lead = 0, guard }, use) {
  const ready = [];
  let fed = false;
  let current = null;
  // Safari mixes up the order of frames whose timestamps are negative, as in a trimmed clip.
  const base = clip.samples.reduce((least, sample) => Math.min(least, sample.time), 0);
  const decoder = new VideoDecoder({ error: guard.fail, output(frame) { guard.moved(); ready.push(frame); } });

  async function feed() {
    let bytes = null;
    let from = 0;
    for (const sample of clip.samples) {
      while (decoder.decodeQueueSize > queued || ready.length > queued) await guard.wait(decoder);
      guard.check();
      if (!bytes || sample.offset < from || sample.offset + sample.size > from + bytes.length) {
        from = sample.offset;
        bytes = new Uint8Array(await clip.file.slice(from, from + Math.max(sample.size, 2 ** 21)).arrayBuffer());
        guard.check();
      }
      decoder.decode(new EncodedVideoChunk({
        type: sample.key ? 'key' : 'delta', timestamp: Math.round((sample.time - base) * 1e6),
        data: bytes.subarray(sample.offset - from, sample.offset - from + sample.size)
      }));
    }
    await decoder.flush();
  }

  let slot = 0;
  async function show(until) {
    for (let fresh = true; current && slot < Math.min(until, slots); slot++, fresh = false) await use(current, slot, fresh);
  }
  try {
    decoder.configure(clip.config);
    feed().then(() => { fed = true; }, guard.fail);
    for (;;) {
      guard.check();
      if (!ready.length) {
        if (fed) break;
        await guard.wait(decoder);
        continue;
      }
      const frame = ready.shift();
      const seconds = frame.timestamp / 1e6 + base;
      if (seconds < -1e-5 || seconds > clip.duration - 1e-5) { frame.close(); continue; }
      // The first frame also covers a lead, when the sound starts slightly before the picture.
      if (current) await show(slotAt(seconds + lead, fps));
      current?.close();
      current = frame;
    }
    if (!current) throw new Error('no frames');
    await show(slots);
  } finally {
    current?.close();
    for (const frame of ready) frame.close();
    close(decoder);
  }
}

async function openForDecoding(file) {
  if (!fastVideoAvailable()) throw new Unsupported('WebCodecs');
  const clip = await readClip(file);
  const { supported } = await VideoDecoder.isConfigSupported(clip.config).catch(() => ({}));
  if (!supported) throw new Unsupported(clip.config.codec);
  return clip;
}

async function encoderFor(width, height, fps, bitrate) {
  for (const codec of ['avc1.64001f', 'avc1.4d001f', 'avc1.42001f']) {
    const config = { codec, width, height, framerate: fps, bitrate, latencyMode: 'quality', avc: { format: 'avc' } };
    const { supported } = await VideoEncoder.isConfigSupported(config).catch(() => ({}));
    if (supported) return config;
  }
  throw new Unsupported('H.264 encoder');
}

// Safari shows decoded white as about 252 instead of 255, so every pass would grey the picture a little.
// One white frame sent through the chip tells how much light has to be added back on this device.
let lost = null;
async function lostLight(config, alive) {
  if (lost !== null) return lost;
  const guard = watch(alive, 1500);
  const canvas = new OffscreenCanvas(config.width, config.height);
  const context = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
  let white = 255;
  const decoder = new VideoDecoder({ error: guard.fail, output(frame) {
    context.drawImage(frame, 0, 0);
    frame.close();
    white = context.getImageData(config.width >> 1, config.height >> 1, 1, 1).data[1];
  } });
  const encoder = new VideoEncoder({ error: guard.fail, output(chunk, about) {
    if (about?.decoderConfig) decoder.configure(about.decoderConfig);
    const data = new Uint8Array(chunk.byteLength);
    chunk.copyTo(data);
    decoder.decode(new EncodedVideoChunk({ type: chunk.type, timestamp: chunk.timestamp, data }));
  } });
  try {
    context.fillStyle = '#fff';
    context.fillRect(0, 0, config.width, config.height);
    encoder.configure(config);
    const frame = new VideoFrame(canvas, { timestamp: 0 });
    encoder.encode(frame, { keyFrame: true });
    frame.close();
    await guard.settle(encoder.flush());
    await guard.settle(decoder.flush());
    // 253 and 254 are ordinary rounding, as in Chrome. A much darker value means the test itself failed.
    lost = white >= 240 && white <= 252 ? (255 - white) / white : 0;
  } catch {
    if (!alive()) throw new Error('cancelled');
    lost = 0;
  } finally {
    close(encoder);
    close(decoder);
  }
  return lost;
}

// Returns a silent MP4 at a constant frame rate. paint(context, slot) may draw over each frame.
export async function encodeClip(file, { fps, bitrate, lead = 0, paint, alive, onProgress }) {
  const clip = await openForDecoding(file);
  const sideways = clip.turn % 2 === 1;
  const { codedWidth, codedHeight } = clip.config;
  const [width, height] = sideways ? fitted(codedHeight, codedWidth) : fitted(codedWidth, codedHeight);
  const config = await encoderFor(width, height, fps, bitrate);
  const missing = await lostLight(config, alive);
  const slots = Math.max(1, slotAt(clip.duration + lead, fps));
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d', { alpha: false });
  context.imageSmoothingQuality = 'high';

  const guard = watch(alive);
  const frames = [];
  let latest = -1;
  let description = null;
  const encoder = new VideoEncoder({ error: guard.fail, output(chunk, about) {
    guard.moved();
    description ??= about?.decoderConfig?.description;
    // The file is written with evenly spaced frames, so they have to arrive in display order.
    if (chunk.timestamp <= latest) guard.fail(new Unsupported('frame order'));
    latest = chunk.timestamp;
    const data = new Uint8Array(chunk.byteLength);
    chunk.copyTo(data);
    frames.push({ data, key: chunk.type === 'key' });
  } });
  try {
    encoder.configure(config);
    await eachFrame(clip, { fps, slots, lead, guard }, async (frame, slot, fresh) => {
      while (encoder.encodeQueueSize > queued) await guard.wait(encoder);
      if (fresh || paint) {
        context.setTransform(1, 0, 0, 1, width / 2, height / 2);
        context.rotate(clip.turn * Math.PI / 2);
        const [w, h] = sideways ? [height, width] : [width, height];
        context.drawImage(frame, -w / 2, -h / 2, w, h);
        context.setTransform(1, 0, 0, 1, 0, 0);
        if (missing) {
          // Safari ignores blending when it draws a video frame, so the canvas is added to itself.
          context.globalCompositeOperation = 'lighter';
          context.globalAlpha = missing;
          context.drawImage(canvas, 0, 0);
          context.globalCompositeOperation = 'source-over';
          context.globalAlpha = 1;
        }
        paint?.(context, slot);
      }
      const painted = new VideoFrame(canvas, { timestamp: Math.round(slot * 1e6 / fps), duration: Math.round(1e6 / fps) });
      encoder.encode(painted, { keyFrame: slot % (fps * 2) === 0 });
      painted.close();
      if (slot % 10 === 9) onProgress?.((slot + 1) / slots);
    });
    await guard.settle(encoder.flush());
  } finally {
    close(encoder);
  }
  if (frames.length !== slots || !description) throw new Error('missing frames');
  const bytes = ArrayBuffer.isView(description) ?
    new Uint8Array(description.buffer, description.byteOffset, description.byteLength) : new Uint8Array(description);
  return writeClip(frames, { width, height, fps, description: bytes });
}

// Weights of FFmpeg's default bicubic scaler, so tracking sees the same picture as before.
export function scaleWeights(from, to) {
  const ratio = from / to;
  const spread = Math.max(1, ratio);
  const rows = [];
  for (let i = 0; i < to; i++) {
    const centre = (i + .5) * ratio - .5;
    const first = Math.ceil(centre - 2 * spread);
    const weights = [];
    let sum = 0;
    for (let k = first; k <= centre + 2 * spread; k++) {
      const x = Math.abs(k - centre) / spread;
      const weight = x < 1 ? 1.4 * x ** 3 - 2.4 * x ** 2 + 1 : x < 2 ? -.6 * x ** 3 + 3 * x ** 2 - 4.8 * x + 2.4 : 0;
      weights.push([Math.max(0, Math.min(from - 1, k)), weight]);
      sum += weight;
    }
    rows.push(weights.map(([k, weight]) => [k, weight / sum]));
  }
  return rows;
}

function flatten(rows) {
  const starts = new Uint32Array(rows.length + 1);
  rows.forEach((row, i) => { starts[i + 1] = starts[i] + row.length; });
  const flat = rows.flat();
  return { starts, places: Uint32Array.from(flat, ([k]) => k), weights: Float32Array.from(flat, ([, weight]) => weight) };
}

// Returns small grey pictures of the clip, one after the other, for the tracker.
export async function greyFrames(file, { width, height, fps, frameCount, alive, onProgress }) {
  const clip = await openForDecoding(file);
  if (clip.turn) throw new Unsupported('rotation');
  const guard = watch(alive);
  const slots = Math.min(frameCount, Math.max(1, slotAt(clip.duration, fps)));
  const result = new Uint8Array(width * height * slots);
  let plane = null;
  let across, down, rows, sizeKey;
  await eachFrame(clip, { fps, slots, guard }, async (frame, slot, fresh) => {
    const at = slot * width * height;
    if (slot % 10 === 9) onProgress?.((slot + 1) / slots);
    if (!fresh) return void result.copyWithin(at, at - width * height, at);
    if (!/^(I420|NV12)/.test(frame.format ?? '')) throw new Unsupported('pixel format ' + frame.format);
    const { width: w, height: h } = frame.visibleRect;
    const size = frame.allocationSize();
    if (plane?.length !== size) plane = new Uint8Array(size);
    const [{ offset, stride }] = await frame.copyTo(plane);
    guard.check();
    if (sizeKey !== w + 'x' + h) {
      sizeKey = w + 'x' + h;
      across = flatten(scaleWeights(w, width));
      down = flatten(scaleWeights(h, height));
      rows = new Float32Array(width * h);
    }
    const full = frame.colorSpace?.fullRange ? 1 : 255 / 219, black = full === 1 ? 0 : 16;
    for (let y = 0; y < h; y++) {
      const line = offset + y * stride;
      for (let x = 0; x < width; x++) {
        let sum = 0;
        for (let i = across.starts[x]; i < across.starts[x + 1]; i++) sum += plane[line + across.places[i]] * across.weights[i];
        rows[y * width + x] = sum;
      }
    }
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let sum = 0;
        for (let i = down.starts[y]; i < down.starts[y + 1]; i++) sum += rows[down.places[i] * width + x] * down.weights[i];
        result[at + y * width + x] = Math.max(0, Math.min(255, Math.round((sum - black) * full)));
      }
    }
  });
  return result;
}
