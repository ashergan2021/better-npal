(function () {
  'use strict';
  const NPL = (globalThis.NPL = globalThis.NPL || {});
  const h = (...a) => NPL.h(...a);

  // A new page in place of NPal's, for the pages Better NPal can read in full. It is
  // drawn from what NPal has on screen and sits outside NPal's form; NPal's page stays
  // loaded underneath, its buttons still do the work, and it is one click away. Pages
  // that can't be read in full keep NPal's content in the new style (pages.css).

  const T = () => NPL.timetable;
  const round1 = (n) => Math.round(n * 10) / 10;
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
  const day = (iso, opts) => T().dateOf(iso).toLocaleDateString('en-SG', opts || { weekday: 'short', day: 'numeric', month: 'short' });
  const longDay = (iso) => day(iso, { day: 'numeric', month: 'short', year: 'numeric' });
  const ICONS = { left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', plus: 'M12 5v14M5 12h14' };

  // ---- Pieces ----

  const card = (title, ...body) => h('section', { class: 'npl-card' }, title ? h('h2', { class: 'npl-h2' }, title) : null, ...body);
  const figure = (title, big, unit, ...rest) => h('section', { class: 'npl-card npl-figure' }, h('h2', { class: 'npl-figure-title' }, title), h('p', { class: 'npl-big' }, big, unit ? h('span', { class: 'npl-big-unit' }, unit) : null), ...rest);
  const tag = (text, kind) => h('span', { class: 'npl-tag is-' + (kind || 'quiet') }, text);
  const link = (pageId, label, primary) => h('a', { class: 'npl-btn is-small' + (primary ? '' : ' is-ghost'), href: NPL.routes.pageHref(pageId) }, label);

  // A button that presses one of NPal's. NPal swaps the page when it answers, which
  // redraws this view; until then the button shows it is working.
  function press(id, label, opts) {
    const o = opts || {};
    if (!NPL.npal.has(id)) return null;
    return h('button', { type: 'button', class: o.class || 'npl-btn is-small is-ghost', 'data-act': id, 'aria-label': o.say,
      onclick: async (e) => {
        const b = e.currentTarget;
        if (b.hasAttribute('aria-busy')) return; // not disabled: that would drop keyboard focus
        b.setAttribute('aria-busy', 'true');
        await NPL.npal.open(id);
        b.removeAttribute('aria-busy');
        NPL.enhancers.scan();
      } }, o.before ? NPL.icon(o.before, 15) : null, label, o.after ? NPL.icon(o.after, 15) : null);
  }

  // heads: [label, class]; rows: arrays of cells.
  function table(heads, rows, label) {
    return h('div', { class: 'npl-table-wrap', tabindex: '0', role: 'region', 'aria-label': label },
      h('table', { class: 'npl-table' },
        h('thead', null, h('tr', null, heads.map(([t, c]) => h(t ? 'th' : 'td', { scope: t ? 'col' : null, class: c }, t)))),
        h('tbody', null, rows.map((r) => h('tr', null, r.map((cell, i) => h('td', { class: heads[i][1] }, cell)))))));
  }

  // NP's notes, rebuilt from their text and links. Nothing is parsed as HTML.
  const KEEP = { UL: 'ul', OL: 'ol', LI: 'li', P: 'p', DIV: 'div', B: 'strong', STRONG: 'strong', BR: 'br' };
  function copy(n) {
    if (n.nodeType === 3) return n.nodeValue;
    if (n.nodeType !== 1 || /^(STYLE|SCRIPT|IMG|INPUT|BUTTON)$/.test(n.tagName)) return null;
    const kids = [...n.childNodes].map(copy);
    if (n.tagName === 'A' && /^(https?|mailto):/.test(n.href)) return h('a', { href: n.href, target: '_blank', rel: 'noopener' }, kids);
    return h(KEEP[n.tagName] || 'span', null, kids);
  }

  function notesCard() {
    const found = NPL.parsers.notes(document);
    if (!found.length) return null;
    const isLegend = (e) => /^\s*legend/i.test(e.textContent);
    return h('section', { class: 'npl-card npl-notes' }, h('h2', { class: 'npl-h2' }, 'Notes from NP'),
      found.filter((e) => !isLegend(e)).map((e) => h('div', { class: 'npl-note' }, [...e.childNodes].map(copy))),
      found.filter(isLegend).map((e) => h('details', null, h('summary', null, 'What the grades mean'), h('div', { class: 'npl-note' }, [...e.childNodes].map(copy)))));
  }

  // ---- Timetable ----

  const HOUR = 64; // px
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  // Classes that overlap share the width of their day, side by side.
  function lanes(items) {
    const m = T().minutes;
    const out = [];
    let group = [];
    let end = -1;
    const close = () => { const n = Math.max(0, ...group.map((g) => g.lane + 1)); for (const g of group) out.push({ ...g, of: n }); group = []; };
    for (const s of items.slice().sort((a, b) => a.start.localeCompare(b.start))) {
      if (m(s.start) >= end) { close(); end = -1; }
      let lane = 0;
      while (group.some((g) => g.lane === lane && m(g.s.end) > m(s.start))) lane++;
      group.push({ s, lane });
      end = Math.max(end, m(s.end));
    }
    close();
    return out;
  }

  // list: classes with dayNo (0 = Monday). monday: set for a dated week.
  function calendar(list, monday, now) {
    const { minutes, fmtRange, fmtTime, addDays, isoOf } = T();
    const name = (s) => s.title || s.code;
    const color = NPL.ui.colorFor(list.concat(savedSlots()).map(name));
    const from = Math.min(9, ...list.map((s) => Math.floor(minutes(s.start) / 60)));
    const to = Math.max(17, ...list.map((s) => Math.ceil(minutes(s.end) / 60)));
    const y = (min) => ((min - from * 60) / 60) * HOUR + 'px';
    const shown = [0, 1, 2, 3, 4].concat([5, 6].filter((d) => list.some((s) => s.dayNo === d)));
    const today = isoOf(now);
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const info = (d) => { const date = monday && addDays(monday, d); return { date, isToday: !!date && isoOf(date) === today, past: !!date && isoOf(date) < today }; };
    const when = (s) => (s.first && s.last && s.last > s.first ? day(s.first, { day: 'numeric', month: 'short' }) + ' – ' + day(s.last, { day: 'numeric', month: 'short' }) : '');
    const kind = (s) => s.type + (s.section ? ' ' + s.section : '');
    const over = (s, i) => i.past || (i.isToday && minutes(s.end) <= nowMin);
    const hours = [];
    for (let x = from; x <= to; x++) hours.push(h('span', { style: { top: y(x * 60) } }, fmtTime(String(x).padStart(2, '0') + ':00')));

    const grid = h('div', { class: 'npl-cal', style: { '--days': String(shown.length), '--hour': HOUR + 'px' } },
      h('div', { class: 'npl-cal-corner' }),
      shown.map((d) => { const i = info(d); return h('div', { class: 'npl-cal-day' + (i.isToday ? ' is-today' : '') }, h('strong', null, DAYS[d].slice(0, 3)), i.date ? h('span', null, String(i.date.getDate())) : null); }),
      h('div', { class: 'npl-cal-hours', 'aria-hidden': 'true', style: { height: y(to * 60) } }, hours),
      shown.map((d) => {
        const i = info(d);
        return h('ul', { class: 'npl-cal-col' + (i.isToday ? ' is-today' : ''), 'aria-label': DAYS[d], style: { height: y(to * 60) } },
          lanes(list.filter((s) => s.dayNo === d)).map(({ s, lane, of }) => {
            const len = minutes(s.end) - minutes(s.start);
            return h('li', {
              class: 'npl-cal-class' + (over(s, i) ? ' is-past' : '') + (len < 90 ? ' is-short' : ''),
              title: [name(s), kind(s), fmtRange(s.start, s.end), s.room, s.staff, when(s)].filter(Boolean).join('\n'),
              style: { top: 'calc(' + y(minutes(s.start)) + ' + 1px)', height: (len / 60) * HOUR - 3 + 'px', left: (lane / of) * 100 + '%', width: 'calc(' + 100 / of + '% - 4px)', '--c': color(name(s)) }
            }, h('strong', null, name(s)), h('span', { class: 'npl-cal-room' }, s.room || 'Room not set'),
            h('span', null, kind(s)), h('span', null, fmtRange(s.start, s.end)), s.staff ? h('span', null, s.staff) : null, when(s) ? h('span', null, when(s)) : null);
          }),
          i.isToday && nowMin >= from * 60 && nowMin <= to * 60 ? h('li', { class: 'npl-cal-now', 'aria-hidden': 'true', style: { top: y(nowMin) } }) : null);
      }));

    // The same classes as a list, for narrow windows.
    const agenda = h('div', { class: 'npl-agenda' }, shown.filter((d) => list.some((s) => s.dayNo === d)).map((d) => {
      const i = info(d);
      return h('section', null, h('h3', { class: 'npl-h3' }, DAYS[d] + (i.date ? ', ' + i.date.toLocaleDateString('en-SG', { day: 'numeric', month: 'short' }) : ''), i.isToday ? [' ', tag('Today', 'ok')] : null),
        h('ul', null, list.filter((s) => s.dayNo === d).sort((a, b) => a.start.localeCompare(b.start)).map((s) => h('li', { class: over(s, i) ? 'is-past' : null, style: { '--c': color(name(s)) } },
          h('span', { class: 'npl-agenda-time' }, fmtRange(s.start, s.end)), h('strong', null, name(s)),
          h('span', { class: 'npl-muted' }, [s.room, kind(s), s.staff, when(s)].filter(Boolean).join(' · '))))));
    }));
    return [grid, agenda];
  }

  const savedSlots = () => ((saved.schedule && saved.schedule.value && saved.schedule.value.slots) || []);

  function timetable(list, online, monday, now, none) {
    const hours = online.reduce((n, o) => n + (o.hours || 0), 0);
    const free = [0, 1, 2, 3, 4].filter((d) => !list.some((s) => s.dayNo === d)).map((d) => DAYS[d]);
    const facts = list.length ? [plural(list.length, 'class', 'classes'), round1(T().hoursOf(list)) + ' hours in class', free.length ? 'No classes on ' + free.join(' or ') : null] : [];
    return [h('section', { class: 'npl-card npl-cal-card' },
      facts.length ? h('p', { class: 'npl-muted' }, facts.filter(Boolean).join(' · ')) : null,
      list.length ? calendar(list, monday, now) : h('p', { class: 'npl-calm' }, none)),
    online.length ? card('Online, in your own time', h('ul', { class: 'npl-list' }, online.map((o) => h('li', null, h('span', { class: 'npl-list-label' }, o.title || o.code), h('span', { class: 'npl-muted' }, [o.section, o.hours ? round1(o.hours) + ' h a week' : ''].filter(Boolean).join(' · '))))),
      hours ? h('p', { class: 'npl-muted' }, round1(hours) + ' hours a week in all.') : null) : null];
  }

  // ---- Results ----

  const gradeTag = (m) => { const g = m.supp || m.grade; return g ? h('span', { class: 'npl-grade' + (NPL.parsers.passed(m) ? '' : ' is-low') }, g) : '–'; };
  const moduleCell = (m) => [h('strong', null, m.title || m.code), m.title && m.code ? h('span', { class: 'npl-cell-sub' }, m.code) : null];

  function moduleTable(modules, extras, label) {
    const at = (i) => extras[i] || {};
    const noted = modules.some((m, i) => at(i).remarks || m.supp);
    const heads = [['Module', 'is-main'], ['Units', 'is-num'], ['Attempt', 'is-num is-extra']].concat(noted ? [['Remarks', 'is-extra']] : [], [['Grade', 'is-end']]);
    return table(heads, modules.map((m, i) => [moduleCell(m), m.units == null ? '–' : String(round1(m.units)), at(i).attempt == null ? '–' : String(at(i).attempt)]
      .concat(noted ? [[at(i).remarks, m.supp ? 'Supplementary paper (first grade ' + (m.grade || '–') + ')' : ''].filter(Boolean).join('. ')] : [], [gradeTag(m)])), label);
  }

  const shortTerm = (t) => t.replace(/^April Semester/, 'Apr').replace(/^October Semester/, 'Oct');

  // ---- Fees ----

  function moneyTable(title, rows, empty) {
    if (!rows.length) return empty ? card(title, h('p', { class: 'npl-calm' }, empty)) : null;
    const dated = rows.some((r) => r.date);
    const more = rows.some((r) => r.more && NPL.npal.has(r.more));
    return card(title, table([['Item', 'is-main']].concat(dated ? [['Date', '']] : [], [['Amount', 'is-num']], more ? [['', 'is-end']] : []), rows.map((r) =>
      [[h('strong', null, r.what), r.note ? h('span', { class: 'npl-cell-sub' }, r.note) : null]]
        .concat(dated ? [r.date ? longDay(r.date) : '–'] : [], [r.amount == null ? '–' : NPL.ui.sgd(r.amount)], more ? [press(r.more, 'Details', { say: 'Details of ' + r.what }) || ''] : [])), title));
  }

  function termPicker() {
    const ID = 'N_SF_ACCFIN_WRK_N_TERM';
    const theirs = NPL.npal.el(ID);
    if (!theirs || theirs.tagName !== 'SELECT' || theirs.options.length < 2) return null;
    return h('label', { class: 'npl-inline-field' }, h('span', null, 'Semester'),
      h('select', { class: 'npl-input', 'data-act': ID, onchange: async (e) => { e.target.setAttribute('aria-busy', 'true'); await NPL.npal.choose(ID, e.target.value); NPL.enhancers.scan(); } },
        [...theirs.options].map((o) => h('option', { value: o.value, selected: o.value === theirs.value }, o.textContent.trim().replace(/^\d{4}\s*-\s*/, '') || 'All'))));
  }

  // ---- The views ----
  // Each returns { title, sub, actions, body }, or null to leave NPal's page showing.

  const VIEWS = {
    week(d, now) {
      const live = NPL.parsers.week(document, { staff: true }) || d;
      const mon = T().dateOf(d.monday);
      const isNow = d.monday === T().isoOf(T().mondayOf(now));
      return {
        title: 'Weekly schedule', sub: 'Week of ' + longDay(d.monday) + (isNow ? ', this week' : ''),
        actions: [press('N_CTT_004_WRK2_SSR_PREV_WEEK', 'Previous', { before: ICONS.left, say: 'Previous week' }), isNow ? null : link('week', 'This week'), press('N_CTT_004_WRK2_SSR_NEXT_WEEK', 'Next', { after: ICONS.right, say: 'Next week' }), NPL.calendar.button()],
        body: timetable(live.sessions.map((s) => ({ ...s, dayNo: T().dayIndex(s.date) })), d.online, mon, now, 'No classes this week. Go touch grass.')
      };
    },

    schedule(d, now) {
      const live = NPL.parsers.schedule(document, { staff: true }) || d;
      return {
        title: 'Class schedule', sub: d.term + ', a usual week', actions: [press('N_CTT_004_WRK_SSS_TERM_LINK', 'Change semester'), NPL.calendar.button()],
        body: timetable(live.slots.map((s) => ({ ...s, dayNo: s.day })), d.online, null, now, 'NPal lists no classes for this semester. Enjoy it while it lasts.')
      };
    },

    results(d) {
      if (!d.modules.length) return null;
      const units = d.modules.filter(NPL.parsers.passed).reduce((n, m) => n + (m.units || 0), 0);
      return {
        title: 'Latest results', sub: [d.term, d.programme].filter(Boolean).join(' · '), actions: [link('history', 'Past results'), link('reviewappeal', 'Appeal a result')],
        body: [h('div', { class: 'npl-grid' },
          d.gpa != null ? figure('Semester GPA', d.gpa.toFixed(2), 'out of 4', NPL.ui.bar(d.gpa, 4)) : null,
          d.cgpa != null ? figure('Cumulative GPA', d.cgpa.toFixed(2), 'out of 4', NPL.ui.bar(d.cgpa, 4)) : null,
          figure('This semester', String(d.modules.length), d.modules.length === 1 ? 'module' : 'modules', h('p', { class: 'npl-muted' }, round1(units) + ' credit units earned' + (d.outcome ? '. ' + d.outcome : '')))),
        card('Grades', moduleTable(d.modules, NPL.parsers.resultExtras(document), 'Grades'))]
      };
    },

    history(d) {
      const rec = NPL.parsers.record(saved.results && saved.results.value, d);
      const withGpa = rec.terms.filter((t) => t.gpa != null);
      const extras = NPL.parsers.historyExtras(document);
      let n = 0;
      return {
        title: 'Past results', sub: d.programme, actions: [link('results', 'Latest results'), link('statement', 'Statement of results')],
        body: [withGpa.length > 1 ? card('GPA by semester', h('ul', { class: 'npl-terms is-wide' }, withGpa.map((t) => h('li', null, h('span', { class: 'npl-terms-label' }, shortTerm(t.term)), NPL.ui.bar(t.gpa, 4), h('strong', null, t.gpa.toFixed(2)))))) : null,
          d.terms.map((t) => {
            const mine = extras.slice(n, (n += t.modules.length));
            return h('section', { class: 'npl-card' },
              h('div', { class: 'npl-term-head' }, h('h2', { class: 'npl-h2' }, t.term), h('p', { class: 'npl-muted' }, [t.sem ? 'Semester ' + t.sem : '', t.gpa != null ? 'GPA ' + t.gpa.toFixed(2) : '', t.cgpa != null ? 'cumulative ' + t.cgpa.toFixed(2) : ''].filter(Boolean).join(' · '))),
              moduleTable(t.modules, mine, 'Grades, ' + t.term));
          })]
      };
    },

    absences(d, now) {
      const mine = NPL.overview.thisTerm(d.rows, now);
      const earlier = d.rows.filter((r) => !mine.includes(r));
      const open = mine.filter((r) => !r.reason);
      const byDay = (rows) => {
        const days = [...new Set(rows.map((r) => r.date))].sort().reverse();
        return h('ul', { class: 'npl-days' }, days.map((iso) => {
          const list = rows.filter((r) => r.date === iso).sort((a, b) => a.start.localeCompare(b.start));
          return h('li', null, h('strong', { class: 'npl-days-date' }, day(iso, { weekday: 'short', day: 'numeric', month: 'short', year: rows === mine ? undefined : 'numeric' })),
            h('ul', null, list.map((r) => h('li', null, h('span', { class: 'npl-days-what' }, r.title || r.code, h('span', { class: 'npl-cell-sub' }, [[r.start, r.end].filter(Boolean).join('–'), r.section].filter(Boolean).join(' · '))), r.reason ? tag(r.reason, 'quiet') : tag('No reason yet', 'warn')))),
            rows === mine && list.some((r) => !r.reason) ? h('a', { class: 'npl-btn is-small is-ghost', href: NPL.mc.hrefFor(iso), 'aria-label': 'Submit MC for ' + day(iso) }, 'Submit MC') : h('span', { class: 'npl-days-gap' }));
        }));
      };
      const by = NPL.overview.groupAbsences(mine);
      const att = NPL.overview.attendanceFor(d.rows, now, saved.schedule && saved.schedule.value, saved.termStart && saved.termStart.value);
      const warn = NPL.overview.lowLine(att.list);
      return {
        title: 'Absence summary', sub: NPL.routes.termFor(now), actions: [link('leave', 'MC and leave')],
        body: [h('div', { class: 'npl-grid' },
          figure('This semester', String(mine.length), mine.length === 1 ? 'class missed' : 'classes missed', mine.length ? null : h('p', { class: 'npl-done-line' }, 'Nothing missed so far. Gold star.')),
          figure('No reason yet', String(open.length), open.length === 1 ? 'class' : 'classes', open.length ? h('p', { class: 'npl-muted' }, 'Submit an MC or leave request to cover these.') : null),
          att.list.length ? h('section', { class: 'npl-card npl-figure' }, h('h2', { class: 'npl-figure-title' }, 'Attendance by module'), h('ul', { class: 'npl-list' }, att.list.filter((m) => m.pct != null || m.count).map(NPL.overview.pctItem)))
            : by.length ? h('section', { class: 'npl-card npl-figure' }, h('h2', { class: 'npl-figure-title' }, 'By module'), h('ul', { class: 'npl-list' }, by.slice(0, 5).map((m) => h('li', null, h('span', { class: 'npl-list-label' }, m.title), h('strong', null, String(m.count)))))) : null),
        warn ? h('p', { class: 'npl-callout is-warn', role: 'status' }, warn) : null,
        att.start ? card('How the % is worked out', h('p', null, 'Hours you were marked absent, out of the class hours on your usual timetable since classes started. Every absence counts, with or without an MC. Public holidays and term breaks aren’t known, so the real figure may be a little lower. NP has the official one.'),
          h('label', { class: 'npl-inline-field' }, 'Classes started on ', h('input', { type: 'date', class: 'npl-input', value: att.start, 'data-act': 'term-start',
            onchange: (e) => { if (e.target.value) setTermStart(att.term, e.target.value); } }))) : null,
        mine.length ? card('Classes missed', byDay(mine)) : null,
        earlier.length ? h('section', { class: 'npl-card' }, h('details', null, h('summary', null, 'Earlier semesters (' + earlier.length + ')'), byDay(earlier))) : null]
      };
    },

    fees(d) {
      const l = NPL.parsers.feeLines(document);
      const line = (label, n) => h('li', null, h('span', { class: 'npl-list-label' }, label), h('strong', null, NPL.ui.sgd(n || 0)));
      return {
        title: 'Financial account', sub: d.total > 0 ? null : 'Nothing to pay', actions: [link('voucher', 'Fee voucher'), d.total > 0 ? link('payments', 'Pay online', true) : null],
        body: [h('div', { class: 'npl-grid' },
          figure('Outstanding', NPL.ui.sgd(d.total), null, h('ul', { class: 'npl-list' }, line('Earlier semesters', d.previous), line('This semester', d.current))),
          figure('NP owes you', NPL.ui.sgd(d.toYou || 0), null, h('p', { class: 'npl-muted' }, h('a', { href: NPL.routes.pageHref('refundacct') }, 'Check your refund account')))),
        termPicker(),
        moneyTable('Charges', l.charges, 'No charges for this semester.'), moneyTable('Payments', l.payments, 'No payments for this semester.'),
        moneyTable('Paid to you by NP', l.fromNp), moneyTable('Financial assistance and sponsorship', l.support)]
      };
    },

    tests: (d, now) => papers(d, now, 'My common tests', 'common test', 'alltests', 'All common tests'),
    exams: (d, now) => papers(d, now, 'My exams', 'exam', 'allexams', 'All exams'),

    leaves(d) {
      const kind = (s) => (/reject|disapprov|not approv|declin/i.test(s) ? 'warn' : /^approved/i.test(s) ? 'ok' : 'quiet');
      const range = (r) => (!r.to || r.to === r.from ? longDay(r.from) : day(r.from, { day: 'numeric', month: 'short' }) + ' – ' + longDay(r.to));
      return {
        title: 'MC and leave', sub: d.rows.length ? plural(d.rows.length, 'request') + ' sent to NP' : 'No requests yet. Long may it last.',
        actions: [press('N_ABS_FL_WRK_TRANSFER2_PB', 'New request', { class: 'npl-btn', before: ICONS.plus })],
        body: [NPL.mc.receipt(),
          d.rows.length ? card('Your requests', h('ul', { class: 'npl-requests' }, d.rows.slice().sort((a, b) => b.from.localeCompare(a.from)).map((r) => h('li', { class: NPL.mc.isNew(r.no) ? 'is-new' : null },
            h('div', null, h('strong', null, range(r)), h('span', { class: 'npl-cell-sub' }, [r.reason, r.missed, r.no].filter(Boolean).join(' · ')), r.note ? h('span', { class: 'npl-cell-sub' }, 'NP’s note: ' + r.note) : null),
            tag(r.status || 'No status yet', kind(r.status)), press(r.open, 'Open', { say: 'Open request ' + r.no })))))
            : card(null, h('p', { class: 'npl-calm' }, 'Missed a class? It happens. Send NP your MC or leave request here.'))]
      };
    }
  };

  function papers(d, now, title, kind, allId, allLabel) {
    if (!d.published) return { title, sub: 'Not out yet', actions: [link(allId, allLabel)], body: [card(null, h('p', { class: 'npl-calm' }, 'NP hasn’t published your ' + kind + ' timetable yet. It shows here and on your Overview once it does. No news is good news.'))] };
    if (!d.rows.length) return null; // published in a layout that can't be read: show NPal's
    const today = T().isoOf(now);
    const away = (iso) => { const n = Math.round((T().dateOf(iso) - T().dateOf(today)) / 86400000); return n < 0 ? 'Done' : n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : 'In ' + n + ' days'; };
    return { title, sub: plural(d.rows.length, 'paper'), actions: [link(allId, allLabel), NPL.calendar.button()],
      body: [card(null, table([['Paper', 'is-main'], ['Date', ''], ['Time', ''], ['Venue', ''], ['Seat', 'is-num'], ['', 'is-end']], d.rows.map((r) =>
        [h('strong', null, r.title), day(r.date), r.time || '–', r.venue || '–', r.seat || '–', tag(away(r.date), r.date < today ? 'quiet' : 'ok')]), title))] };
  }

  // ---- Showing a view ----

  let saved = {};     // the Overview's summaries, for colours and the GPA trend
  let shown = '';     // which view is up, and the data it was drawn from
  let current = null; // its key
  let drawnFrom = null; // the page data it was drawn from
  let stock = false;  // the student asked for NPal's version of this page

  const root = () => document.getElementById('npl-view');

  // NPal's own confirmation bar ("Saved") stays visible in a view, except the note on
  // how long a page takes.
  function confirmation() {
    const bar = document.querySelector('[id$="hdrdivPT_CONFIRMATION"].psc_open');
    const said = bar ? NPL.parsers.clean((bar.querySelector('.psc_confirmation-msg') || bar).textContent) : '';
    return /will take about \d+ minutes/i.test(said) ? '' : said;
  }

  function hide() {
    if (root()) root().remove();
    shown = '';
    current = null;
    stock = false;
    NPL.flag('view', false);
  }

  function frame(key, v) {
    const section = NPL.routes.SECTIONS.find((s) => s.id === (NPL.routes.detectPage(location.href).section));
    const said = confirmation();
    return [h('header', { class: 'npl-page-head npl-view-head' },
      h('div', null, section ? h('p', { class: 'npl-muted' }, section.label) : null, h('h1', { class: 'npl-h1' }, v.title), v.sub ? h('p', { class: 'npl-view-sub' }, v.sub) : null),
      h('div', { class: 'npl-view-actions' }, v.actions)),
    said ? h('p', { class: 'npl-callout', role: 'status' }, said) : null,
    ...[v.body].flat(Infinity),
    v.notes === false ? null : notesCard(),
    h('p', { class: 'npl-fineprint npl-overview-foot' }, v.foot || 'Read live from this NPal page. ', h('button', { type: 'button', class: 'npl-textlink', onclick: () => showStock() }, 'Show NPal’s version'))].filter(Boolean);
  }

  // NPal's page, with a way back. `why` says what happened when the view sends you here.
  function showStock(why, good) {
    stock = true;
    const r = root();
    if (!r) return;
    NPL.flag('view', false);
    r.className = 'npl-root npl-stockbar' + (good ? ' is-good' : why ? ' is-warn' : '');
    r.replaceChildren(h('p', { role: why ? 'alert' : null }, why || 'This is NPal’s own version of the page, in all its glory.'), h('button', { type: 'button', class: 'npl-btn is-small is-ghost', onclick: () => { const k = current; hide(); if (k === 'leaveForm') NPL.mc.reset(); NPL.enhancers.scan(); } }, 'Back to the new version'));
    scrollTo({ top: 0 });
  }

  // Returns false when there is no view for this page, or drawing it failed.
  function show(key, d) {
    if (!NPL.isTop) return false;
    if (key !== current) { stock = false; }
    if (stock && root()) return true;
    const stamp = key + JSON.stringify(d) + confirmation();
    if (stamp === shown && root()) return true;
    let parts;
    try {
      const v = key === 'leaveForm' ? NPL.mc.view(d) : VIEWS[key] && VIEWS[key](d, new Date());
      if (!v) { hide(); return false; }
      parts = frame(key, v);
    } catch (err) {
      console.warn('[Better NPal] could not draw this page; showing NPal’s.', err);
      hide();
      return false;
    }
    const focused = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.act : null;
    const first = key !== current;
    const el = root() || h('main', { id: 'npl-view' });
    const wasInside = el.contains(document.activeElement);
    el.className = 'npl-root npl-page';
    el.replaceChildren(...parts);
    if (!el.isConnected) document.body.prepend(el);
    NPL.flag('view');
    current = key;
    drawnFrom = d;
    shown = stamp;
    if (first) scrollTo({ top: 0 });
    const again = focused && [...el.querySelectorAll('[data-act]')].find((b) => b.dataset.act === focused);
    if (again) again.focus({ preventScroll: true });
    // A button of ours opened another page: start keyboard users at its heading, not the top of the document.
    else if (first && wasInside) { const head = el.querySelector('.npl-h1'); head.tabIndex = -1; head.focus({ preventScroll: true }); }
    return true;
  }

  async function prepare() { saved = await NPL.store.getData(); }

  // The student corrects when classes started: saved with the summaries, then the page redraws.
  async function setTermStart(term, date) {
    await NPL.store.saveSnapshot('termStart', { term, date });
    saved = await NPL.store.getData();
    shown = '';
    show(current, drawnFrom);
  }

  NPL.views = { prepare, show, hide, showStock, saved: () => saved, lanes, card, ICONS, longDay, day, currentKey: () => current };
})();
