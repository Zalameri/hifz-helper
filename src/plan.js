// تقسيم السور إلى وحدات حفظ، وبناء جلسة اليوم، وإحصاءات التقدم.
import { SURAHS } from './surahs.js';
import { newCard, review } from './sm2.js';
import { addDays, diffDays } from './dates.js';

export const DEFAULT_SETTINGS = { unitSize: 5, newPerDay: 1, maxReviews: 20, backlogLimit: 10 };

// يقسم سورة إلى وحدات متتالية لا تتجاوز حدود السورة.
// السورة القصيرة (حتى 1.5 × الحجم) تبقى وحدة واحدة، وآخر قطعة صغيرة (< نصف الحجم) تُدمج مع ما قبلها.
export function splitSurah(surah, size) {
  const count = SURAHS[surah - 1][1];
  if (count <= size * 1.5) return [{ surah, from: 1, to: count }];
  const units = [];
  for (let from = 1; from <= count; from += size) units.push({ surah, from, to: Math.min(from + size - 1, count) });
  const last = units[units.length - 1];
  if (units.length > 1 && last.to - last.from + 1 < size / 2) {
    units.pop();
    units[units.length - 1].to = count;
  }
  return units;
}

export const unitId = (u) => `${u.surah}:${u.from}-${u.to}`;

export function unitLabel(u) {
  const name = SURAHS[u.surah - 1][0];
  return u.from === u.to ? `${name} ${u.from}` : `${name} ${u.from}–${u.to}`;
}

// ينشئ خطة: سور من firstSurah إلى lastSurah. direction: 'desc' يبدأ بالأخيرة (مثل جزء عمّ: الناس ثم الفلق ...).
export function buildQueue({ firstSurah, lastSurah, direction = 'desc', unitSize = DEFAULT_SETTINGS.unitSize }) {
  if (!(firstSurah >= 1 && lastSurah <= 114 && firstSurah <= lastSurah)) {
    throw new RangeError('invalid surah range');
  }
  const surahs = [];
  for (let s = firstSurah; s <= lastSurah; s++) surahs.push(s);
  if (direction === 'desc') surahs.reverse();
  return surahs.flatMap((s) => {
    const units = splitSurah(s, unitSize);
    return direction === 'desc' ? units.reverse() : units;
  });
}

export function createState({ firstSurah, lastSurah, direction, settings = {}, today }) {
  const s = { ...DEFAULT_SETTINGS, ...settings };
  return {
    version: 1,
    createdOn: today,
    settings: s,
    queue: buildQueue({ firstSurah, lastSurah, direction, unitSize: s.unitSize }),
    cards: {},
    log: {},
  };
}

// يضيف سورًا جديدة في آخر الخطة الحالية دون تكرار: أي سورة موجودة في الخطة تُتجاهل.
// لا يلمس البطاقات ولا السجل، فيبقى تقدمك كما هو. يرجع نفس الحالة لو ما بقي شيء جديد.
export function addSurahs(state, { firstSurah, lastSurah, direction = 'desc' }) {
  const have = new Set(state.queue.map((u) => u.surah));
  const fresh = buildQueue({ firstSurah, lastSurah, direction, unitSize: state.settings.unitSize }).filter((u) => !have.has(u.surah));
  return fresh.length ? { ...state, queue: [...state.queue, ...fresh] } : state;
}

export function dueCards(state, today) {
  return Object.entries(state.cards)
    .filter(([, c]) => c.due <= today)
    .sort((a, b) => a[1].due.localeCompare(b[1].due) || a[1].ease - b[1].ease)
    .map(([id, c]) => ({ id, ...c }));
}

// جلسة اليوم. القاعدة الذكية: لو تراكمت المراجعات (أكثر من backlogLimit) نوقف الحفظ الجديد
// حتى تنتهي المراجعة، لأن المحفوظ القديم أهم من إضافة جديد فوقه.
export function buildSession(state, today) {
  const { maxReviews, backlogLimit, newPerDay } = state.settings;
  const due = dueCards(state, today);
  const reviews = due.slice(0, maxReviews);
  const doneNewToday = state.log[today]?.new ?? 0;
  const pending = state.queue.filter((u) => !state.cards[unitId(u)]);
  const blocked = due.length > backlogLimit;
  const room = Math.max(0, newPerDay - doneNewToday);
  const newUnits = blocked ? [] : pending.slice(0, room);
  return { reviews, newUnits, backlog: due.length, newBlocked: blocked, remainingNew: pending.length };
}

function bump(state, today, key) {
  const day = state.log[today] ?? { new: 0, reviews: 0 };
  return { ...state, log: { ...state.log, [today]: { ...day, [key]: day[key] + 1 } } };
}

export function markMemorised(state, unit, today) {
  const id = unitId(unit);
  if (state.cards[id]) return state;
  const card = newCard({ ...unit, due: addDays(today, 1), learnedOn: today });
  const last = { type: 'new', id, prev: null, date: today };
  return bump({ ...state, cards: { ...state.cards, [id]: card }, last }, today, 'new');
}

export function gradeReview(state, id, quality, today) {
  const card = state.cards[id];
  if (!card) throw new Error(`unknown card ${id}`);
  const last = { type: 'review', id, prev: card, date: today };
  const next = { ...state, cards: { ...state.cards, [id]: review(card, quality, today) }, last };
  return bump(next, today, 'reviews');
}

// تراجع عن آخر إجراء فقط (ضغطة غلط على «حفظتها» أو على تقييم المراجعة). يرجّع البطاقة والعدّاد اليومي كما كانا.
export function canUndo(state) {
  const l = state.last;
  if (!l || !state.cards[l.id] || !state.log[l.date]) return false;
  return l.type === 'new' || (l.type === 'review' && typeof l.prev === 'object' && l.prev !== null);
}

export function undoLast(state) {
  if (!canUndo(state)) return state;
  const { last } = state;
  const cards = { ...state.cards };
  if (last.type === 'new') delete cards[last.id];
  else cards[last.id] = last.prev;
  const key = last.type === 'new' ? 'new' : 'reviews';
  const day = state.log[last.date];
  const log = { ...state.log, [last.date]: { ...day, [key]: Math.max(0, day[key] - 1) } };
  const { last: _drop, ...rest } = state;
  return { ...rest, cards, log };
}

// الأيام المتتالية التي فيها نشاط. لو ما سجّلتِ اليوم بعد، لا ينقطع الرقم حتى نهاية اليوم.
export function streak(log, today) {
  const active = (d) => (log[d]?.new ?? 0) + (log[d]?.reviews ?? 0) > 0;
  let day = active(today) ? today : addDays(today, -1);
  let n = 0;
  while (active(day)) {
    n += 1;
    day = addDays(day, -1);
  }
  return n;
}

// نشاط آخر 7 أيام (الأقدم أولًا، واليوم آخرًا): كم وحدة جديدة وكم مراجعة في كل يوم.
export function weekActivity(log, today) {
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i - 6);
    const n = log[date]?.new ?? 0;
    const r = log[date]?.reviews ?? 0;
    return { date, new: n, reviews: r, total: n + r };
  });
}

export function progress(state, today) {
  const cards = Object.values(state.cards);
  const ayahs = cards.reduce((s, c) => s + (c.to - c.from + 1), 0);
  const total = state.queue.reduce((s, u) => s + (u.to - u.from + 1), 0);
  const weak = cards.filter((c) => c.lapses > 0 && c.ease < 2.2).length;
  const next = cards.length ? Math.min(...cards.map((c) => c.due)) : null;
  return {
    units: cards.length,
    totalUnits: state.queue.length,
    ayahs,
    totalAyahs: total,
    percent: total ? Math.round((ayahs / total) * 100) : 0,
    weak,
    nextDue: next,
    daysToFinish: Math.ceil((state.queue.length - cards.length) / Math.max(1, state.settings.newPerDay)),
    streak: streak(state.log, today),
    overdue: cards.filter((c) => diffDays(today, c.due) > 0).length,
  };
}
