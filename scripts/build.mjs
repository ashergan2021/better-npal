// Builds dist/better-npal-<version>.zip and dist/better-npal/ (the same files,
// ready for "Load unpacked"). The zip has manifest.json at its top level, as the
// Chrome Web Store requires. Tests and development files are left out.
import { execSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const BUILD = join(ROOT, 'dist', 'better-npal');
const FILES = ['manifest.json', 'LICENSE', 'src', 'popup', 'faq', 'icons'];

const manifest = JSON.parse(readFileSync(join(ROOT, 'manifest.json'), 'utf8'));
const zip = join(ROOT, 'dist', 'better-npal-' + manifest.version + '.zip');

rmSync(join(ROOT, 'dist'), { recursive: true, force: true });
mkdirSync(BUILD, { recursive: true });
for (const f of FILES) cpSync(join(ROOT, f), join(BUILD, f), { recursive: true });
execSync('zip -qr ' + JSON.stringify(zip) + " . -x '*.DS_Store'", { cwd: BUILD, stdio: 'inherit' });
console.log('built ' + zip.slice(ROOT.length + 1));
