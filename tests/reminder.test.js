import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeTime, getReminder, isReminderDue, reminderText, withReminder } from '../src/reminder.js';
import { createState } from '../src/plan.js';

const on = { enabled: true, time: '17:00', last: '' };

test('normalizeTime accepts HH:MM and rejects nonsense', () => {
  assert.equal(normalizeTime('7:05'), '07:05');
  assert.equal(normalizeTime('23:59'), '23:59');
  for (const bad of ['24:00', '12:60', 'abc', '', null, undefined, '12']) assert.equal(normalizeTime(bad), null);
});
test('getReminder fills defaults and repairs bad data', () => {
  assert.deepEqual(getReminder({}), { enabled: false, time: '17:00', last: '' });
  assert.deepEqual(getReminder({ reminder: { enabled: 'yes', time: '99:99', last: 5 } }), { enabled: false, time: '17:00', last: '' });
  assert.equal(getReminder({ reminder: { enabled: true, time: '06:30' } }).time, '06:30');
});
test('reminder is due only after the time, with work left, once a day', () => {
  assert.equal(isReminderDue(on, '2026-12-03', 16 * 60 + 59, 3), false);
  assert.equal(isReminderDue(on, '2026-12-03', 17 * 60, 3), true);
  assert.equal(isReminderDue(on, '2026-12-03', 20 * 60, 0), false);
  assert.equal(isReminderDue({ ...on, last: '2026-12-03' }, '2026-12-03', 20 * 60, 3), false);
  assert.equal(isReminderDue({ ...on, last: '2026-12-02' }, '2026-12-03', 20 * 60, 3), true);
  assert.equal(isReminderDue({ ...on, enabled: false }, '2026-12-03', 20 * 60, 3), false);
});
test('reminderText handles singular and plural', () => {
  assert.match(reminderText(1), /وحدة واحدة/);
  assert.match(reminderText(4), /4 وحدات/);
});
test('withReminder updates settings without mutating the state', () => {
  const s = createState({ firstSurah: 110, lastSurah: 114, today: '2026-12-03' });
  const n = withReminder(s, { enabled: true, time: '08:15' });
  assert.equal(n.settings.reminder.time, '08:15');
  assert.equal(n.settings.reminder.enabled, true);
  assert.equal(s.settings.reminder, undefined);
  assert.equal(n.settings.unitSize, s.settings.unitSize);
});
