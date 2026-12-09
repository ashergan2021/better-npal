import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import * as P from './fixtures/pages.mjs';

await import('../src/routes.js');
await import('../src/parsers.js');
const { READERS, record, titleCase, num, isoDate, clock, lessonType, room } = globalThis.NPL.parsers;
const doc = (html) => new JSDOM(html).window.document;
const NOW = new Date(2026, 11, 8);

test('weekly schedule: every class lands on its own day with its real length', () => {
  const w = READERS.week(doc(P.week(NOW)));
  assert.equal(w.monday, '2026-12-07');
  assert.deepEqual(w.sessions.map((s) => [s.date, s.start, s.end, s.code, s.section, s.type]), [
    ['2026-12-07', '09:00', '11:00', 'QX 10101', 'LA01', 'Lecture'],
    ['2026-12-10', '09:00', '10:00', 'QX 10202', 'LA01', 'Lecture'],
    ['2026-12-08', '10:00', '13:00', 'QX 10303', 'PA01', 'Practical'],
    ['2026-12-09', '10:00', '12:00', 'QX 10101', 'TA01', 'Tutorial'],
    ['2026-12-10', '10:00', '12:00', 'QX 10505', 'WA02', 'Workshop'],
    ['2026-12-07', '13:00', '15:00', 'QX 10202', 'TA01', 'Tutorial'],
    ['2026-12-11', '15:00', '17:00', 'QX 10303', 'LA01', 'Lecture']
  ]);
  assert.equal(w.sessions[0].title, 'Design Thinking and UX');
  assert.equal(w.sessions[0].room, 'Blk 99 #01-01');
  assert.equal(w.sessions[1].room, 'LT 90');
});

test('online lessons keep their module name and weekly hours', () => {
  assert.deepEqual(READERS.week(doc(P.week(NOW))).online, [
    { code: 'QX 10606', section: 'LB09', title: 'World Issues Online', hours: 2 },
    { code: 'QX 10505', section: 'LB02', title: 'Business Communication', hours: 1.5 }
  ]);
});

test('half-hour rows under one time label split the hour', () => {
  const html = `<span id="N_CTT_004_WRK_DESCR1">October Semester 2026</span><table id="WEEKLY_SCHED_HTMLAREA"><tr><th>Time</th><th>Monday</th><th>Tuesday</th></tr>
    <tr><td rowspan="2">8:00AM</td><td></td><td></td></tr>
    <tr><td rowspan="3"><b>QX 1 T01</b></td><td></td></tr>
    <tr><td rowspan="2">9:00AM</td><td></td></tr><tr><td><b>QX 2 L01</b></td></tr><tr></tr></table>`;
  assert.deepEqual(READERS.schedule(doc(html)).slots.map((s) => [s.day, s.start, s.end, s.code]), [[0, '08:30', '10:00', 'QX 1'], [1, '09:30', '10:00', 'QX 2']]);
});

test('class schedule: first and last session dates are kept when NPal shows them', () => {
  const grid = P.timetableGrid((i) => ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][i], [{ day: 5, start: 17, len: 1, code: 'QX 1 T01', title: 'X', room: 'LT 1', dates: '19/10/2026 - 30/11/2026' }]);
  const s = READERS.schedule(doc(P.frame('x', '<span id="N_CTT_004_WRK_DESCR1">October Semester 2026</span>' + grid))).slots[0];
  assert.deepEqual([s.day, s.start, s.end, s.first, s.last], [5, '17:00', '18:00', '2026-10-19', '2026-11-30']);
});

test('a venue in an unusual format is still found, and a lecturer is never taken for one', () => {
  const at = (room) => READERS.schedule(doc(P.frame('x', '<span id="N_CTT_004_WRK_DESCR1">October Semester 2026</span>' + P.timetableGrid((i) => ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][i], [{ day: 0, start: 9, len: 1, code: 'QX 1 T01', title: 'X', room, dates: '19/10/2026 - 30/11/2026' }])))).slots[0].room;
  assert.equal(at('HUB AB-123'), 'HUB AB-123');
  assert.equal(at('TO BE CONFIRMED'), '');
});

test('NP’s passing grades count towards credit units; a fail does not', () => {
  const { passed } = globalThis.NPL.parsers;
  for (const grade of ['AD', 'AD*', 'A+', 'B', 'C+', 'D', 'PM', 'PX']) assert.equal(passed({ grade }), true, grade);
  for (const grade of ['F', '', 'NA']) assert.equal(passed({ grade }), false, grade);
  assert.equal(passed({ grade: 'F', supp: 'D' }), true);
});

test('past results: modules are grouped under their own semester', () => {
  const h = READERS.history(doc(P.history(P.HISTORY(2026))));
  assert.deepEqual(h.terms.map((t) => [t.term, t.sem, t.gpa, t.cgpa, t.modules.length]), [['October Semester 2025', 2, 3.25, 3.18, 4], ['April Semester 2025', 1, 3.1, 3.1, 3]]);
  assert.deepEqual(h.terms[0].modules[2], { code: 'QX 20103', title: 'Accounting', units: 4, grade: 'F', supp: 'D' });
  assert.equal(h.programme, 'Diploma in Sample Studies');
});

test('the two results pages join into one record, oldest first', () => {
  const r = record(READERS.results(doc(P.results('April Semester 2026'))), READERS.history(doc(P.history(P.HISTORY(2026)))));
  assert.deepEqual(r.terms.map((t) => t.term), ['April Semester 2025', 'October Semester 2025', 'April Semester 2026']);
  assert.equal(r.cgpa, 3.34);
  assert.equal(r.semsDone, 3);
  // 5+4 (Economics failed) + 4+5+4 (supp pass)+2 + Economics repeated 4 + 4+4+4
  assert.equal(r.units, 40);
  assert.equal(record(null, null), null);
  // History may include the latest semester one day; it must not count twice.
  const both = READERS.history(doc(P.history([{ term: 'April Semester 2026', sem: '03', gpa: '3.6', cgpa: '3.34', modules: [] }, ...P.HISTORY(2026)])));
  assert.equal(record(READERS.results(doc(P.results('April Semester 2026'))), both).terms.length, 3);
});

test('absences, with and without any', () => {
  const a = READERS.absences(doc(P.absences('October Semester 2026', [{ nbr: '1', title: 'ETHICS', section: 'T1', date: new Date(2026, 10, 2) }])));
  assert.deepEqual(a.rows[0], { term: 'October Semester 2026', code: 'QX 1', title: 'Ethics', section: 'T1', date: '2026-11-02', start: '09:00', end: '11:00', reason: '' });
  assert.deepEqual(READERS.absences(doc(P.absences('October Semester 2026', []))), { rows: [] });
});

test('fees', () => {
  assert.deepEqual(READERS.fees(doc(P.fees({ previous: '0.00', current: '1,234.50', total: '1,234.50', toYou: '' }))), { total: 1234.5, previous: 0, current: 1234.5, toYou: null });
});

test('test and exam timetables: unpublished, and published with plain headings', () => {
  assert.deepEqual(READERS.tests(doc(P.unavailable('x', 'N_INDVID_TST_VW_ACAD_ORGlbl'))), { published: false, rows: [] });
  const p = READERS.exams(doc(P.papers('x', 'N_SS_EXAMTT_VW', [{ code: 'QX1', title: 'DATABASES', date: new Date(2027, 1, 9), time: '9:00AM', venue: 'BLK 1 # 01-01', seat: '12' }])));
  assert.deepEqual(p, { published: true, rows: [{ date: '2027-02-09', time: '9:00AM', venue: 'Blk 1 #01-01', title: 'Databases', seat: '12' }] });
});

test('each reader answers only for its own page', () => {
  const expected = { 'N_SELF_SERVICE.N_CTT_WEEK_SCH_FL': 'week', 'N_SELF_SERVICE.N_CTT_CLASS_TB_FL': 'schedule', 'N_XM_CUR_TRM_RSLT.N_XM_CURTRM_RLT_FL': 'results', 'N_SELF_SERVICE.N_SS_EXAM_HIST_FL': 'history',
    'N_SELF_SERVICE.N_ATT_ABS_SUMM_FL': 'absences', 'N_SELF_SERVICE.N_SF_VW_FIN_ACC_FL': 'fees', 'A_COMMON_TEST_MENU.N_INDVID_TMTBL_FL': 'tests', 'N_SELF_SERVICE.N_SS_IND_EXAMTT_FL': 'exams' };
  for (const [comp, html] of Object.entries(P.site(NOW))) {
    const d = doc(html);
    assert.deepEqual(Object.keys(READERS).filter((k) => READERS[k](d)), expected[comp] ? [expected[comp]] : [], comp);
  }
});

test('personal details printed on the same pages are never read', () => {
  for (const html of Object.values(P.site(NOW))) {
    const d = doc(html);
    for (const read of Object.values(READERS)) assert.doesNotMatch(JSON.stringify(read(d)) || '', /T0000000Z|S00000000A|SAMPLE STUDENT|LECTURER/i);
  }
});

test('small conversions', () => {
  assert.equal(titleCase('INTRODUCTION TO AI AND THE 3D WEB'), 'Introduction to AI and the 3D Web');
  assert.equal(titleCase('Already Mixed case'), 'Already Mixed case');
  assert.deepEqual(['1,234.50', 'S$ 5.00', '(12.00)', '-3.00', '', 'n/a'].map(num), [1234.5, 5, -12, -3, null, null]);
  assert.equal(isoDate('7/12/2026'), '2026-12-07');
  assert.deepEqual(['8:00AM', '12:00PM', '12:30AM', '14:30', 'noon'].map(clock), [480, 720, 30, 870, null]);
  assert.deepEqual(['LB01', 'TB01', 'P102', 'WB01', 'ABC', ''].map(lessonType), ['Lecture', 'Tutorial', 'Practical', 'Workshop', 'Class', 'Class']);
  assert.equal(room('BLK 72 # 03-14'), 'Blk 72 #03-14');
});

// ---- For the page on screen only ----

const { week, feeLines, leaves, notes, resultExtras } = globalThis.NPL.parsers;

test('lecturers are read for the open page, and left out of what is saved', () => {
  const d = doc(P.week(NOW));
  assert.equal(week(d, { staff: true }).sessions[0].staff, 'Sample Lecturer Line Two');
  assert.doesNotMatch(JSON.stringify(READERS.week(d)), /lecturer/i);
});

test('fee tables: real rows only, with the button that opens each one', () => {
  const l = feeLines(doc(P.fees({ previous: '0.00', current: '1,234.50', total: '1,234.50', toYou: '20.00' })));
  assert.deepEqual(l.charges, [{ what: 'Tuition Fees', amount: 1234.5, more: 'N_SF_CHARGE_BTN$0' }]);
  assert.deepEqual(l.payments, [{ what: 'Payment', date: '2026-11-02', note: 'Giro · REF000', amount: 300, more: 'N_SF_PYMNT_BTN$0' }]);
  assert.deepEqual([l.fromNp, l.support], [[], []]);
});

test('NP’s notes are kept, without page titles or stray styles', () => {
  const d = doc(P.results('April Semester 2026'));
  assert.deepEqual(notes(d).map((e) => e.id || e.parentElement.id), ['win0divIMPORTANT', 'win0divLEGEND']);
  assert.equal(resultExtras(d)[0].attempt, 1);
  assert.deepEqual(notes(doc(P.staff())).map((e) => e.textContent.trim()), ['Enter your search criteria in one or more of the fields below.']);
});

test('MC requests', () => {
  const d = new JSDOM(P.leave(), { runScripts: 'dangerously' }).window.document;
  const l = leaves(d);
  assert.deepEqual(l.rows[1], { from: '2026-11-25', to: '2026-11-25', no: 'MC-2600-002', open: 'TRANSACTION$1', reason: 'Compassionate Leave', missed: 'Common Test', status: 'Rejected', note: 'Document not readable' });
  assert.equal(leaves(doc(P.staff())), null);
});
