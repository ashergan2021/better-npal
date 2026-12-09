import { test } from 'node:test';
import assert from 'node:assert/strict';

await import('../src/routes.js');
await import('../src/timetable.js');
await import('../src/parsers.js');
await import('../src/calendar.js');
const C = globalThis.NPL.calendar;

const now = new Date(2026, 11, 8, 10, 0);
const slot = (day, start, end, extra) => ({ day, start, end, code: 'QX 1', title: 'Ethics, Law; and AI', type: 'Lecture', section: 'L1', room: 'LT 1', ...extra });
const schedule = { term: 'October Semester 2026', slots: [slot(0, '09:00', '11:00', { first: '2026-10-19', last: '2027-02-15' }), slot(3, '14:00', '15:00')], online: [{ code: 'QX 9' }] };
const week = { monday: '2026-12-07', sessions: [{ date: '2026-12-07', start: '10:00', end: '12:00', code: 'QX 1', title: 'Ethics, Law; and AI', type: 'Lecture', section: 'L1', room: 'LT 2' }], online: [] };
const exams = { published: true, rows: [{ date: '2027-02-22', time: '9:00 AM', title: 'Economics', venue: 'Hall A', seat: '12' }, { date: '2027-02-24', time: '', title: 'Databases', venue: '', seat: '' }] };
const lines = (text) => text.replace(/\r\n /g, '').split('\r\n');

test('the usual week repeats weekly, from NPal’s own first and last dates when it has them', () => {
  const ics = lines(C.ics({ schedule, week }, now));
  assert.ok(ics.includes('DTSTART;TZID=Asia/Singapore:20261019T090000'));
  assert.ok(ics.includes('RRULE:FREQ=WEEKLY;BYDAY=MO;UNTIL=20270215T155959Z'));
  // No dates from NPal: from this week to the end of the semester.
  assert.ok(ics.includes('DTSTART;TZID=Asia/Singapore:20261210T140000'));
  assert.ok(ics.includes('RRULE:FREQ=WEEKLY;BYDAY=TH;UNTIL=20270228T155959Z'));
});

test('NPal’s exact week replaces the usual one for its own dates', () => {
  const ics = lines(C.ics({ schedule, week }, now));
  assert.ok(ics.includes('EXDATE;TZID=Asia/Singapore:20261207T090000'));
  assert.ok(ics.includes('EXDATE;TZID=Asia/Singapore:20261210T140000'));
  assert.ok(ics.includes('DTSTART;TZID=Asia/Singapore:20261207T100000'));
  assert.ok(ics.includes('LOCATION:LT 2'));
  assert.equal(ics.filter((l) => l === 'BEGIN:VEVENT').length, 3, 'online lessons have no times, so they are left out');
});

test('tests and exams: timed when NPal gives a time, all-day when not', () => {
  const ics = lines(C.ics({ exams }, now));
  assert.ok(ics.includes('SUMMARY:Exam: Economics'));
  assert.ok(ics.includes('DTSTART;TZID=Asia/Singapore:20270222T090000'));
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20270224'));
  assert.ok(ics.includes('DESCRIPTION:Seat 12'));
});

test('the file follows the calendar format: escaped text, short lines, CRLF, stable ids', () => {
  const text = C.ics({ schedule, week, exams }, now);
  assert.ok(text.startsWith('BEGIN:VCALENDAR\r\n') && text.endsWith('END:VCALENDAR\r\n'));
  assert.ok(text.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75));
  assert.ok(lines(text).includes('SUMMARY:Ethics\\, Law\\; and AI (Lecture)'));
  assert.equal(text, C.ics({ schedule, week, exams }, now), 'the same data makes the same file');
  const uids = lines(text).filter((l) => l.startsWith('UID:'));
  assert.equal(new Set(uids).size, uids.length);
  assert.equal(C.events({}, now).length, 0);
});
