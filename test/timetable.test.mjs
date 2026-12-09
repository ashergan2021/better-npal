import { test } from 'node:test';
import assert from 'node:assert/strict';

await import('../src/routes.js');
await import('../src/timetable.js');
const T = globalThis.NPL.timetable;

const slot = (day, start, end, extra) => ({ day, start, end, code: 'QX 1', title: 'Ethics', type: 'Lecture', section: 'L1', room: 'LT 1', ...extra });
const schedule = { term: 'October Semester 2026', slots: [slot(0, '09:00', '11:00'), slot(3, '14:00', '15:00')], online: [] };
const week = { monday: '2026-12-07', sessions: [{ date: '2026-12-08', start: '10:00', end: '12:00', code: 'QX 2', title: 'Law', type: 'Tutorial' }], online: [] };

test('NPal’s dated week is used for its own week, exactly', () => {
  const p = T.plan(week, schedule, new Date(2026, 11, 8, 9, 0));
  assert.equal(p.exact, true);
  assert.equal(p.label, 'This week');
  assert.deepEqual(p.sessions.map((s) => s.title), ['Law']);
});

test('once this week’s classes are over, next week’s usual timetable shows', () => {
  const p = T.plan(week, schedule, new Date(2026, 11, 8, 12, 0));
  assert.equal(p.label, 'Next week');
  assert.equal(p.exact, false);
  assert.deepEqual(p.sessions.map((s) => [s.date, s.usual]), [['2026-12-14', true], ['2026-12-17', true]]);
});

test('an old saved week falls back to the usual one, never to stale dates', () => {
  const p = T.plan(week, schedule, new Date(2026, 11, 15, 8, 0));
  assert.equal(p.exact, false);
  assert.deepEqual(p.sessions.map((s) => s.date), ['2026-12-14', '2026-12-17']);
});

test('a finished semester is not repeated', () => {
  assert.equal(T.plan(week, schedule, new Date(2027, 3, 20)), null);
  assert.equal(T.plan(null, { ...schedule, term: 'Something else' }, new Date(2026, 11, 8)), null);
});

test('a class outside its first and last session dates is left out', () => {
  const s = { ...schedule, slots: [slot(0, '09:00', '10:00', { first: '2026-10-19', last: '2026-11-30' }), slot(1, '09:00', '10:00', { first: '2026-12-01', last: '2027-01-19' })] };
  assert.deepEqual(T.usualWeek(s, new Date(2026, 11, 7)).map((x) => x.date), ['2026-12-08']);
});

test('now, next and the countdown', () => {
  const list = [{ date: '2026-12-08', start: '09:00', end: '11:00' }, { date: '2026-12-08', start: '14:00', end: '15:00' }, { date: '2026-12-09', start: '09:00', end: '10:00' }];
  const at = (h, m) => new Date(2026, 11, 8, h, m);
  assert.equal(T.nowAndNext(list, at(10, 0)).current, list[0]);
  assert.equal(T.nowAndNext(list, at(10, 0)).next, list[1]);
  assert.equal(T.nowAndNext(list, at(11, 0)).current, null);
  assert.equal(T.until(list[1], at(13, 45)), 'in 15 min');
  assert.equal(T.until(list[1], at(11, 30)), 'in 2 h 30 min');
  assert.equal(T.until(list[2], at(16, 0)), 'tomorrow');
});

test('times read naturally', () => {
  assert.equal(T.fmtTime('14:30'), '2:30 pm');
  assert.equal(T.fmtRange('09:00', '11:00'), '9–11 am');
  assert.equal(T.fmtRange('11:00', '13:00'), '11 am–1 pm');
});

test('the Overview’s one-liner teases about the timetable, and only when it is exact', () => {
  const at = (d, h, m) => new Date(2026, 11, d, h, m);
  const say = (now, w = week) => T.quip(T.plan(w, schedule, now), w, now);
  assert.equal(say(at(8, 10, 30)), 'Shouldn’t you be in Law right now?');
  assert.equal(say(at(8, 9, 50)), 'Law starts in 10 min. Walk faster.');
  assert.equal(say(at(8, 8, 0)), 'Free till 10 am. Kopi?');
  assert.equal(say(at(8, 13, 0)), 'Done for today. Go home.');
  assert.equal(say(at(9, 13, 0)), 'No classes today. Don’t spend it all on NPal.');
  assert.equal(say(at(12, 13, 0)), 'It’s the weekend. NPal will still be here on Monday.');
  assert.equal(say(at(9, 2, 5)), 'It’s 2:05 am. NPal can wait. Sleep can’t.');
  // A saved week from an earlier Monday is not exact, so no claims about classes.
  assert.equal(say(at(15, 9, 30)), null);
  assert.equal(say(at(8, 10, 30), null), null);
});

test('a test or exam today or tomorrow takes over the one-liner', () => {
  const at = (d, h, m) => new Date(2026, 11, d, h, m);
  const papers = [{ date: '2026-12-09', title: 'Economics', kind: 'Exam' }];
  const say = (now) => T.quip(T.plan(week, schedule, now), week, now, papers);
  assert.equal(say(at(9, 13, 0)), 'Economics today. You’ve got this.');
  assert.equal(say(at(9, 1, 30)), 'It’s 1:30 am and Economics is today. Sleep. Now.');
  assert.equal(say(at(8, 10, 30)), 'Shouldn’t you be in Law right now?', 'class first, the paper is tomorrow');
  assert.equal(say(at(8, 13, 0)), 'Economics is tomorrow. Early night?');
});

test('attendance: hours missed out of the class hours held since the semester began', () => {
  const sch = { term: 'October Semester 2026', slots: [
    { day: 1, start: '10:00', end: '13:00', code: 'QX 1', section: 'PA01', title: 'Introduction to AI' },
    { day: 4, start: '15:00', end: '17:00', code: 'QX 1', section: 'LA01', title: 'Introduction to AI' },
    { day: 0, start: '09:00', end: '11:00', code: 'QX 2', section: 'LA01', title: 'Law', first: '2026-11-02', last: '2026-11-30' }] };
  assert.equal(T.termStart(sch, sch.term), '2026-11-02', 'NPal’s own first date wins');
  assert.equal(T.termStart({ slots: [] }, 'October Semester 2026'), '2026-10-19');
  assert.equal(T.termStart({ slots: [] }, 'April Semester 2027'), '2027-04-19');
  const now = new Date(2026, 11, 8, 10, 20); // Tuesday; today's 10 am class isn't over
  const absent = [
    { code: 'QX 1', title: 'Introduction to AI', section: 'PA01', date: '2026-12-01', start: '10:00', end: '13:00' },
    { code: 'QX 1', title: 'Introduction to AI', section: 'LA01', date: '2026-11-27', start: '', end: '', reason: 'Medical leave' },
    { code: 'QX 2', title: 'Law', section: 'LA01', date: '2026-11-30', start: '9:00AM', end: '11:00AM' }];
  const list = T.attendance(sch, absent, now, '2026-10-19');
  assert.deepEqual(list.map((m) => m.title), ['Law', 'Introduction to AI'], 'lowest first');
  const [law, ai] = list;
  // AI: 7 Tuesdays x 3 h + 7 Fridays x 2 h = 35 h held; 3 h + 2 h (the slot's length) missed.
  assert.deepEqual([ai.title, ai.held, ai.missed, ai.count, ai.pct], ['Introduction to AI', 35, 5, 2, 86]);
  // Law: Mondays 2 Nov to 30 Nov only = 5 x 2 h; 2 h missed.
  assert.deepEqual([law.held, law.missed, law.pct], [10, 2, 80]);
  assert.equal(T.attendance(sch, [], new Date(2026, 9, 19, 8, 0), '2026-10-19').every((m) => m.pct === null), true, 'nothing held yet');
  // An absence before the start date moves the start back.
  const early = T.attendance(sch, [{ code: 'QX 1', title: 'Introduction to AI', section: 'PA01', date: '2026-10-13', start: '10:00', end: '13:00' }], now, '2026-10-19');
  assert.equal(early.find((m) => m.code === 'QX 1').held, 35 + 3 + 2);
});
