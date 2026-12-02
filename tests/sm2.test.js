import test from 'node:test';
import assert from 'node:assert/strict';
import { newCard, review, MAX_INTERVAL, MIN_EASE } from '../src/sm2.js';

test('first good review: 1 day, then 3 days', () => {
  let c = review(newCard(), 4, '2026-12-02');
  assert.equal(c.interval, 1);
  assert.equal(c.due, '2026-12-03');
  c = review(c, 4, '2026-12-03');
  assert.equal(c.interval, 3);
  assert.equal(c.due, '2026-12-06');
});
test('later reviews multiply by ease', () => {
  let c = newCard({ interval: 3, reps: 2, ease: 2.5 });
  c = review(c, 5, '2026-12-06');
  assert.equal(c.interval, 8);
});
test('forgetting resets reps, adds a lapse, due tomorrow', () => {
  const c = review(newCard({ interval: 10, reps: 4 }), 1, '2026-12-02');
  assert.equal(c.reps, 0);
  assert.equal(c.lapses, 1);
  assert.equal(c.due, '2026-12-03');
});
test('ease never drops below the minimum', () => {
  let c = newCard();
  for (let i = 0; i < 20; i++) c = review(c, 3, '2026-12-02');
  assert.ok(c.ease >= MIN_EASE);
});
test('interval is capped', () => {
  const c = review(newCard({ interval: 29, reps: 5, ease: 2.5 }), 5, '2026-12-02');
  assert.equal(c.interval, MAX_INTERVAL);
});
test('rejects invalid quality and does not mutate input', () => {
  const c = newCard();
  assert.throws(() => review(c, 6, '2026-12-02'), RangeError);
  assert.throws(() => review(c, 2.5, '2026-12-02'), RangeError);
  review(c, 4, '2026-12-02');
  assert.equal(c.reps, 0);
});
