import { test } from 'node:test';
import assert from 'node:assert/strict';

await import('../src/routes.js');
const R = globalThis.NPL.routes;
const at = (path) => R.detectPage('https://npalstudent.np.edu.sg' + path);

test('every page link leads back to the same page', () => {
  for (const p of R.PAGES) {
    if (p.url || p.alias) continue;
    assert.equal(at(R.pageHref(p, 'student_4')).key, p.id, p.id);
  }
});

test('page ids are unique, and every section has pages', () => {
  assert.equal(new Set(R.PAGES.map((p) => p.id)).size, R.PAGES.length);
  assert.equal(R.SECTIONS.length, 9);
  for (const s of R.SECTIONS.slice(1)) assert.ok(R.sectionPages(s.id).length, s.id);
  for (const p of R.PAGES) assert.ok(R.SECTIONS.some((s) => s.id === p.section), p.id);
});

test('links stay in the PeopleSoft window they are on', () => {
  assert.equal(R.windowName('/psc/student_12/EMPLOYEE/SA/c/X.Y.GBL'), 'student_12');
  assert.equal(R.windowName('/psc/student/EMPLOYEE/SA/c/X.Y.GBL'), 'student');
  assert.equal(R.windowName('/psc/student_newwin/EMPLOYEE/SA/c/X.Y.GBL'), 'student');
});

test('NPal’s homepage and section tiles are recognised', () => {
  assert.equal(at('/psc/student/EMPLOYEE/SA/c/NUI_FRAMEWORK.PT_LANDINGPAGE.GBL?').key, 'home');
  assert.equal(at('/psc/student/EMPLOYEE/SA/c/NUI_FRAMEWORK.PT_AGSTARTPAGE_NUI.GBL?CONTEXTIDPARAMS=TEMPLATE_ID%3aPTPPNONOPT&scname=ADMN_FINANCIAL_SERVICES').section, 'fees');
  assert.equal(at('/psc/student/EMPLOYEE/SA/c/UNKNOWN.THING.GBL').section, null);
});

test('semesters follow NP’s April and October terms', () => {
  assert.equal(R.termFor(new Date(2026, 11, 8)), 'October Semester 2026');
  assert.equal(R.termFor(new Date(2027, 1, 8)), 'October Semester 2026');
  assert.equal(R.termFor(new Date(2026, 4, 1)), 'April Semester 2026');
});

test('search finds pages by everyday words and by NPal’s own names', () => {
  const first = (q) => R.search(q)[0].label;
  assert.equal(first('mc'), 'Submit MC or leave');
  assert.equal(first('gpa'), 'Latest results');
  assert.equal(first('lecturer'), 'Staff directory');
  assert.equal(first('internet transactions'), 'Online payments');
  assert.equal(first('school fees'), 'Financial account');
  assert.deepEqual(R.search('zzzz'), []);
  assert.ok(R.search('').every(Boolean));
});
