import { zipSync } from './fflate.js';

self.onmessage = async ({ data: files }) => {
  try {
    const entries = Object.create(null);
    for (const file of files) {
      let name = file.name.replace(/[\\/\x00-\x1f:]/g, '_');
      if (!name || name === '.' || name === '..' || name in Object.prototype) name = '_' + name;
      let unique = name;
      let n = 2;
      while (Object.hasOwn(entries, unique)) unique = n++ + '-' + name;
      entries[unique] = new Uint8Array(await file.arrayBuffer());
    }
    const bytes = zipSync(entries, { level: 6 });
    self.postMessage(bytes, [bytes.buffer]);
  } catch {
    self.postMessage(null);
  }
};
