// بيانات تجريبية: خطة جزء عمّ (من الناس إلى النبأ) وقد حُفظ جزء منها قبل 12 يومًا، فيها مراجعات متأخرة وسجل نشاط.
import { createState, markMemorised, gradeReview } from './plan.js';
import { addDays } from './dates.js';

export function demoState(today) {
  let s = createState({ firstSurah: 78, lastSurah: 114, direction: 'desc', today: addDays(today, -12), settings: { newPerDay: 2 } });
  const start = addDays(today, -12);
  for (let d = 0; d <= 11; d++) {
    const day = addDays(start, d);
    if (d === 7) continue; // يوم فاته
    for (const u of s.queue.filter((q) => !s.cards[`${q.surah}:${q.from}-${q.to}`]).slice(0, 1)) s = markMemorised(s, u, day);
    const due = Object.entries(s.cards).filter(([, c]) => c.due <= day).slice(0, 4);
    for (const [id, c] of due) s = gradeReview(s, id, (c.reps + d) % 5 === 0 ? 2 : 4, day);
  }
  const { last: _drop, ...clean } = s; // العينة ما فيها «تراجع»: هي بيانات جاهزة
  return clean;
}
