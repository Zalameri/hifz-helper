import test from 'node:test';
import assert from 'node:assert/strict';
import { loadState, saveState, clearState, exportJson, importJson } from '../src/store.js';
import { createState } from '../src/plan.js';

const fake = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
const S = createState({ firstSurah: 110, lastSurah: 114, today: '2026-12-02' });

test('save then load round-trips', () => {
  const st = fake();
  assert.equal(loadState(st), null);
  assert.equal(saveState(st, S), true);
  assert.deepEqual(loadState(st), S);
  clearState(st);
  assert.equal(loadState(st), null);
});
test('corrupt or foreign data loads as null', () => {
  const st = fake();
  st.setItem('hifz-helper:v1', '{not json');
  assert.equal(loadState(st), null);
  st.setItem('hifz-helper:v1', JSON.stringify({ version: 2 }));
  assert.equal(loadState(st), null);
});
test('storage failures do not throw', () => {
  const bad = { getItem() { throw new Error('x'); }, setItem() { throw new Error('quota'); }, removeItem() { throw new Error('x'); } };
  assert.equal(loadState(bad), null);
  assert.equal(saveState(bad, S), false);
  clearState(bad);
});
test('export/import round-trip and rejects bad files', () => {
  assert.deepEqual(importJson(exportJson(S)), S);
  assert.throws(() => importJson('{"version":1}'));
  assert.throws(() => importJson('nope'));
});
