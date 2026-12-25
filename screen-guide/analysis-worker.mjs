import { analyzeVideo } from './analysis.mjs';

let waiting;
let serial = 0;

function sample(time) {
  return new Promise((resolve) => {
    waiting = { id: ++serial, resolve };
    postMessage({ type: 'sample', id: serial, time });
  });
}

self.onmessage = async ({ data }) => {
  if (data.type === 'frame') {
    if (waiting?.id !== data.id) return;
    const current = waiting;
    waiting = null;
    current.resolve(data.frame);
    return;
  }
  if (data.type !== 'start') return;
  try {
    const result = await analyzeVideo({
      ...data.options, sample,
      onProgress: (value) => postMessage({ type: 'progress', value }),
    });
    postMessage({ type: 'result', result });
  } catch (error) {
    postMessage({ type: 'error', message: error.message });
  }
};
