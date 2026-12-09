// Makes the website's pictures in store/site/img, from made-up pages only.
// Usage: npm run site:shots
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { HOME, ROOT, launch, url } from '../test/browser/harness.mjs';

const OUT = join(ROOT, 'store/site/img');
mkdirSync(OUT, { recursive: true });

const { page, open, close } = await launch({ viewport: { width: 1440, height: 900 } });
const shot = async (name) => { await page.waitForTimeout(1500); await page.screenshot({ path: join(OUT, name + '.jpg'), type: 'jpeg', quality: 82 }); console.log('made ' + name); };
const theme = async (id) => {
  await page.keyboard.press(':');
  await page.keyboard.type('theme ' + id);
  await page.keyboard.press('Enter');
  await page.waitForFunction((t) => document.documentElement.getAttribute('data-npl-theme') === t, id);
};

// The Overview, filled in, and the picture links share it.
await open(HOME);
await page.getByRole('button', { name: 'Fill in my Overview' }).click();
await page.waitForFunction(() => !document.querySelector('.npl-setup'));
await shot('overview');
await page.setViewportSize({ width: 1200, height: 630 });
await shot('og');
await page.setViewportSize({ width: 1440, height: 900 });

// The before-and-after pair: NPal's sign-in page as NP ships it (Classic view), then with
// Better NPal. It's the one NPal page with NP's own look that needs no account.
const SIGNIN = 'https://npalstudent.np.edu.sg/psp/student/?cmd=login&languageCd=ENG&';
const boot = await page.evaluate(() => localStorage.getItem('npl:boot'));
await page.goto(SIGNIN);
await page.evaluate(() => localStorage.setItem('npl:boot', JSON.stringify({ on: false })));
await page.goto(SIGNIN);
await page.waitForLoadState('networkidle');
await shot('before');
await page.evaluate((b) => localStorage.setItem('npl:boot', b), boot);
await page.goto(SIGNIN);
await page.waitForSelector('html[data-npl-signin-ready]');
await shot('after');

await open(url('N_SELF_SERVICE.N_MC_LEAVE_REQ_FL'));
await page.getByRole('button', { name: 'New request' }).click();
await page.waitForSelector('#npl-mc-from');
await page.getByRole('button', { name: 'Yesterday' }).click();
await page.getByLabel('MC number').fill('MC 12345');
await page.getByLabel('Clinic or hospital').fill('Sample Clinic');
await page.getByLabel('Clinic’s phone').fill('6000 0000');
await page.locator('#npl-mc-file').setInputFiles({ name: 'sample.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(184000, 'sample ') });
await page.waitForSelector('.npl-drop.has-file');
await shot('mc-form');

await open(url('N_XM_CUR_TRM_RSLT.N_XM_CURTRM_RLT_FL'));
await page.waitForSelector('#npl-view');
await shot('results');

await open(url('N_SELF_SERVICE.N_ATT_ABS_SUMM_FL'));
await page.waitForSelector('#npl-view');
await shot('attendance');

await open(HOME);
await page.waitForSelector('.npl-week-block');
await page.keyboard.press(process.platform === 'darwin' ? 'Meta+k' : 'Control+k');
await page.keyboard.type('fee');
await page.waitForSelector('.npl-pal-item.is-active');
await shot('search');
await page.keyboard.press('Escape');


await open(HOME);
await theme('midnight');
await open(url('N_SELF_SERVICE.N_CTT_WEEK_SCH_FL'));
await page.waitForSelector('#npl-view');
await shot('dark');
await theme('campus');

await close();
