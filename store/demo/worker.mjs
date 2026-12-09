// Serves the website's live demo: made-up NPal pages (the same ones the tests use, from
// test/fixtures/pages.mjs) with the extension's content scripts added, as Chrome would.
// Everything else on npal.ashergan.com is a static file in ../site.
import manifest from '../../manifest.json';
import { papers, site } from '../../test/fixtures/pages.mjs';

// The day the made-up pages describe. demo.js sets the browser's clock to the same moment.
const NOW = new Date(2026, 11, 8, 10, 20);
const day = (n) => new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() + n);
const PAGES = {
  ...site(NOW),
  // NP has published the exam timetable in the demo, so the countdown shows.
  'N_SELF_SERVICE.N_SS_IND_EXAMTT_FL': papers('My Exam Timetable', 'N_SS_EXAMTT_VW', [
    { code: 'QX 10303', title: 'INTRODUCTION TO AI', date: day(1), time: '9:00AM', venue: 'BLK 1 # 01-01', seat: '12' },
    { code: 'QX 10202', title: 'DESIGN THINKING AND UX', date: day(5), time: '2:00PM', venue: 'BLK 1 # 01-01', seat: '30' }])
};

const npal = manifest.content_scripts.filter((c) => c.matches.some((m) => m.startsWith('https://npalstudent.np.edu.sg/psc/')));
const src = (f) => '/ext/' + f;
const atStart = npal.filter((c) => c.run_at === 'document_start');
const atIdle = npal.filter((c) => c.run_at !== 'document_start');
const HEAD = [
  '<meta name="robots" content="noindex">',
  `<script src="/ext/demo.js"></script>`,
  ...atStart.flatMap((c) => (c.css || []).map((f) => `<link rel="stylesheet" href="${src(f)}">`)),
  ...atStart.flatMap((c) => (c.js || []).map((f) => `<script src="${src(f)}"></script>`)),
  ...atIdle.flatMap((c) => (c.css || []).map((f) => `<link rel="stylesheet" href="${src(f)}">`)),
  ...atIdle.flatMap((c) => (c.js || []).map((f) => `<script src="${src(f)}" defer></script>`))
].join('');

const html = (body, status = 200) => new Response(body, {
  status,
  headers: { 'content-type': 'text/html; charset=utf-8', 'x-robots-tag': 'noindex', 'cache-control': 'no-store, no-transform', 'referrer-policy': 'no-referrer' }
});

const missing = (what) => html(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Not in the demo</title></head>
<body style="font:16px/1.5 system-ui,sans-serif;max-width:32rem;margin:15vh auto;padding:0 24px;color:#0F1B2D">
<h1 style="font-size:24px">That page isn’t in the demo</h1><p>The demo only has made-up copies of the pages Better NPal redraws${what ? ' (not ' + what.replace(/[<>&"]/g, '') + ')' : ''}.</p>
<p><a href="/psc/student/EMPLOYEE/SA/c/NUI_FRAMEWORK.PT_LANDINGPAGE.GBL">Back to the demo Overview</a></p></body></html>`, 404);

// NPal's own stylesheets, scripts and pictures aren't copied: the demo asks NP's site for nothing.
const GIF = Uint8Array.from(atob('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'), (c) => c.charCodeAt(0));
function stand(path) {
  const type = /\.css$/i.test(path) ? 'text/css' : /\.js$/i.test(path) ? 'text/javascript' : null;
  if (type) return new Response('', { headers: { 'content-type': type, 'cache-control': 'public, max-age=86400' } });
  return new Response(GIF, { headers: { 'content-type': 'image/gif', 'cache-control': 'public, max-age=86400' } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (path.startsWith('/cs/') || path.startsWith('/student/')) return stand(path);
    if (!path.startsWith('/psc/')) return env.ASSETS.fetch(request);
    const comp = (path.split('/c/')[1] || '').replace(/\.GBL$/, '');
    let body = PAGES[comp];
    if (!body) return missing(comp);
    // As NPal does: a page asked for in a new window says which window it was given.
    if (path.includes('student_newwin')) body = body.replace('/psc/student/', '/psc/student_7/');
    const head = /<head[^>]*>/i.exec(body);
    body = head ? body.slice(0, head.index + head[0].length) + HEAD + body.slice(head.index + head[0].length) : HEAD + body;
    return html(body);
  }
};
