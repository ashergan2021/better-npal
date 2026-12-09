(function () {
  'use strict';
  const NPL = (globalThis.NPL = globalThis.NPL || {});

  // Pure date and week helpers, kept apart from rendering so they can be unit-tested.

  const minutes = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
  const dateOf = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
  const isoOf = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const mondayOf = (d) => addDays(d, -((d.getDay() + 6) % 7));
  const dayIndex = (iso) => (dateOf(iso).getDay() + 6) % 7;
  const sort = (list) => list.slice().sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));

  // The semester's usual week, placed on a given week. Empty outside the semester.
  function usualWeek(schedule, monday) {
    if (!schedule) return [];
    const win = NPL.routes.termWindow(schedule.term);
    if (!win) return [];
    return schedule.slots
      .map(({ day, first, last, ...s }) => ({ ...s, date: isoOf(addDays(monday, day)), first, last, usual: true }))
      .filter((s) => dateOf(s.date) >= win.from && dateOf(s.date) < win.to && (!s.first || s.date >= s.first) && (!s.last || s.last < s.first || s.date <= s.last))
      .map(({ first, last, ...s }) => s);
  }

  const isOver = (s, now) => { const t = isoOf(now); return s.date < t || (s.date === t && minutes(s.end) <= now.getHours() * 60 + now.getMinutes()); };

  // Which week to show and where it comes from. NPal's dated week is exact (it has
  // NP's changes); any other week is the semester's usual one and is labelled so.
  // Once this week's classes are over, next week is shown.
  function plan(week, schedule, now) {
    const monday = mondayOf(now);
    const forWeek = (mon) => {
      const exact = week && week.monday === isoOf(mon);
      return { monday: mon, exact, sessions: sort(exact ? week.sessions : usualWeek(schedule, mon)) };
    };
    const current = forWeek(monday);
    const next = forWeek(addDays(monday, 7));
    const showNext = next.sessions.length && !current.sessions.some((s) => !isOver(s, now));
    const shown = showNext ? next : current;
    const upcoming = current.sessions.concat(next.sessions);
    if (!upcoming.length && !current.exact) return null;
    return { ...shown, label: showNext ? 'Next week' : 'This week', isThisWeek: !showNext, upcoming };
  }

  // Current class (if one is running) and the next one after now.
  function nowAndNext(sessions, now) {
    const today = isoOf(now);
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const list = sort(sessions);
    const current = list.find((s) => s.date === today && minutes(s.start) <= nowMin && nowMin < minutes(s.end)) || null;
    const next = list.find((s) => s.date > today || (s.date === today && minutes(s.start) > nowMin)) || null;
    return { current, next };
  }

  function until(s, now) {
    const start = dateOf(s.date);
    start.setHours(0, minutes(s.start), 0, 0);
    const mins = Math.round((start - now) / 60000);
    if (mins < 60) return 'in ' + Math.max(mins, 1) + ' min';
    if (s.date === isoOf(now)) return 'in ' + Math.floor(mins / 60) + ' h' + (mins % 60 ? ' ' + (mins % 60) + ' min' : '');
    if (s.date === isoOf(addDays(now, 1))) return 'tomorrow';
    return start.toLocaleDateString('en-SG', { weekday: 'long', day: 'numeric', month: 'short' });
  }

  const hoursOf = (sessions) => sessions.reduce((n, s) => n + (minutes(s.end) - minutes(s.start)) / 60, 0);

  // "14:30" -> "2:30 pm"
  const fmtTime = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return ((h + 11) % 12 + 1) + (m ? ':' + String(m).padStart(2, '0') : '') + (h < 12 ? ' am' : ' pm'); };
  // "9–11 am", "11 am–1 pm"
  const fmtRange = (a, b) => { const x = fmtTime(a); const y = fmtTime(b); return (x.slice(-2) === y.slice(-2) ? x.slice(0, -3) : x) + '–' + y; };

  // One cheeky line for the top of the Overview. Built from the clock, this week's exact
  // timetable and test and exam dates only: never grades, absences or fees. null when
  // there's nothing to say. papers: upcoming { date, title, kind }, soonest first.
  function quip(shown, week, now, papers) {
    const hhmm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    const today = isoOf(now);
    const name = (s) => s.title || s.code || s.kind;
    const paper = (iso) => (papers || []).find((p) => p.date === iso);
    const todays = paper(today);
    const tomorrows = paper(isoOf(addDays(now, 1)));
    if (now.getHours() < 5) return 'It’s ' + fmtTime(hhmm) + (todays ? ' and ' + name(todays) + ' is today. Sleep. Now.' : '. NPal can wait. Sleep can’t.');
    if (todays) return name(todays) + ' today. You’ve got this.';
    const exact = shown && week && week.monday === isoOf(mondayOf(now));
    const { current, next } = exact ? nowAndNext(shown.upcoming, now) : {};
    if (current) return 'Shouldn’t you be in ' + name(current) + ' right now?';
    const soon = next && next.date === today && minutes(next.start) - minutes(hhmm) <= 15;
    if (soon) return name(next) + ' starts ' + until(next, now) + '. Walk faster.';
    if (tomorrows) return name(tomorrows) + ' is tomorrow. Early night?';
    if (now.getDay() === 0 || now.getDay() === 6) return 'It’s the weekend. NPal will still be here on Monday.';
    if (!exact) return null;
    if (next && next.date === today) return 'Free till ' + fmtTime(next.start) + '. Kopi?';
    return shown.upcoming.some((s) => s.date === today) ? 'Done for today. Go home.' : 'No classes today. Don’t spend it all on NPal.';
  }

  // When this semester's classes began: the earliest date NPal gives for a class, or
  // else the third Monday of April or October, as polytechnic semesters usually start.
  function termStart(schedule, term) {
    const firsts = ((schedule && schedule.slots) || []).map((s) => s.first).filter(Boolean).sort();
    if (firsts.length) return firsts[0];
    const m = /^(April|October) Semester (\d{4})$/.exec((term || '').trim());
    if (!m) return null;
    let d = new Date(Number(m[2]), m[1] === 'April' ? 3 : 9, 1);
    while (d.getDay() !== 1) d = addDays(d, 1);
    return isoOf(addDays(d, 14));
  }

  // "9:00", "09:00", "9:00AM", "1.30 pm" -> minutes after midnight, or null.
  function clockOf(s) {
    const m = /(\d{1,2})[:.](\d{2})\s*(AM|PM)?/i.exec(s || '');
    if (!m) return null;
    const h = m[3] ? (Number(m[1]) % 12) + (/pm/i.test(m[3]) ? 12 : 0) : Number(m[1]);
    return h * 60 + Number(m[2]);
  }

  // Attendance per module this semester: hours marked absent out of the class hours on
  // the usual timetable since `start` (ISO date). An estimate, since holidays and breaks
  // aren't known; every absence counts, with or without a reason.
  // -> [{ code, title, held, missed, count, pct }] (hours; pct null until a class is held), lowest first.
  function attendance(schedule, absences, now, start) {
    const today = isoOf(now);
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const earliest = absences.map((r) => r.date).sort()[0];
    const from = earliest && earliest < start ? earliest : start;
    const by = new Map();
    const mod = (r) => {
      const k = r.code || r.title;
      if (!by.has(k)) by.set(k, { code: r.code, title: r.title || r.code, held: 0, missed: 0, count: 0 });
      return by.get(k);
    };
    for (const s of schedule.slots) {
      const m = mod(s);
      const len = (minutes(s.end) - minutes(s.start)) / 60;
      let d = dateOf(s.first && s.first > from ? s.first : from);
      while ((d.getDay() + 6) % 7 !== s.day) d = addDays(d, 1);
      const last = s.last && s.last < today ? s.last : today;
      for (; isoOf(d) <= last; d = addDays(d, 7)) {
        if (isoOf(d) === today && minutes(s.end) > nowMin) break;
        m.held += len;
      }
    }
    for (const r of absences) {
      const m = mod(r);
      const a = clockOf(r.start), b = clockOf(r.end);
      const slot = schedule.slots.find((s) => (s.code || s.title) === (r.code || r.title) && s.day === dayIndex(r.date) && (!r.section || s.section === r.section));
      m.missed += a != null && b > a ? (b - a) / 60 : slot ? (minutes(slot.end) - minutes(slot.start)) / 60 : 1;
      m.count++;
    }
    return [...by.values()].map((m) => ({ ...m, pct: m.held > 0 ? Math.max(0, Math.round((100 * (m.held - m.missed)) / m.held)) : null }))
      .sort((x, y) => (x.pct == null) - (y.pct == null) || x.pct - y.pct || x.title.localeCompare(y.title));
  }

  NPL.timetable = { termStart, attendance, minutes, dateOf, isoOf, addDays, mondayOf, dayIndex, usualWeek, plan, nowAndNext, until, hoursOf, fmtTime, fmtRange, quip };
})();
