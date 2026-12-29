import { exportFps, isMaskActive, maskRectAt } from './tracking.mjs';
import { blurRadius } from './filters.mjs';

// One direction of FFmpeg's box blur, mirrored at the edges. Running sums keep the cost independent of the radius.
function blurLine(from, to, start, step, length, radius) {
  const size = radius * 2 + 1;
  const at = (i) => from[start + i * step];
  let sum = at(radius);
  for (let i = 0; i < radius; i++) sum += at(i) * 2;
  for (let i = 0; i < length; i++) {
    const next = radius + i < length ? radius + i : 2 * length - radius - i - 1;
    sum += at(next) - at(i <= radius ? radius - i : i - radius - 1);
    to[start + i * step] = sum / size;
  }
}

export function boxBlur(pixels, width, height, radius) {
  let from = Float32Array.from(pixels);
  let to = new Float32Array(from.length);
  for (const vertical of [false, true]) {
    for (let pass = 0; pass < 2; pass++) {
      for (let channel = 0; channel < 3; channel++) {
        if (vertical) for (let x = 0; x < width; x++) blurLine(from, to, x * 4 + channel, width * 4, height, radius);
        else for (let y = 0; y < height; y++) blurLine(from, to, y * width * 4 + channel, 4, width, radius);
      }
      [from, to] = [to, from];
    }
  }
  for (let i = 0; i < pixels.length; i += 4) {
    for (let channel = 0; channel < 3; channel++) pixels[i + channel] = from[i + channel];
  }
  return pixels;
}

// Draws the masks of one output frame in the same order as the FFmpeg filters:
// black areas first, then blurs, then the black areas again so no blur can reveal or thin them.
export function maskPainter(boxes) {
  const solids = boxes.filter((box) => box.mode === 'solid');
  const blurs = boxes.filter((box) => box.mode === 'blur');
  // Pixels are read from a side canvas. Reading them from the picture itself makes browsers move it off the
  // graphics chip, and the clip is then saved with a different colour range.
  const side = blurs.length ? new OffscreenCanvas(2, 2) : null;
  const sketch = side?.getContext('2d', { alpha: false, willReadFrequently: true });
  return (context, slot) => {
    const seconds = slot / exportFps;
    const { width, height } = context.canvas;
    // Rounded outwards, so a fractional edge is always covered.
    const area = (box) => {
      const rect = maskRectAt(box, seconds);
      const x = Math.max(0, Math.floor(rect.x)), y = Math.max(0, Math.floor(rect.y));
      return { x, y, w: Math.min(width, Math.ceil(rect.x + rect.w)) - x, h: Math.min(height, Math.ceil(rect.y + rect.h)) - y };
    };
    const cover = () => {
      context.fillStyle = '#000';
      for (const box of solids) {
        if (!isMaskActive(box, seconds)) continue;
        const { x, y, w, h } = area(box);
        context.fillRect(x, y, w, h);
      }
    };
    if (blurs.length) cover();
    for (const box of blurs) {
      if (!isMaskActive(box, seconds)) continue;
      const { x, y, w, h } = area(box);
      if (side.width !== w || side.height !== h) { side.width = w; side.height = h; }
      sketch.drawImage(context.canvas, x, y, w, h, 0, 0, w, h);
      const image = sketch.getImageData(0, 0, w, h);
      boxBlur(image.data, w, h, Math.min(Math.floor(Math.min(w, h) / 2), blurRadius({ ...box, w, h })));
      sketch.putImageData(image, 0, 0);
      context.drawImage(side, x, y);
    }
    cover();
  };
}
