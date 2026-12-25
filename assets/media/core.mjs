export function pageGroups(text, count) {
  const value = text.replace(/[٠-٩۰-۹]/g, digit => digit.charCodeAt(0) & 15);
  if (!value.trim()) return Array.from({ length: count }, (_, i) => [i]);
  const used = new Set();
  return value.split(/[,،]/).map(part => {
    const range = part.trim().match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/);
    if (!range) throw Error('اكتب أرقام الصفحات مثل 1-3، 5.');
    const first = Number(range[1]), last = Number(range[2] || first);
    if (first < 1 || first > last || last > count) throw Error('راجع النطاق. عدد صفحات الملف ' + count);
    const group = [];
    for (let i = first; i <= last; i++) {
      if (used.has(i)) throw Error('تكرّر رقم الصفحة ' + i + ' في النطاقات.');
      used.add(i);
      group.push(i - 1);
    }
    return group;
  });
}

export function slices(length, parts) {
  if (!Number.isInteger(parts) || parts < 2 || parts > Math.min(50, length)) {
    throw Error('اختر من جزأين إلى 50 جزءًا ضمن أبعاد الصورة.');
  }
  return Array.from({ length: parts }, (_, index) => {
    const start = Math.floor(index * length / parts);
    return [start, Math.floor((index + 1) * length / parts) - start];
  });
}

// أكبر مساحة ترسمها كل إصدارات Safari على الجوال 4096 × 4096، ونبقى دونها.
export const PHOTO_AREA = 16_000_000;
export function fit(width, height) {
  return Math.min(1, Math.sqrt(PHOTO_AREA / (width * height)), 16384 / Math.max(width, height));
}
