import { analyzeVideo } from './analysis.mjs';

class WorkerUnavailable extends Error {}

function workerAnalysis(worker, recording, { start, end, mode, signal, onProgress }) {
  return new Promise((resolve, reject) => {
    const sampling = new AbortController();
    let finished = false;
    let activeSample;
    const fail = (error) => finish(reject, error);
    const abort = () => fail(signal.reason || new DOMException('أُلغيت العملية', 'AbortError'));
    const readyTimeout = setTimeout(() => fail(new WorkerUnavailable()), 12000);
    function finish(settle, value) {
      if (finished) return;
      finished = true;
      clearTimeout(readyTimeout);
      signal?.removeEventListener('abort', abort);
      sampling.abort();
      worker.terminate();
      const report = () => settle(value);
      if (activeSample) activeSample.then(report, report);
      else report();
    }
    if (signal?.aborted) {
      abort();
      return;
    }
    signal?.addEventListener('abort', abort, { once: true });
    worker.onerror = () => fail(new WorkerUnavailable());
    worker.onmessageerror = () => fail(new WorkerUnavailable());
    worker.onmessage = async ({ data }) => {
      if (finished) return;
      clearTimeout(readyTimeout);
      if (data.type === 'sample') {
        try {
          activeSample = recording.sample(data.time, sampling.signal);
          const frame = await activeSample;
          if (!finished) worker.postMessage({ type: 'frame', id: data.id, frame }, [frame.data.buffer]);
        } catch (error) {
          if (!finished) fail(error);
        } finally {
          activeSample = null;
        }
      } else if (data.type === 'progress') onProgress?.(data.value);
      else if (data.type === 'result') finish(resolve, data.result);
      else if (data.type === 'error') fail(new Error(data.message));
    };
    try {
      worker.postMessage({ type: 'start', options: { start, end, mode } });
    } catch {
      fail(new WorkerUnavailable());
    }
  });
}

export async function runAnalysis(recording, options) {
  let worker;
  if (typeof Worker === 'function') {
    try {
      worker = new Worker(new URL('./analysis-worker.mjs', import.meta.url), { type: 'module' });
    } catch {
      // Same engine with local progressive seeks if module workers are unavailable.
    }
  }
  if (worker) {
    try {
      return await workerAnalysis(worker, recording, options);
    } catch (error) {
      if (!(error instanceof WorkerUnavailable)) throw error;
    }
  }
  return analyzeVideo({
    ...options,
    sample: (time) => recording.sample(time, options.signal),
  });
}
