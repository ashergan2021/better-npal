(function () {
  'use strict';
  const NPL = (globalThis.NPL = globalThis.NPL || {});

  // Each reader takes a page's Document (the open page, or one fetched by sync.js)
  // and returns plain data, or null when the page isn't the one it knows. They read
  // named PeopleSoft fields only, so personal details on the same page (NRIC, student
  // number, photo) are never picked up. Lecturers' names are read only for the page on
  // screen ({ staff: true }) and never saved.

  const clean = (s) => (s || '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();

  function val(doc, id) {
    const el = doc.getElementById(id);
    if (!el) return null;
    return clean(/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) ? el.value : el.textContent);
  }

  // "1,234.50", "S$ 12.00", "(5.00)" -> number; blank or non-numeric -> null.
  function num(s) {
    const t = clean(s).replace(/[,$\s]|S(?=\$)|SGD/g, '');
    const neg = /^\(.*\)$/.test(t);
    const n = t === '' ? NaN : Number(t.replace(/[()]/g, ''));
    return Number.isFinite(n) ? (neg ? -n : n) : null;
  }

  // PeopleSoft numbers repeating fields FIELD$0, FIELD$1, … across the whole page.
  function rows(doc, field, read) {
    const out = [];
    for (let i = 0; doc.getElementById(field + '$' + i); i++) out.push(read(i));
    return out;
  }

  const ACRONYMS = new Set(['AI', 'AR', 'VR', 'XR', 'UX', 'UI', 'IT', 'HR', 'PR', 'IOT', 'CAD', 'CAM', 'CRM', 'ERP', 'SQL', 'API', 'PLC', 'BIM', 'HVAC', 'ESG', 'II', 'III', 'IV', 'VI', 'TV', 'FYP', 'SEO', 'GIS', 'PLP', 'NP', 'DSA', 'OOP', 'ML']);
  const SMALL = new Set(['a', 'an', 'and', 'as', 'at', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'with', 'by', 'from']);

  // NPal shouts module titles; write them as a person would. Mixed case is left alone.
  function titleCase(s) {
    const t = clean(s);
    if (!t || /[a-z]/.test(t)) return t;
    let first = true;
    return t.replace(/[A-Z0-9][A-Z0-9']*/g, (w) => {
      const lower = w.toLowerCase();
      const keep = ACRONYMS.has(w) || /\d/.test(w);
      const word = keep ? w : !first && SMALL.has(lower) ? lower : w[0] + lower.slice(1);
      first = false;
      return word;
    });
  }

  const personName = (s) => clean(s).toLowerCase().replace(/(^|[\s'(./-])([a-z])/g, (_, a, b) => a + b.toUpperCase());

  // "BLK 72 # 03-14" -> "Blk 72 #03-14"
  const room = (s) => clean(s).replace(/\bBLK\b/i, 'Blk').replace(/#\s+/g, '#');

  // NP section codes start with the kind of lesson: LB01, TB01, P102, WB01.
  const TYPES = { L: 'Lecture', T: 'Tutorial', P: 'Practical', W: 'Workshop', S: 'Seminar' };
  const lessonType = (section) => (/^[A-Z]+\d/.test(section || '') && TYPES[section[0]]) || 'Class';

  // "BS 14XXX TB01" -> subject + number, and section
  function splitClass(s) {
    const parts = clean(s).split(' ');
    if (parts.length < 2) return { code: clean(s), section: '' };
    return parts.length === 2 ? { code: parts.join(' '), section: '' } : { code: parts.slice(0, -1).join(' '), section: parts.at(-1) };
  }

  // "8:00AM" / "14:30" -> minutes after midnight
  function clock(s) {
    const m = /^(\d{1,2})[:.](\d{2})\s*(AM|PM)?$/i.exec(clean(s));
    if (!m) return null;
    let h = Number(m[1]);
    if (m[3]) h = (h % 12) + (/pm/i.test(m[3]) ? 12 : 0);
    return h * 60 + Number(m[2]);
  }
  const hhmm = (min) => String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0');

  // "7/12/2026" (day first, as NPal prints it) -> "2026-12-07"
  function isoDate(s) {
    const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s || '');
    return m ? m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0') : null;
  }

  // Text of an element, one entry per visual line (text nodes split by <br> and blocks).
  function lines(el) {
    const out = [''];
    const walk = (n) => {
      for (const c of n.childNodes) {
        if (c.nodeType === 3) out[out.length - 1] += c.nodeValue;
        else if (c.nodeType !== 1 || /^(STYLE|SCRIPT)$/i.test(c.tagName)) continue;
        else if (/^BR$/i.test(c.tagName)) out.push('');
        else {
          const block = /^(DIV|P|LI|TR|B)$/i.test(c.tagName);
          if (block) out.push('');
          walk(c);
          if (block) out.push('');
        }
      }
    };
    walk(el);
    return out.flatMap((s) => s.split('\n')).map(clean).filter(Boolean);
  }

  // ---- Timetable grid ----

  const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const own = (el, tags) => [...el.children].filter((c) => tags.includes(c.tagName.toUpperCase()));

  // NPal draws the week as a table whose class cells span several time rows, so a
  // row's cells only line up with the day headings once spans from above are counted.
  function readGrid(doc, opts) {
    const table = doc.getElementById('WEEKLY_SCHED_HTMLAREA');
    if (!table) return null;
    const trs = [...table.querySelectorAll('tr')].filter((tr) => tr.closest('table') === table);
    let days = null;
    let inHour = 0; // rows still to come under the last time label
    const body = [];
    for (const tr of trs) {
      const cells = own(tr, ['TD', 'TH']);
      if (!days) {
        const heads = cells.map((c) => DAYS.indexOf((lines(c)[0] || '').toLowerCase()));
        if (heads.some((d) => d >= 0)) days = heads;
        continue;
      }
      const time = cells[0] ? clock(cells[0].textContent) : null;
      if (time != null) {
        inHour = Math.max(1, Number(cells[0].getAttribute('rowspan')) || 1) - 1;
        body.push({ time, cells });
      } else if (inHour > 0) { inHour--; body.push({ time: null, cells }); }
    }
    // A time label spanning several rows splits its period evenly between them.
    const labelled = body.map((r, i) => (r.time == null ? -1 : i)).filter((i) => i >= 0);
    labelled.forEach((i, k) => {
      const next = labelled[k + 1];
      const rowsIn = (next == null ? body.length : next) - i;
      const period = next != null ? body[next].time - body[i].time : k > 0 ? body[i].time - body[labelled[k - 1]].time : 60;
      for (let j = 1; j < rowsIn; j++) body[i + j].time = body[i].time + (period / rowsIn) * j;
    });
    if (!days || !body.length) return null;
    const step = (i) => (body[i + 1] ? body[i + 1].time - body[i].time : i > 0 ? body[i].time - body[i - 1].time : 60);

    const busy = new Array(days.length).fill(0); // rows still covered by a span, per column
    const slots = [];
    body.forEach((row, i) => {
      let col = 0;
      const covered = busy.map((n) => n > 0);
      for (const cell of row.cells) {
        while (covered[col]) col++;
        const span = Math.max(1, Number(cell.getAttribute('rowspan')) || 1);
        const wide = Math.max(1, Number(cell.getAttribute('colspan')) || 1);
        for (let c = col; c < Math.min(col + wide, busy.length); c++) busy[c] = span;
        if (days[col] >= 0 && clean(cell.textContent)) {
          let end = row.time;
          for (let k = 0; k < span; k++) end += step(Math.min(i + k, body.length - 1));
          for (const s of readCell(cell, opts)) slots.push({ day: days[col], start: hhmm(row.time), end: hhmm(end), ...s });
        }
        col += wide;
      }
      for (let c = 0; c < busy.length; c++) if (busy[c] > 0) busy[c]--;
    });
    return slots;
  }

  // One cell can hold more than one class; each starts at its bold "SUBJECT NUMBER SECTION".
  function readCell(cell, opts) {
    const tips = [...cell.querySelectorAll('.toolttext')].map((t) => titleCase(t.textContent));
    const heads = [...cell.querySelectorAll('b')].map((b) => clean(b.textContent)).filter(Boolean);
    const text = lines(cell);
    return heads.map((head, i) => {
      const from = text.indexOf(head);
      const to = heads[i + 1] ? text.indexOf(heads[i + 1], from + 1) : text.length;
      const rest = from < 0 ? [] : text.slice(from + 1, to < 0 ? undefined : to);
      // Under the class come its venue, then the lecturer. Venues outside the usual
      // "BLK 72 # 03-14" form still hold a number, which lecturers' names never do.
      const place = rest.find((l) => /\bBLK\b|#\s*\d|\bLT\s?\d|\bLAB\b|\bROOM\b/i.test(l)) ||
        rest.find((l) => /\d/.test(l) && !/\d{1,2}\/\d{1,2}\/\d{4}|\d[:.]\d{2}/.test(l));
      const dates = rest.flatMap((l) => l.match(/\d{1,2}\/\d{1,2}\/\d{4}/g) || []).map(isoDate);
      const { code, section } = splitClass(head);
      const s = { code, section, type: lessonType(section), title: tips[i] || '', room: place ? room(place) : '' };
      if (dates.length) { s.first = dates[0]; s.last = dates.at(-1); }
      if (opts && opts.staff) s.staff = personName(rest.filter((l) => l !== place && !/\d/.test(l)).join(' '));
      return s;
    });
  }

  // Online lessons with no fixed time, listed under the grid.
  function readOnline(doc) {
    return rows(doc, 'N_DERIVED_CLASS_CLASS_SECTION', (i) => {
      const section = val(doc, 'N_DERIVED_CLASS_CLASS_SECTION$' + i);
      const tr = doc.getElementById('N_DERIVED_CLASS_CLASS_SECTION$' + i).closest('tr');
      const tip = tr && tr.querySelector('tip');
      const cell = tip && (tip.closest('td') || tip.parentElement);
      const title = tip ? titleCase(tip.textContent) : '';
      const code = cell ? (lines(cell).find((l) => l !== clean(tip.textContent) && /\d/.test(l)) || '') : '';
      const hours = /\d+(\.\d+)?/.exec(val(doc, 'N_DERIVED_CLASS_DESCR$' + i) || '');
      return { code, section, title, hours: hours ? Number(hours[0]) : null };
    }).filter((o) => o.code || o.title);
  }

  // My Weekly Schedule: the classes of one dated week.
  function week(doc, opts) {
    const label = val(doc, 'DERIVED_CLASS_S_DESCR100_2lbl') || val(doc, 'DERIVED_CLASS_S_DESCR100_2');
    const monday = /week of/i.test(label || '') ? isoDate(label) : null;
    const slots = monday && readGrid(doc, opts);
    if (!slots) return null;
    const base = monday.split('-').map(Number);
    const dateFor = (day) => { const d = new Date(base[0], base[1] - 1, base[2] + day); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    return { monday, sessions: slots.map(({ day, first, last, ...s }) => ({ date: dateFor(day), ...s })), online: readOnline(doc) };
  }

  // My Class Schedule: the semester's usual week.
  function schedule(doc, opts) {
    const term = val(doc, 'N_CTT_004_WRK_DESCR1');
    const slots = term && readGrid(doc, opts);
    return slots ? { term, slots, online: readOnline(doc) } : null;
  }

  // ---- Results ----

  const grade = (s) => { const g = clean(s).toUpperCase(); return g === '-' ? '' : g; };
  // NP's passing grades: AD is Distinction, PM Pass with Merit, PX a pass in a module
  // marked only pass or fail. The rest are spellings used for exempted modules.
  const PASSED = /^(AD\*?|A\+?|B\+?|C\+?|D\+?|PM|PX|P|PASS|CR|EX|EXEMPT(ED)?)$/;
  const passed = (m) => PASSED.test(m.supp || m.grade);

  function results(doc) {
    const gpa = num(val(doc, 'N_EXM_RS_CUR_VW_A_EX_GPA$0'));
    const cgpa = num(val(doc, 'N_SS_EXAM_WRK_A_EX_ACCUM_GPA$0'));
    const modules = rows(doc, 'N_XM_CUR_XMRSLT_A_FINAL_GRADE', (i) => ({
      code: val(doc, 'N_XM_CUR_XMRSLT_CATALOG_NBR$' + i) || '',
      title: titleCase(val(doc, 'COURSE_TITLE_LONG$' + i)),
      units: num(val(doc, 'N_XM_CUR_XMRSLT_N_UNT_TRNSFR$' + i)),
      grade: grade(val(doc, 'N_XM_CUR_XMRSLT_A_FINAL_GRADE$' + i))
    }));
    if (gpa == null && cgpa == null && !modules.length) return null;
    return { term: val(doc, 'app_label') || '', sem: num(val(doc, 'N_EXM_RS_CUR_VW_A_SEM_STUDIED$0')), programme: titleCase(val(doc, 'N_ACADPRG_UP_VW_DESCR100$0')), gpa, cgpa, outcome: titleCase(val(doc, 'N_SS_EXAM_WRK_DESCR_X1$0')), modules };
  }

  // Module rows are numbered straight through all semesters, so each belongs to the
  // last semester heading that comes before it in the page.
  function history(doc) {
    const terms = rows(doc, 'TERM_TBL_DESCR', (i) => ({
      el: doc.getElementById('TERM_TBL_DESCR$' + i),
      term: val(doc, 'TERM_TBL_DESCR$' + i),
      sem: num(val(doc, 'N_EXM_RS_HST_VW_A_SEM_STUDIED$' + i)),
      gpa: num(val(doc, 'N_EXM_RS_HST_VW_A_EX_GPA$' + i)),
      cgpa: num(val(doc, 'N_EXM_RS_HST_VW_A_EX_ACCUM_GPA$' + i)),
      modules: []
    }));
    if (!terms.length) return null;
    const H = 'N_XM_HST_XMRSLT_';
    rows(doc, H + 'A_FINAL_GRADE', (i) => {
      const el = doc.getElementById(H + 'A_FINAL_GRADE$' + i);
      const before = terms.filter((t) => t.el.compareDocumentPosition(el) & 4); // DOCUMENT_POSITION_FOLLOWING
      const m = {
        code: clean((val(doc, H + 'SUBJECT$' + i) || '') + ' ' + (val(doc, H + 'CATALOG_NBR$' + i) || '')),
        title: titleCase(val(doc, H + 'COURSE_TITLE_LONG$' + i)),
        units: num(val(doc, H + 'N_UNT_TRNSFR$' + i)),
        grade: grade(val(doc, H + 'A_FINAL_GRADE$' + i))
      };
      const supp = grade(val(doc, 'N_SS_EXAM_WRK_A_FINAL_GRADE$' + i));
      if (supp) m.supp = supp;
      (before.at(-1) || terms[0]).modules.push(m);
    });
    return { programme: titleCase(val(doc, 'N_XM_PRG_HST_VW_DESCR100$0')), terms: terms.map(({ el, ...t }) => t) };
  }

  // The history page leaves out the latest semester, so the two pages are joined:
  // every semester once, oldest first.
  function record(latest, past) {
    const terms = ((past && past.terms) || []).slice();
    if (latest && !terms.some((t) => t.term === latest.term)) terms.unshift({ term: latest.term, sem: latest.sem, gpa: latest.gpa, cgpa: latest.cgpa, modules: latest.modules });
    terms.sort((a, b) => termOrder(a.term) - termOrder(b.term));
    if (!terms.length) return null;
    // A module repeated after a fail counts once. The latest page has no subject
    // prefix, so compare on the module number alone.
    const units = new Map();
    for (const t of terms) for (const m of t.modules) if (passed(m) && m.units != null) units.set((m.code.split(' ').at(-1) || m.title), m.units);
    const last = terms.at(-1);
    return {
      programme: (latest && latest.programme) || (past && past.programme) || '',
      terms, last, cgpa: last.cgpa, gpa: last.gpa,
      semsDone: Math.max(0, ...terms.map((t) => t.sem || 0)),
      units: [...units.values()].reduce((a, b) => a + b, 0)
    };
  }

  // "April Semester 2026" < "October Semester 2026"
  function termOrder(term) {
    const m = /(April|October)?.*?(\d{4})/.exec(term || '');
    return m ? Number(m[2]) * 2 + (m[1] === 'October' ? 1 : 0) : 0;
  }

  // What the results pages show beside each grade but the Overview has no use for.
  const extras = (doc, prefix) => rows(doc, prefix + 'A_FINAL_GRADE', (i) => ({
    attempt: num(val(doc, prefix + 'N_ATTEMPTS2$' + i)), remarks: titleCase(val(doc, 'DESCR30_REMARKS$' + i)) }));
  const resultExtras = (doc) => extras(doc, 'N_XM_CUR_XMRSLT_');
  const historyExtras = (doc) => extras(doc, 'N_XM_HST_XMRSLT_');

  // ---- Attendance, fees, tests ----

  // True when a page loaded but holds no rows, as opposed to being some other page.
  const pageHas = (doc, prefix) => !!doc.querySelector('[id*="' + prefix + '"]');

  function absences(doc) {
    const A = 'N_ATT_ABSSUM_VW_';
    const list = rows(doc, A + 'CLASS_ATTEND_DT', (i) => ({
      term: val(doc, 'N_TERM_VW_DESCR$' + i) || '',
      code: clean((val(doc, A + 'SUBJECT$' + i) || '') + ' ' + (val(doc, A + 'CATALOG_NBR$' + i) || '')),
      title: titleCase(val(doc, A + 'DESCR$' + i)),
      section: val(doc, A + 'CLASS_SECTION$' + i) || '',
      date: isoDate(val(doc, A + 'CLASS_ATTEND_DT$' + i)),
      start: val(doc, A + 'ATTEND_FROM_TIME$' + i) || '',
      end: val(doc, A + 'ATTEND_TO_TIME$' + i) || '',
      reason: val(doc, A + 'ATTEND_REASON$' + i) || ''
    })).filter((r) => r.date);
    return list.length || pageHas(doc, 'N_ATT_ABSSUM_VW') ? { rows: list } : null;
  }

  function fees(doc) {
    const F = 'N_SF_ACCFIN_WRK_';
    const total = num(val(doc, F + 'TOTAL_AMOUNT_SF$0'));
    if (total == null) return null;
    return { total, previous: num(val(doc, F + 'N_SF_AMT_PRVSEM$0')), current: num(val(doc, F + 'N_SF_AMT_CURRSEM$0')), toYou: num(val(doc, F + 'DUE_AMT$0')) };
  }

  // The tables under the fees total. NPal shows one blank row when a table is empty.
  function feeLines(doc) {
    const table = (field, read) => rows(doc, field, read).filter((r) => r.what);
    const C = 'N_SF_CHARGE_1_', P = 'N_SF_PAYMNT_WRK_', D = 'N_SF_OTHPAY_WRK_', S = 'N_SF_SPONSOR_';
    const dated = (p, i, id) => isoDate(val(doc, p + id + '$' + i));
    return {
      charges: table(C + 'DESCR', (i) => ({ what: titleCase(val(doc, C + 'DESCR$' + i)), amount: num(val(doc, C + 'ACCOUNT_BALANCE$' + i)), more: 'N_SF_CHARGE_BTN$' + i })),
      payments: table(P + 'DESCR', (i) => ({ what: titleCase(val(doc, P + 'DESCR$' + i)), date: dated(P, i, 'ITEM_EFFECTIVE_DT'), note: [titleCase(val(doc, P + 'DESCR1$' + i)), val(doc, P + 'REF1_DESCR$' + i)].filter(Boolean).join(' · '), amount: num(val(doc, P + 'N_SF_SS_PYMNT_AMT$38$$' + i)), more: 'N_SF_PYMNT_BTN$' + i })),
      fromNp: table(D + 'DESCR', (i) => ({ what: titleCase(val(doc, D + 'DESCR$' + i)), date: dated(D, i, 'POSTED_DATE'), note: val(doc, D + 'REF1_DESCR$' + i) || '', amount: num(val(doc, D + 'N_SF_SS_PYMNT_AMT$46$$' + i)), more: 'N_SF_DISMTS_BTN$' + i })),
      support: table(S + 'DESCR', (i) => ({ what: titleCase(val(doc, S + 'DESCR50$' + i) || val(doc, S + 'DESCR$' + i)), date: dated(S, i, 'ITEM_EFFECTIVE_DT') || dated(S, i, 'TP_CON_BILL_DT'), note: val(doc, S + 'INVOICE_ID$' + i) || '', amount: num(val(doc, S + 'N_SF_SS_PYMNT_AMT$' + i)) }))
    };
  }

  // MC and leave requests already sent in. For the page on screen only: what someone
  // was away for is never saved, so this is not one of the READERS below.
  function leaves(doc) {
    const L = 'N_ABSENCE_RSN_';
    if (!doc.getElementById('N_ABS_FL_WRK_TRANSFER2_PB')) return null;
    return { rows: rows(doc, L + 'START_DT', (i) => ({
      from: isoDate(val(doc, L + 'START_DT$' + i)), to: isoDate(val(doc, L + 'END_DT$' + i)),
      no: val(doc, 'TRANSACTION$' + i) || '', open: 'TRANSACTION$' + i,
      reason: val(doc, L + 'N_ABSENCE_RSN$' + i) || '', missed: val(doc, L + 'N_MC_RELATED$' + i) || '',
      status: val(doc, L + 'N_APPROVAL_STATUS$' + i) || '', note: val(doc, L + 'DESCR250$' + i) || ''
    })).filter((r) => r.from) };
  }

  // NP's own notes on a page (appeal dates, payment rules), so a redesigned page never
  // drops them. Returns the elements; views.js copies their text and links.
  function notes(doc) {
    const title = clean((doc.getElementById('PT_PAGETITLE1') || {}).textContent);
    const found = [...doc.querySelectorAll('#PT_MAIN .ps-htmlarea, #PT_MAIN .ps_box-longedit, [id$="hdrdivPT_CUSTOM_BOTTOM"] .ps-htmlarea')];
    return found.filter((e) => !e.closest('td, .npl-root, [id*="EMPLID"], [id*="NAME"]') && !found.some((o) => o !== e && o.contains(e)) &&
      !e.querySelector('#WEEKLY_SCHED_HTMLAREA, input, select') && lines(e).join(' ') && lines(e).join(' ') !== title && lines(e).join(' ') !== clean(doc.title));
  }

  // Common test and exam timetables. NPal shows "Currently Unavailable" until NP
  // publishes them; after that the rows are read by their column headings.
  function papers(marker) {
    return (doc) => {
      if (!pageHas(doc, marker)) return null;
      const main = doc.getElementById('PT_MAIN') || doc.body;
      if (/currently unavailable/i.test(main.textContent)) return { published: false, rows: [] };
      const out = [];
      for (const table of main.querySelectorAll('table.ps_grid-flex')) {
        const heads = [...table.querySelectorAll('th')].map((th) => clean(th.textContent).toLowerCase());
        const at = (re) => heads.findIndex((t) => re.test(t));
        const col = { date: at(/date/), time: at(/time|start/), venue: at(/venue|room|location/), title: at(/title|description|module name/), code: at(/code|module|subject|paper/), seat: at(/seat/) };
        if (col.date < 0) continue;
        for (const tr of table.querySelectorAll('tbody tr')) {
          const tds = own(tr, ['TD', 'TH']);
          const get = (k) => (col[k] >= 0 && tds[col[k]] ? clean(tds[col[k]].textContent) : '');
          const date = isoDate(get('date'));
          if (date) out.push({ date, time: get('time'), venue: room(get('venue')), title: titleCase(get('title') || get('code')), seat: get('seat') });
        }
      }
      return { published: true, rows: out.sort((a, b) => a.date.localeCompare(b.date)) };
    };
  }

  // key: name it is saved under. The marker in each reader decides which page it is.
  const READERS = { week, schedule, results, history, absences, fees, tests: papers('N_INDVID_T'), exams: papers('N_SS_EXAMTT') };

  NPL.parsers = { READERS, resultExtras, historyExtras, feeLines, leaves, notes, record, passed, termOrder, titleCase, room, lessonType, clock, hhmm, isoDate, num, lines, clean, ...READERS };
})();
