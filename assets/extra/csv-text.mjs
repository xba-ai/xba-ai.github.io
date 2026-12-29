// يقرأ نص ملف CSV. «auto»: علامة بداية الملف أولًا، ثم UTF-8، ثم Windows-1256 الذي يحفظ به Excel العربي القديم.
export function csvText(bytes, encoding = 'auto') {
  const data = new Uint8Array(bytes);
  const read = name => new TextDecoder(name, { fatal: true }).decode(data);
  if (encoding === 'auto') {
    if (data[0] === 0xff && data[1] === 0xfe) return { text: read('utf-16le'), encoding: 'UTF-16' };
    if (data[0] === 0xfe && data[1] === 0xff) return { text: read('utf-16be'), encoding: 'UTF-16' };
    try { return { text: read('utf-8'), encoding: 'UTF-8' }; }
    catch { return { text: read('windows-1256'), encoding: 'Windows-1256' }; }
  }
  try { return { text: read(encoding), encoding }; }
  catch { throw Error('ترميز الملف ليس ' + (encoding === 'utf-8' ? 'UTF-8' : 'Windows-1256') + '. اختر «تلقائي» من خانة الترميز.'); }
}
