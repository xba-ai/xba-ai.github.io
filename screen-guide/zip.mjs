// ZIP32, stored entries. PNGs are already compressed and remain as separate
// Blob parts, so building the archive does not require concatenating image bytes.
const FILE_LIMIT = 0xffff;
const SIZE_LIMIT = 0xffffffff;
const READ_CHUNK = 512 * 1024;
const NAME_UTF8 = 0x800;
const DOS_EPOCH = 0x21;

function throwIfAborted(signal) {
  if (signal?.aborted) throw signal.reason || new DOMException('أُلغيت العملية', 'AbortError');
}

const crcTable = new Uint32Array(256);
for (let index = 0; index < crcTable.length; index++) {
  let crc = index;
  for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  crcTable[index] = crc;
}

async function crc32(blob, signal) {
  let crc = SIZE_LIMIT;
  for (let offset = 0; offset < blob.size; offset += READ_CHUNK) {
    throwIfAborted(signal);
    const bytes = new Uint8Array(await blob.slice(offset, offset + READ_CHUNK).arrayBuffer());
    for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 0xff];
  }
  return (crc ^ SIZE_LIMIT) >>> 0;
}

function localHeader(name, size, crc) {
  const header = new Uint8Array(30 + name.length);
  const view = new DataView(header.buffer);
  view.setUint32(0, 0x04034b50, true);
  view.setUint16(4, 20, true);
  view.setUint16(6, NAME_UTF8, true);
  view.setUint16(12, DOS_EPOCH, true);
  view.setUint32(14, crc, true);
  view.setUint32(18, size, true);
  view.setUint32(22, size, true);
  view.setUint16(26, name.length, true);
  header.set(name, 30);
  return header;
}

function centralHeader(name, size, crc, offset) {
  const header = new Uint8Array(46 + name.length);
  const view = new DataView(header.buffer);
  view.setUint32(0, 0x02014b50, true);
  view.setUint16(4, 20, true);
  view.setUint16(6, 20, true);
  view.setUint16(8, NAME_UTF8, true);
  view.setUint16(14, DOS_EPOCH, true);
  view.setUint32(16, crc, true);
  view.setUint32(20, size, true);
  view.setUint32(24, size, true);
  view.setUint16(28, name.length, true);
  view.setUint32(42, offset, true);
  header.set(name, 46);
  return header;
}

function directoryRecord(count, directorySize, offset) {
  const record = new Uint8Array(22);
  const view = new DataView(record.buffer);
  view.setUint32(0, 0x06054b50, true);
  view.setUint16(8, count, true);
  view.setUint16(10, count, true);
  view.setUint32(12, directorySize, true);
  view.setUint32(16, offset, true);
  return record;
}

export async function makeZip(files, signal) {
  throwIfAborted(signal);
  if (!files.length || files.length > FILE_LIMIT) throw new Error('عدد الصور أكبر من سعة ملف ZIP.');
  const encoder = new TextEncoder();
  const parts = [];
  const directory = [];
  let offset = 0;
  let directorySize = 0;
  for (const { name, blob } of files) {
    throwIfAborted(signal);
    const filename = encoder.encode(name);
    if (!filename.length || filename.length > FILE_LIMIT || blob.size > SIZE_LIMIT ||
        offset + 30 + filename.length + blob.size > SIZE_LIMIT) {
      throw new Error('حجم الصور يتجاوز سعة ملف ZIP. جرّب تنزيلها على دفعات.');
    }
    const crc = await crc32(blob, signal);
    const local = localHeader(filename, blob.size, crc);
    const central = centralHeader(filename, blob.size, crc, offset);
    parts.push(local, blob);
    directory.push(central);
    offset += local.length + blob.size;
    directorySize += central.length;
  }
  throwIfAborted(signal);
  if (offset + directorySize + 22 > SIZE_LIMIT) throw new Error('حجم الدليل أكبر من سعة ملف ZIP.');
  return new Blob([...parts, ...directory, directoryRecord(files.length, directorySize, offset)], {
    type: 'application/zip'
  });
}
