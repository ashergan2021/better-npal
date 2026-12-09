(function () {
  'use strict';
  const NPL = (globalThis.NPL = globalThis.NPL || {});
  const h = (...a) => NPL.h(...a);

  // One short form for an MC or leave request. Nothing goes to NPal while it is being
  // filled in, apart from the reason (NPal's fields depend on it). Pressing Submit fills
  // in NPal's own form, checks NPal kept every answer, then presses NPal's Submit. If
  // anything differs it stops before that and shows NPal's form instead.
  // Nothing typed or attached here is ever saved by Better NPal.

  const W = 'N_ABS_FL_WRK_';
  const ID = { reason: W + 'N_ABSENCE_RSN', from: W + 'START_DT', to: W + 'END_DT', number: W + 'DESCR20', issued: W + 'DATE_ISSUED', phone: W + 'TELEPHONE_NBR', place: W + 'DESCR254', missed: W + 'N_MC_RELATED', declare: W + 'N_SELECTED' };
  const NAMES = { reason: 'the reason', from: 'the first day', to: 'the last day', number: 'the MC number', issued: 'the issue date', phone: 'the clinic’s phone', place: 'the clinic or comments', missed: 'what you missed' };
  const DATES = ['from', 'to', 'issued'];
  const MAX = { number: 20, phone: 15, place: 254 };
  const LIMIT = 1.95e6; // NPal takes files up to 2 MB

  const blank = () => ({ reason: '', from: '', to: '', number: '', issued: '', phone: '', place: '', missed: '', declared: false, file: null });
  let f = blank();
  let byHand = {};         // dates the student set, which no longer follow the first day
  let errors = {};
  let opened = false;      // this form was blank when it was opened
  let busy = false;
  let attached = null;     // the file NPal already has
  let before = null;       // request numbers listed before this one was sent
  let tried = false;       // NPal's Submit was pressed
  let preview = null;
  let linked = '';         // first day, when opened from a missed class

  const npal = () => NPL.npal;
  const clean = (s) => NPL.parsers.clean(s);
  const dmy = (iso) => iso.split('-').reverse().join('/');
  const options = (id) => [...npal().el(id).options].filter((o) => o.value).map((o) => [o.value, clean(o.textContent)]);

  // What NPal's form offers right now, or null when this isn't a new, blank request.
  function read() {
    const n = npal();
    const start = n.el(ID.from);
    if (!start || start.tagName !== 'INPUT' || !n.has(ID.from) || !n.has(n.SUBMIT) || !n.has(ID.reason) || !n.has(ID.missed)) return null;
    if (!opened && start.value) return null; // a request made earlier: NPal's page shows it
    const label = document.querySelector('label[for="' + ID.declare + '"]');
    if (!label || !clean(label.textContent)) return null;
    const keep = n.el('win0div' + W + 'HTMLAREA1');
    return { reasons: options(ID.reason), missed: options(ID.missed), reason: n.el(ID.reason).value, missedNow: n.el(ID.missed).value,
      has: { number: n.has(ID.number), issued: n.has(ID.issued), phone: n.has(ID.phone), place: n.has(ID.place) },
      declaration: clean(label.textContent), keep: keep ? clean(keep.textContent).replace(/^NOTE:\s*/i, '') : '' };
  }

  // ---- The file ----

  const isPdf = (file) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  const size = (n) => (n < 1e6 ? Math.max(1, Math.round(n / 1e3)) + ' KB' : (n / 1e6).toFixed(1) + ' MB');

  // NPal takes JPEG or PDF up to 2 MB. Photos are converted and shrunk to fit.
  async function fit(file) {
    if (isPdf(file)) {
      if (file.size > LIMIT) throw new Error('This PDF is ' + size(file.size) + '. NPal’s limit is 2 MB, so use a photo or a smaller PDF.');
      return new File([file], 'MC.pdf', { type: 'application/pdf' });
    }
    if (file.type === 'image/jpeg' && file.size <= LIMIT) return new File([file], 'MC.jpg', { type: 'image/jpeg' });
    let image;
    try { image = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { throw new Error('This file can’t be opened here. Use a JPEG or PNG photo, or a PDF.'); }
    for (const [side, quality] of [[2400, 0.88], [2000, 0.8], [1600, 0.75], [1200, 0.7]]) {
      const k = Math.min(1, side / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(image.width * k);
      canvas.height = Math.round(image.height * k);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff'; // a see-through PNG would turn black
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', quality));
      if (blob && blob.size <= LIMIT) return new File([blob], 'MC.jpg', { type: 'image/jpeg' });
    }
    throw new Error('This photo couldn’t be made small enough for NPal’s 2 MB limit. Try a closer photo.');
  }

  async function take(file) {
    if (!file) return;
    delete errors.file;
    try { f.file = await fit(file); } catch (err) { f.file = null; errors.file = err.message; }
    if (preview) URL.revokeObjectURL(preview);
    preview = f.file && !isPdf(f.file) ? URL.createObjectURL(f.file) : null;
    draw();
  }

  // ---- The form ----

  let offer = null; // what read() returned for the form on screen
  let host = null;

  const redraw = () => { if (host && host.isConnected) host.replaceChildren(...parts()); };

  function draw() {
    const act = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.act : null;
    redraw();
    const again = act && host && [...host.querySelectorAll('[data-act]')].find((e) => e.dataset.act === act);
    if (again) again.focus({ preventScroll: true });
  }

  function field(key, label, control, hint) {
    const err = errors[key];
    control.id = 'npl-mc-' + key;
    control.dataset.act = 'mc-' + key;
    const about = [hint ? control.id + '-hint' : null, err ? control.id + '-err' : null].filter(Boolean).join(' ');
    if (about) control.setAttribute('aria-describedby', about);
    if (err) control.setAttribute('aria-invalid', 'true');
    return h('div', { class: 'npl-field is-' + key }, h('label', { for: control.id }, label), control,
      hint ? h('p', { class: 'npl-hint', id: control.id + '-hint' }, hint) : null, err ? h('p', { class: 'npl-error', id: control.id + '-err' }, err) : null);
  }

  const textBox = (key, attrs) => h('input', { type: 'text', class: 'npl-input', value: f[key], maxlength: String(MAX[key]), autocomplete: 'off', ...attrs, oninput: (e) => { f[key] = e.target.value; } });
  const dateBox = (key, attrs) => h('input', { type: 'date', class: 'npl-input', value: f[key], ...attrs, onchange: (e) => { byHand[key] = true; setDate(key, e.target.value); } });
  const pick = (key, list, onchange) => h('select', { class: 'npl-input', onchange }, list.map(([v, t]) => h('option', { value: v, selected: v === f[key] }, t)));

  // The last day and issue date follow the first day until they are set by hand.
  function setDate(key, iso) {
    f[key] = iso;
    delete errors[key];
    if (key === 'from') {
      if (!byHand.to || f.to < iso) f.to = iso;
      if (!byHand.issued) f.issued = iso;
      delete errors.to;
    }
    draw();
  }

  async function changeReason(e) {
    f.reason = e.target.value;
    e.target.disabled = true;
    await npal().choose(ID.reason, f.reason);
    const now = read();
    if (now) offer = now; else { NPL.enhancers.scan(); return; }
    draw();
    const s = document.getElementById('npl-mc-reason');
    if (s) s.focus();
  }

  // Classes on the chosen days, from the saved timetable.
  function classesMissed() {
    const T = NPL.timetable;
    const { week, schedule } = NPL.views.saved();
    if (!f.from || !f.to || f.to < f.from || !(week || schedule)) return null;
    const out = [];
    for (let d = T.dateOf(f.from), i = 0; T.isoOf(d) <= f.to && i < 21; d = T.addDays(d, 1), i++) {
      const monday = T.mondayOf(d);
      const all = week && week.value.monday === T.isoOf(monday) ? week.value.sessions : T.usualWeek(schedule && schedule.value, monday);
      out.push(...all.filter((s) => s.date === T.isoOf(d)));
    }
    return out.sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  }

  function parts() {
    const T = NPL.timetable;
    const today = T.isoOf(new Date());
    const yesterday = T.isoOf(T.addDays(new Date(), -1));
    const quick = (label, iso) => h('button', { type: 'button', class: 'npl-pill' + (f.from === iso ? ' is-on' : ''), 'data-act': 'mc-' + label, 'aria-pressed': String(f.from === iso), onclick: () => setDate('from', iso) }, label);
    const medical = offer.has.number;
    const missed = classesMissed();
    const input = h('input', { type: 'file', class: 'npl-visually-hidden', accept: 'image/*,application/pdf', onchange: (e) => take(e.target.files[0]) });
    const drop = h('div', { class: 'npl-drop' + (f.file ? ' has-file' : ''),
      ondragover: (e) => { e.preventDefault(); drop.classList.add('is-over'); }, ondragleave: () => drop.classList.remove('is-over'), ondrop: (e) => { e.preventDefault(); take(e.dataTransfer.files[0]); } },
    f.file ? [preview ? h('img', { src: preview, alt: 'The photo you added' }) : h('span', { class: 'npl-drop-pdf' }, 'PDF'), h('span', null, h('strong', null, isPdf(f.file) ? 'PDF added' : 'Photo added'), h('span', { class: 'npl-cell-sub' }, size(f.file.size)))]
      : h('span', null, h('strong', null, medical ? 'Photo or PDF of your MC' : 'Photo or PDF of your document'), h('span', { class: 'npl-cell-sub' }, 'Photos are shrunk to fit NPal’s 2 MB limit for you, so snap away.')),
    h('label', { class: 'npl-btn is-small is-ghost' }, input, f.file ? 'Change' : 'Choose file'));
    input.id = 'npl-mc-file';
    input.dataset.act = 'mc-file';

    return [h('div', { class: 'npl-mc' },
      h('section', { class: 'npl-card npl-form', role: 'form', 'aria-label': 'New request' },
        field('reason', 'Reason', pick('reason', offer.reasons, changeReason)),
        h('div', { class: 'npl-row' },
          field('from', 'First day away', dateBox('from')),
          field('to', 'Last day away', dateBox('to', { min: f.from || null })),
          h('div', { class: 'npl-pills', role: 'group', 'aria-label': 'Set the first day' }, quick('Today', today), quick('Yesterday', yesterday))),
        medical ? h('div', { class: 'npl-row' }, field('number', 'MC number', textBox('number')), offer.has.issued ? field('issued', 'Date issued', dateBox('issued')) : null) : null,
        h('div', { class: 'npl-row' },
          offer.has.place ? field('place', medical ? 'Clinic or hospital' : 'Comments', textBox('place')) : null,
          offer.has.phone ? field('phone', 'Clinic’s phone', textBox('phone', { inputmode: 'tel' }), 'NP may call to verify the MC.') : null),
        field('missed', 'What did you miss?', pick('missed', offer.missed, (e) => { f.missed = e.target.value; })),
        h('div', { class: 'npl-field' }, drop, errors.file ? h('p', { class: 'npl-error', id: 'npl-mc-file-err' }, errors.file) : null),
        h('div', { class: 'npl-field' },
          h('label', { class: 'npl-check' }, h('input', { type: 'checkbox', id: 'npl-mc-declared', 'data-act': 'mc-declared', checked: f.declared, 'aria-invalid': errors.declared ? 'true' : null, onchange: (e) => { f.declared = e.target.checked; delete errors.declared; } }), h('span', null, offer.declaration)),
          errors.declared ? h('p', { class: 'npl-error' }, errors.declared) : null),
        h('div', { class: 'npl-form-foot' }, h('button', { type: 'button', class: 'npl-btn', id: 'npl-mc-send', onclick: send }, 'Submit to NP'),
          h('p', { class: 'npl-muted', id: 'npl-mc-status', role: 'status' }, 'This sends the request to NP straight away.'))),
      h('aside', { class: 'npl-card npl-mc-side' }, h('h2', { class: 'npl-h2' }, 'Classes on these days'),
        missed == null ? h('p', { class: 'npl-muted' }, f.from ? 'Fill in your Overview to see them here.' : 'Choose the dates to see which classes this covers.')
          : missed.length ? h('ul', { class: 'npl-list' }, missed.slice(0, 12).map((s) => h('li', null, h('span', { class: 'npl-list-label' }, s.title || s.code), h('span', { class: 'npl-muted' }, NPL.views.day(s.date) + ', ' + T.fmtTime(s.start)))))
            : h('p', { class: 'npl-muted' }, 'None on your timetable.'),
        offer.keep ? h('p', { class: 'npl-muted npl-mc-keep' }, offer.keep) : null))];
  }

  function view(d) {
    if (!opened) {
      opened = true;
      f.reason = d.reason;
      f.missed = d.missedNow;
      f.from = f.to = f.issued = linked;
      linked = '';
      if (fresh) { before = (before || []).concat(fresh); fresh = null; }
    }
    offer = d;
    host = h('div', { class: 'npl-slot' });
    host.replaceChildren(...parts());
    return { title: 'New MC or leave request', notes: false, foot: 'Better NPal fills in NPal’s form for you when you press Submit, and keeps no copy. ', body: [host],
      actions: [h('button', { type: 'button', class: 'npl-btn is-small is-ghost', onclick: async () => { if (busy) return; await npal().open('N_SSF_PAY_FL_WK_CANCEL'); clear(); NPL.enhancers.scan(); } }, 'Back to my requests')] };
  }

  // ---- Sending ----

  function validate() {
    errors = {};
    if (!f.from) errors.from = 'Choose the first day you were away.';
    if (!f.to) errors.to = 'Choose the last day you were away.';
    else if (f.from && f.to < f.from) errors.to = 'The last day is before the first day.';
    if (offer.has.number && !f.number.trim()) errors.number = 'Enter the number printed on your MC.';
    if (offer.has.issued && !f.issued) errors.issued = 'Enter the date on your MC.';
    if (offer.has.number && !f.file) errors.file = 'Add a photo or PDF of your MC.';
    if (!f.declared) errors.declared = 'Tick this to submit.';
    return !Object.keys(errors).length;
  }

  const wanted = () => Object.keys(NAMES).filter((k) => !(k in offer.has) || offer.has[k]);
  const answerFor = (k) => (DATES.includes(k) ? dmy(f[k]) : f[k].trim());

  // Which of the student's answers NPal's form does not hold.
  function differences() {
    const same = (k) => {
      const e = npal().el(ID[k]);
      if (!e) return false;
      if (DATES.includes(k)) return NPL.parsers.isoDate(e.value) === f[k];
      const plain = (s) => s.replace(/\s+/g, '').toUpperCase();
      return plain(e.value) === plain(f[k]);
    };
    const out = wanted().filter((k) => !same(k)).map((k) => NAMES[k]);
    if (f.file && !npal().isAttached()) out.push('the file');
    const box = npal().el(ID.declare);
    if (!box || !box.checked) out.push('the declaration');
    return out;
  }

  const stop = (why) => Object.assign(new Error(why), { mine: true });
  const must = async (step, what) => {
    const got = await step;
    if (got === 'ok') return;
    throw stop(got === 'message' ? 'NPal has a message about ' + what + '.' : 'NPal didn’t accept ' + what + '.');
  };

  async function fillIn(say) {
    const n = npal();
    say('Filling in NPal’s form, so you don’t have to…');
    await must(n.choose(ID.reason, f.reason), NAMES.reason);
    await must(n.choose(ID.missed, f.missed), NAMES.missed);
    for (const k of wanted()) if (k !== 'reason' && k !== 'missed' && !n.fill(ID[k], answerFor(k))) throw stop('NPal’s form has no field for ' + NAMES[k] + '.');
    if (f.file && f.file !== attached) {
      if (n.isAttached()) throw stop('NPal already has another file attached.');
      say('Uploading your file…');
      await must(n.attach(f.file), 'the file');
      attached = f.file;
    }
    say('Double-checking NPal kept everything…');
    await must(n.tick(ID.declare), 'the declaration');
    const wrong = differences();
    if (wrong.length) throw stop('NPal didn’t keep ' + wrong.join(', ') + '.');
  }

  async function send(press) {
    if (busy || !press.isTrusted) return;
    if (!validate()) {
      draw();
      const bad = document.querySelector('#npl-view [aria-invalid="true"]') || document.getElementById('npl-mc-file');
      if (bad) bad.focus();
      return;
    }
    busy = true;
    const say = (t) => { const s = document.getElementById('npl-mc-status'); if (s) s.textContent = t; };
    for (const e of document.querySelectorAll('#npl-view :is(input, select, button)')) e.disabled = true;
    NPL.flag('sending'); // NPal's upload box works out of sight; its messages don't
    let got;
    try {
      await fillIn(say);
      NPL.flag('sending', false);
      say('Submitting…');
      tried = true;
      got = await npal().submitLeave(press);
      if (got === 'missing') { tried = false; throw stop('NPal’s Submit button wasn’t available.'); }
    } catch (err) {
      if (!err.mine) console.warn('[Better NPal] MC form stopped', err);
      finish('Not submitted. ' + (err.mine ? err.message : 'Something went wrong while filling in NPal’s form.') + ' Check NPal’s form below, then press its Submit button, or go back and try again.');
      return;
    }
    busy = false;
    // Only NPal's own page decides whether it went through.
    if (got === 'ok' && !read()) {
      const stamped = npal().el(W + 'N_SUBMIT_DTTM');
      if (stamped && clean(stamped.textContent)) { clear(); finish('Sent to NP. This is NPal’s copy of your request. Now go rest.', true); return; }
      NPL.enhancers.scan();
      if (NPL.views.currentKey() !== 'leaveForm') return;
    }
    finish(got === 'message' ? 'NPal has a message about your request. Read it before you do anything else.'
      : 'NPal hasn’t confirmed this request. Check your list of requests before you send it again.');
  }

  function finish(text, good) {
    busy = false;
    NPL.flag('sending', false);
    NPL.views.showStock(text, good);
  }

  // Forget everything typed, once it is sent or given up on.
  function clear() {
    f = blank();
    byHand = {};
    errors = {};
    opened = false;
    attached = null;
    offer = null;
    host = null;
    if (preview) URL.revokeObjectURL(preview);
    preview = null;
  }

  // ---- The list of requests ----

  // Called with the request numbers whenever the list is on screen. A number that was
  // not there before Submit was pressed is the proof that the request went through.
  let fresh = null;
  let unproven = false;
  function listed(numbers) {
    if (tried) {
      fresh = (before && numbers.find((n) => n && !before.includes(n))) || null;
      unproven = !fresh;
      tried = false;
    }
    clear();
    if (!fresh) before = numbers;
  }
  const isNew = (no) => !!no && no === fresh;
  const receipt = () => (fresh ? h('p', { class: 'npl-callout is-good', role: 'status' }, 'Sent to NP. Your request number is ' + fresh + '. Now go rest.')
    : unproven ? h('p', { class: 'npl-callout is-warn', role: 'alert' }, 'NPal hasn’t listed the request you just sent. Reload this page and check before you send it again.') : null);

  // "Submit MC" beside a missed class opens a blank form with that day filled in.
  const hrefFor = (iso) => NPL.routes.pageHref('leave') + '#mc=' + iso;
  function openFromLink() {
    const m = /^#mc=(\d{4}-\d{2}-\d{2})$/.exec(location.hash);
    if (!m) return;
    history.replaceState(null, '', location.pathname + location.search);
    linked = m[1];
    npal().open(W + 'TRANSFER2_PB').then(() => NPL.enhancers.scan());
  }

  NPL.mc = { read, view, listed, isNew, receipt, hrefFor, openFromLink, fit, dmy, isBusy: () => busy, reset: () => { errors = {}; } };
})();
