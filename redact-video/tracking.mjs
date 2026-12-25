export const trackingFps = 12;
export const exportFps = 30;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function trackingFrameSize(videoWidth, videoHeight, duration) {
  const maxBytes = 44 * 1024 * 1024;
  const longestSide = Math.max(videoWidth, videoHeight);
  const scaleAt = (fps) => Math.min(1, 240 / longestSide,
    Math.sqrt(maxBytes / ((Math.ceil(duration * fps) + 2) * videoWidth * videoHeight)));
  // Match every export frame when the tracking image can retain enough detail.
  const fps = scaleAt(exportFps) * longestSide >= Math.min(160, longestSide) ? exportFps : trackingFps;
  const scale = scaleAt(fps);
  return {
    width: Math.max(1, Math.floor(videoWidth * scale)),
    height: Math.max(1, Math.floor(videoHeight * scale)),
    frameCount: Math.ceil(duration * fps) + 2,
    fps
  };
}

function correctionAt(box, seconds) {
  return box.corrections?.findLast((item) => seconds + 1e-7 >= item.time);
}

export function positionAt(box, seconds) {
  if (!box.path) return box;
  const correction = correctionAt(box, seconds);
  const path = correction?.path || box.path;
  const index = clamp(seconds * (box.fps || trackingFps), correction?.anchor || 0, path.length - 1);
  const first = path[Math.floor(index)];
  const second = path[Math.ceil(index)];
  const fraction = index - Math.floor(index);
  return {
    x: Math.round(first.x + (second.x - first.x) * fraction),
    y: Math.round(first.y + (second.y - first.y) * fraction)
  };
}

export function maskRectAt(box, seconds) {
  const position = positionAt(box, seconds);
  if (!box.mask) return { x: position.x, y: position.y, w: box.w, h: box.h };
  const { w, h, frameWidth, frameHeight } = box.mask;
  return {
    x: clamp(position.x - Math.ceil((w - box.w) / 2), 0, frameWidth - w),
    y: clamp(position.y - Math.ceil((h - box.h) / 2), 0, frameHeight - h),
    w, h
  };
}

export function firstUncertainRange(box, duration = Infinity) {
  const segments = [{ time: 0, lost: box.lost || [] }, ...(box.corrections || [])];
  const covered = box.covered || [];
  const fps = box.fps || trackingFps;
  for (let i = 0; i < segments.length; i++) {
    const { lost } = segments[i];
    const time = Math.max(segments[i].time, box.interval?.from ?? 0);
    const end = Math.min(duration, box.interval?.to ?? Infinity, segments[i + 1]?.time ?? Infinity);
    const unresolved = (sample) => {
      const seconds = sample / fps;
      return seconds >= time && seconds < end &&
        !covered.some(({ from, to }) => seconds >= from && seconds < to);
    };
    const index = lost.findIndex(unresolved);
    if (index < 0) continue;
    const first = lost[index];
    let last = index;
    while (lost[last + 1] === lost[last] + 1 && unresolved(lost[last + 1])) last++;
    return {
      first: first / fps,
      from: Math.max(time, first / fps - .25),
      to: Math.min(end, lost[last] / fps + 1 / 6)
    };
  }
  return null;
}

export function firstUncertainTime(box, duration) {
  return firstUncertainRange(box, duration)?.first ?? null;
}

export function isMaskActive(box, seconds) {
  return !box.interval || (seconds >= box.interval.from && seconds < box.interval.to);
}

function sampleOffsets(width, height, stride) {
  const offsets = [];
  for (let row = 0; row < 11; row++) {
    for (let col = 0; col < 11; col++) {
      offsets.push(Math.floor((row + .5) * height / 11) * stride + Math.floor((col + .5) * width / 11));
    }
  }
  return [...new Set(offsets)];
}

function template(bytes, start, offsets) {
  const values = offsets.map((offset) => bytes[start + offset]);
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const centered = values.map((value) => value - mean);
  return { centered, power: centered.reduce((sum, value) => sum + value * value, 0) };
}

function correlation(bytes, start, offsets, reference) {
  let sum = 0, squares = 0, dot = 0;
  for (let i = 0; i < offsets.length; i++) {
    const value = bytes[start + offsets[i]];
    sum += value;
    squares += value * value;
    dot += value * reference.centered[i];
  }
  const power = squares - sum * sum / offsets.length;
  if (power < reference.power * .55) return -1;
  return dot / Math.sqrt(power * reference.power);
}

function findMatch(bytes, frame, area, prediction, offsets, reference) {
  const lowerX = Math.max(0, prediction.x - area.search);
  const upperX = Math.min(area.maxX, prediction.x + area.search);
  const lowerY = Math.max(0, prediction.y - area.search);
  const upperY = Math.min(area.maxY, prediction.y + area.search);
  let best = { x: prediction.x, y: prediction.y, score: -1, rank: -Infinity };
  function tryAt(x, y) {
    const score = correlation(bytes, frame + y * area.stride + x, offsets, reference);
    const rank = score - .002 * (Math.abs(x - prediction.x) + Math.abs(y - prediction.y));
    if (rank > best.rank) best = { x, y, score, rank };
  }

  tryAt(prediction.x, prediction.y);
  for (let y = lowerY; y <= upperY; y += 2) {
    for (let x = lowerX; x <= upperX; x += 2) tryAt(x, y);
  }
  const coarse = best;
  for (let y = Math.max(lowerY, coarse.y - 2); y <= Math.min(upperY, coarse.y + 2); y++) {
    for (let x = Math.max(lowerX, coarse.x - 2); x <= Math.min(upperX, coarse.x + 2); x++) tryAt(x, y);
  }
  return best;
}

function sceneChanged(bytes, first, second, frameSize) {
  const stride = Math.max(1, Math.floor(frameSize / 500));
  let changed = 0;
  let difference = 0;
  let count = 0;
  for (let i = 0; i < frameSize; i += stride) {
    const delta = Math.abs(bytes[first + i] - bytes[second + i]);
    if (delta > 32) changed++;
    difference += delta;
    count++;
  }
  return changed / count > .38 && difference / count > 30;
}

export function trackRegion({ pixels, width, height, videoWidth, videoHeight, fps = trackingFps }, box, seconds, forwardOnly = false) {
  const frameSize = width * height;
  const count = Math.floor(pixels.length / frameSize);
  if (!count) throw new Error('تعذّرت قراءة لقطات المقطع للتتبّع.');
  const sx = videoWidth / width;
  const sy = videoHeight / height;
  const regionWidth = Math.min(width, Math.max(1, Math.round(box.w / sx)));
  const regionHeight = Math.min(height, Math.max(1, Math.round(box.h / sy)));
  const area = {
    stride: width, maxX: width - regionWidth, maxY: height - regionHeight,
    search: clamp(Math.round(Math.max(regionWidth, regionHeight) * .66), 10, 30)
  };
  const anchor = clamp(Math.round((seconds || 0) * fps), 0, count - 1);
  const start = {
    x: clamp(Math.round(box.x / sx), 0, area.maxX),
    y: clamp(Math.round(box.y / sy), 0, area.maxY)
  };
  const offsets = sampleOffsets(regionWidth, regionHeight, width);
  const reference = template(pixels, anchor * frameSize + start.y * width + start.x, offsets);
  if (offsets.length < 18 || reference.power < offsets.length * 36) {
    throw new Error('التفاصيل داخل المنطقة غير واضحة للتتبّع. حدّد مساحة أوضح أو استخدم منطقة ثابتة.');
  }

  const scales = new Map();
  function matchScale(frame, prediction, level, search) {
    const scale = 1.08 ** level;
    const w = Math.round(regionWidth * scale);
    const h = Math.round(regionHeight * scale);
    if (w > width || h > height || w < 11 || h < 11) return null;
    if (!scales.has(level)) scales.set(level, sampleOffsets(w, h, width));
    const dx = Math.round((w - regionWidth) / 2);
    const dy = Math.round((h - regionHeight) / 2);
    const bounds = { stride: width, maxX: width - w, maxY: height - h, search };
    const center = {
      x: clamp(prediction.x - dx, 0, bounds.maxX),
      y: clamp(prediction.y - dy, 0, bounds.maxY)
    };
    const hit = findMatch(pixels, frame, bounds, center, scales.get(level), reference);
    return { ...hit, x: hit.x + dx, y: hit.y + dy, level };
  }

  let largest = 1;
  const path = new Array(count);
  path[anchor] = { x: box.x, y: box.y };
  const lost = [];
  for (const direction of forwardOnly ? [1] : [-1, 1]) {
    let last = { ...start, level: 0 };
    let velocity = { x: 0, y: 0 };
    let crossedCut = false;
    for (let index = anchor + direction; index >= 0 && index < count; index += direction) {
      const frame = index * frameSize;
      crossedCut ||= sceneChanged(pixels, frame, (index - direction) * frameSize, frameSize);
      const prediction = {
        x: clamp(last.x + velocity.x, 0, area.maxX),
        y: clamp(last.y + velocity.y, 0, area.maxY)
      };
      let found = null;
      if (!crossedCut) {
        found = last.level === 0
          ? { ...findMatch(pixels, frame, area, prediction, offsets, reference), level: 0 }
          : matchScale(frame, prediction, last.level, area.search);
        if (found.score < .985 && regionWidth >= 11 && regionHeight >= 11) {
          for (const delta of [-1, 1, -2, 2]) {
            const level = last.level + delta;
            if (level < -8 || level > 10) continue;
            const candidate = matchScale(frame, prediction, level, Math.min(8, area.search));
            if (candidate && candidate.rank > found.rank + .012) found = candidate;
          }
        }
      }
      if (found?.score >= .82) {
        velocity = { x: clamp(found.x - last.x, -12, 12), y: clamp(found.y - last.y, -12, 12) };
        last = found;
        largest = Math.max(largest, 1.08 ** found.level);
      } else {
        lost.push(index);
        velocity = { x: 0, y: 0 };
      }
      path[index] = {
        x: clamp(Math.round(box.x + (last.x - start.x) * sx), 0, videoWidth - box.w),
        y: clamp(Math.round(box.y + (last.y - start.y) * sy), 0, videoHeight - box.h)
      };
    }
  }
  // Keep the appearance template tight. The visible mask includes room for
  // motion blur, small changes in scale and tracking-image quantization.
  let padX = Math.ceil(Math.max(box.w / 4, 2 * sx));
  let padY = Math.ceil(Math.max(box.h / 4, 2 * sy));
  // A low-rate sample pair may straddle an abrupt cut. Linear interpolation
  // alone can expose either endpoint on intervening 30 fps output frames.
  if (fps < exportFps) {
    const lostSet = new Set(lost);
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i];
      if (!a || !b || lostSet.has(i - 1) || lostSet.has(i)) continue;
      padX = Math.max(padX, Math.abs(a.x - b.x));
      padY = Math.max(padY, Math.abs(a.y - b.y));
    }
  }
  const mask = {
    w: Math.min(videoWidth, Math.ceil(box.w * largest) + 2 * padX),
    h: Math.min(videoHeight, Math.ceil(box.h * largest) + 2 * padY),
    frameWidth: videoWidth,
    frameHeight: videoHeight
  };
  return { path, anchor, fps, mask, lost: lost.sort((a, b) => a - b), uncertain: lost.length };
}
