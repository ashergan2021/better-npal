// Makes the Chrome Web Store pictures in store/images, from made-up pages only.
// Usage: npm run store
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { HOME, ROOT, launch, url } from '../test/browser/harness.mjs';

const OUT = join(ROOT, 'store/images');
mkdirSync(OUT, { recursive: true });

// The store takes 1280x800. A 1600x1000 page at 0.8 fits the whole MC form in that.
const { ctx, page, open, close } = await launch({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 0.8 });
const shot = async (name) => { await page.waitForTimeout(1500); await page.screenshot({ path: join(OUT, name + '.png') }); console.log('made ' + name); };
const theme = async (id) => {
  await page.keyboard.press(':');
  await page.keyboard.type('theme ' + id);
  await page.keyboard.press('Enter');
  await page.waitForFunction((t) => document.documentElement.getAttribute('data-npl-theme') === t, id);
};

await open(HOME);
await page.getByRole('button', { name: 'Fill in my Overview' }).click();
await page.waitForFunction(() => !document.querySelector('.npl-setup'));
await shot('1-overview');

await open(url('N_SELF_SERVICE.N_MC_LEAVE_REQ_FL'));
await page.getByRole('button', { name: 'New request' }).click();
await page.waitForSelector('#npl-mc-from');
await page.getByRole('button', { name: 'Yesterday' }).click();
await page.getByLabel('MC number').fill('MC 12345');
await page.getByLabel('Clinic or hospital').fill('Sample Clinic');
await page.getByLabel('Clinic’s phone').fill('6000 0000');
await page.locator('#npl-mc-file').setInputFiles({ name: 'sample.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(184000, 'sample ') });
await page.waitForSelector('.npl-drop.has-file');
await shot('2-mc-form');

await open(url('N_XM_CUR_TRM_RSLT.N_XM_CURTRM_RLT_FL'));
await page.waitForSelector('#npl-view');
await shot('3-results');

await open(HOME);
await page.waitForSelector('.npl-week-block');
await page.keyboard.press(process.platform === 'darwin' ? 'Meta+k' : 'Control+k');
await page.keyboard.type('fee');
await page.waitForSelector('.npl-pal-item.is-active');
await shot('4-search');
await page.keyboard.press('Escape');

await theme('midnight');
await open(url('N_SELF_SERVICE.N_CTT_WEEK_SCH_FL'));
await page.waitForSelector('#npl-view');
await shot('5-dark-timetable');

// The small promo tile is drawn, not a screenshot: the store asks for little or no text.
const tile = await ctx.newPage();
await tile.setViewportSize({ width: 550, height: 350 });
await tile.setContent(`<style>
  body { margin: 0; height: 350px; background: #0B4583; display: grid; place-items: center; overflow: hidden; }
</style>
<svg viewBox="0 0 64 64" width="250" height="250"><rect x="8" y="11" width="48" height="42" rx="7" fill="none" stroke="#fff" stroke-width="4.5"/><path d="M15 8.75h10v46.5H15A9.25 9.25 0 0 1 5.75 46V18A9.25 9.25 0 0 1 15 8.75Z" fill="#fff"/><path d="M33 24h13M33 32h9M33 40h11" stroke="#FFD166" stroke-width="4.6" stroke-linecap="round"/></svg>`);
await tile.screenshot({ path: join(OUT, 'promo-small.png') });
console.log('made promo-small');

await close();
