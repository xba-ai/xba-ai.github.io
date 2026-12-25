const MODES = {
  concise: { interval: 0.42, samples: 750, detail: 0.14, area: 0.004, settle: 0.34, maximum: 30 },
  balanced: { interval: 0.27, samples: 1150, detail: 0.085, area: 0.0027, settle: 0.24, maximum: 60 },
  detailed: { interval: 0.19, samples: 1550, detail: 0.06, area: 0.0018, settle: 0.17, maximum: 100 },
};

const MAX_SIDE = 120;
const FRAME_DESCRIPTORS_LIMIT = 38 * 1024 * 1024;

function abortIfRequested(signal) {
  if (signal?.aborted) {
    throw signal.reason ?? new DOMException('Analysis cancelled', 'AbortError');
  }
}

function describe(frame, maximumSide) {
  if (!frame?.data || frame.width < 1 || frame.height < 1 || frame.data.length < frame.width * frame.height * 4) {
    throw new TypeError('Expected one decoded RGBA frame');
  }

  const scale = Math.min(1, maximumSide / Math.max(frame.width, frame.height));
  const width = Math.max(1, Math.round(frame.width * scale));
  const height = Math.max(1, Math.round(frame.height * scale));
  const luminance = new Uint8Array(width * height);
  const color = new Uint8Array(width * height);
  let sharpness = 0;

  for (let y = 0; y < height; y++) {
    const sourceY = Math.min(frame.height - 1, Math.floor((y + 0.5) * frame.height / height));
    for (let x = 0; x < width; x++) {
      const sourceX = Math.min(frame.width - 1, Math.floor((x + 0.5) * frame.width / width));
      const source = (sourceY * frame.width + sourceX) * 4;
      const r = frame.data[source];
      const g = frame.data[source + 1];
      const b = frame.data[source + 2];
      const index = y * width + x;
      luminance[index] = (77 * r + 150 * g + 29 * b) >> 8;
      color[index] = ((Math.round((r - g + 255) / 34) & 15) << 4)
        | (Math.round((b - g + 255) / 34) & 15);

      sharpness += edge(luminance, index, x, y, width);
    }
  }

  return { time: frame.time, width, height, luminance, color, sharpness: sharpness / luminance.length };
}

function edge(luminance, index, x, y, width) {
  const horizontal = x ? Math.abs(luminance[index] - luminance[index - 1]) : 0;
  const vertical = y ? Math.abs(luminance[index] - luminance[index - width]) : 0;
  return Math.max(horizontal, vertical);
}

function difference(before, after, settings) {
  if (before.width !== after.width || before.height !== after.height) {
    return { meaningful: true, regional: false, score: 100, status: false, peripheral: false, area: 1, drift: 255 };
  }

  const { width, height } = after;
  const tileWidth = Math.max(5, Math.ceil(width / 9));
  const tileHeight = Math.max(5, Math.ceil(height / 11));
  const columns = Math.ceil(width / tileWidth);
  const rows = Math.ceil(height / tileHeight);
  const tileChanges = new Uint16Array(columns * rows);
  const tileEdges = new Uint16Array(columns * rows);
  let total = 0;
  let changed = 0;
  let low = 0;
  let interior = 0;
  let luminanceDrift = 0;
  let left = width;
  let right = 0;
  let top = height;
  let bottomEdge = 0;

  for (let y = 0; y < height; y++) {
    const offset = y * width;
    const tileRow = Math.floor(y / tileHeight) * columns;
    for (let x = 0; x < width; x++) {
      const index = offset + x;
      const beforeColor = before.color[index];
      const afterColor = after.color[index];
      // A one-bin jump in both channels can come from decoder rounding.
      // Keep that pair below the 16-point change floor.
      const chroma = (Math.abs((beforeColor >> 4) - (afterColor >> 4))
        + Math.abs((beforeColor & 15) - (afterColor & 15))) * 7;
      const light = Math.abs(before.luminance[index] - after.luminance[index]);
      const delta = Math.max(light, chroma);
      luminanceDrift += light;
      if (delta < 16) continue;
      const tile = tileRow + Math.floor(x / tileWidth);
      tileChanges[tile]++;
      const edgeChange = Math.abs(edge(before.luminance, index, x, y, width)
        - edge(after.luminance, index, x, y, width));
      if (edgeChange >= 18) tileEdges[tile]++;
      total += delta;
      changed++;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottomEdge = Math.max(bottomEdge, y);
      if (y / height > 0.28) low++;
      if (y / height > 0.10 && y / height < 0.91) interior++;
    }
  }

  let peak = 0;
  let edgePeak = 0;
  for (let i = 0; i < tileChanges.length; i++) {
    const column = i % columns;
    const row = Math.floor(i / columns);
    const tileArea = Math.min(tileWidth, width - column * tileWidth)
      * Math.min(tileHeight, height - row * tileHeight);
    peak = Math.max(peak, tileChanges[i] / tileArea);
    edgePeak = Math.max(edgePeak, tileEdges[i] / tileArea);
  }

  const pixels = width * height;
  const area = changed / pixels;
  const average = total / pixels;
  const status = area < 0.12 && low <= changed * 0.04;
  const peripheral = interior <= changed * 0.13 && area < 0.028;
  const bounds = changed ? (right - left + 1) * (bottomEdge - top + 1) / pixels : 0;
  const broad = area >= 0.20 || (bounds > 0.33 && (area >= 0.055 || average >= 3.6));
  const regional = changed >= Math.max(8, settings.area * pixels)
    && (peak >= settings.detail || edgePeak >= settings.detail * 0.6);
  const meaningful = (broad || regional) && !peripheral;
  const score = Math.min(100, average * 2.8 + area * 110 + peak * 13 + edgePeak * 7);

  return { meaningful, regional: !broad, score, status, peripheral, area, drift: luminanceDrift / pixels };
}

function verticalMovement(before, after) {
  const { width, height, luminance } = after;
  if (width !== before.width || height !== before.height || height < 35) return 0;

  const points = [];
  let error = 0;
  const margin = Math.floor(height * 0.19);
  for (let y = margin; y < height - margin; y += 2) {
    for (let x = 2; x < width - 2; x += 2) {
      const index = y * width + x;
      const delta = Math.abs(before.luminance[index] - luminance[index]);
      if (delta >= 23) {
        points.push(index);
        error += delta;
      }
    }
  }
  if (points.length < Math.max(24, width * height * 0.009)) return 0;

  let offset = 0;
  let minimum = error * 0.44;
  const maximum = Math.max(3, Math.min(24, margin - 1));
  for (let shift = -maximum; shift <= maximum; shift++) {
    if (!shift) continue;
    let shiftedError = 0;
    for (const index of points) {
      shiftedError += Math.abs(before.luminance[index - shift * width] - luminance[index]);
      if (shiftedError >= minimum) break;
    }
    if (shiftedError < minimum) {
      minimum = shiftedError;
      offset = shift;
    }
  }
  return offset;
}

function ranges(start, end, settings) {
  const span = end - start;
  const intervals = Math.max(1, Math.min(settings.samples, Math.ceil(span / settings.interval)));
  const last = Math.max(start, end - Math.min(0.002, span / 4));
  return Array.from({ length: intervals + 1 }, (_, index) => start + (last - start) * index / intervals);
}

function refinement(frames, settings) {
  const times = [];
  for (let i = 1; i < frames.length; i++) {
    const before = frames[i - 1];
    const after = frames[i];
    const span = after.time - before.time;
    if (span < 0.115) continue;

    const delta = difference(before, after, settings);
    if (delta.peripheral || (!delta.meaningful && (delta.area < settings.area * 0.55 || delta.score < 1.3))) continue;

    const divisions = Math.min(7, Math.max(2, Math.ceil(span / 0.093)));
    for (let part = 1; part < divisions; part++) {
      times.push({ time: before.time + span * part / divisions, priority: delta.meaningful ? 2 : 1 });
    }
  }

  const budget = Math.min(850, Math.max(110, Math.ceil(frames.length * 0.72)));
  if (times.length > budget) {
    times.sort((first, second) => second.priority - first.priority);
    const important = times.filter(entry => entry.priority === 2);
    const pool = important.length >= budget ? important : times;
    const preferred = important.length < budget ? new Set(important) : new Set();
    const others = pool.filter(entry => !preferred.has(entry));
    const available = budget - preferred.size;
    for (let i = 0; i < available; i++) {
      preferred.add(others[Math.floor(i * others.length / available)]);
    }
    return [...preferred].map(entry => entry.time).sort((first, second) => first - second);
  }

  return times.map(entry => entry.time);
}

function summarizeSegments(frames, settings) {
  const segments = [];
  let anchor = frames[0];
  let best = anchor;
  let transition = null;
  let shift = 0;
  let count = 1;
  let drift = 0;

  for (let i = 1; i < frames.length; i++) {
    const frame = frames[i];
    const delta = difference(anchor, frame, settings);
    if (delta.meaningful) {
      segments.push({ anchor, best, duration: frame.time - anchor.time, count, transition, shift, drift });
      transition = delta;
      shift = delta.area > 0.035 && !delta.status ? verticalMovement(frames[i - 1], frame) : 0;
      anchor = frame;
      best = frame;
      count = 1;
      drift = 0;
    } else {
      if (frame.sharpness > best.sharpness * 1.055 && frame.time - anchor.time < 0.65) best = frame;
      count++;
      drift = Math.max(drift, delta.drift);
    }
  }

  segments.push({
    anchor, best, count, transition, shift, drift,
    duration: frames.at(-1).time - anchor.time,
  });
  return segments;
}

function selection(segments, settings) {
  const steps = [];
  const excluded = [];
  let accepted = null;

  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i];
    const { best, transition, shift, count, duration } = segment;
    if (!transition) {
      steps.push({ time: best.time, reason: 'initial', score: 100 });
      accepted = best;
      continue;
    }

    const fromAccepted = difference(accepted, best, settings);
    const next = segments[i + 1];
    const previous = segments[i - 1];
    const beforePrevious = segments[i - 2];
    const status = transition.status && (!next || next.transition.status)
      && duration < (transition.area > 0.045 ? 1.05 : 0.78);
    const continuingScroll = shift && next?.shift && Math.sign(shift) === Math.sign(next.shift)
      && duration < settings.settle * 2.2;
    const recentlyScrolled = shift && previous?.shift && Math.sign(shift) === Math.sign(previous.shift)
      && previous.duration < settings.settle * 2.2;
    const returned = next && !difference(previous.best, next.best, settings).meaningful;
    let dismissedPopup = false;
    if (beforePrevious && previous.duration < 0.85
      && previous.transition.area < 0.14 && transition.area < 0.14) {
      const restored = difference(beforePrevious.best, best, settings);
      // A decoded cursor or codec speckles can widen the bounding rectangle
      // of a menu. Use the changed area and allow tiny differences in the
      // underlying screen when deciding if the popup merely closed.
      dismissedPopup = !restored.meaningful || (restored.area < 0.012 && restored.score < 7);
    }
    const steadyPixels = segment.drift < 1.25;
    const settled = duration >= settings.settle || (count >= 2 && steadyPixels
      && duration >= settings.settle * 0.65);
    const clearShort = !shift && duration >= settings.settle * 0.46
      && (fromAccepted.regional || returned
        || (count >= 2 && steadyPixels && best.sharpness >= previous.best.sharpness * 0.94));

    let reason;
    if (!fromAccepted.meaningful) reason = 'repeated';
    else if (status || continuingScroll || (recentlyScrolled && !settled)) reason = 'movement';
    else if (dismissedPopup) reason = 'nearby';
    else if (!settled && !clearShort && next) reason = 'nearby';

    if (reason) {
      excluded.push({ time: best.time, reason, score: fromAccepted.score });
      continue;
    }

    steps.push({
      time: best.time,
      reason: !settled ? 'short-change' : fromAccepted.regional ? 'local-change' : 'screen-change',
      score: fromAccepted.score,
    });
    accepted = best;
  }

  if (steps.length > settings.maximum) {
    const keep = new Set(steps.slice().sort((a, b) => b.score - a.score).slice(0, settings.maximum));
    for (const step of steps) {
      if (!keep.has(step)) excluded.push({ ...step, reason: 'limit' });
    }
    steps.splice(0, steps.length, ...steps.filter(step => keep.has(step)));
  }

  const prioritized = excluded.sort((a, b) => b.score - a.score)
    .slice(0, settings.maximum + 25)
    .sort((a, b) => a.time - b.time);
  return { steps, excluded: prioritized };
}

function openingFrames(frames, settings) {
  if (frames.length < 3) return frames;
  const [first, second, third] = frames;
  if (second.time - first.time > 0.20 || first.sharpness > 0.35 || second.sharpness < 1.5) return frames;
  const color = first.luminance[0];
  if (first.luminance.some(value => Math.abs(value - color) > 8)) return frames;
  // Some decoders briefly expose a flat opening buffer before the first
  // presented picture. Use the settled visible picture as the first step.
  const stable = difference(second, third, settings);
  if (third.time - second.time < 0.30 && stable.score < 7 && stable.area < 0.012) return frames.slice(1);
  return frames;
}

export async function analyzeVideo({ start, end, mode = 'balanced', sample, signal, onProgress = () => {} }) {
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start || typeof sample !== 'function') {
    throw new TypeError('Invalid analysis range or sample callback');
  }
  const settings = MODES[mode] ?? MODES.balanced;
  const frames = [];
  const original = ranges(start, end, settings);
  // Each descriptor stores two bytes per pixel. Keep long runs bounded even for
  // a square source, while retaining the full analysis scale for short clips.
  const possibleFrames = original.length
    + Math.min(850, Math.max(110, Math.ceil(original.length * 0.72)));
  const maximumSide = Math.min(MAX_SIDE, Math.floor(Math.sqrt(FRAME_DESCRIPTORS_LIMIT / (possibleFrames * 2))));
  let sampled = 0;

  async function capture(times, from, to) {
    for (let i = 0; i < times.length; i++) {
      abortIfRequested(signal);
      const frame = await sample(times[i]);
      abortIfRequested(signal);
      const described = describe(frame, maximumSide);
      described.time = Number.isFinite(described.time)
        ? Math.max(start, Math.min(end, described.time))
        : times[i];
      frames.push(described);
      sampled++;
      onProgress(from + (to - from) * (i + 1) / times.length);
      if (sampled % 32 === 0) await new Promise(resolve => setTimeout(resolve, 0));
    }
  }

  onProgress(0);
  await capture(original, 0, 0.63);
  await capture(refinement(frames, settings), 0.63, 0.95);
  abortIfRequested(signal);
  frames.sort((first, second) => first.time - second.time);
  const unique = frames.filter((frame, index) => index === 0 || frame.time - frames[index - 1].time > 0.012);
  const result = selection(summarizeSegments(openingFrames(unique, settings), settings), settings);
  onProgress(1);
  return { ...result, sampled };
}
