export const VIDEO_LIMITS = Object.freeze({ bytes: 150 * 1024 * 1024, seconds: 600 });

function mediaError(video) {
  const code = video.error?.code;
  if (code === 3) return new Error('تعذّرت قراءة إطارات الفيديو. قد يكون الملف تالفًا أو ترميزه غير مدعوم.');
  return new Error('تعذّر على هذا المتصفح فتح الفيديو. إذا كان التسجيل MOV أو HEVC، جرّب نسخة MP4 بترميز H.264 أو WebM.');
}

async function knownContainer(file) {
  // The header is diagnostic only. A recognized container still has to decode.
  const header = new Uint8Array(await file.slice(0, 32).arrayBuffer());
  if (header.length < 8) return false;
  if (header[0] === 0x1a && header[1] === 0x45 && header[2] === 0xdf && header[3] === 0xa3) return true;
  const box = String.fromCharCode(...header.subarray(4, 8));
  return ['ftyp', 'wide', 'free', 'moov', 'mdat', 'skip', 'pnot', 'uuid', 'styp', 'sidx'].includes(box);
}

function abortReason(signal) {
  return signal?.reason || new DOMException('أُلغيت العملية', 'AbortError');
}

function waitForMedia(video, events, predicate, signal, message, start) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortReason(signal));
      return;
    }
    const check = () => {
      if (video.error) fail(mediaError(video));
      else if (predicate()) {
        clean();
        resolve();
      }
    };
    const onError = () => fail(mediaError(video));
    const onAbort = () => fail(abortReason(signal));
    const timeout = setTimeout(() => fail(new Error(message)), 15000);
    function clean() {
      clearTimeout(timeout);
      for (const name of events) video.removeEventListener(name, check);
      video.removeEventListener('error', onError);
      signal?.removeEventListener('abort', onAbort);
    }
    function fail(error) {
      clean();
      reject(error);
    }
    for (const name of events) video.addEventListener(name, check);
    video.addEventListener('error', onError);
    signal?.addEventListener('abort', onAbort, { once: true });
    try {
      start?.();
      check();
    } catch (error) {
      fail(error);
    }
  });
}

function getDuration(video, signal) {
  if (Number.isFinite(video.duration) && video.duration > 0) return Promise.resolve();
  // Some browser-recorded WebM files omit an explicit duration.
  return waitForMedia(video, ['durationchange', 'seeked', 'timeupdate'],
    () => Number.isFinite(video.duration) && video.duration > 0, signal,
    'مدة الفيديو غير معروفة. جرّب حفظ التسجيل من جديد ثم افتحه.',
    () => { video.currentTime = 1e10; });
}

// Safari on iPhone stops at the metadata of an MP4 until it plays, so a seek
// never finishes. A short silent play makes it read frames.
export async function startDecoding(video) {
  if (video.readyState >= 2) return;
  let timer;
  try {
    await Promise.race([video.play(), new Promise((resolve) => { timer = setTimeout(resolve, 3000); })]);
  } catch {
    // Low Power Mode can refuse to play. The seek that follows reports the failure.
  } finally {
    clearTimeout(timer);
    video.pause();
  }
}

function seek(video, time, signal) {
  const target = Math.max(0, Math.min(time, Math.max(0, video.duration - 0.001)));
  return waitForMedia(video, ['seeked', 'loadeddata', 'canplay', 'timeupdate'],
    () => !video.seeking && video.readyState >= 2 && Math.abs(video.currentTime - target) < 0.06,
    signal, 'تعذّر الوصول إلى هذه اللقطة. جرّب وقتًا قريبًا أو افتح نسخة بترميز مختلف.',
    () => {
      if (Math.abs(video.currentTime - target) > 0.0001 || video.seeking) video.currentTime = target;
    });
}

async function seekFrame(video, time, signal, precise) {
  if (!precise || typeof video.requestVideoFrameCallback !== 'function'
    || typeof video.cancelVideoFrameCallback !== 'function'
    || Math.abs(video.currentTime - time) < 0.001) {
    await seek(video, time, signal);
    return video.currentTime;
  }
  let observe;
  const presentation = new Promise((resolve) => { observe = resolve; });
  const frameId = video.requestVideoFrameCallback((_, info) => observe(info.mediaTime));
  let timeout;
  try {
    await seek(video, time, signal);
    // Some engines never present callbacks for a paused, hidden decoding element.
    const presented = await Promise.race([presentation, new Promise((resolve) => {
      timeout = setTimeout(resolve, 26);
    })]);
    if (signal?.aborted) throw abortReason(signal);
    return Number.isFinite(presented) && Math.abs(presented - video.currentTime) <= 0.16
      ? presented : video.currentTime;
  } finally {
    clearTimeout(timeout);
    video.cancelVideoFrameCallback(frameId);
  }
}

function makeCanvas(readOften) {
  let canvas;
  let context;
  if (typeof OffscreenCanvas === 'function') {
    try {
      canvas = new OffscreenCanvas(1, 1);
      context = canvas.getContext('2d', { alpha: false, willReadFrequently: readOften });
    } catch {
      // Use an ordinary detached canvas on browsers with partial support.
    }
  }
  if (!context) {
    canvas = document.createElement('canvas');
    context = canvas.getContext('2d', { alpha: false, willReadFrequently: readOften });
  }
  if (!context) throw new Error('تعذّر تجهيز مساحة الرسم في هذا المتصفح.');
  return { canvas, context };
}

function drawFrame(video, buffer, longEdge) {
  const scale = Math.min(1, longEdge / Math.max(video.videoWidth, video.videoHeight));
  const width = Math.max(1, Math.round(video.videoWidth * scale));
  const height = Math.max(1, Math.round(video.videoHeight * scale));
  if (buffer.canvas.width !== width) buffer.canvas.width = width;
  if (buffer.canvas.height !== height) buffer.canvas.height = height;
  buffer.context.drawImage(video, 0, 0, width, height);
  return { width, height };
}

function encodeFrame(canvas) {
  if (typeof canvas.convertToBlob === 'function') return canvas.convertToBlob({ type: 'image/png' });
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('تعذّر تجهيز صورة اللقطة.'));
    }, 'image/png');
  });
}

export async function openRecording(file, signal) {
  if (!file?.size) throw new Error('هذا الملف فارغ. اختر تسجيل شاشة من جهازك.');
  if (!/\.(mp4|mov|webm)$/i.test(file.name || '') && !/^video\/(mp4|quicktime|webm)$/i.test(file.type || '')) {
    throw new Error('اختر تسجيلًا بامتداد MP4 أو MOV أو WebM.');
  }
  if (file.size > VIDEO_LIMITS.bytes) throw new Error('حجم الفيديو أكبر من 150 ميغابايت.');
  if (signal?.aborted) throw abortReason(signal);

  const video = document.createElement('video');
  const url = URL.createObjectURL(file);
  video.preload = 'auto';
  video.playsInline = true;
  video.muted = true;
  let disposed = false;
  let sampleBuffer;
  let captureBuffer;
  const lifetime = new AbortController();
  function dispose() {
    if (disposed) return;
    disposed = true;
    lifetime.abort();
    video.pause();
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
    if (sampleBuffer) sampleBuffer.canvas.width = sampleBuffer.canvas.height = 1;
    if (captureBuffer) captureBuffer.canvas.width = captureBuffer.canvas.height = 1;
  }

  try {
    await waitForMedia(video, ['loadedmetadata'], () => video.readyState >= 1, signal,
      'تعذّرت قراءة ملف الفيديو. جرّب تسجيلًا آخر.', () => { video.src = url; });
    if (!video.videoWidth || !video.videoHeight) throw new Error('لا يحتوي الملف على مسار فيديو يمكن عرضه.');
    await getDuration(video, signal);
    if (video.duration > VIDEO_LIMITS.seconds) throw new Error('مدة الفيديو أكبر من 10 دقائق.');
    await startDecoding(video);
    // WebKit can report loadeddata while the paused canvas still sees the
    // decoder's startup image. A real seek primes it before sampling time zero.
    if (video.duration >= 0.1) await seek(video, 0.05, signal);
    await seek(video, 0, signal);
    sampleBuffer = makeCanvas(true);
    drawFrame(video, sampleBuffer, 120);
    sampleBuffer.context.getImageData(0, 0, 1, 1);
  } catch (error) {
    const unreadableSource = video.error?.code === 4;
    dispose();
    if (unreadableSource && !signal?.aborted && !(await knownContainer(file))) {
      throw new Error('بداية ملف الفيديو غير قابلة للقراءة. تأكد أن الملف اكتمل تنزيله وأن صيغته تطابق الامتداد.');
    }
    throw error;
  }

  let busy = false;
  async function withFrame(time, requestSignal, read, precise = false) {
    if (disposed || requestSignal?.aborted) throw abortReason(requestSignal);
    if (!Number.isFinite(time)) throw new Error('وقت اللقطة غير صالح.');
    if (busy) throw new Error('انتظر إلى أن تجهز اللقطة الحالية.');
    busy = true;
    const controller = new AbortController();
    const cancel = (event) => controller.abort(event.target.reason);
    requestSignal?.addEventListener('abort', cancel, { once: true });
    lifetime.signal.addEventListener('abort', cancel, { once: true });
    try {
      const frameTime = await seekFrame(video, time, controller.signal, precise);
      const result = await read(frameTime);
      if (controller.signal.aborted) throw abortReason(controller.signal);
      return result;
    } finally {
      busy = false;
      requestSignal?.removeEventListener('abort', cancel);
      lifetime.signal.removeEventListener('abort', cancel);
    }
  }

  return {
    url, name: file.name, size: file.size, duration: video.duration,
    width: video.videoWidth, height: video.videoHeight,
    sample(time, requestSignal) {
      return withFrame(time, requestSignal, (actual) => {
        const { width, height } = drawFrame(video, sampleBuffer, 120);
        return { time: actual, width, height, data: sampleBuffer.context.getImageData(0, 0, width, height).data };
      });
    },
    capture(time, requestSignal) {
      return withFrame(time, requestSignal, async (actual) => {
        captureBuffer ||= makeCanvas(false);
        const { width, height } = drawFrame(video, captureBuffer, 1600);
        const blob = await encodeFrame(captureBuffer.canvas);
        return { time: actual, width, height, blob };
      }, true);
    },
    dispose
  };
}
