import { trackRegion } from './tracking.mjs';

let frames;

self.addEventListener('message', ({ data }) => {
  try {
    if (data.frames) frames = data.frames;
    self.postMessage({ result: trackRegion(frames, data.box, data.seconds, data.forwardOnly) });
  } catch (error) {
    self.postMessage({ failure: error.message });
  }
});
