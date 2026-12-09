import { test } from 'node:test';
import assert from 'node:assert/strict';

await import('../src/timetable.js');
await import('../src/views.js');
const { lanes } = globalThis.NPL.views;
const c = (start, end) => ({ start, end });
const show = (list) => lanes(list).map(({ s, lane, of }) => [s.start, lane, of]);

test('classes that overlap sit side by side; the rest use the full width', () => {
  assert.deepEqual(show([c('09:00', '11:00'), c('11:00', '12:00')]), [['09:00', 0, 1], ['11:00', 0, 1]]);
  assert.deepEqual(show([c('10:00', '12:00'), c('09:00', '11:00'), c('11:00', '12:00'), c('14:00', '15:00')]), [['09:00', 0, 2], ['10:00', 1, 2], ['11:00', 0, 2], ['14:00', 0, 1]]);
  assert.deepEqual(show([]), []);
});
