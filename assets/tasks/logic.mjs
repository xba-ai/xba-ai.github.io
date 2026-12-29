export function digits(value) {
  return String(value).replace(/[٠-٩۰-۹]/g, c => c.charCodeAt(0) & 15);
}

export function check(value, kind) {
  const s = digits(value).toUpperCase().replace(/[\s-]/g, '');
  if (!s) return 'فارغ';
  if (kind === 'auto') {
    if (s.startsWith('SA')) kind = 'iban';
    else if (/^[12]\d{9}$/.test(s)) kind = 'id';
    else if (s.length === 15) kind = 'vat';
    else if (/^(05|5|(?:\+|00)?9665)/.test(s)) kind = 'phone';
    else return 'حدّد نوع البيانات';
  }
  let ok = false;
  if (kind === 'iban' && /^SA\d{22}$/.test(s)) {
    let remainder = 0;
    for (const digit of s.slice(4) + '2810' + s.slice(2, 4)) {
      remainder = (remainder * 10 + Number(digit)) % 97;
    }
    ok = remainder === 1;
  }
  if (kind === 'id' && /^[12]\d{9}$/.test(s)) {
    const sum = [...s].reduce((total, digit, index) => {
      const n = Number(digit) * (index % 2 ? 1 : 2);
      return total + (n > 9 ? n - 9 : n);
    }, 0);
    ok = sum % 10 === 0;
  }
  if (kind === 'vat') ok = /^3\d{13}3$/.test(s);
  if (kind === 'phone') ok = /^(?:0|(?:\+|00)?966)?5\d{8}$/.test(s);
  const labels = { id: 'هوية أو إقامة', vat: 'رقم ضريبي', phone: 'جوال', iban: 'آيبان' };
  return labels[kind] + (ok ? ' · اجتاز الفحص' : ' · راجع القيمة');
}

export function splitName(name) {
  const parts = name.trim().replace(/\s+/g, ' ').replace(/(^| )(عبد|آل|أبو|أم|بن|بنت) (?=\S)/g, '$1$2~').split(' ').map(s => s.replace('~', ' '));
  const first = parts.shift();
  const family = parts.pop() || '';
  return [name, first, parts.join(' '), family];
}

export function parseTable(text) {
  const lines = text.split(/\r?\n/).filter(line => line.trim());
  const markdown = lines[0]?.includes('|') && !lines[0].includes('\t');
  // «\|» داخل الخلية ليست فاصلًا، فنبدلها بمحرف لا يُكتب ثم نعيدها
  const rows = lines.map(line => markdown
    ? line.trim().replaceAll('\\|', '\0').replace(/^\||\|$/g, '').split('|').map(cell => cell.trim().replaceAll('\0', '|'))
    : line.split('\t'));
  if (markdown && rows[1]?.every(cell => /^:?-{2,}:?$/.test(cell))) rows.splice(1, 1);
  if (!rows.length || rows.some(row => row.length !== rows[0].length)) throw Error('راجع عدد الأعمدة في كل صف.');
  return rows;
}

export function compare(before, after) {
  function keyed(rows) {
    const map = new Map();
    for (const row of rows.slice(1)) {
      const key = String(row[0]).trim();
      if (!key || map.has(key)) throw Error('في العمود الأول قيمة مكررة أو فارغة. ضع فيه رقمًا أو رمزًا لا يتكرر، مثل رقم الطلب.');
      map.set(key, row);
    }
    return map;
  }
  if (JSON.stringify(before[0]) !== JSON.stringify(after[0])) throw Error('وحّد عناوين الأعمدة وترتيبها أولًا.');
  const left = keyed(before), right = keyed(after);
  const result = [['المعرّف', 'التغيير', 'العمود', 'قبل', 'بعد']];
  for (const [key, row] of left) {
    const next = right.get(key);
    if (!next) result.push([key, 'حذف', '', row.join(' · '), '']);
    else row.forEach((cell, i) => {
      if (cell !== next[i]) result.push([key, 'تعديل', before[0][i], cell, next[i]]);
    });
  }
  for (const [key, row] of right) {
    if (!left.has(key)) result.push([key, 'إضافة', '', '', row.join(' · ')]);
  }
  return result;
}

const hijri = new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura', {
  year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'UTC'
});
function hijriDate(ms) {
  const parts = Object.fromEntries(hijri.formatToParts(ms).map(p => [p.type, p.value]));
  return [parts.year, parts.month, parts.day].join('-');
}
export function convertDate(input, reverse) {
  const match = digits(input.trim()).match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (!match) throw Error('اكتب السنة ثم الشهر ثم اليوم مثل 2026-01-15.');
  const [y, m, d] = match.slice(1).map(Number);
  const target = [y, String(m).padStart(2, '0'), String(d).padStart(2, '0')].join('-');
  if (reverse) {
    let low = Date.UTC(1900, 0, 1) / 86400000, high = Date.UTC(2100, 11, 31) / 86400000;
    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const current = hijriDate(mid * 86400000);
      if (current === target) return new Date(mid * 86400000).toISOString().slice(0, 10);
      if (current < target) low = mid + 1;
      else high = mid - 1;
    }
  } else if (y >= 1900 && y <= 2100) {
    const ms = Date.UTC(y, m - 1, d);
    if (new Date(ms).toISOString().slice(0, 10) === target) return hijriDate(ms);
  }
  throw Error('هذا التاريخ غير موجود، أو خارج الأعوام من 1900 إلى 2100 ميلادي.');
}

// تاريخ خاطئ واحد لا يوقف القائمة: نحوّل الباقي ونذكر رقم السطر كما يراه المستخدم.
export function convertDates(text, reverse) {
  const rows = [], failed = [];
  text.split(/\r?\n/).forEach((line, index) => {
    if (!line.trim()) return;
    try { rows.push([line, convertDate(line, reverse), '']); }
    catch (error) {
      failed.push(index + 1);
      rows.push([line, '', 'السطر ' + (index + 1) + ': ' + error.message]);
    }
  });
  if (failed.length === rows.length) throw Error(rows.length === 1 ? rows[0][2].replace(/^السطر \d+: /, '') : rows[0][2]);
  const table = [['الأصل', 'التاريخ المحوّل', 'ملاحظة'], ...rows];
  if (!failed.length) return { rows: table.map(row => row.slice(0, 2)), notice: '' };
  const shown = failed.slice(0, 10).join('، ') + (failed.length > 10 ? '، وغيرها' : '');
  return { rows: table, notice: (failed.length === 1 ? 'راجع السطر ' : 'راجع الأسطر ') + shown };
}

export function invoice(code) {
  const bytes = Uint8Array.from(atob(code.trim()), c => c.charCodeAt(0));
  const labels = ['البائع', 'الرقم الضريبي', 'التاريخ', 'الإجمالي', 'الضريبة'];
  const fields = [];
  const decoder = new TextDecoder('utf-8', { fatal: true });
  for (let i = 0; i < bytes.length;) {
    const tag = bytes[i++], length = bytes[i++];
    if (!length || i + length > bytes.length) throw Error('رمز ناقص.');
    if (tag >= 1 && tag <= 5) fields[tag - 1] = decoder.decode(bytes.slice(i, i + length));
    i += length;
  }
  if (!labels.every((_, i) => fields[i])) throw Error('لم نجد حقول الفاتورة الخمسة.');
  return [['الحقل', 'القيمة'], ...labels.map((label, i) => [label, fields[i]])];
}

export function mergeTables(first, second) {
  const [headers, ...rows] = first;
  const [other, ...extra] = second;
  const keys = headers.map(s => s.trim());
  const names = other.map(s => s.trim());
  const order = keys.map(key => names.indexOf(key));
  if (keys.includes('') || new Set(keys).size !== keys.length ||
      keys.length !== names.length || order.includes(-1)) {
    throw Error('استخدم نفس عناوين الأعمدة في الجدولين، دون عناوين فارغة أو مكررة.');
  }
  if (!rows.length || !extra.length) throw Error('أضف صف بيانات على الأقل لكل جدول.');
  return [headers, ...rows, ...extra.map(row => order.map(index => row[index]))];
}

// الرموز التي تبدأ بصفر والأرقام الطويلة (هوية، جوال دولي، ضريبي) ليست كميات، فتبقى نصًا.
function amount(cell) {
  const text = digits(cell).trim().replace(/٬/g, ',').replace(/٫/g, '.');
  return /^-?(?:0|[1-9]\d{0,8}|[1-9]\d{0,2}(?:,\d{3}){1,2})(?:\.\d{1,15})?$/.test(text) &&
    text.replace(/^-?[0.]+|\D/g, '').length <= 15 ? Number(text.replace(/,/g, '')) : null;
}
// العمود كله أعداد أو كله نص، حتى لا يختلط النوعان في Excel.
export function numericColumns([headers, ...rows]) {
  const numeric = headers.map((_, i) => {
    const filled = rows.map(row => row[i]).filter(cell => String(cell).trim());
    return filled.length > 0 && filled.every(cell => amount(cell) !== null);
  });
  return [headers, ...rows.map(row => row.map((cell, i) => numeric[i] && String(cell).trim() ? amount(cell) : cell))];
}

export function listCounts(first, second) {
  const counts = new Map();
  for (const [index, text] of [first, second].entries()) {
    for (const line of text.split(/\r?\n/)) {
      const key = line.trim();
      if (!key) continue;
      if (!counts.has(key)) counts.set(key, [0, 0]);
      counts.get(key)[index]++;
    }
  }
  const rows = [['القيمة', 'في الأولى', 'في الثانية', 'الموقع']];
  for (const [key, [left, right]] of counts) {
    const label = left && right ? 'مشترك' : left ? 'الأولى فقط' : 'الثانية فقط';
    rows.push([key, left, right, label]);
  }
  return rows;
}

// أول خانة عنوان إذا كانت كلمات، ومعها خمسة أرقام على الأكثر: «الآيبان» أو «جوال 2» لا «جوال 0501234567».
export function headerRow(values) {
  const first = digits(String(values[0] ?? '')).trim();
  return values.length > 1 && /\p{L}{2}/u.test(first) && (first.match(/\d/g) || []).length < 6 && !/^[a-z]{2}\d/i.test(first);
}

export function emailList(text) {
  // Read each run of characters once, so a long word stays fast. Safari before 16.4 has no lookbehind.
  const pattern = /([a-z0-9_%+.'’-]+)(@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}\b)?/gi;
  const emails = new Map();
  for (let match; (match = pattern.exec(text));) {
    const [, run, domain] = match;
    if (!domain) continue;
    // الفاصلة العليا جزء من عناوين مثل o'brien@، وفي أول العنوان علامة اقتباس.
    const name = run.replace(/^.*\.\./, '').replace(/^[.'’]+/, '');
    const start = match.index + run.length - name.length;
    if (run.endsWith('.') || /[a-z0-9_%+-]\.?$/i.test(text.slice(Math.max(0, start - 2), start))) {
      pattern.lastIndex = match.index + run.length + 1;
      continue;
    }
    if (!name) continue;
    const email = name.replaceAll('’', "'") + domain;
    const key = email.toLowerCase();
    emails.set(key, (emails.get(key) || 0) + 1);
  }
  if (!emails.size) throw Error('لا يوجد عنوان بريد بالصيغة المعتادة.');
  return [['البريد الإلكتروني', 'عدد مرات الظهور'], ...emails];
}

export function textStats(text) {
  const words = text.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu) || [];
  return [['المقياس', 'العدد'], ['الكلمات', words.length],
    ['الحروف والأرقام', (text.match(/[\p{L}\p{N}]/gu) || []).length],
    ['الأسطر غير الفارغة', text.split(/\r?\n/).filter(line => line.trim()).length],
    ['الكلمات المختلفة', new Set(words.map(word => word.toLowerCase())).size]];
}

export function numberStyle(text, style) {
  const normalized = digits(text);
  if (style === 'latin') return normalized;
  return normalized.replace(/\d/g, digit => '٠١٢٣٤٥٦٧٨٩'[digit]);
}
