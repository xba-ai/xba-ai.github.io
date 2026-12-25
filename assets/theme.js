/* المظهر الداكن: يتبع إعداد الجهاز. إذا بدّله الزائر بنفسه يُحفظ اختياره في متصفحه فقط. */
(function () {
  var root = document.documentElement;
  var device = matchMedia('(prefers-color-scheme: dark)');
  var KEY = 'xba-theme';
  var choice = read();
  var bar, barLight;

  function read() {
    try {
      var value = localStorage.getItem(KEY);
      return value === 'dark' || value === 'light' ? value : '';
    } catch (error) { return choice || ''; }
  }
  function show() {
    var dark = (choice || (device.matches ? 'dark' : 'light')) === 'dark';
    root.dataset.theme = dark ? 'dark' : 'light';
    var button = document.querySelector('.xba-theme');
    if (button) button.setAttribute('aria-pressed', String(dark));
    if (!bar && (bar = document.querySelector('meta[name="theme-color"]'))) barLight = bar.content;
    if (bar) bar.content = dark ? '#0F1F30' : barLight;
  }
  function toggle() {
    var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    // إذا عاد إلى مظهر جهازه، نحذف الاختيار ونتبع الجهاز من جديد
    choice = next === (device.matches ? 'dark' : 'light') ? '' : next;
    try {
      if (choice) localStorage.setItem(KEY, choice);
      else localStorage.removeItem(KEY);
    } catch (error) { /* يبقى الاختيار في هذه الصفحة */ }
    show();
  }

  show();
  if (device.addEventListener) device.addEventListener('change', show);
  addEventListener('storage', function (event) { if (event.key === KEY || event.key === null) { choice = read(); show(); } });
  addEventListener('pageshow', function (event) { if (event.persisted) { choice = read(); show(); } });
  addEventListener('DOMContentLoaded', function () {
    var button = document.querySelector('.xba-theme');
    if (button) button.addEventListener('click', toggle);
    show();
  });
})();
