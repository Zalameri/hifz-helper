import test from 'node:test';
import assert from 'node:assert/strict';
import { addSurahs, dueCards, canUndo, undoLast, splitSurah, buildQueue, createState, buildSession, markMemorised, gradeReview, streak, progress, weekActivity, unitLabel, unitId } from '../src/plan.js';
import { SURAHS } from '../src/surahs.js';
import { demoState } from '../src/demo.js';

const D = '2026-12-02';

test('splitSurah covers every ayah exactly once for all surahs and sizes', () => {
  for (const size of [3, 5, 7, 10]) {
    for (let s = 1; s <= 114; s++) {
      const units = splitSurah(s, size);
      assert.equal(units[0].from, 1);
      assert.equal(units.at(-1).to, SURAHS[s - 1][1]);
      for (let i = 1; i < units.length; i++) assert.equal(units[i].from, units[i - 1].to + 1);
    }
  }
});
test('short surah stays one unit; tiny tail merges', () => {
  assert.equal(splitSurah(112, 5).length, 1); // 4 ayahs
  const f = splitSurah(1, 5); // 7 ayahs <= 7.5
  assert.equal(f.length, 1);
  const u = splitSurah(78, 5); // 40 ayahs -> 8 units
  assert.equal(u.length, 8);
  const merged = splitSurah(79, 10); // 46 ayahs: 4 full units + tail of 6 -> kept
  assert.equal(merged.at(-1).to, 46);
});
test('buildQueue desc starts with the last surah, asc with the first', () => {
  const d = buildQueue({ firstSurah: 110, lastSurah: 114, direction: 'desc' });
  assert.equal(d[0].surah, 114);
  const a = buildQueue({ firstSurah: 110, lastSurah: 114, direction: 'asc' });
  assert.equal(a[0].surah, 110);
  assert.throws(() => buildQueue({ firstSurah: 5, lastSurah: 3 }), RangeError);
  assert.throws(() => buildQueue({ firstSurah: 0, lastSurah: 3 }), RangeError);
  assert.throws(() => buildQueue({ firstSurah: 1, lastSurah: 115 }), RangeError);
});
test('desc order keeps ayahs ascending inside a surah? no: units reversed, last unit first', () => {
  const d = buildQueue({ firstSurah: 78, lastSurah: 78, direction: 'desc' });
  assert.equal(d[0].to, 40);
});
test('session offers new units up to newPerDay and none after learning', () => {
  let s = createState({ firstSurah: 112, lastSurah: 114, direction: 'desc', today: D });
  let sess = buildSession(s, D);
  assert.equal(sess.newUnits.length, 1);
  assert.equal(unitLabel(sess.newUnits[0]), 'الناس 1–6');
  s = markMemorised(s, sess.newUnits[0], D);
  assert.equal(buildSession(s, D).newUnits.length, 0);
  assert.equal(buildSession(s, D).reviews.length, 0);
});
test('memorised unit comes back for review tomorrow', () => {
  let s = createState({ firstSurah: 112, lastSurah: 114, today: D });
  s = markMemorised(s, buildSession(s, D).newUnits[0], D);
  const tomorrow = buildSession(s, '2026-12-03');
  assert.equal(tomorrow.reviews.length, 1);
});
test('markMemorised twice is idempotent', () => {
  let s = createState({ firstSurah: 112, lastSurah: 114, today: D });
  const u = s.queue[0];
  s = markMemorised(s, u, D);
  const again = markMemorised(s, u, D);
  assert.equal(again, s);
  assert.equal(s.log[D].new, 1);
});
test('review backlog blocks new memorisation', () => {
  let s = createState({ firstSurah: 78, lastSurah: 114, today: D, settings: { backlogLimit: 3 } });
  for (const u of s.queue.slice(0, 5)) s = markMemorised(s, u, '2026-11-20');
  const sess = buildSession(s, D);
  assert.equal(sess.backlog, 5);
  assert.equal(sess.newBlocked, true);
  assert.equal(sess.newUnits.length, 0);
});
test('reviews are capped and the most overdue come first', () => {
  let s = createState({ firstSurah: 78, lastSurah: 114, today: D, settings: { maxReviews: 2, backlogLimit: 99 } });
  s = markMemorised(s, s.queue[0], '2026-11-10');
  s = markMemorised(s, s.queue[1], '2026-11-01');
  s = markMemorised(s, s.queue[2], '2026-11-20');
  const r = buildSession(s, D).reviews;
  assert.equal(r.length, 2);
  assert.equal(r[0].id, unitId(s.queue[1]));
});
test('grading a review reschedules it and logs it', () => {
  let s = createState({ firstSurah: 112, lastSurah: 114, today: D });
  const u = s.queue[0];
  s = markMemorised(s, u, D);
  s = gradeReview(s, unitId(u), 4, '2026-12-03');
  assert.equal(s.cards[unitId(u)].due, '2026-12-04');
  assert.equal(s.log['2026-12-03'].reviews, 1);
  assert.throws(() => gradeReview(s, 'nope', 4, D));
});
test('streak counts consecutive days and survives an unfinished today', () => {
  const log = { '2026-12-01': { new: 1, reviews: 0 }, '2026-11-30': { new: 0, reviews: 2 }, '2026-11-28': { new: 1, reviews: 0 } };
  assert.equal(streak(log, '2026-12-02'), 2);
  assert.equal(streak({ ...log, '2026-12-02': { new: 0, reviews: 1 } }, '2026-12-02'), 3);
  assert.equal(streak(log, '2026-12-05'), 0);
  assert.equal(streak({}, D), 0);
});
test('progress numbers are consistent', () => {
  let s = createState({ firstSurah: 112, lastSurah: 114, today: D });
  assert.equal(progress(s, D).percent, 0);
  s = markMemorised(s, s.queue[0], D);
  const p = progress(s, D);
  assert.equal(p.units, 1);
  assert.equal(p.ayahs, 6);
  assert.equal(p.totalAyahs, 15);
  assert.equal(p.percent, 40);
});
test('demo state is valid and has reviews due today', () => {
  const s = demoState(D);
  assert.ok(Object.keys(s.cards).length > 5);
  assert.ok(buildSession(s, D).reviews.length > 0);
  assert.ok(progress(s, D).streak > 0);
});

test('addSurahs appends new surahs, skips surahs already planned, keeps progress', () => {
  let st = createState({ firstSurah: 112, lastSurah: 114, direction: 'desc', today: D });
  st = markMemorised(st, st.queue[0], D);
  const before = st.queue.length;
  const next = addSurahs(st, { firstSurah: 110, lastSurah: 112, direction: 'asc' });
  assert.deepEqual([...new Set(next.queue.slice(before).map((u) => u.surah))], [110, 111]);
  assert.equal(next.cards, st.cards);
  assert.equal(next.log, st.log);
  assert.equal(next.queue.length, before + 2);
  assert.equal(st.queue.length, before); // input not mutated
  const ids = next.queue.map(unitId);
  assert.equal(new Set(ids).size, ids.length);
});
test('addSurahs returns the same state when nothing is new and rejects bad ranges', () => {
  const st = createState({ firstSurah: 112, lastSurah: 114, today: D });
  assert.equal(addSurahs(st, { firstSurah: 113, lastSurah: 114 }), st);
  assert.throws(() => addSurahs(st, { firstSurah: 5, lastSurah: 2 }), RangeError);
});
test('added surahs appear in today\'s session once the plan was finished', () => {
  let st = createState({ firstSurah: 112, lastSurah: 112, today: D });
  st = markMemorised(st, st.queue[0], D);
  assert.equal(buildSession(st, D).remainingNew, 0);
  st = addSurahs(st, { firstSurah: 111, lastSurah: 111 });
  assert.equal(buildSession(st, '2026-12-03').remainingNew, 1);
});

test('undoLast reverts a new memorisation: card removed and counter back to zero', () => {
  const s0 = createState({ firstSurah: 112, lastSurah: 114, today: D });
  const unit = buildSession(s0, D).newUnits[0];
  const s1 = markMemorised(s0, unit, D);
  assert.equal(Object.keys(s1.cards).length, 1);
  const s2 = undoLast(s1);
  assert.deepEqual(s2.cards, {});
  assert.equal(s2.log[D].new, 0);
  assert.equal(s2.last, undefined);
  assert.equal(buildSession(s2, D).newUnits[0].surah, unit.surah); // the unit is offered again
});
test('undoLast reverts a review rating: the old card and counter come back', () => {
  const s0 = demoState(D);
  const { id } = dueCards(s0, D)[0];
  const card = s0.cards[id];
  const s1 = gradeReview(s0, id, 1, D);
  assert.notDeepEqual(s1.cards[id], card);
  const s2 = undoLast(s1);
  assert.deepEqual(s2.cards[id], card);
  assert.equal(s2.log[D].reviews, (s0.log[D]?.reviews ?? 0));
});
test('undoLast is one level only and does nothing without history or with a broken record', () => {
  const s0 = demoState(D);
  assert.equal(canUndo(s0), false);
  assert.equal(undoLast(s0), s0);
  const card = dueCards(s0, D)[0];
  const once = undoLast(gradeReview(s0, card.id, 4, D));
  assert.equal(canUndo(once), false);
  assert.equal(canUndo({ ...s0, last: { type: 'review', id: card.id, prev: null, date: D } }), false);
  assert.equal(canUndo({ ...s0, last: { type: 'new', id: 'x:1-2', date: D } }), false);
});

test('weekActivity returns 7 days, oldest first, today last, zeros for empty days', () => {
  const log = { '2026-12-02': { new: 1, reviews: 3 }, '2026-11-30': { new: 0, reviews: 2 }, '2026-11-20': { new: 5, reviews: 5 } };
  const w = weekActivity(log, D);
  assert.equal(w.length, 7);
  assert.equal(w[0].date, '2026-11-26');
  assert.equal(w[6].date, D);
  assert.equal(w[6].total, 4);
  assert.equal(w[4].total, 2);
  assert.equal(w[5].total, 0);
  assert.ok(!w.some((d) => d.date === '2026-11-20'));
});

test('weekActivity works with an empty log and does not change it', () => {
  const log = {};
  assert.deepEqual(weekActivity(log, D).map((d) => d.total), [0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(log, {});
});
