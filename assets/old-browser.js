/* محرّكا PDF والفيديو الجاهزان يحتاجان إلى Safari 16.4 أو أحدث. الإصدار الأقدم لا يعرف النمط التالي، فننبّه الزائر قبل أن يبدأ. */
(function () {
  try { new RegExp('(?<!a)b'); return; } catch (error) { /* متصفح أقدم */ }
  function show() {
    var note = document.createElement('p');
    note.id = 'old-browser';
    note.setAttribute('role', 'alert');
    note.style.cssText = 'font-weight:700;color:var(--xba-bad-text,#942525)';
    note.textContent = 'لا تعمل هذه الأداة على إصدار جهازك الحالي. تحتاج إلى iOS 16.4 أو أحدث، أو متصفح محدّث على الكمبيوتر.';
    document.querySelector('.xba-lead').after(note);
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', show); else show();
})();
