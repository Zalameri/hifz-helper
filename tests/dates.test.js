import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, diffDays, todayLocal } from '../src/dates.js';

test('addDays crosses month, year and leap day', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(addDays('2026-12-02', -2), '2026-11-30');
});
test('diffDays', () => {
  assert.equal(diffDays('2026-12-05', '2026-12-02'), 3);
  assert.equal(diffDays('2026-12-02', '2026-12-05'), -3);
});
test('todayLocal formats with padding', () => {
  assert.equal(todayLocal(new Date(2026, 0, 5)), '2026-01-05');
});
