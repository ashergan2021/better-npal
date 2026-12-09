(function () {
  'use strict';
  const NPL = (globalThis.NPL = globalThis.NPL || {});

  // "Add to calendar": the saved timetable and test and exam dates as an .ics file, for
  // Google, Apple or Outlook Calendar. Made and saved on this device; nothing is sent.

  const TZ = 'Asia/Singapore';
  const BYDAY = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];

  const esc = (s) => String(s || '').replace(/[\;,]/g, (c) => '\\' + c).replace(/\r?\n/g, '\\n');
  const day = (iso) => iso.replace(/-/g, '');
  const local = (iso, hhmm) => day(iso) + 'T' + hhmm.replace(':', '') + '00';

  // Lines are at most 75 bytes; longer ones carry on after a line break and a space.
  function fold(line) {
    const out = [];
    let cur = '';
    let bytes = 0;
    for (const ch of line) {
      const n = new TextEncoder().encode(ch).length;
      if (bytes + n > (out.length ? 74 : 75)) { out.push(cur); cur = ''; bytes = 0; }
      cur += ch;
      bytes += n;
    }
    out.push(cur);
    return out.join('\r\n ');
  }

  // The same class gets the same id every time, so calendars can tell exports apart from duplicates.
  function uid(...parts) {
    let x = 5381;
    for (const ch of parts.join('|')) x = ((x * 33) ^ ch.codePointAt(0)) >>> 0;
    return 'npl-' + x.toString(36) + '@better-npal';
  }

  const nameOf = (s) => s.title || s.code;
  const kindOf = (s) => [s.type, s.section].filter(Boolean).join(' ');

  function classEvent(s, extra) {
    return [
      'UID:' + uid(s.code, s.section, extra.key),
      'SUMMARY:' + esc(nameOf(s) + (s.type ? ' (' + s.type + ')' : '')),
      s.room ? 'LOCATION:' + esc(s.room) : null,
      'DESCRIPTION:' + esc([s.code, kindOf(s)].filter(Boolean).join(' · ') + (extra.note ? '\n' + extra.note : '')),
      ...extra.lines
    ];
  }

  // { week, schedule, tests, exams } as saved by the Overview -> the events, as lists of lines.
  function events(data, now) {
    const T = NPL.timetable;
    const { week, schedule, tests, exams } = data;
    const out = [];
    const exact = week && week.sessions ? week : null;

    // The usual week, repeated from each class's first to last date (NPal's own dates when it
    // gives them, otherwise the rest of the semester). NPal's exact week replaces its own dates.
    const win = schedule && NPL.routes.termWindow(schedule.term);
    for (const s of (schedule && schedule.slots) || []) {
      const last = s.last && (!s.first || s.last >= s.first) ? s.last : win ? T.isoOf(T.addDays(win.to, -1)) : null;
      let from = s.first ? T.dateOf(s.first) : T.addDays(T.mondayOf(now), s.day);
      while ((from.getDay() + 6) % 7 !== s.day) from = T.addDays(from, 1);
      const first = T.isoOf(from);
      if (!last || last < first) continue;
      const lines = ['DTSTART;TZID=' + TZ + ':' + local(first, s.start), 'DTEND;TZID=' + TZ + ':' + local(first, s.end),
        'RRULE:FREQ=WEEKLY;BYDAY=' + BYDAY[s.day] + ';UNTIL=' + day(last) + 'T155959Z'];
      if (exact) {
        const own = T.isoOf(T.addDays(T.dateOf(exact.monday), s.day));
        if (own >= first && own <= last) lines.push('EXDATE;TZID=' + TZ + ':' + local(own, s.start));
      }
      out.push(classEvent(s, { key: BYDAY[s.day] + s.start, note: 'Weekly, from your usual timetable. Public holidays and one-off changes aren’t included.', lines }));
    }
    for (const s of (exact && exact.sessions) || []) {
      out.push(classEvent(s, { key: s.date + s.start, note: '', lines: ['DTSTART;TZID=' + TZ + ':' + local(s.date, s.start), 'DTEND;TZID=' + TZ + ':' + local(s.date, s.end)] }));
    }

    for (const [p, kind] of [[tests, 'Common test'], [exams, 'Exam']]) {
      for (const r of (p && p.rows) || []) {
        const min = NPL.parsers.clock(r.time || '');
        const start = min == null ? ['DTSTART;VALUE=DATE:' + day(r.date)] : ['DTSTART;TZID=' + TZ + ':' + local(r.date, NPL.parsers.hhmm(min))];
        out.push(['UID:' + uid(kind, r.title, r.date), 'SUMMARY:' + esc(kind + ': ' + (r.title || 'paper')), ...start,
          r.venue ? 'LOCATION:' + esc(r.venue) : null, r.seat ? 'DESCRIPTION:' + esc('Seat ' + r.seat) : null]);
      }
    }
    return out;
  }

  function ics(data, now) {
    const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Better NPal//Calendar export//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'X-WR-CALNAME:NPal', 'X-WR-TIMEZONE:' + TZ,
      'BEGIN:VTIMEZONE', 'TZID:' + TZ, 'BEGIN:STANDARD', 'DTSTART:19820101T000000', 'TZOFFSETFROM:+0800', 'TZOFFSETTO:+0800', 'TZNAME:+08', 'END:STANDARD', 'END:VTIMEZONE'];
    for (const e of events(data, now)) lines.push('BEGIN:VEVENT', 'DTSTAMP:' + stamp, ...e.filter(Boolean), 'END:VEVENT');
    lines.push('END:VCALENDAR');
    return lines.map(fold).join('\r\n') + '\r\n';
  }

  // The button. It reads what is saved when pressed, so it always exports the latest.
  function button() {
    const h = NPL.h;
    const label = 'Add to calendar';
    return h('button', { type: 'button', class: 'npl-btn is-small is-ghost', 'data-act': 'calendar', title: 'Saves a calendar file to open in Google, Apple or Outlook Calendar',
      onclick: async (e) => {
        const b = e.currentTarget;
        const saved = await NPL.store.getData();
        const data = Object.fromEntries(['week', 'schedule', 'tests', 'exams'].map((k) => [k, saved[k] ? saved[k].value : null]));
        const now = new Date();
        const n = events(data, now).length;
        if (!n) { b.lastChild.textContent = 'Nothing to add yet'; setTimeout(() => { b.lastChild.textContent = label; }, 3000); return; }
        const url = URL.createObjectURL(new Blob([ics(data, now)], { type: 'text/calendar;charset=utf-8' }));
        const a = h('a', { href: url, download: 'npal-timetable.ics', hidden: true });
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        b.lastChild.textContent = 'Saved. Your calendar says thanks.';
        setTimeout(() => { b.lastChild.textContent = label; }, 4000);
      } }, NPL.icon('M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19h14', 15), h('span', null, label));
  }

  NPL.calendar = { ics, events, button };
})();
