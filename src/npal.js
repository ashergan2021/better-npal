(function () {
  'use strict';
  const NPL = (globalThis.NPL = globalThis.NPL || {});

  // The only file that works NPal's own controls. Buttons in the new page views press
  // NPal's matching button, so NPal still does the work. Only the controls listed here
  // can be pressed; NPal's Submit is not one of them (see submitLeave).
  const OPEN = [
    /^N_CTT_004_WRK2_SSR_(PREV|NEXT)_WEEK$/,        // another week
    /^N_CTT_004_WRK_SSS_TERM_LINK$/,                // another semester
    /^N_SF_(CHARGE|PYMNT|DISMTS)_BTN\$\d+$/,        // details of a fee or payment
    /^TRANSACTION\$\d+$/,                           // an MC already sent in
    /^N_ABS_FL_WRK_TRANSFER2_PB$/,                  // a blank MC form
    /^N_SSF_PAY_FL_WK_CANCEL$/                      // back to the MC list
  ];
  const ATTACH = 'N_SQR_ATTCH_WRK_ATTACHADD';
  const SUBMIT = 'N_ABS_FL_WRK_SUBMIT_PB';

  const el = (id) => document.getElementById(id);
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  const usable = (e) => !!e && !e.disabled && e.getAttribute('aria-disabled') !== 'true' && !e.classList.contains('psc_disabled');
  const has = (id) => usable(el(id));

  // NPal numbers every answer from its server. The number going up means the page has
  // caught up with the last press or change.
  const stateNo = () => { const i = document.querySelector('input[name="ICStateNum"]'); return i ? i.value : ''; };

  // Text of a message box NPal has put up, if any.
  function message() {
    const box = document.querySelector('#pt_modals #alertmsg, .ps_modal_container #alertmsg, #alertmsg');
    return box && !box.closest('.npl-root') ? box.textContent.replace(/\s+/g, ' ').trim() : '';
  }

  async function until(test, ms) {
    const end = Date.now() + ms;
    for (;;) {
      const got = test();
      if (got) return got;
      if (Date.now() > end) return null;
      await pause(60);
    }
  }

  // Presses a button or link of NPal's, through press.js. False if nothing pressed it.
  function tap(button) {
    button.setAttribute('data-npl-press', '');
    document.dispatchEvent(new Event('npl:press'));
    if (!button.hasAttribute('data-npl-press')) return true;
    button.removeAttribute('data-npl-press');
    return false;
  }

  // Runs one step and waits for NPal to answer it: 'ok', 'message', 'timeout', or
  // 'missing' when the step could not be taken.
  async function answer(step, ms) {
    const before = stateNo();
    const said = message();
    if (step() === false) return 'missing';
    const got = await until(() => (message() !== said && message() ? 'message' : stateNo() !== before ? 'ok' : null), ms || 20000);
    await pause(120);
    return message() && message() !== said ? 'message' : got || 'timeout';
  }

  function open(id) {
    if (!OPEN.some((re) => re.test(id)) || !has(id)) return Promise.resolve('missing');
    return answer(() => tap(el(id)));
  }

  // Types into a field or picks from a list, the way the page expects to be told.
  function fill(id, value) {
    const e = el(id);
    if (!usable(e)) return false;
    e.value = value;
    e.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }

  const choose = (id, value) => (el(id) && el(id).value === value ? Promise.resolve('ok') : answer(() => fill(id, value)));

  function tick(id) {
    const box = el(id);
    if (!usable(box)) return Promise.resolve('missing');
    return box.checked ? Promise.resolve('ok') : answer(() => box.click());
  }

  // NPal's upload box is a page in a frame: choose a file, Upload, Done.
  const UPLOADED = 'N_SQR_ATTCH_WRK_ATTACHVIEW';
  async function attach(file) {
    if (!has(ATTACH)) return 'missing';
    if (!tap(el(ATTACH))) return 'missing';
    const inner = () => { const f = document.querySelector('iframe[id^="ptModFrame"]'); try { return f && f.contentDocument; } catch (e) { return null; } };
    const inside = (id) => { const d = inner(); return d && d.getElementById(id); };
    const input = await until(() => inside('#ICOrigFileName'), 20000);
    if (!input) return 'timeout';
    await pause(300);
    const list = new DataTransfer();
    list.items.add(file);
    input.files = list.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    const up = await until(() => { const b = inside('#ICUpload'); return usable(b) && b.getClientRects().length ? b : null; }, 8000);
    if (!up) return 'timeout';
    tap(up);
    const done = await until(() => { if (!inner()) return 'closed'; const b = inside('#ICOK'); return usable(b) && b.getClientRects().length ? b : null; }, 60000);
    if (!done) return 'timeout';
    if (done !== 'closed') tap(done);
    return (await until(() => (message() ? 'message' : !inner() && has(UPLOADED) ? 'ok' : null), 20000)) || 'timeout';
  }

  // Sends the MC form. `press` is the student's own click on Submit: anything a script
  // could fake is refused, and one click sends at most once.
  const spent = new WeakSet();
  function submitLeave(press) {
    if (!press || press.type !== 'click' || !press.isTrusted || spent.has(press) || !has(SUBMIT)) return Promise.resolve('missing');
    spent.add(press);
    return answer(() => tap(el(SUBMIT)), 45000);
  }

  // Opens the link or button the student has focused, when they press o.
  const openFocused = (a) => (a.closest('.npl-root') || !/^javascript:/i.test(a.getAttribute('href') || '') ? a.click() : tap(a));

  NPL.npal = { el, has, pause, until, stateNo, message, open, fill, choose, tick, attach, submitLeave, openFocused, isAttached: () => has(UPLOADED), SUBMIT };
})();
