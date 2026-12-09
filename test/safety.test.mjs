import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const dir = new URL('../src/', import.meta.url);
const files = Object.fromEntries(readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => [f, readFileSync(new URL(f, dir), 'utf8')]));
const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
const where = (re) => Object.entries(files).filter(([, s]) => re.test(s)).map(([f]) => f);

test('only sync.js makes requests, and only plain page loads', () => {
  assert.deepEqual(where(/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource/), ['sync.js']);
  assert.equal(files['sync.js'].match(/\bfetch\(/g).length, 1);
  assert.match(files['sync.js'], /fetch\(NPL\.routes\.pageHref\(key, win\), \{ method: 'GET'/);
});

test('only npal.js works NPal’s controls, and never by calling NPal’s scripts', () => {
  assert.deepEqual(where(/\.submit\(|requestSubmit|submitAction|['"]POST['"]/), []);
  // press.js presses only what npal.js has marked. keys.js: o opens whatever the student has focused.
  // calendar.js: its own download link, for a file made in the browser.
  assert.deepEqual(where(/\.click\(\)/), ['calendar.js', 'npal.js', 'press.js']);
  assert.equal(files['calendar.js'].match(/\.click\(\)/g).length, 1);
  assert.match(files['calendar.js'], /const url = URL\.createObjectURL\(new Blob\(\[ics\(data, now\)\]/);
  assert.match(files['calendar.js'], /const a = h\('a', \{ href: url, download: 'npal-timetable\.ics'/);
  assert.deepEqual(where(/data-npl-press|npl:press/), ['npal.js', 'press.js']);
  assert.deepEqual(where(/openFocused\(/), ['keys.js']);
  // tap() is called for a listed button, the three upload steps, Submit, and the focused link.
  assert.deepEqual(files['npal.js'].match(/(?<!function )\btap\((?!\))[^;]*?\)/g).map((s) => s.replace(/\)+$/, '')), ['tap(el(id', 'tap(el(ATTACH', 'tap(up', 'tap(done', 'tap(el(SUBMIT', 'tap(a']);
  assert.deepEqual(where(/dispatchEvent/), ['npal.js']);
  // Filling in is for the MC form alone; the fees page may only change semester.
  assert.deepEqual(where(/\bnpal\(?\)?\.(fill|tick|attach|submitLeave)\(|\bn\.(fill|tick|attach)\(/), ['mc.js']);
  assert.deepEqual(files['views.js'].match(/npal\.choose\([^)]*/g), ['npal.choose(ID, e.target.value']);
  assert.match(files['views.js'], /const ID = 'N_SF_ACCFIN_WRK_N_TERM';/);
});

test('NPal’s Submit can only be pressed by the student’s own click, once', async () => {
  // One call, after the answers have been checked against NPal's form.
  assert.equal(Object.values(files).join('\n').match(/submitLeave\(press\)/g).length, 2); // the function and its one use
  assert.ok(files['mc.js'].indexOf('await fillIn(say)') < files['mc.js'].indexOf('submitLeave(press)'));
  assert.match(files['mc.js'], /const wrong = differences\(\);\s+if \(wrong\.length\) throw/);

  const { window } = new JSDOM('<input name="ICStateNum" value="1"><a id="N_ABS_FL_WRK_SUBMIT_PB">Submit</a><a id="SOMETHING_ELSE">x</a>');
  let pressed = 0;
  for (const a of window.document.querySelectorAll('a')) a.addEventListener('click', () => { pressed++; window.document.querySelector('input').value++; });
  globalThis.document = window.document;
  globalThis.Event = window.Event;
  await import('../src/npal.js');
  // Without press.js nothing is pressed, and it says so.
  assert.equal(await globalThis.NPL.npal.submitLeave({ type: 'click', isTrusted: true }), 'missing');
  await import('../src/press.js');
  const { open, submitLeave, SUBMIT } = globalThis.NPL.npal;
  assert.equal(await open(SUBMIT), 'missing');
  assert.equal(await open('SOMETHING_ELSE'), 'missing');
  assert.equal(await submitLeave(), 'missing');
  assert.equal(await submitLeave({ type: 'click', isTrusted: false }), 'missing');
  assert.equal(await submitLeave({ type: 'keydown', isTrusted: true }), 'missing');
  assert.equal(pressed, 0);
  const press = { type: 'click', isTrusted: true };
  assert.equal(await submitLeave(press), 'ok');
  assert.equal(await submitLeave(press), 'missing');
  assert.equal(pressed, 1);
  delete globalThis.document;
});

test('MC and leave details are never saved', () => {
  assert.deepEqual(where(/chrome\.storage|localStorage\.setItem|sessionStorage\.setItem/), ['boot.js', 'overview.js', 'store.js']);
  assert.doesNotMatch(files['mc.js'], /saveSnapshot|setPrefs|storage/i);
  assert.equal(files['enhancers.js'].match(/saveSnapshot\(/g).length, 1);
  assert.match(files['parsers.js'], /const READERS = \{ week, schedule, results, history, absences, fees, tests: [^}]*\}/);
});

test('page text is never turned into HTML', () => {
  assert.deepEqual(where(/innerHTML|outerHTML|insertAdjacentHTML|document\.write/), []);
});

test('the pages read in the background are all view-only, and all on NPal', async () => {
  await import('../src/routes.js');
  await import('../src/sync.js');
  const { STEPS, windowFrom } = globalThis.NPL.sync;
  assert.deepEqual(STEPS.map((s) => s.key), ['week', 'schedule', 'results', 'history', 'absences', 'fees', 'tests', 'exams']);
  for (const s of STEPS) assert.match(globalThis.NPL.routes.pageHref(s.key, 'student_newwin'), /^\/psc\/student_newwin\/EMPLOYEE\/SA\/c\//);
  assert.equal(windowFrom('https://npalstudent.np.edu.sg/psc/student_7/EMPLOYEE/SA/c/X.GBL', ''), 'student_7');
  assert.equal(windowFrom('https://npalstudent.np.edu.sg/psc/student_newwin/X', '<form action="/psc/student_9/EMPLOYEE">'), 'student_9');
});

test('the manifest asks for storage and NPal, nothing else', () => {
  assert.deepEqual(manifest.permissions, ['storage']);
  assert.equal(manifest.host_permissions, undefined);
  assert.equal(manifest.background, undefined);
  // Every script runs on NPal's pages; only the sign-in restyle also runs on its sign-in page.
  for (const c of manifest.content_scripts) assert.deepEqual(c.matches, c.js.includes('src/signin.js') ? ['https://npalstudent.np.edu.sg/psp/student/*'] : ['https://npalstudent.np.edu.sg/psc/*']);
  const listed = manifest.content_scripts.flatMap((c) => c.js).map((f) => f.replace('src/', '')).sort();
  assert.deepEqual(listed, Object.keys(files).sort());
});

test('the sign-in page is only restyled: its form is never read, filled, pressed or sent', () => {
  const s = files['signin.js'];
  assert.doesNotMatch(s, /\.value\b|\.submit|requestSubmit|\.click\(|dispatchEvent|chrome\.|fetch\(|XMLHttpRequest|sendBeacon|cookie/);
  assert.doesNotMatch(s, /querySelector(All)?\([^)]*(input|select|textarea|button)/i);
  assert.deepEqual(s.match(/addEventListener\([^,]*/g), ["addEventListener('DOMContentLoaded'"]);
  const entry = manifest.content_scripts.find((c) => c.js.includes('src/signin.js'));
  assert.deepEqual([entry.matches, entry.js, entry.css, entry.all_frames, entry.world], [['https://npalstudent.np.edu.sg/psp/student/*'], ['src/signin.js'], ['src/signin.css'], undefined, undefined]);
  assert.ok(manifest.content_scripts.every((c) => c.matches.every((m) => m.startsWith('https://npalstudent.np.edu.sg/ps'))));
});
