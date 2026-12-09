(function () {
  'use strict';
  const NPL = (globalThis.NPL = globalThis.NPL || {});
  const h = (...a) => NPL.h(...a);

  // Replaces NPal's tile homepage with one page built from the summaries saved in
  // this browser. Optional: it can be turned off in the popup.
  let data = {};
  let root = null;
  let filledBefore = null; // summaries that had data at the previous render
  let wired = false;       // listeners are added once, even if the page is reopened
  let sync = null;         // { state: { key: 'reading' | 'done' | 'failed' }, result }

  const REFRESH = 'npl:refresh';
  const DIPLOMA_SEMESTERS = 6;

  async function mount() {
    if (document.getElementById('npl-overview')) return;
    data = await NPL.store.getData();
    NPL.flag('home');
    document.title = 'Overview · NPal';
    root = h('main', { id: 'npl-overview', class: 'npl-root npl-page' });
    document.body.append(root);
    render();
    // After the first paint, re-renders don't replay entrance motion; only a card
    // that just received its data animates in.
    setTimeout(() => { if (root) root.setAttribute('data-settled', ''); }, 1200);
    if (!wired) {
      wired = true;
      NPL.store.onDataChange((next) => { data = next; render(); });
      // Keep "Up next" and the now-line current.
      setInterval(renderLive, 30000);
    }
    let asked = null;
    try { asked = sessionStorage.getItem(REFRESH); sessionStorage.removeItem(REFRESH); } catch (e) { /* storage blocked */ }
    if (asked) refresh();
  }

  // The :refresh command works on any page: it opens the Overview, then refreshes.
  function refreshFromAnywhere() {
    if (root && root.isConnected) { refresh(); return; }
    try { sessionStorage.setItem(REFRESH, '1'); } catch (e) { /* storage blocked */ }
    const home = NPL.routes.homeHref();
    if (location.pathname === home.split('#')[0]) { location.hash = '#overview'; if (!root) mount(); } else location.href = home;
  }

  async function refresh() {
    if (NPL.sync.isRunning()) return;
    sync = { state: {}, result: null };
    render();
    const result = await NPL.sync.run(({ key, state }) => { sync.state[key] = state; renderSync(); });
    sync.result = result;
    data = await NPL.store.getData();
    render();
  }

  const value = (key) => (data[key] ? data[key].value : null);
  const readAt = (...keys) => Math.min(...keys.filter((k) => data[k]).map((k) => data[k].at));

  function render() {
    if (!root) return;
    const now = new Date();
    const rec = NPL.parsers.record(value('results'), value('history'));
    root.replaceChildren(...[
      h('header', { class: 'npl-page-head npl-overview-head' },
        h('div', null,
          h('p', { class: 'npl-muted' }, now.toLocaleDateString('en-SG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ' · ' + NPL.routes.termFor(now)),
          h('h1', { class: 'npl-h1' }, 'Overview'),
          h('p', { id: 'npl-quip', class: 'npl-quip' })),
        Object.keys(data).length ? h('button', { type: 'button', class: 'npl-btn is-small is-ghost', onclick: refresh, disabled: NPL.sync.isRunning() },
          NPL.icon('M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4', 15), NPL.sync.isRunning() ? 'Refreshing…' : 'Refresh') : null),
      quickLinks(),
      h('div', { id: 'npl-sync-slot', class: 'npl-slot' }),
      h('section', { class: 'npl-grid', 'aria-label': 'Studies' },
        safe('Results', 'results', () => resultsCard(rec)),
        safe('Diploma progress', 'history', () => progressCard(rec)),
        h('div', { id: 'npl-upnext-slot', class: 'npl-slot' })),
      h('section', { id: 'npl-week-slot', class: 'npl-slot', 'aria-label': 'Timetable' }),
      h('section', { class: 'npl-grid', 'aria-label': 'Admin' },
        safe('Tests & exams', 'tests', () => papersCard(now)),
        safe('Attendance', 'absences', () => attendanceCard(now)),
        safe('Fees', 'fees', feesCard)),
      h('p', { class: 'npl-fineprint npl-overview-foot' }, 'Read from your NPal pages and kept in this browser only. NPal’s own pages are the official record. ',
        h('button', { type: 'button', class: 'npl-textlink', onclick: showStockHome }, 'Show NPal’s homepage'))
    ].filter(Boolean));
    renderSync();
    renderLive();
    markArrivals();
  }

  // For this visit only; the popup switch makes it permanent.
  function showStockHome() {
    root.remove();
    root = null;
    NPL.flag('home', false);
    history.replaceState(null, '', location.pathname + location.search);
  }

  // Cards whose summary just arrived get a one-off entrance.
  function markArrivals() {
    const filled = new Set(Object.keys(data));
    if (filledBefore) {
      for (const k of filled) {
        if (filledBefore.has(k)) continue;
        for (const el of root.querySelectorAll('[data-key="' + k + '"]')) el.classList.add('is-arriving');
      }
    }
    filledBefore = filled;
  }

  function card(title, pageId, at, ...body) {
    return h('article', { class: 'npl-card' },
      h('div', { class: 'npl-card-head' },
        h('h2', { class: 'npl-h2' }, title),
        h('a', { href: NPL.routes.pageHref(pageId), class: 'npl-card-link', 'aria-label': 'Open ' + NPL.routes.byId[pageId].label }, 'Open')),
      ...body,
      at ? h('p', { class: 'npl-updated', title: NPL.fmtDate(at) }, 'Read ' + NPL.ago(at)) : null);
  }

  const empty = (text) => h('div', { class: 'npl-empty' }, h('p', null, text));

  // A malformed saved summary (older version, partial data) shows a recoverable
  // card instead of breaking the whole Overview.
  function safe(title, key, fn) {
    let el;
    try { el = fn(); } catch (err) {
      console.warn('[Better NPal] could not show', title, err);
      el = card(title, key, null, empty('This card tripped over something. Refreshing usually fixes it.'));
    }
    el.dataset.key = key;
    return el;
  }

  // ---- Fill in / refresh panel ----

  function renderSync() {
    const slot = document.getElementById('npl-sync-slot');
    if (!slot) return;
    slot.replaceChildren(...[syncPanel()].filter(Boolean));
  }

  function syncPanel() {
    const none = !Object.keys(data).length;
    const panel = (title, text, ...rest) => h('section', { class: 'npl-setup', 'aria-labelledby': 'npl-sync-title' },
      h('div', { class: 'npl-setup-copy' }, h('h2', { class: 'npl-h2', id: 'npl-sync-title' }, title), h('p', { class: 'npl-muted' }, text)), ...rest);
    const again = (label) => h('button', { type: 'button', class: 'npl-btn', onclick: refresh }, label);

    if (NPL.sync.isRunning() && sync) {
      const steps = NPL.sync.STEPS;
      const done = steps.filter((s) => ['done', 'failed'].includes(sync.state[s.key])).length;
      return panel('Reading your NPal pages', 'Page ' + Math.min(done + 1, steps.length) + ' of ' + steps.length + '. NPal likes to take its time, so give it up to a minute. Keep this tab open.',
        h('ol', { class: 'npl-steps', 'aria-live': 'polite' }, steps.map((s) => {
          const st = sync.state[s.key] || 'waiting';
          return h('li', { class: 'is-' + st }, h('span', { class: 'npl-step-mark', 'aria-hidden': 'true' }, st === 'done' ? NPL.icon('M5 12.5l4.5 4.5L19 7.5', 11) : st === 'failed' ? '!' : null),
            s.label, h('span', { class: 'npl-visually-hidden' }, ': ' + st));
        })));
    }
    if (sync && sync.result && sync.result.signedOut) {
      return panel('NPal has signed you out', 'It does that. Sign in again, then refresh. Your saved summaries are still here.',
        h('a', { class: 'npl-btn', href: NPL.routes.logoutHref() }, 'Sign in'));
    }
    if (sync && sync.result && sync.result.failed.length) {
      const names = NPL.sync.STEPS.filter((s) => sync.result.failed.includes(s.key)).map((s) => s.label.toLowerCase());
      return panel('Some pages couldn’t be read', 'NPal didn’t return ' + names.join(', ') + '. It’s probably having a moment; everything else is up to date.', again('Try again'));
    }
    if (none) {
      return panel('Fill in your Overview', 'Reads your timetable, results, attendance and fees from NPal in one go, so you can stop clicking through menus. View-only: nothing is submitted or sent anywhere else.', again('Fill in my Overview'));
    }
    return null;
  }

  // ---- Cards ----

  function quickLinks() {
    const { SHORTCUTS, byId, pageHref } = NPL.routes;
    return h('nav', { class: 'npl-quick', 'aria-label': 'Quick links' },
      SHORTCUTS.map((s) => h('a', { class: 'npl-quick-link', href: pageHref(s.page) }, NPL.icon(s.icon, 16), h('span', null, byId[s.page].label))));
  }

  const gpa = (n) => n.toFixed(2);

  function resultsCard(rec) {
    if (!rec || rec.cgpa == null) return card('Results', 'results', null, empty('Your cumulative GPA, how it has moved each semester and your latest grades.'));
    const withGpa = rec.terms.filter((t) => t.gpa != null);
    return card('Results', 'results', readAt('results', 'history'),
      h('p', { class: 'npl-big' }, gpa(rec.cgpa), h('span', { class: 'npl-big-unit' }, 'cumulative GPA')),
      withGpa.length > 1 ? h('ul', { class: 'npl-terms', 'aria-label': 'GPA by semester' }, withGpa.slice(-6).map((t) => h('li', null,
        h('span', { class: 'npl-terms-label' }, shortTerm(t.term)), NPL.ui.bar(t.gpa, 4), h('strong', null, gpa(t.gpa))))) : null,
      rec.last.modules.length ? h('ul', { class: 'npl-chips', 'aria-label': 'Grades, ' + rec.last.term }, rec.last.modules.map((m) =>
        h('li', { class: 'npl-chip', title: m.title }, h('span', { class: 'npl-chip-name' }, m.title || m.code), ' ', h('strong', null, m.supp || m.grade || '–')))) : null);
  }

  // "October Semester 2026" -> "Oct 2026"
  const shortTerm = (t) => t.replace(/^April Semester/, 'Apr').replace(/^October Semester/, 'Oct');

  function progressCard(rec) {
    if (!rec || !rec.semsDone) return card('Diploma progress', 'history', null, empty('Semesters completed and credit units earned, worked out from your results.'));
    const total = Math.max(DIPLOMA_SEMESTERS, rec.semsDone);
    const left = total - rec.semsDone;
    const sch = value('schedule');
    const inProgress = sch && NPL.parsers.termOrder(sch.term) > NPL.parsers.termOrder(rec.last.term);
    return card('Diploma progress', 'history', readAt('results', 'history'),
      h('p', { class: 'npl-big' }, String(rec.semsDone), h('span', { class: 'npl-big-unit', title: 'Assumes a three-year diploma' }, 'of ' + total + ' semesters done')),
      NPL.ui.bar(rec.semsDone, total),
      h('p', { class: left ? 'npl-muted' : 'npl-done-line' }, left ? left + (left === 1 ? ' semester' : ' semesters') + ' to go' : 'All semesters done. Go graduate.'),
      h('ul', { class: 'npl-list' },
        h('li', null, h('span', { class: 'npl-list-label' }, 'Credit units earned'), h('strong', null, String(rec.units))),
        inProgress ? h('li', null, h('span', { class: 'npl-list-label' }, 'Now taking'), h('strong', null, moduleCount(sch) + ' modules')) : null),
      rec.programme ? h('p', { class: 'npl-muted' }, rec.programme) : null);
  }

  const moduleCount = (sch) => new Set(sch.slots.concat(sch.online).map((s) => s.title || s.code)).size;

  // Tests and exams from today on, soonest first.
  function upcomingPapers(now) {
    const today = NPL.timetable.isoOf(now);
    return [[value('tests'), 'Common test'], [value('exams'), 'Exam']]
      .flatMap(([p, kind]) => ((p && p.rows) || []).filter((r) => r.date >= today).map((r) => ({ ...r, kind })))
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  function papersCard(now) {
    const tests = value('tests');
    const exams = value('exams');
    if (!tests && !exams) return card('Tests & exams', 'tests', null, empty('Your common test and exam dates, once NP publishes them.'));
    const T = NPL.timetable;
    const today = T.isoOf(now);
    const list = [[tests, 'Common test', 'tests'], [exams, 'Exam', 'exams']];
    const coming = upcomingPapers(now);
    // Published, but in a layout the reader couldn't turn into dates: point to the page.
    const unread = list.filter(([p]) => p && p.published && !p.rows.length);
    const at = readAt('tests', 'exams');
    const days = (iso) => Math.round((T.dateOf(iso) - T.dateOf(today)) / 86400000);
    const open = coming.length && coming[0].kind === 'Exam' ? 'exams' : 'tests';
    if (coming.length) {
      const d = days(coming[0].date);
      return card('Tests & exams', open, at,
        h('p', { class: 'npl-big' }, d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : d + ' days',
          h('span', { class: 'npl-big-unit' }, d === 0 ? 'next paper. You’ve got this.' : d === 1 ? 'next paper. Early night?' : d <= 7 ? 'to your next paper. Revision o’clock.' : 'to your next paper')),
        h('ul', { class: 'npl-list' }, coming.slice(0, 5).map((r) => h('li', null,
          h('span', { class: 'npl-list-label' }, r.title || r.kind),
          h('span', { class: 'npl-muted' }, [T.dateOf(r.date).toLocaleDateString('en-SG', { day: 'numeric', month: 'short' }), r.time].filter(Boolean).join(', '))))));
    }
    const status = ([p, kind, id]) => h('li', null, h('span', { class: 'npl-list-label' }, kind + ' timetable'),
      !p ? h('span', { class: 'npl-muted' }, 'Not read yet') : !p.published ? h('span', { class: 'npl-tag is-quiet' }, 'Not out yet')
        : p.rows.length ? h('span', { class: 'npl-tag is-quiet' }, 'Finished') : h('a', { href: NPL.routes.pageHref(id) }, 'See dates'));
    return card('Tests & exams', 'tests', at,
      h('p', { class: 'npl-big' }, unread.length ? 'Published' : 'None yet', h('span', { class: 'npl-big-unit' }, unread.length ? 'open the page for dates' : 'no dates yet, enjoy the peace')),
      h('ul', { class: 'npl-list' }, list.map(status)));
  }

  // This semester's absences only. NPal may list earlier semesters too.
  function thisTerm(rows, now) {
    const term = NPL.routes.termFor(now);
    return rows.filter((r) => NPL.routes.termFor(NPL.timetable.dateOf(r.date)) === term);
  }

  // Attendance is flagged at or below this %, the student's own choice of line.
  const LOW = 70;

  // Attendance % per module this semester (timetable.js), counted from the start date the
  // student set on the absences page, or a sensible guess. Empty without this semester's timetable.
  function attendanceFor(all, now, schedule, chosen) {
    const term = NPL.routes.termFor(now);
    if (!schedule || schedule.term !== term) return { list: [], start: null, term };
    const start = chosen && chosen.term === term && chosen.date ? chosen.date : NPL.timetable.termStart(schedule, term);
    return { list: start ? NPL.timetable.attendance(schedule, thisTerm(all, now), now, start) : [], start, term };
  }

  // "Introduction to AI is down to 68%." for the modules at or below LOW, or null.
  function lowLine(list) {
    const low = list.filter((m) => m.pct != null && m.pct <= LOW);
    if (!low.length) return null;
    return low.length === 1 ? low[0].title + ' is down to ' + low[0].pct + '%.' : low.length + ' modules are at ' + LOW + '% or lower: ' + low.map((m) => m.title).join(', ') + '.';
  }

  // One module's line: its % (flagged when low), or its absences when there's no %.
  const pctItem = (m) => h('li', { title: m.pct == null ? null : plural(m.count, 'absence', 'absences') + ', ' + round1(m.missed) + ' of ' + round1(m.held) + ' class hours' },
    h('span', { class: 'npl-list-label' }, m.title),
    m.pct == null ? h('strong', null, plural(m.count, 'absence', 'absences')) : h('strong', { class: m.pct <= LOW ? 'npl-low' : null }, m.pct + '%'));

  function attendanceCard(now) {
    const a = value('absences');
    if (!a) return card('Attendance', 'absences', null, empty('Classes you were marked absent from this semester, by module.'));
    const rows = thisTerm(a.rows, now);
    const by = groupAbsences(rows);
    const open = rows.filter((r) => !r.reason).length;
    const { list } = attendanceFor(a.rows, now, value('schedule'), value('termStart'));
    const warn = lowLine(list);
    return card('Attendance', 'absences', data.absences.at,
      h('p', { class: 'npl-big' }, String(rows.length), h('span', { class: 'npl-big-unit' }, (rows.length === 1 ? 'absence' : 'absences') + ' this semester')),
      warn ? h('p', { class: 'npl-callout is-warn', role: 'status' }, warn) : null,
      !rows.length ? h('p', { class: 'npl-done-line' }, 'Nothing missed so far. Gold star.')
        : list.length ? h('ul', { class: 'npl-list' }, list.filter((m) => m.count).slice(0, 4).map(pctItem))
          : h('ul', { class: 'npl-list' }, by.slice(0, 4).map((m) => h('li', null, h('span', { class: 'npl-list-label' }, m.title), h('strong', null, String(m.count))))),
      open ? h('p', { class: 'npl-muted' }, open + ' with no reason recorded. ', h('a', { href: NPL.routes.pageHref('leave') }, 'Submit MC or leave')) : null);
  }

  function groupAbsences(rows) {
    const by = new Map();
    for (const r of rows) { const k = r.title || r.code; by.set(k, (by.get(k) || 0) + 1); }
    return [...by].map(([title, count]) => ({ title, count })).sort((a, b) => b.count - a.count || a.title.localeCompare(b.title));
  }

  function feesCard() {
    const f = value('fees');
    if (!f) return card('Fees', 'fees', null, empty('What you owe NP, and anything NP owes you.'));
    const line = (label, n) => (n ? h('li', null, h('span', { class: 'npl-list-label' }, label), h('strong', null, NPL.ui.sgd(n))) : null);
    return card('Fees', 'fees', data.fees.at,
      h('p', { class: 'npl-big' }, NPL.ui.sgd(f.total), h('span', { class: 'npl-big-unit' }, 'outstanding')),
      f.total > 0 ? null : h('p', { class: 'npl-done-line' }, 'Nothing to pay. Love that for you.'),
      h('ul', { class: 'npl-list' }, line('Earlier semesters', f.previous), line('This semester', f.current), line('NP owes you', f.toYou)),
      f.total > 0 ? h('p', { class: 'npl-muted' }, h('a', { href: NPL.routes.pageHref('voucher') }, 'Fee voucher')) : null);
  }

  // ---- Live timetable: Up next card and the week's grid ----

  function renderLive() {
    const up = document.getElementById('npl-upnext-slot');
    const week = document.getElementById('npl-week-slot');
    if (!up || !week) return;
    const now = new Date();
    const plan = NPL.timetable.plan(value('week'), value('schedule'), now);
    up.replaceChildren(safe('Up next', 'week', () => upNextCard(plan, now)));
    const q = document.getElementById('npl-quip');
    if (q) q.textContent = NPL.timetable.quip(plan, value('week'), now, upcomingPapers(now)) || '';
    week.replaceChildren(...(plan ? [safe('Timetable', 'week', () => weekCard(plan, now))] : []));
  }

  const usualNote = (s) => (s.usual ? ' (usual time)' : '');

  function upNextCard(plan, now) {
    const T = NPL.timetable;
    if (!value('week') && !value('schedule')) return card('Up next', 'week', null, empty('Your next class, its room and a countdown.'));
    const at = readAt('week', 'schedule');
    const { current, next } = plan ? T.nowAndNext(plan.upcoming, now) : {};
    const s = current || next;
    if (!s) return card('Up next', 'week', at, h('p', { class: 'npl-big' }, 'Free', h('span', { class: 'npl-big-unit' }, 'no classes coming up')));
    return card(current ? 'Happening now' : 'Up next', 'week', at,
      h('p', { class: 'npl-big' }, current ? 'until ' + T.fmtTime(s.end) : T.fmtTime(s.start), current ? null : h('span', { class: 'npl-big-unit' }, T.until(s, now))),
      h('p', { class: 'npl-upnext-what' }, s.title || s.code),
      h('p', { class: 'npl-muted' }, [s.type + (s.section ? ' ' + s.section : ''), s.room].filter(Boolean).join(' · ') + usualNote(s)),
      current && next ? h('p', { class: 'npl-muted' }, 'Then ' + (next.title || next.code) + ', ' + (next.date === s.date ? T.fmtTime(next.start) : T.dateOf(next.date).toLocaleDateString('en-SG', { weekday: 'long' }) + ' ' + T.fmtTime(next.start))) : null);
  }

  const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  // One row per day, hours across, a live now-line on today.
  function weekCard(plan, now) {
    const T = NPL.timetable;
    const week = plan.sessions;
    const sch = value('schedule');
    const online = (value('week') || sch || {}).online || [];
    const name = (s) => s.title || s.code;
    const colorOf = NPL.ui.colorFor(((sch && sch.slots) || []).concat(week).map(name));
    const color = (s) => colorOf(name(s));
    const last = T.addDays(plan.monday, 6);
    const range = plan.monday.getDate() + (plan.monday.getMonth() === last.getMonth() ? '' : ' ' + plan.monday.toLocaleDateString('en-SG', { month: 'short' })) + '–' + last.toLocaleDateString('en-SG', { day: 'numeric', month: 'short' });

    const head = h('div', { class: 'npl-week-head' },
      h('h2', { class: 'npl-h2' }, plan.label, ' ', h('span', { class: 'npl-week-range' }, range)),
      h('div', { class: 'npl-week-actions' },
        plan.exact ? null : h('span', { class: 'npl-tag is-quiet', title: 'From your semester timetable. Holidays and one-off changes aren’t included.' }, 'Usual timetable'),
        week.length ? h('span', { class: 'npl-muted' }, plural(week.length, 'class', 'classes') + ' · ' + plural(round1(T.hoursOf(week)), 'hour', 'hours')) : null,
        NPL.calendar.button()));
    if (!week.length) return h('div', { class: 'npl-card npl-week' }, head, h('p', { class: 'npl-muted' }, 'No classes this week. Go touch grass.'), onlineList(online));

    const startH = Math.min(8, ...week.map((s) => Math.floor(T.minutes(s.start) / 60)));
    const endH = Math.max(18, ...week.map((s) => Math.ceil(T.minutes(s.end) / 60)));
    const span = (endH - startH) * 60;
    const pct = (min) => ((min - startH * 60) / span) * 100 + '%';
    const today = T.isoOf(now);
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const days = [0, 1, 2, 3, 4].concat([5, 6].filter((d) => week.some((s) => T.dayIndex(s.date) === d)));

    const hours = [];
    for (let hh = startH; hh < endH; hh++) hours.push(h('span', { class: 'npl-week-hour', style: { left: pct(hh * 60) } }, T.fmtTime(String(hh).padStart(2, '0') + ':00').replace(' ', '')));

    const rows = days.map((d) => {
      const date = T.addDays(plan.monday, d);
      const iso = T.isoOf(date);
      const items = week.filter((s) => s.date === iso);
      return h('div', { class: 'npl-week-row' + (iso === today ? ' is-today' : '') },
        h('div', { class: 'npl-week-day' }, h('strong', null, DAY_NAMES[d]), h('span', null, String(date.getDate()))),
        h('div', { class: 'npl-week-track', style: { 'background-size': (100 / (endH - startH)) + '% 100%' } },
          items.map((s) => {
            const past = iso < today || (iso === today && T.minutes(s.end) <= nowMin);
            const label = name(s) + ', ' + s.type + (s.section ? ' ' + s.section : '') + ', ' + T.fmtRange(s.start, s.end) + (s.room ? ', ' + s.room : '');
            return h('div', {
              class: 'npl-week-block' + (past ? ' is-past' : ''), title: label,
              style: { left: pct(T.minutes(s.start)), width: 'calc(' + ((T.minutes(s.end) - T.minutes(s.start)) / span) * 100 + '% - 3px)', '--c': color(s) }
            }, h('strong', null, name(s)), h('span', null, [s.type, s.room].filter(Boolean).join(' · ')));
          }),
          iso === today && nowMin >= startH * 60 && nowMin <= endH * 60 ? h('span', { class: 'npl-week-now', style: { left: pct(nowMin) } }) : null));
    });

    return h('div', { class: 'npl-card npl-week' }, head,
      h('div', { class: 'npl-week-scroll', tabindex: '0', role: 'region', 'aria-label': plan.label + ' timetable' },
        h('div', { class: 'npl-week-grid' },
          h('div', { class: 'npl-week-hours', 'aria-hidden': 'true' }, h('span', { class: 'npl-week-day' }), h('div', { class: 'npl-week-track' }, hours)), rows)),
      onlineList(online));
  }

  // Online lessons have no slot, so they're easy to forget; list them under the grid.
  function onlineList(online) {
    if (!online.length) return null;
    return h('div', { class: 'npl-online' }, h('h3', { class: 'npl-h3' }, 'Online, in your own time'),
      h('ul', { class: 'npl-chips' }, online.map((o) => h('li', { class: 'npl-chip' }, o.title || o.code, o.hours ? [' ', h('strong', null, round1(o.hours) + ' h a week')] : null))));
  }

  const round1 = (n) => Math.round(n * 10) / 10;
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

  NPL.overview = { mount, refreshFromAnywhere, groupAbsences, thisTerm, attendanceFor, lowLine, pctItem, LOW };
})();
