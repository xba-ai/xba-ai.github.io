// Number fields reject Arabic digits. This turns each one into a text field with a number keypad,
// writes every digit in the form the tools use, and keeps the original limits.
export const plainNumber = (text) => text.replace(/[٠-٩۰-۹]/g, (digit) => digit.charCodeAt(0) & 15)
  .replace(/٫/g, '.').replace(/−/g, '-').replace(/[٬\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '');

// 1,250 is accepted as 1250. A comma anywhere else is refused, because 1,5 could mean two things.
export function readNumber(text) {
  const plain = plainNumber(text).trim();
  const whole = /^-?\d{1,3}(,\d{3})+(\.\d*)?$/.test(plain) ? plain.replace(/,/g, '') : plain;
  return /^-?(\d+\.?\d*|\.\d+)$/.test(whole) ? Number(whole) : NaN;
}

const wholeOnly = (step) => step !== 'any' && Number.isInteger(Number(step));

export function numberProblem(text, { min = '', max = '', step = '' }) {
  if (!text.trim()) return '';
  const value = readNumber(text);
  const whole = wholeOnly(step);
  if (Number.isNaN(value)) return whole ? 'اكتب رقمًا، مثل 12.' : 'اكتب رقمًا، واستخدم النقطة للكسور، مثل 12.5.';
  if (min !== '' && value < Number(min)) return min === '0' ? 'اكتب صفرًا أو رقمًا أكبر منه.' : 'أقل رقم مسموح هو ' + min + '.';
  if (max !== '' && value > Number(max)) return 'أكبر رقم مسموح هو ' + max + '.';
  return whole && !Number.isInteger(value) ? 'اكتب رقمًا دون كسور.' : '';
}

const fields = new Set();

export function numberField(input) {
  const show = (text) => {
    if (text === input.value) return;
    const end = input.value.length - input.selectionEnd;
    input.value = text;
    if (document.activeElement === input) input.setSelectionRange(text.length - end, text.length - end);
  };
  input.type = 'text';
  input.inputMode = wholeOnly(input.step) ? 'numeric' : 'decimal';
  input.autocomplete = 'off';
  if (!input.dir) {
    input.dir = 'ltr';
    input.style.textAlign = 'right';
  }
  Object.defineProperty(input, 'valueAsNumber', { get: () => readNumber(input.value) });
  input.addEventListener('input', (event) => { if (!event.isComposing) show(plainNumber(input.value)); });
  input.addEventListener('compositionend', () => show(plainNumber(input.value)));
  input.addEventListener('change', () => {
    const value = readNumber(input.value);
    if (!Number.isNaN(value)) show(plainNumber(input.value).trim().replace(/,/g, ''));
  });
  input.addEventListener('keydown', (event) => {
    const way = { ArrowUp: 1, ArrowDown: -1 }[event.key];
    if (!way || input.readOnly) return;
    event.preventDefault();
    let value = (readNumber(input.value) || 0) + way * (Number(input.step) || 1);
    if (input.max !== '') value = Math.min(value, Number(input.max));
    if (input.min !== '') value = Math.max(value, Number(input.min));
    input.value = String(Number(value.toFixed(6)));
    for (const kind of ['input', 'change']) input.dispatchEvent(new Event(kind, { bubbles: true }));
  });
  fields.add(input);
  return input;
}

if (typeof document !== 'undefined') {
  document.querySelectorAll('input[type="number"]').forEach(numberField);
  // Values and limits also change from code, so the check runs right before a form is sent.
  document.addEventListener('click', () => {
    for (const input of fields) {
      if (input.isConnected) input.setCustomValidity(numberProblem(input.value, input));
      else fields.delete(input);
    }
  }, true);
}
