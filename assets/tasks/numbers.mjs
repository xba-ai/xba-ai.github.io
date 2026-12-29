/* >>> كاشف الأرقام والبريد: نسخة واحدة في «اسأل بأمان» و«نظّف نصك» و«نظّف جدولك» و«أخفِ بيانات مستند».
   عدّله في qa/hiding/detector.js وحده، ثم شغّل: node qa/hiding/sync.mjs */
var XBA_NUMBERS = (function () {
  var SPACE = ' \\t\\u00A0\\u2000-\\u200A\\u202F\\u00AD\\u200B-\\u200F\\u202A-\\u202E\\u2060\\u2066-\\u2069\\uFEFF', DASH = '\\-\\u2010-\\u2015\\u2212', S = '[' + SPACE + ']';
  // ما يكتبه الناس بين خانات الرقم الواحد. الفاصلة لا تُقبل إلا ملتصقة بالخانتين
  var ANY = '(?:[' + SPACE + DASH + '._/()\\u066B\\u00B7\\u2022]{1,4}|[,\\u066C])?';
  // الأضيق، للأرقام التي لا نعرف طولها: النقطة أو الشرطة مع مسافة بعدها تنهي الرقم
  var NEAR = '(?:' + S + '{1,2}|' + S + '?[' + DASH + ']' + S + '?|[._/,\\u066B\\u066C]|' + S + '{0,2}\\(|\\)' + S + '{0,2})?';
  var YEAR = '(?:1[34]|19|20)\\d\\d', END = '(?!\\d)';
  function n(count, gap) { return '(?:' + (gap || ANY) + '\\d){' + count + '}'; }
  function re(source) { return new RegExp(source, 'gi'); }

  var D = '(' + S + '?[' + DASH + '/.]' + S + '?)';
  var DATES = [
    re('\\d{1,2}' + D + '\\d{1,2}\\1' + YEAR + END), re(YEAR + D + '\\d{1,2}\\1\\d{1,2}' + END),
    re('\\d{1,2}([' + DASH + '/.])\\d{1,2}\\1\\d\\d' + END), re('\\d{1,2}:\\d\\d(?::\\d\\d)?' + END)
  ];
  var IBAN_LEN = { SA:24, AE:23, EG:29, JO:30, KW:30, QA:29, BH:22, OM:23, LB:28, IQ:23, TN:24, PS:29, LY:25, MR:27, SD:18, DZ:26, MA:28, YE:30, GB:22, DE:22, FR:27, TR:26, PK:24, IT:27, ES:24, NL:18 };
  var IBAN = re('[A-Z]{2}\\d\\d'), GAP = new RegExp('[' + SPACE + DASH + '._/]');
  var CARDS = [re('\\d{4}(?:' + ANY + '\\d{4}){3}' + END), re('3[47]\\d\\d' + ANY + '\\d{6}' + ANY + '\\d{5}' + END)];
  var SAUDI = re('\\(?(?:(?:\\+|00)' + ANY + '966' + ANY + '(?:0' + ANY + ')?|966' + ANY + '0?|0' + ANY + ')5' + n(8) + END);
  var WORLD = re('\\(?(?:\\+|00)' + ANY + '[1-9]' + n('7,13') + END);
  var LOCAL = [
    re('(?:971' + ANY + '5' + n(8) + '|965' + ANY + '[4-9]' + n(7) + '|97[34]' + ANY + '[3-7]' + n(7) + '|968' + ANY + '[79]' + n(7) + ')' + END),   // الخليج دون علامة +
    re('\\(?0' + ANY + '1' + ANY + '[0125]' + n(8) + END), re('\\(?0' + ANY + '7' + ANY + '[3-9]' + n(8) + END), re('\\(?0' + ANY + '7' + ANY + '[789]' + n(7) + END),                                             // مصر والعراق والأردن
    re('\\(?(?:(?:\\+|00)?966' + ANY + ')?0' + ANY + '1' + ANY + '[1-46-7]' + n(7) + END)                                                                              // الهاتف الثابت السعودي
  ];
  var IDS = [
    [re('784' + n(12) + END)], [re('[12]\\d{9}' + END)],
    [re('[23]' + n(13) + END), egypt], [re('[123]' + n(11) + END), kuwait]
  ];
  var ID_WORD = re('(?:(?:رقم\\s*)?(?:ال)?[هبي]وي(?:ة|ه|تي|ته|تك|تها)(?![\\u0621-\\u064A])|الرقم\\s*(?:الوطني|القومي|المدني|الشخصي)|السجل\\s*المدني' +
    '|(?:ال)?بطاقة\\s*(?:ال)?(?:شخصية|مدنية|موحدة|وطنية|ذكية|هوية)|[إا]قام(?:ة|ه|تي|ته|تها)|جواز(?:ي|ه|ها)?|passport|CPR|QID|Civil\\s*ID|National\\s*ID|\\bID\\s*(?:No\\.?|Number|#))' +
    '([^0-9\\n]{0,20}?)([A-Z]{0,2}' + S + '?\\d' + n('5,14', NEAR) + ')' + END);
  var PHONE_WORD = re('(?:جو[\\u0651]?ال|مو?بايل|هاتف|هواتف|تلفون|تليفون|واتس|رقم(?:ي|ه|ها|ك)(?![\\u0621-\\u064A])|تواصل|[إا]?تصل|[إا]تصال|كلمني|\\b(?:mobile|phone|telephone|tel|whats\\s?app|cell|call)\\b)' +
    '([^0-9+\\n]{0,20}?)(\\(?\\d' + n('7,12', NEAR) + ')' + END);
  // كلمات بين «جوالي» والرقم تعني أن الرقم لشيء آخر
  var OTHER = /طلب|فاتور|شحن|تتبع|تاريخ|موعد|ساع[ةه]|مبلغ|سعر|رصيد|قيم[ةه]|حساب|مرجع|تذكر|حجز|عقد|بخصوص|order|invoice|price|date|ref|amount|total/i;
  var PRICE = /(?:سعر|ثمن|قيم[ةه]|شراء|بيع|تكلف[ةه]|رسوم|مبلغ)\s+(?:رقم\s+)?(?:ال)?$/;
  var MONEY = new RegExp('^' + S + '{0,2}(?:ريال|ر\\.?' + S + '?س|﷼|درهم|د\\.?إ|دينار|د\\.?ك|جنيه|دولار|يورو|ليرة|مليون|SAR|SR\\b|AED|KWD|BHD|QAR|OMR|EGP|USD|EUR|[$€£%٪])', 'i');
  var GROUPED = re('\\d(?:[' + SPACE + DASH + '._/]?\\d){8,9}' + END), SHAPES = ' 433 334 343 244 442 55 46 64 37 73 19 1441 ';
  var NEXT = new RegExp('^' + S + '{0,2}(?:[/،,|\\-]|أو|او|و|or|and)?' + S + '{0,2}(\\d{7,9})' + END, 'i');
  var CHAIN = re('\\d(?:(?:' + S + '{1,2}|' + S + '?[' + DASH + '/]' + S + '?|[._(),*\\u066B\\u066C]{1,2})?\\d)+');
  var LINK = re('https?://[^\\s]+'), HANDLE = re('@[A-Z0-9_](?:[A-Z0-9_.]{1,28}[A-Z0-9_])');

  function digits(s) { return s.replace(/\D/g, ''); }
  function groups(s) { return s.match(/\d+/g) || []; }
  function luhn(d) {
    var sum = 0, i, x;
    for (i = 0; i < d.length; i++) { x = +d.charAt(d.length - 1 - i); if (i % 2) x = x > 4 ? x * 2 - 9 : x * 2; sum += x; }
    return sum % 10 === 0;
  }
  function mod97(v) {
    var s = v.slice(4) + v.slice(0, 4), r = 0, i, x;
    for (i = 0; i < s.length; i++) { x = parseInt(s.charAt(i), 36); r = (r * (x > 9 ? 100 : 10) + x) % 97; }
    return r === 1;
  }
  function day(y, m, d) { var t = new Date(Date.UTC(y, m - 1, d)); return m > 0 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d; }
  function egypt(d) { return day((d.charAt(0) === '2' ? 1900 : 2000) + +d.slice(1, 3), +d.slice(3, 5), +d.slice(5, 7)) && / (?:0[1-4]|1[1-9]|2[1-9]|3[1-5]|88) /.test(' ' + d.slice(7, 9) + ' '); }
  function kuwait(d) {
    var w = [2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2], sum = 0, i;
    for (i = 0; i < 11; i++) sum += w[i] * +d.charAt(i);
    return 11 - sum % 11 === +d.charAt(11) && day(1700 + +d.charAt(0) * 100 + +d.slice(1, 3), +d.slice(3, 5), +d.slice(5, 7));
  }
  // «2021 2022 2023» سنوات، و«01 02 03 04» عدّ متسلسل: ليست رقم أحد
  function listed(raw) {
    var g = groups(raw), i, step;
    if (g.length < 2) return false;
    for (i = 0; i < g.length && new RegExp('^' + YEAR + '$').test(g[i]); i++);
    if (i === g.length) return true;
    step = g[1] - g[0];
    for (i = 1; i < g.length && g[i].length === g[0].length && g[i] - g[i - 1] === step; i++);
    return i === g.length && g.length > 3 && step !== 0 && Math.abs(step) <= 100;
  }
  function thousands(raw) { return /^\d{1,3}(?:([.,\u066B\u066C])\d{3})(?:\1\d{3})+$/.test(raw); }
  function dated(raw) {                                          // يوم وشهر معقولان، بأي ترتيب
    var g = groups(raw).map(Number), a = g[0], b = g[1];
    if (raw.indexOf(':') > 0) return true;
    if (a > 1000) return g[1] > 0 && g[1] < 13 && g[2] > 0 && g[2] < 32;
    return a > 0 && b > 0 && a < 32 && b < 32 && (a < 13 || b < 13);
  }

  // البريد: نقف عند كل @ ثم نتمدد إلى الجهتين، فلا يبطؤ النص الطويل
  var LATIN = 'A-Za-z0-9\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u024F\\u0300-\\u036F', ARABIC = '0-9\\u0621-\\u063A\\u0641-\\u0669\\u0670-\\u06D3';
  var UNSEEN = /[\u00AD\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/, WORDY = new RegExp('[' + LATIN + ']'), PLAIN = new RegExp('[' + LATIN + '._%+\\-]');
  var JOINT = /['\u2018\u2019\u02BC\uFF07`\u00B4&]/, ARABIC_WORD = new RegExp('[' + ARABIC + '._\\-]');
  var HOST = new RegExp('^(?:(?:[' + LATIN + '\\-]+\\.)+(?:xn--[a-z0-9\\-]*[a-z0-9]|[a-z\\u00C0-\\u024F]{2,})|(?:[' + ARABIC + '\\-]+\\.)+[\\u0621-\\u064A]{2,})', 'i');
  function mails(norm, taken) {
    var out = [], last = 0, at = norm.indexOf('@'), s, s0, k, m, low;
    function free(i) { return i >= low && !(taken && taken[i]); }
    for (; at !== -1; at = norm.indexOf('@', at + 1)) {
      m = at < last ? null : HOST.exec(norm.slice(at + 1, at + 256));
      if (!m || taken && taken[at]) continue;
      s = at; low = Math.max(last, at - 128);
      while (free(s - 1)) {
        if (PLAIN.test(norm.charAt(s - 1))) { s--; continue; }
        // الفاصلة العليا من العنوان إذا كان قبلها حرف، وإلا فهي علامة اقتباس
        k = s - 1;
        while (free(k) && s - k < 5 && (UNSEEN.test(norm.charAt(k)) || JOINT.test(norm.charAt(k)))) k--;
        if (k === s - 1 || !free(k) || !WORDY.test(norm.charAt(k))) break;
        s = k;
      }
      if (s === at) while (free(s - 1) && ARABIC_WORD.test(norm.charAt(s - 1))) s--;
      s0 = s;
      while (s < at && (last && s0 === last ? /[._%+\-]/ : /\./).test(norm.charAt(s))) s++;
      if (s === at) continue;
      last = at + 1 + m[0].length;
      out.push({ s: s, e: last });
    }
    return out;
  }

  // ينظر إلى النص بعد حجب ما أُخذ منه: الحجب سطر جديد، فلا يمتد رقم عبره
  function reader(norm, taken) {
    var self = { text: norm, spans: [] }, holes = [];
    function flush() {
      if (!holes.length) return;
      var out = '', at = 0;
      holes.sort(function (a, b) { return a[0] - b[0]; });
      holes.forEach(function (h) { if (h[1] <= at) return; var s = Math.max(at, h[0]); out += self.text.slice(at, s) + '\n'.repeat(h[1] - s); at = h[1]; });
      self.text = out + self.text.slice(at); holes = [];
    }
    self.hole = function (s, e) { holes.push([s, e]); };
    self.claim = function (s, e, type, suspect) { self.spans.push({ s: s, e: e, type: type, suspect: !!suspect }); holes.push([s, e]); };
    // يمر على كل تطابق لا يبدأ من وسط رقم. إذا رُفض أكملنا من الحرف التالي
    self.each = function (pattern, take) {
      var m, end;
      flush(); pattern.lastIndex = 0;
      while ((m = pattern.exec(self.text)) !== null) {
        end = /\d/.test(m[0].charAt(0)) && /\d/.test(self.text.charAt(m.index - 1)) ? 0 : take(m, self.text);
        pattern.lastIndex = end ? Math.max(end === true ? 0 : end, m.index + m[0].length) : m.index + 1;
      }
      flush();
    };
    if (taken) for (var i = 0, s; i < taken.length; i++) if (taken[i]) { s = i; while (taken[i]) i++; holes.push([s, i]); }
    return self;
  }
  function dates(r) {
    DATES.forEach(function (pattern) {
      r.each(pattern, function (m, text) {
        var sep = (m[1] || '').trim(), e = m.index + m[0].length;
        if (!dated(m[0]) || sep && (text.charAt(e) === sep && /\d/.test(text.charAt(e + 1)) || text.charAt(m.index - 1) === sep && /\d/.test(text.charAt(m.index - 2)))) return false;
        r.hole(m.index, e); return true;
      });
    });
  }

  function find(norm, taken) {
    var r = reader(norm, taken);
    // يأخذ الرقم دون قوس مفتوح لم يُغلق
    function phone(s, raw, text) {
      if (raw.charAt(0) === '(' && raw.indexOf(')') < 0) { s++; raw = raw.slice(1); }
      var e = s + raw.length, tail = groups(raw).pop().length, m;
      r.claim(s, e, 'phone');
      while (tail > 6 && tail < 10 && (m = NEXT.exec(text.slice(e, e + 24))) && m[1].length === tail && !MONEY.test(text.slice(e + m[0].length, e + m[0].length + 8))) {
        r.claim(e + m[0].length - tail, e + m[0].length, 'phone'); e += m[0].length;
      }
      return e;
    }
    function money(text, e) { return MONEY.test(text.slice(e, e + 10)); }

    r.each(IBAN, function (m, text) {
      var s = m.index, pos = [], v = '', gap = 0, i, k, ch, known, sizes = [], e;
      if (/[A-Za-z0-9]/.test(text.charAt(s - 1)) && !/iban$/i.test(text.slice(Math.max(0, s - 4), s))) return false;
      for (i = s; i < text.length && pos.length < 34; i++) {
        ch = text.charAt(i);
        if (/[A-Za-z0-9]/.test(ch)) { pos.push(i); v += ch.toUpperCase(); gap = 0; } else if (GAP.test(ch) && gap < 3) gap++; else break;
      }
      known = IBAN_LEN[v.slice(0, 2)];
      if (known) sizes = [known]; else for (k = 34; k > 14; k--) sizes.push(k);
      for (k = 0; k < sizes.length; k++) {
        if (v.length < sizes[k]) continue;
        e = pos[sizes[k] - 1] + 1;
        if (!/[A-Za-z0-9]/.test(text.charAt(e)) && mod97(v.slice(0, sizes[k]))) { r.claim(s, e, 'iban'); return e; }
      }
      // رمز دولة نعرفه وبعده أرقام كثيرة: آيبان فيه خطأ، نخفيه كله ونعلّمه
      if (!known || !/^\d{12,}/.test(v.slice(2))) return false;
      k = 2; while (/\d/.test(v.charAt(k))) k++;
      if (k > known && !/[A-Za-z0-9]/.test(text.charAt(pos[known - 1] + 1))) k = known;
      e = pos[k - 1] + 1; while (/[A-Za-z0-9]/.test(text.charAt(e))) e++;
      r.claim(s, e, 'iban', true); return e;
    });
    CARDS.forEach(function (pattern) {
      r.each(pattern, function (m) {
        if (listed(m[0]) || /,|^\d{8}\D+\d{8}$/.test(m[0])) return false;          // «99123456 / 99123457» رقمان، لا بطاقة
        r.claim(m.index, m.index + m[0].length, 'card', !luhn(digits(m[0]))); return true;
      });
    });
    dates(r);
    r.each(SAUDI, function (m, text) {
      if (/^0[.,\u066B]\d+$/.test(m[0]) || listed(m[0]) || /^\d\d?(?:,\d\d?)+$/.test(m[0])) return false;
      return phone(m.index, m[0], text);
    });
    r.each(WORLD, function (m, text) {
      var number = m[0].replace(/^[^\d]*/, '');
      if (m[0].charAt(0) === '0' && /\d[.,:]$/.test(text.slice(Math.max(0, m.index - 2), m.index))) return false;       // «500.00» كسر مبلغ
      if (/^(?:\d\d?|1[0-7]\d|180)[.\u066B]\d{4,8}$/.test(number) || /^\d{1,3}(?:,\d{3})+$/.test(number)) return false;   // إحداثيات أو مبلغ
      return phone(m.index, m[0], text);
    });
    LOCAL.forEach(function (pattern) {
      r.each(pattern, function (m, text) { return listed(m[0]) || /,|^0[.\u066B]\d+$/.test(m[0]) ? false : phone(m.index, m[0], text); });
    });
    IDS.forEach(function (rule) {
      r.each(rule[0], function (m, text) {
        if (listed(m[0]) || rule[1] && !rule[1](digits(m[0])) || /(?:^|\D)0[.,\u066B]$/.test(text.slice(Math.max(0, m.index - 3), m.index))) return false;
        r.claim(m.index, m.index + m[0].length, 'id'); return true;
      });
    });
    // رقم بعد كلمة تدل عليه. إذا كانت أول مجموعة طويلة فهي الرقم كله، وما بعدها لشيء آخر
    function worded(m, text, type) {
      var raw = m[2], e = m.index + m[0].length, s = e - raw.length, first = /^\D*\d+/.exec(raw)[0], size = digits(raw).length;
      if (OTHER.test(m[1]) || PRICE.test(text.slice(Math.max(0, m.index - 16), m.index))) return false;
      if (/^[A-Za-z]/.test(raw) && /[A-Za-z]/.test(text.charAt(s - 1))) return false;
      if (digits(first).length > 7 && !/^\S?\d\d?$/.test(raw.slice(first.length)) && !(type === 'id' ? size === 10 && /^[12]/.test(digits(raw)) : size === 9 && /^5/.test(digits(raw)))) { raw = first; e = s + raw.length; }
      if (/\D/.test(raw.replace(/^\D+/, '')) && (size < 8 || listed(raw) || money(text, e) || thousands(raw) && size !== 10)) return false;
      if (type === 'phone') return money(text, e) ? false : phone(s, raw, text);
      while (/\s/.test(raw.charAt(0))) { s++; raw = raw.slice(1); }
      r.claim(s, e, type); return e;
    }
    r.each(ID_WORD, function (m, text) { return worded(m, text, 'id'); });
    r.each(PHONE_WORD, function (m, text) { return worded(m, text, 'phone'); });
    // دون كلمة قبله: نعرفه من تقسيمه، مثل «55 123 4567» و«1023 456 789»
    r.each(GROUPED, function (m, text) {
      var g = groups(m[0]), shape = g.map(function (x) { return x.length; }).join(''), seps = m[0].replace(/\d/g, ''), e = m.index + m[0].length;
      if (g.length < 2 || g.length === 2 && seps === '.' || seps !== seps.charAt(0).repeat(seps.length) || listed(m[0]) || money(text, e)) return false;
      if (/\d[ ._\/\-]$/.test(text.slice(Math.max(0, m.index - 2), m.index)) || /^[ ._\/\-]\d/.test(text.slice(e, e + 2))) return false;
      if (/^5/.test(m[0]) && (shape === '234' || shape === '27')) return phone(m.index, m[0], text);
      if (!/^[12]/.test(m[0]) || SHAPES.indexOf(' ' + shape + ' ') < 0) return false;
      r.claim(m.index, e, 'id'); return true;
    });
    return r.spans.sort(function (a, b) { return a.s - b.s; });
  }

  // ما بقي ظاهرًا ويستحق نظرة: أرقام طويلة لا نعرف نوعها، وحسابات تبدأ بـ@
  function rest(norm, taken) {
    var r = reader(norm, taken), out = [];
    r.each(LINK, function (m) { r.hole(m.index, m.index + m[0].length); return true; });
    dates(r);
    r.each(HANDLE, function (m, text) {
      if (/[A-Za-z0-9._%+\-]/.test(text.charAt(m.index - 1))) return false;
      out.push({ s: m.index, e: m.index + m[0].length }); r.hole(m.index, m.index + m[0].length); return true;
    });
    r.each(CHAIN, function (m, text) {
      var raw = m[0], e = m.index + raw.length, g = groups(raw), size = digits(raw).length, longest = g.reduce(function (top, x) { return Math.max(top, x.length); }, 0);
      var before = text.slice(Math.max(0, m.index - 2), m.index);
      if (size < 7 || g.length > 1 && longest < 7 && (size < 9 || longest < 3)) return true;
      if (listed(raw) || MONEY.test(text.slice(e, e + 10)) || /[$€£﷼]\s?$/.test(before)) return true;
      if (raw.split(/[\s\-\u2010-\u2015]+/).every(function (x) { return /^\d{1,3}(?:[,\u066C]\d{3})+(?:[.\u066B]\d+)?$/.test(x); }) || /^\d{1,6}[.\u066B]\d+$/.test(raw) || /^\d+[.\u066B]\d\d$/.test(raw)) return true;                 // مبلغ أو كسر
      if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(raw) && g.every(function (x) { return +x < 256; })) return true;                     // عنوان جهاز
      out.push({ s: m.index, e: e }); return true;
    });
    return out.sort(function (a, b) { return a.s - b.s; });
  }
  return { find: find, rest: rest, mails: mails };
})();
/* <<< نهاية كاشف الأرقام */
export { XBA_NUMBERS };
