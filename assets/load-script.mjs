// Share a single request per local library, but allow retry after a connection error.
const pending = new Map();
export function loadScript(path) {
  if (!pending.has(path)) {
    const script = document.createElement('script');
    script.src = path;
    const promise = new Promise((resolve, reject) => {
      script.onload = () => resolve();
      script.onerror = () => {
        pending.delete(path);
        script.remove();
        reject(new Error('تعذّر تحميل مكوّن الأداة. تأكد من الاتصال ثم أعد المحاولة.'));
      };
    });
    pending.set(path, promise);
    document.head.append(script);
  }
  return pending.get(path);
}
