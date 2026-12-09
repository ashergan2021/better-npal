(function () {
  'use strict';
  const NPL = (globalThis.NPL = globalThis.NPL || {});

  // Fills the Overview in one click: opens a fixed list of the student's own view-only
  // NPal pages in the background, one at a time, and reads each with parsers.js.
  // Plain page loads (GET) to NPal itself, only when the student asks. Nothing is
  // submitted, and nothing goes to any other site.
  const STEPS = [
    { key: 'week', label: 'This week’s timetable' },
    { key: 'schedule', label: 'Semester timetable' },
    { key: 'results', label: 'Latest results' },
    { key: 'history', label: 'Past results' },
    { key: 'absences', label: 'Attendance' },
    { key: 'fees', label: 'Fees' },
    { key: 'tests', label: 'Common tests' },
    { key: 'exams', label: 'Exams' }
  ];
  const TIMEOUT = 45000;

  let running = null;

  // A separate PeopleSoft window, so reading pages never disturbs the one on screen.
  // "student_newwin" asks for a free window; the reply says which one was given.
  const NEW_WINDOW = 'student_newwin';
  function windowFrom(url, html) {
    const m = /\/psc\/(student_\d+)\//.exec(url || '') || /\/psc\/(student_\d+)\//.exec(html || '');
    return m ? m[1] : null;
  }

  const signedOut = (url, doc) => /[?&]cmd=(login|expire|logout)\b/.test(url || '') || !!doc.querySelector('form#login, input[name="pwd"]');

  async function load(key, win) {
    const res = await fetch(NPL.routes.pageHref(key, win), { method: 'GET', credentials: 'same-origin', signal: AbortSignal.timeout(TIMEOUT) });
    if (!res.ok) throw new Error('NPal answered ' + res.status);
    const html = await res.text();
    // Parsed as an inert document: its scripts never run and its images never load.
    return { doc: new DOMParser().parseFromString(html, 'text/html'), url: res.url, win: windowFrom(res.url, html) };
  }

  // onStep({ key, state }): 'reading', 'done' or 'failed', as each page is read.
  // Resolves to { failed: [keys], signedOut }.
  function run(onStep) {
    if (running) return running;
    running = (async () => {
      const failed = [];
      let win = NEW_WINDOW;
      for (const { key } of STEPS) {
        onStep({ key, state: 'reading' });
        try {
          const page = await load(key, win);
          if (signedOut(page.url, page.doc)) return { failed: STEPS.map((s) => s.key), signedOut: true };
          if (page.win) win = page.win;
          const data = NPL.parsers.READERS[key](page.doc);
          if (!data) throw new Error('page layout not recognised');
          await NPL.store.saveSnapshot(key, data);
          onStep({ key, state: 'done' });
        } catch (err) {
          console.warn('[Better NPal] could not read', key, err && err.message);
          failed.push(key);
          onStep({ key, state: 'failed' });
        }
      }
      return { failed, signedOut: false };
    })().finally(() => { running = null; });
    return running;
  }

  NPL.sync = { STEPS, run, windowFrom, signedOut, isRunning: () => !!running };
})();
