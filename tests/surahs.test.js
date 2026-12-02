import test from 'node:test';
import assert from 'node:assert/strict';
import { SURAHS, TOTAL_AYAHS } from '../src/surahs.js';

test('114 surahs and 6236 ayahs', () => {
  assert.equal(SURAHS.length, 114);
  assert.equal(TOTAL_AYAHS, 6236);
});
test('known surah lengths', () => {
  assert.deepEqual(SURAHS[0], ['الفاتحة', 7]);
  assert.equal(SURAHS[1][1], 286);
  assert.equal(SURAHS[113][1], 6);
});
