// Copies the extension into store/site/ext for the website's live demo (worker.mjs).
// The demo runs in a frame on the website, so the two "am I the top window?" checks
// also accept the frame the website names npl-demo. The extension itself is unchanged.
// Usage: npm run site:build
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'store/site/ext');
rmSync(OUT, { recursive: true, force: true });
for (const f of ['src', 'faq', 'icons']) cpSync(join(ROOT, f), join(OUT, f), { recursive: true });
cpSync(join(ROOT, 'store/demo/demo.js'), join(OUT, 'demo.js'));

const patch = (file, from, to) => {
  const p = join(OUT, file);
  const s = readFileSync(p, 'utf8');
  if (s.split(from).length !== 2) throw new Error(`expected "${from}" once in ${file}`);
  writeFileSync(p, s.replace(from, to));
};
const TOP = "(window.top === window || window.name === 'npl-demo')";
patch('src/boot.js', 'return window.top === window;', 'return ' + TOP + ';');
patch('src/core.js', "typeof window !== 'undefined' && window.top === window;", "typeof window !== 'undefined' && " + TOP + ';');
console.log('built store/site/ext');
