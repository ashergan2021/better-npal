// Checks the extension in Chromium on stand-in NPal pages (see harness.mjs).
// Usage: npm run test:browser
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { HOME, ROOT, launch, url } from './harness.mjs';

const SHOTS = join(ROOT, 'test/browser/shots');
mkdirSync(SHOTS, { recursive: true });
const { ctx, page, requests, server, open, close } = await launch();
const problems = [];
// Chrome reports a fade cut short by the next page or theme; the page still changes.
page.on('pageerror', (e) => { if (!/Error: Transition was (skipped|aborted)/.test(String(e))) problems.push(String(e)); });
page.on('console', (m) => { if (/\[Better NPal\]/.test(m.text())) problems.push(m.text()); });

// Entrance animations take about a second; a shot taken sooner shows them half done.
const shot = async (name, full) => { await page.waitForTimeout(1200); await page.screenshot({ path: join(SHOTS, name + '.png'), fullPage: !!full }); };
let n = 0;
const check = async (name, fn) => { try { await fn(); n++; console.log('✔', name); } catch (e) { console.log('✖', name); console.log(e.message); await shot('failure'); process.exitCode = 1; } };
const text = (sel) => page.locator(sel).innerText();

await check('an empty Overview replaces the homepage and offers to fill itself', async () => {
  await open(HOME);
  await page.waitForSelector('#npl-overview');
  assert.equal(await page.locator('#stock-tiles').isVisible(), false);
  assert.match(await text('.npl-setup'), /Fill in your Overview/);
  assert.equal(requests.length, 1, 'nothing is fetched before the button is pressed');
  await shot('01-empty');
});

await check('one click fills every card, with plain page loads in a spare window', async () => {
  requests.length = 0;
  await page.getByRole('button', { name: 'Fill in my Overview' }).click();
  await page.waitForFunction(() => !document.querySelector('.npl-setup'));
  assert.equal(requests.length, 8);
  assert.ok(requests.every((r) => r.method === 'GET'));
  assert.ok(requests[0].path.startsWith('/psc/student_newwin/'));
  assert.ok(requests.slice(1).every((r) => r.path.startsWith('/psc/student_7/')));
  const all = await text('#npl-overview');
  for (const want of [/3\.34\s*cumulative GPA/, /3\s*of 6 semesters done/, /Credit units earned\s*40/, /until 1 pm/, /Introduction to AI/, /S\$1,234\.50\s*outstanding/, /NP owes you\s*S\$20\.00/, /None yet/, /Shouldn’t you be in Introduction to AI right now\?/, /3\s*absences this semester/, /1 with no reason recorded/, /7 classes · 14 hours/i, /World Issues Online\s*2 h a week/]) assert.match(all.replace(/\n+/g, ' '), want);
  await page.waitForTimeout(1400);
  await shot('02-overview', true);
});

await check('Add to calendar saves a calendar file made on the device, with no requests', async () => {
  requests.length = 0;
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Add to calendar' }).click()]);
  assert.equal(file.suggestedFilename(), 'npal-timetable.ics');
  const ics = readFileSync(await file.path(), 'utf8');
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /RRULE:FREQ=WEEKLY;BYDAY=/);
  assert.match(ics, /SUMMARY:Introduction to AI/);
  assert.equal(requests.length, 0);
  await page.getByRole('button', { name: 'Saved. Your calendar says thanks.' }).waitFor();
});

await check('summaries survive a reload without any new requests', async () => {
  requests.length = 0;
  await open(HOME);
  await page.waitForSelector('#npl-overview .npl-week-block');
  assert.equal(await page.locator('.npl-week-block').count(), 7);
  assert.equal(requests.length, 1);
});

await check('⌘/Ctrl+K search jumps to a page', async () => {
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+k' : 'Control+k');
  await page.keyboard.type('gpa');
  await page.waitForSelector('.npl-pal-item.is-active');
  assert.match(await text('.npl-pal-item.is-active'), /Latest results/);
  await shot('03-search');
  await Promise.all([page.waitForURL(/N_XM_CURTRM_RLT_FL/), page.keyboard.press('Enter')]);
  await page.waitForSelector('#npl-view');
  assert.match(await text('#npl-view'), /3\.60/);
  await page.waitForTimeout(500);
  await shot('04-results', true);
});

await check('the open section lists its pages; photo, name and number are hidden', async () => {
  assert.match(await text('.npl-sub'), /Past results/);
  assert.equal(await page.locator('.npl-sub-item.is-active').innerText(), 'Latest results');
  assert.equal(await page.locator('#N_NAME_PRI_VW_N_OFFICIAL_NAME').isVisible(), false);
  assert.equal(await page.locator('#EMPL_PHOTO_EMPLOYEE_PHOTO').isVisible(), false);
});

await check('keyboard: section numbers, j/k, gh, cheat sheet', async () => {
  await Promise.all([page.waitForURL(/N_CTT_WEEK_SCH_FL/), page.keyboard.press('2')]);
  await page.waitForSelector('#npl-view');
  await page.waitForTimeout(500);
  await shot('05-week', true);
  await page.keyboard.press('h');
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Weekly schedule');
  await page.keyboard.press('j');
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Class schedule');
  await page.keyboard.press('?');
  await page.waitForSelector('.npl-help');
  await shot('06-keys');
  await page.keyboard.press('Escape');
  await page.keyboard.press('g');
  await Promise.all([page.waitForURL(/PT_LANDINGPAGE/), page.keyboard.press('h')]);
  await page.waitForSelector('#npl-overview');
});

await check('themes preview, keep and carry over to the next page', async () => {
  const theme = () => page.evaluate(() => document.documentElement.getAttribute('data-npl-theme'));
  await page.keyboard.press('t');
  await page.keyboard.type('vapor');
  await page.waitForFunction(() => document.documentElement.getAttribute('data-npl-theme') === 'vaporwave');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.documentElement.getAttribute('data-npl-theme') === 'campus');
  await page.keyboard.press('t');
  await page.keyboard.type('dark');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  await open(url('N_SELF_SERVICE.N_CTT_CLASS_TB_FL'));
  assert.equal(await theme(), 'midnight');
  await page.waitForTimeout(500);
  await shot('07-dark-schedule', true);
  await open(url('N_SELF_SERVICE.N_SS_STAFF_SCH_FL'));
  await page.waitForTimeout(300);
  await shot('08-dark-form');
  // Typing in NPal's own fields must never trigger shortcuts.
  await page.locator('#rs').click();
  await page.keyboard.type('2 t ? gh');
  assert.equal(await page.locator('#rs').inputValue(), '2 t ? gh');
});

await check('themes back to light for the page checks', async () => {
  await page.keyboard.press('Escape');
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press(':');
  await page.keyboard.type('theme campus');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.documentElement.getAttribute('data-npl-theme') === 'campus');
});

// ---- New pages ----

const LEAVE = url('N_SELF_SERVICE.N_MC_LEAVE_REQ_FL');
const view = () => text('#npl-view').then((t) => t.replace(/\s+/g, ' '));
const noSideScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth && document.body.getBoundingClientRect().left >= 0);

await check('every page the Overview reads has a new page in place of NPal’s', async () => {
  const want = {
    'N_SELF_SERVICE.N_CTT_WEEK_SCH_FL': [/Week of 7 Dec 2026, this week/, /Design Thinking and UX/, /Sample Lecturer/, /World Issues Online/, /Notes from NP/],
    'N_SELF_SERVICE.N_CTT_CLASS_TB_FL': [/October Semester 2026, a usual week/, /7 classes/],
    'N_XM_CUR_TRM_RSLT.N_XM_CURTRM_RLT_FL': [/3\.60/, /3\.34/, /Digital Marketing/, /24 September, 5 pm/, /how to appeal/, /Proceed to Next Semester/],
    'N_SELF_SERVICE.N_SS_EXAM_HIST_FL': [/GPA by semester/, /Apr 2026/, /Semester 2 · GPA 3\.25/, /Supplementary paper \(first grade F\)/],
    'N_SELF_SERVICE.N_ATT_ABS_SUMM_FL': [/3 classes missed/, /No reason yet/, /Submit MC/],
    'N_SELF_SERVICE.N_SF_VW_FIN_ACC_FL': [/S\$1,234\.50/, /Tuition Fees/, /2 Nov 2026/, /3 working days/],
    'A_COMMON_TEST_MENU.N_INDVID_TMTBL_FL': [/hasn’t published your common test timetable/],
    'N_SELF_SERVICE.N_MC_LEAVE_REQ_FL': [/2 requests sent to NP/, /2 Nov – 3 Nov 2026/, /Rejected/, /Document not readable/]
  };
  let i = 0;
  for (const [comp, list] of Object.entries(want)) {
    await open(url(comp));
    await page.waitForSelector('#npl-view');
    const t = await view();
    for (const re of list) assert.match(t, re, comp);
    assert.equal(await page.locator('#PT_WRAPPER').isVisible(), false, comp);
    assert.doesNotMatch(t, /color:red|SAMPLE STUDENT|T0000000Z/, comp);
    assert.ok(await noSideScroll(), comp + ' scrolls sideways');
    await shot('20-view-' + ++i, true);
  }
});

await check('attendance: a % per module, flagged at 70% or lower, counted from a start date the student can change', async () => {
  const ABS = url('N_SELF_SERVICE.N_ATT_ABS_SUMM_FL');
  await open(ABS);
  await page.waitForSelector('#npl-view');
  // From 19 Oct: Introduction to AI holds 35 class hours, 4 missed.
  assert.match(await view(), /Attendance by module Introduction to AI 89% Data for Decisions 91%/);
  assert.equal(await page.locator('.npl-callout.is-warn').count(), 0);
  assert.equal(await page.getByLabel('Classes started on').inputValue(), '2026-10-19');
  await page.getByLabel('Classes started on').fill('2026-12-01');
  await page.waitForSelector('text=2 modules are at 70% or lower');
  assert.match(await view(), /Introduction to AI 20%/);
  assert.equal(await page.getByLabel('Classes started on').inputValue(), '2026-12-01');
  await shot('23-attendance-low');
  await open(HOME);
  await page.waitForSelector('#npl-overview .npl-callout.is-warn');
  assert.match(await text('#npl-overview .npl-callout.is-warn'), /2 modules are at 70% or lower: Introduction to AI, Data for Decisions\./);
  await shot('24-overview-attendance-low', true);
  await open(ABS);
  await page.getByLabel('Classes started on').fill('2026-10-19');
  await page.waitForFunction(() => !document.querySelector('.npl-callout.is-warn'));
});

await check('week buttons press NPal’s, and browsing never overwrites the saved week', async () => {
  await open(url('N_SELF_SERVICE.N_CTT_WEEK_SCH_FL'));
  await page.getByRole('button', { name: 'Next week' }).click();
  await page.waitForFunction(() => /Week of 14 Dec 2026/.test(document.getElementById('npl-view').innerText));
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Next week');
  await page.evaluate(() => { window.keysSeen.length = 0; });
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => /Week of 21 Dec 2026/.test(document.getElementById('npl-view').innerText));
  assert.deepEqual(await page.evaluate(() => window.keysSeen), [], 'NPal never sees keys pressed in a new page');
  await page.getByRole('button', { name: 'Previous week' }).click();
  await page.waitForFunction(() => /Week of 14 Dec 2026/.test(document.getElementById('npl-view').innerText));
  await page.getByRole('button', { name: 'Previous week' }).click();
  await page.waitForFunction(() => /this week/.test(document.getElementById('npl-view').innerText));
  await open(HOME);
  await page.waitForSelector('.npl-week-block');
  assert.match(await text('.npl-week-head'), /7–13 Dec/);
});

await check('NPal’s version of a page is one click away, and back', async () => {
  await open(url('N_SELF_SERVICE.N_SF_VW_FIN_ACC_FL'));
  await page.getByRole('button', { name: 'Show NPal’s version' }).click();
  assert.equal(await page.locator('#N_SF_CHARGE_1_DESCR\\$0').isVisible(), true);
  await shot('21-npal-version', true);
  await page.getByRole('button', { name: 'Back to the new version' }).click();
  await page.waitForFunction(() => /Charges/.test(document.getElementById('npl-view').innerText));
});

await check('other pages: NPal’s content in the new frame', async () => {
  await open(url('N_SELF_SERVICE.N_SS_STAFF_SCH_FL'));
  await page.waitForFunction(() => document.documentElement.hasAttribute('data-npl-titled'));
  assert.equal(await page.locator('#npl-view').count(), 0);
  const m = await page.evaluate(() => {
    const box = (sel) => document.querySelector(sel).getBoundingClientRect();
    const css = (sel, p, pseudo) => getComputedStyle(document.querySelector(sel), pseudo)[p];
    return { title: css('h1.ps_pagetitle', 'content', '::after'), crumb: css('h1.ps_pagetitle', 'content', '::before'), h1: box('h1.ps_pagetitle').left, card: box('#PT_MAIN .ps_apps_content').left, foot: box('#SEARCH').left,
      label: box('label[for=rs]').bottom, input: box('#rs').top, bar: box('.psc_confirmation-area').bottom, cardTop: box('#PT_MAIN .ps_apps_content').top,
      inner: document.querySelector('#PT_MAIN .ps_apps_content').scrollHeight - document.querySelector('#PT_MAIN .ps_apps_content').clientHeight, lastRow: box('tr.ps_grid-row:last-child').bottom, cardBottom: box('#PT_MAIN .ps_apps_content').bottom,
      dupe: css('#win0divSTAFF\\$colhdr\\$0', 'display'), num: css('td.ptgrid-rownumber', 'display') };
  });
  assert.deepEqual([m.title, m.crumb], ['"Staff directory"', '"Academic"']);
  assert.ok(Math.abs(m.h1 - m.card) < 2 && Math.abs(m.foot - m.card) < 2, 'title, card and buttons line up: ' + JSON.stringify(m));
  assert.ok(m.label <= m.input, 'labels sit above their fields');
  assert.ok(m.bar <= m.cardTop, 'NPal’s message bar no longer covers the content');
  assert.ok(m.inner <= 1 && m.lastRow <= m.cardBottom, 'nothing scrolls inside the page');
  assert.deepEqual([m.dupe, m.num], ['none', 'none']);
  assert.ok(await noSideScroll());
  await shot('22-other-page', true);
});

await check('NPal’s pop-ups sit in the middle of the page beside the sidebar', async () => {
  await open(url('N_SELF_SERVICE.N_MC_LEAVE_REQ_FL'));
  for (const width of [1680, 1360, 1000, 700]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => { document.getElementById('pt_modals').innerHTML = ''; window.upload(); });
    const m = await page.evaluate(() => { const r = document.querySelector('.ps_modal_container').getBoundingClientRect(); const b = document.body.getBoundingClientRect(); return { left: r.left - b.left, right: document.documentElement.clientWidth - r.right }; });
    assert.ok(m.left >= 0 && m.right >= 0 && Math.abs(m.left - m.right) < 20, width + ' ' + JSON.stringify(m));
    assert.ok(await noSideScroll(), String(width));
  }
  await page.setViewportSize({ width: 1360, height: 900 });
});

// ---- MC form ----

const NP = () => page.evaluate(() => ({ ...window.NP, rows: window.NP.rows.length }));
const quirk = (q) => page.evaluate((x) => { window.NP.quirk = x; }, q);
const PDF = { name: 'my mc.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 sample') };
const newForm = async (u) => {
  await open(u || LEAVE);
  if (!u) await page.getByRole('button', { name: 'New request' }).click();
  await page.waitForSelector('#npl-mc-from');
};
const fillForm = async () => {
  await page.getByRole('button', { name: 'Yesterday' }).click();
  await page.getByLabel('MC number').fill('MC 12345');
  await page.getByLabel('Clinic or hospital').fill('Sample Clinic');
  await page.getByLabel('Clinic’s phone').fill('6000 0000');
  await page.locator('#npl-mc-file').setInputFiles(PDF);
  await page.waitForSelector('.npl-drop.has-file');
  await page.locator('#npl-mc-declared').check();
};

await check('keyboard: a button that opens another page starts you at its heading', async () => {
  await open(LEAVE);
  await page.getByRole('button', { name: 'New request' }).focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector('#npl-mc-from');
  await page.waitForFunction(() => document.activeElement.textContent === 'New MC or leave request');
  await page.getByRole('button', { name: 'Back to my requests' }).focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.activeElement.textContent === 'MC and leave');
});

await check('MC form: an empty one is caught before NPal is touched', async () => {
  await newForm();
  await shot('30-mc-empty', true);
  await page.getByRole('button', { name: 'Submit to NP' }).click();
  const t = await view();
  for (const re of [/Choose the first day/, /Enter the number printed/, /Add a photo or PDF/, /Tick this to submit/]) assert.match(t, re);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'npl-mc-from');
  assert.equal((await NP()).submits, 0);
  await shot('31-mc-errors', true);
});

await check('MC form: one press fills in NPal’s form, uploads the file and submits once', async () => {
  await newForm();
  await fillForm();
  assert.equal(await page.locator('#npl-mc-to').inputValue(), '2026-12-07');
  assert.equal(await page.locator('#npl-mc-issued').inputValue(), '2026-12-07');
  assert.match(await text('.npl-mc-side'), /Design Thinking and UX[\s\S]*Data for Decisions/);
  await shot('32-mc-filled', true);
  assert.equal((await NP()).form.START_DT, undefined, 'nothing is typed into NPal before Submit');
  await page.getByRole('button', { name: 'Submit to NP' }).dblclick();
  await page.waitForSelector('.npl-callout.is-good');
  const np = await NP();
  assert.equal(np.submits, 1);
  assert.deepEqual(np.sent, [{ rsn: 'MC', missed: 'NC', ok: true, file: { name: 'MC.pdf', type: 'application/pdf', size: 15 }, START_DT: '07/12/2026', END_DT: '07/12/2026', DESCR20: 'MC 12345', DATE_ISSUED: '07/12/2026', TELEPHONE_NBR: '6000 0000', DESCR254: 'Sample Clinic' }]);
  assert.match(await view(), /Sent to NP\. Your request number is MC-2600-003\./);
  await shot('33-mc-sent', true);
  const stored = await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage));
  assert.doesNotMatch(stored, /Sample Clinic|MC 12345/);
});

await check('MC form: the fields follow the reason; a missed class opens it with the date', async () => {
  await open(url('N_SELF_SERVICE.N_ATT_ABS_SUMM_FL'));
  await page.getByRole('link', { name: /^Submit MC for/ }).click();
  await page.waitForSelector('#npl-mc-from');
  assert.equal(await page.locator('#npl-mc-from').inputValue(), '2026-12-07');
  await page.getByLabel('Reason').selectOption({ label: 'Compassionate Leave' });
  await page.waitForFunction(() => !document.getElementById('npl-mc-number'));
  assert.equal(await page.locator('#npl-mc-from').inputValue(), '2026-12-07');
  await page.getByLabel('Last day away').fill('2026-12-08');
  await page.getByLabel('Comments').fill('Family matter');
  await page.getByLabel('Comments').press('Enter');
  await page.getByLabel('What did you miss?').selectOption({ label: 'Common Test' });
  await page.locator('#npl-mc-declared').check();
  assert.deepEqual(await page.evaluate(() => [window.NP.submits, window.keysSeen.length]), [0, 0], 'Enter in a field submits nothing');
  await page.getByRole('button', { name: 'Submit to NP' }).press('Enter');
  await page.waitForSelector('.npl-callout.is-good');
  const { sent } = await NP();
  assert.deepEqual([sent[0].rsn, sent[0].missed, sent[0].START_DT, sent[0].END_DT, sent[0].DESCR254, sent[0].file], ['CMPL', 'CT', '07/12/2026', '08/12/2026', 'Family matter', null]);
});

await check('MC form: a big photo is turned into a JPEG under 2 MB', async () => {
  await newForm();
  await fillForm();
  const png = await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 3000; c.height = 2200;
    const x = c.getContext('2d'); const d = x.createImageData(3000, 2200);
    for (let i = 0; i < d.data.length; i += 4) { const v = (Math.random() * 255) | 0; d.data[i] = v; d.data[i + 1] = v; d.data[i + 2] = v; d.data[i + 3] = 255; }
    x.putImageData(d, 0, 0);
    const b = await new Promise((r) => c.toBlob(r, 'image/png'));
    return Array.from(new Uint8Array(await b.arrayBuffer().then((a) => a))).length > 3e6 ? await new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(b); }) : null;
  });
  assert.ok(png, 'the test photo is over the limit');
  await page.locator('#npl-mc-file').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await page.waitForSelector('.npl-drop img', { timeout: 20000 });
  await page.getByRole('button', { name: 'Submit to NP' }).click();
  await page.waitForSelector('.npl-callout.is-good');
  const { file } = (await NP()).sent[0];
  assert.equal(file.type, 'image/jpeg');
  assert.ok(file.size > 1e5 && file.size < 2e6, String(file.size));
  await newForm();
  await page.locator('#npl-mc-file').setInputFiles({ name: 'big.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(3e6) });
  await page.waitForSelector('.npl-error');
  assert.match(await view(), /This PDF is 3\.0 MB\. NPal’s limit is 2 MB/);
});

await check('MC form: if NPal holds anything different, nothing is submitted and NPal’s form is shown', async () => {
  for (const [q, want] of [['swap', /Not submitted\. NPal didn’t keep the first day/], ['upload', /Not submitted\. NPal (has a message about|didn’t accept) the file/]]) {
    await newForm();
    await fillForm();
    await quirk(q);
    await page.getByRole('button', { name: 'Submit to NP' }).click();
    await page.waitForSelector('.npl-stockbar.is-warn', { timeout: 70000 });
    assert.match(await text('.npl-stockbar'), want);
    assert.equal((await NP()).submits, 0, q);
    assert.equal(await page.locator('#N_ABS_FL_WRK_START_DT').isVisible(), true);
    await shot('34-mc-stopped-' + q);
  }
  // What was typed is still there for another try.
  await page.evaluate(() => { document.getElementById('pt_modals').innerHTML = ''; window.NP.quirk = ''; });
  await page.getByRole('button', { name: 'Back to the new version' }).click();
  assert.equal(await page.getByLabel('MC number').inputValue(), 'MC 12345');
  await page.getByRole('button', { name: 'Submit to NP' }).click();
  await page.waitForSelector('.npl-callout.is-good');
  assert.equal((await NP()).submits, 1);
});

await check('MC form: says “sent” only when NPal lists the request', async () => {
  await newForm();
  await fillForm();
  await quirk('refuse');
  await page.getByRole('button', { name: 'Submit to NP' }).click();
  await page.waitForSelector('.npl-stockbar.is-warn');
  assert.match(await text('.npl-stockbar'), /NPal has a message about your request/);
  assert.equal(await page.locator('#alertmsg').isVisible(), true);
  assert.match(await text('#alertmsg'), /overlaps/);
  await newForm();
  await fillForm();
  await quirk('lost');
  await page.getByRole('button', { name: 'Submit to NP' }).click();
  await page.waitForSelector('.npl-callout.is-warn');
  assert.match(await view(), /hasn’t listed the request you just sent/);
  assert.equal(await page.locator('.npl-callout.is-good').count(), 0);
});

await check('new pages fit a phone-sized window', async () => {
  await page.setViewportSize({ width: 390, height: 800 });
  let i = 0;
  for (const comp of ['N_SELF_SERVICE.N_CTT_WEEK_SCH_FL', 'N_XM_CUR_TRM_RSLT.N_XM_CURTRM_RLT_FL', 'N_SELF_SERVICE.N_ATT_ABS_SUMM_FL', 'N_SELF_SERVICE.N_SF_VW_FIN_ACC_FL', 'N_SELF_SERVICE.N_SS_STAFF_SCH_FL']) {
    await open(url(comp));
    await page.waitForTimeout(400);
    assert.ok(await noSideScroll(), comp);
    await shot('40-phone-' + ++i, true);
  }
  await newForm();
  assert.ok(await noSideScroll());
  await shot('41-phone-mc', true);
  await page.setViewportSize({ width: 1360, height: 900 });
});

await check('every theme and the Comic font render the Overview', async () => {
  await open(HOME);
  await page.waitForSelector('.npl-week-block');
  const ids = ['campus', 'girlypop', 'vaporwave', 'terminal', 'contrast'];
  for (const id of ids) {
    await page.keyboard.press(':');
    await page.keyboard.type('theme ' + id);
    await page.keyboard.press('Enter');
    await page.waitForFunction((t) => document.documentElement.getAttribute('data-npl-theme') === t, id);
    await page.waitForTimeout(500);
    await shot('09-theme-' + id);
  }
  await page.keyboard.press(':');
  await page.keyboard.type('font comic');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => /Comic/.test(getComputedStyle(document.querySelector('.npl-h1')).fontFamily));
  await page.keyboard.press(':');
  await page.keyboard.type('theme campus');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  await shot('10-comic');
});

await check('once NP publishes exams, the Overview counts down and the dates go to the calendar too', async () => {
  server.mode = 'exams';
  await open(HOME);
  await page.getByRole('button', { name: 'Refresh' }).click();
  await page.waitForSelector('text=Early night?');
  assert.match(await text('#npl-overview'), /Tomorrow\s*next paper\. Early night\?/);
  assert.match(await text('#npl-overview'), /Introduction to AI[\s\S]*Design Thinking and UX/);
  await open(url('N_SELF_SERVICE.N_SS_IND_EXAMTT_FL'));
  await page.waitForSelector('#npl-view');
  assert.match(await view(), /Tomorrow[\s\S]*In 5 days/);
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Add to calendar' }).click()]);
  const ics = readFileSync(await file.path(), 'utf8');
  assert.match(ics, /SUMMARY:Exam: Introduction to AI\r\nDTSTART;TZID=Asia\/Singapore:20261209T090000/);
  server.mode = 'ok';
  await open(HOME);
});

await check('a page NPal fails to return is named; the rest still updates', async () => {
  server.mode = 'feesdown';
  await page.getByRole('button', { name: 'Refresh' }).click();
  await page.waitForSelector('text=Some pages couldn’t be read');
  assert.match(await text('.npl-setup'), /didn’t return fees\./);
  assert.match(await text('#npl-overview'), /1,234\.50/);
  assert.ok(problems.every((p) => /fees/i.test(p)), problems.join('; ')); // the missing page is logged; nothing else may be
  problems.splice(0);
});

await check('signed out: says so and keeps what was saved', async () => {
  server.mode = 'signedout';
  await page.getByRole('button', { name: 'Try again' }).click();
  await page.waitForSelector('text=NPal has signed you out');
  assert.match(await text('#npl-overview'), /3\.34/);
  server.mode = 'ok';
});

await check('the sign-in page is left alone', async () => {
  await page.goto(HOME + '?cmd=login');
  await page.waitForTimeout(300);
  assert.equal(await page.locator('#npl-shell').count(), 0);
  assert.equal(await page.evaluate(() => document.documentElement.hasAttribute('data-npl-on')), false);
  assert.equal(await page.locator('#login').isVisible(), true);
});

await check('NPal’s sign-in page is restyled, and its form is left exactly as NP made it', async () => {
  const SIGNIN = 'https://npalstudent.np.edu.sg/psp/student/?cmd=login&languageCd=ENG&';
  const form = () => page.evaluate(() => {
    const f = document.forms.login;
    return { action: f.action, method: f.method, fields: [...f.elements].map((e) => [e.name, e.type, e.value, e.disabled]), inputs: document.querySelectorAll('input').length };
  });
  await page.goto(SIGNIN);
  await page.waitForSelector('html[data-npl-signin-ready]');
  assert.match(await text('.signonMain'), /NPal\s*Ngee Ann Polytechnic\s*Welcome back\s*Your timetable missed you\.\s*/);
  const after = await form();
  assert.deepEqual(after.fields, [['lcsrf_token', 'hidden', 'SAMPLE-TOKEN', false], ['timezoneOffset', 'hidden', '0', false], ['ptmode', 'hidden', 'f', false], ['ptlangcd', 'hidden', 'ENG', false], ['ptinstalledlang', 'hidden', 'ENG', false], ['Submit', 'submit', 'Sign In', false]]);
  assert.equal(after.action, 'https://npalstudent.np.edu.sg/psc/student/EMPLOYEE/SA/c/NUI_FRAMEWORK.PT_LANDINGPAGE.GBL?');
  assert.equal(after.inputs, 6, 'nothing added to the form');
  // NP's links, notices and terms are all still there, in the new order.
  assert.deepEqual(await page.locator('.npl-si-links a').evaluateAll((a) => a.map((x) => [x.textContent.trim(), x.getAttribute('href')])), [
    ['NPal2 Help/FAQ', 'https://www2.np.edu.sg/dst/npal/s2bc5755/student/pages/npal-student-helpfaq'], ['Feedback', 'mailto:ITCare@connect.np.edu.sg'],
    ['Forgot Password', 'https://www1.np.edu.sg/npnet/StuPwdMgt/Pages/Public/selfservicereset.aspx'], ['Change Password', 'https://www1.np.edu.sg/npnet/StuPwdMgt/Pages/Public/Login.aspx/']]);
  assert.match(await text('.npl-si-terms'), /^By clicking on the Sign In button, you agree to be bound by the terms specified in the Terms and Conditions\.$/);
  assert.match(await text('.npl-si-fine'), /This Service is for Authorised Users Only\s*As an added security measure, please clear browser cache after use\./);
  assert.equal(await page.locator('.npl-si-app img').count(), 2);
  assert.equal(await page.getByRole('button', { name: /Sign In/ }).isVisible(), true);
  assert.match(await text('.npl-si-credit'), /unofficial/);
  await shot('25-signin');
  await page.setViewportSize({ width: 390, height: 844 });
  await shot('26-signin-phone', true);
  assert.equal(await page.locator('.npl-si-app').isVisible(), false, 'no QR codes on a phone');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390, 'no sideways scroll on a phone');
  await page.setViewportSize({ width: 1360, height: 900 });
  // Classic view leaves it as NP made it.
  const saved = await page.evaluate(() => localStorage.getItem('npl:boot'));
  await page.evaluate(() => localStorage.setItem('npl:boot', JSON.stringify({ on: false })));
  await page.goto(SIGNIN);
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => document.documentElement.hasAttribute('data-npl-signin')), false);
  assert.equal(await page.locator('.npl-si-links').count(), 0);
  await page.evaluate((s) => localStorage.setItem('npl:boot', s), saved);
});

await check('NPal’s own homepage and Classic view are one click away, and back', async () => {
  await open(HOME);
  await page.getByRole('button', { name: 'Show NPal’s homepage' }).click();
  assert.equal(await page.locator('#stock-tiles').isVisible(), true);
  await page.locator('.npl-nav-item').first().click();
  await page.waitForSelector('#npl-overview');
  await Promise.all([page.waitForSelector('#npl-restore'), page.getByRole('button', { name: 'Classic view' }).click()]);
  assert.equal(await page.locator('#npl-shell').count(), 0);
  assert.equal(await page.evaluate(() => document.documentElement.hasAttribute('data-npl-on')), false);
  assert.equal(await page.locator('#stock-tiles').isVisible(), true);
  await Promise.all([page.waitForSelector('#npl-shell'), page.locator('#npl-restore').click()]);
});

await check('narrow window: no sideways scroll, sidebar becomes a drawer', async () => {
  await page.setViewportSize({ width: 390, height: 800 });
  await open(HOME);
  await page.waitForSelector('.npl-week-block');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await shot('11-narrow', true);
  await page.locator('.npl-menu-toggle').click();
  await page.waitForTimeout(400);
  await shot('12-drawer');
  const covered = await page.evaluate(() => {
    const t = document.querySelector('.npl-menu-toggle').getBoundingClientRect();
    return t.left < document.querySelector('.npl-shell').getBoundingClientRect().right;
  });
  assert.equal(covered, false, 'the menu button covers the open drawer');
  await page.setViewportSize({ width: 1360, height: 900 });
});

await check('popup: shows what is saved and clears it', async () => {
  const id = await page.evaluate(() => document.querySelector('a[href^="chrome-extension://"]').href.split('/')[2]);
  const pop = await ctx.newPage();
  await pop.setViewportSize({ width: 332, height: 560 });
  await pop.goto(`chrome-extension://${id}/popup/popup.html`);
  await pop.waitForSelector('#saved li');
  assert.doesNotMatch(await pop.locator('#saved').innerText(), /Not yet/);
  await pop.screenshot({ path: join(SHOTS, '13-popup.png') });
  await pop.getByRole('button', { name: 'Clear summaries' }).click();
  await pop.waitForFunction(() => /Not yet/.test(document.getElementById('saved').innerText));
  await pop.goto(`chrome-extension://${id}/faq/faq.html`);
  await pop.setViewportSize({ width: 900, height: 900 });
  await pop.waitForTimeout(400);
  await pop.screenshot({ path: join(SHOTS, '14-faq.png') });
  await pop.close();
});

await check('no errors were logged along the way', async () => { assert.deepEqual(problems, []); });

await close();
console.log(n + ' browser checks passed');
