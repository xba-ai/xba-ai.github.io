// يقدّر الوقت المتبقي من سرعة الجهاز نفسه أثناء المعالجة. الأزمنة بالمللي ثانية، والناتج بالثواني.
const warmUp = 1500;
const shortest = 2000;
const longest = 8000;

export function timeLeft() {
  let last = 0;
  let started = null;
  let samples = [];
  return (progress, now) => {
    if (!(progress >= 0 && progress < 1)) return null;
    // يرسل المحرك أحيانًا قيمة قديمة قبل أن يبدأ. إذا رجع التقدّم إلى الوراء نبدأ الحساب من جديد.
    if (started === null || progress < last) {
      started = now;
      samples = [];
    }
    last = progress;
    if (now - started < warmUp) return null;
    samples.push({ progress, now });
    while (samples.length > 2 && now - samples[1].now >= longest) samples.shift();
    const span = now - samples[0].now;
    const done = progress - samples[0].progress;
    return span >= shortest && done > 0 ? (1 - progress) * span / done / 1000 : null;
  };
}

export function timeText(seconds) {
  if (seconds <= 10) return 'أقل من 10 ثوانٍ';
  if (seconds <= 50) return 'نحو ' + Math.ceil(seconds / 10) * 10 + ' ثانية';
  if (seconds <= 75) return 'نحو دقيقة';
  if (seconds <= 105) return 'نحو دقيقة ونصف';
  const minutes = Math.round(seconds / 60);
  if (minutes === 2) return 'نحو دقيقتين';
  if (minutes <= 10) return 'نحو ' + minutes + ' دقائق';
  return minutes < 60 ? 'نحو ' + minutes + ' دقيقة' : 'أكثر من ساعة';
}
