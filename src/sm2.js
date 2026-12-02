// خوارزمية التكرار المتباعد SM-2 (مبسّطة ومعدّلة للمراجعة القرآنية).
// الجودة: 0-2 نسيت، 3 صعب، 4 جيد، 5 ممتاز.
import { addDays } from './dates.js';

export const MAX_INTERVAL = 30; // المحفوظ القرآني يحتاج مراجعة أقرب من التكرار العام: سقف 30 يومًا.
export const MIN_EASE = 1.3;

export function newCard(extra = {}) {
  return { ease: 2.5, interval: 0, reps: 0, lapses: 0, ...extra };
}

export function review(card, quality, today) {
  if (!Number.isInteger(quality) || quality < 0 || quality > 5) {
    throw new RangeError('quality must be an integer from 0 to 5');
  }
  let { ease, interval, reps, lapses } = card;
  if (quality < 3) {
    reps = 0;
    interval = 1;
    lapses += 1;
  } else {
    reps += 1;
    if (reps === 1) interval = 1;
    else if (reps === 2) interval = 3;
    else interval = Math.round(interval * ease);
  }
  ease = Math.max(MIN_EASE, ease + 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  interval = Math.min(interval, MAX_INTERVAL);
  return { ...card, ease: Number(ease.toFixed(2)), interval, reps, lapses, due: addDays(today, interval), lastGrade: quality, lastReviewed: today };
}
