// Starts Chromium with the real extension on stand-in NPal pages (test/fixtures), served at
// NPal's own address so the manifest's match patterns are tested too. All data is made up.
// NPal's public stylesheets load from the real site; no sign-in is involved.
// Needs Playwright's Chromium: npx playwright install chromium
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { login, papers, signin, site } from '../fixtures/pages.mjs';

export const ROOT = resolve(new URL('../..', import.meta.url).pathname);
const NPAL = 'https://npalstudent.np.edu.sg';
export const url = (comp, win = 'student') => `${NPAL}/psc/${win}/EMPLOYEE/SA/c/${comp}.GBL?NavColl=true`;
export const HOME = `${NPAL}/psc/student/EMPLOYEE/SA/c/NUI_FRAMEWORK.PT_LANDINGPAGE.GBL`;

// Tuesday of a teaching week, mid-morning, so "now" and "next" both have something to show.
export const NOW = new Date(2026, 11, 8, 10, 20);

export async function launch(options) {
  const pages = site(NOW);
  const profile = mkdtempSync(join(tmpdir(), 'npl-'));

  // A copy of the extension with one extra script that fixes its clock at NOW (content
  // scripts have their own Date, which Playwright's page clock doesn't reach).
  const EXT = mkdtempSync(join(tmpdir(), 'npl-ext-'));
  for (const f of ['src', 'popup', 'faq', 'icons']) cpSync(join(ROOT, f), join(EXT, f), { recursive: true });
  const manifest = JSON.parse(readFileSync(join(ROOT, 'manifest.json'), 'utf8'));
  writeFileSync(join(EXT, 'clock.js'), `{ const D = Date, t = ${NOW.getTime()}, t0 = D.now(); globalThis.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(t + D.now() - t0); } static now() { return t + D.now() - t0; } }; }`);
  manifest.content_scripts[0].js.unshift('clock.js');
  writeFileSync(join(EXT, 'manifest.json'), JSON.stringify(manifest));

  const ctx = await chromium.launchPersistentContext(profile, {
    channel: 'chromium', headless: true, viewport: { width: 1360, height: 900 }, acceptDownloads: true, ...options,
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`]
  });

  const requests = [];
  const server = { mode: 'ok' }; // 'ok' | 'signedout' | 'feesdown' | 'exams' (NP has published the exam timetable)
  const day = (n) => new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() + n);
  const exams = papers('My Exam Timetable', 'N_SS_EXAMTT_VW', [
    { code: 'QX 10303', title: 'INTRODUCTION TO AI', date: day(1), time: '9:00AM', venue: 'BLK 1 # 01-01', seat: '12' },
    { code: 'QX 10202', title: 'DESIGN THINKING AND UX', date: day(5), time: '2:00PM', venue: 'BLK 1 # 01-01', seat: '30' }]);
  await ctx.route(NPAL + '/**', async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    if (u.pathname.startsWith('/cs/') || u.pathname.startsWith('/student/')) return route.continue(); // NPal's own styles, scripts, images
    requests.push({ method: req.method(), path: u.pathname });
    const comp = (u.pathname.split('/c/')[1] || '').replace('.GBL', '');
    const background = u.pathname.includes('/student_');
    if (background && server.mode === 'signedout') return route.fulfill({ contentType: 'text/html', body: login() });
    if (background && server.mode === 'feesdown' && comp.endsWith('FIN_ACC_FL')) return route.fulfill({ status: 503, body: 'busy' });
    let body = u.pathname === '/psp/student/' && /cmd=(login|logout)/.test(u.search) ? signin() : /cmd=login/.test(u.search) ? login() : server.mode === 'exams' && comp.endsWith('IND_EXAMTT_FL') ? exams : pages[comp];
    if (!body) return route.fulfill({ status: 404, contentType: 'text/html', body: 'no fixture for ' + comp });
    // As NPal does: a page asked for in a new window says which window it was given.
    if (u.pathname.includes('student_newwin')) body = body.replace('/psc/student/', '/psc/student_7/');
    return route.fulfill({ contentType: 'text/html', body });
  });

  const page = await ctx.newPage();
  page.setDefaultTimeout(12000);
  page.setDefaultNavigationTimeout(60000); // NPal's real stylesheets are sometimes slow
  const open = async (u) => { await page.goto(u); await page.waitForSelector('#npl-shell'); };
  const close = async () => { await ctx.close(); for (const d of [profile, EXT]) rmSync(d, { recursive: true, force: true }); };
  return { ctx, page, requests, server, open, close };
}
