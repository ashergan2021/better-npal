// The website's live demo: the extension's real content scripts, loaded as ordinary
// scripts on made-up NPal pages (see worker.mjs). This file stands in for the parts of
// Chrome they use, fixes the clock at the day the made-up pages describe, and makes
// sure nothing typed into the demo is sent anywhere.
(() => {
  'use strict';
  const D = Date;
  const t = new D(2026, 11, 8, 10, 20).getTime();
  const t0 = D.now();
  globalThis.Date = class extends D {
    constructor(...a) { if (a.length) super(...a); else super(t + D.now() - t0); }
    static now() { return t + D.now() - t0; }
  };

  // chrome.storage.local, kept in this site's localStorage instead.
  const KEY = 'npl-demo:storage';
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
  const write = (all) => { try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) { /* storage blocked */ } };
  const listeners = new Set();
  const fire = (changes) => { if (Object.keys(changes).length) for (const fn of listeners) { try { fn(changes, 'local'); } catch (e) { console.error(e); } } };
  const copy = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
  function pick(all, keys) {
    if (keys == null) return copy(all);
    if (typeof keys === 'string') keys = [keys];
    const out = {};
    if (Array.isArray(keys)) { for (const k of keys) if (k in all) out[k] = copy(all[k]); return out; }
    for (const k of Object.keys(keys)) out[k] = k in all ? copy(all[k]) : keys[k];
    return out;
  }
  const local = {
    async get(keys) { return pick(read(), keys); },
    async set(items) {
      const all = read(), changes = {};
      for (const [k, v] of Object.entries(items)) { changes[k] = { oldValue: all[k], newValue: copy(v) }; all[k] = copy(v); }
      write(all); fire(changes);
    },
    async remove(keys) {
      const all = read(), changes = {};
      for (const k of [].concat(keys)) if (k in all) { changes[k] = { oldValue: all[k] }; delete all[k]; }
      write(all); fire(changes);
    },
    async clear() { const all = read(); write({}); fire(Object.fromEntries(Object.keys(all).map((k) => [k, { oldValue: all[k] }]))); }
  };
  // Another frame or tab of the demo changed something.
  addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    let was = {}, now = {};
    try { was = JSON.parse(e.oldValue || '{}'); now = JSON.parse(e.newValue || '{}'); } catch (err) { return; }
    const changes = {};
    for (const k of new Set([...Object.keys(was), ...Object.keys(now)])) {
      if (JSON.stringify(was[k]) !== JSON.stringify(now[k])) changes[k] = { oldValue: was[k], newValue: now[k] };
    }
    fire(changes);
  });
  globalThis.chrome = {
    runtime: { id: 'better-npal-demo', getURL: (p) => '/ext/' + String(p).replace(/^\//, '') },
    storage: { local, onChanged: { addListener: (fn) => listeners.add(fn), removeListener: (fn) => listeners.delete(fn) } }
  };

  // Nothing leaves the demo. The made-up MC form already answers in the page itself;
  // these stop anything else from posting, just in case.
  function note() {
    if (!document.body) return;
    let n = document.getElementById('npl-demo-note');
    if (!n) {
      n = document.createElement('div');
      n.id = 'npl-demo-note';
      n.setAttribute('role', 'status');
      n.style.cssText = 'position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:2147483647;background:#0F1B2D;color:#fff;font:600 14px/1.4 system-ui,sans-serif;padding:10px 16px;border-radius:999px;box-shadow:0 6px 24px rgba(0,0,0,.25)';
      document.body.append(n);
    }
    n.textContent = 'This is the demo, so nothing was sent.';
    clearTimeout(note.t);
    note.t = setTimeout(() => n.remove(), 2600);
  }
  HTMLFormElement.prototype.submit = function () { note(); };
  HTMLFormElement.prototype.requestSubmit = function () { note(); };
  addEventListener('submit', (e) => { e.preventDefault(); note(); }, true);
  const get = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    if (method !== 'GET' && method !== 'HEAD') { note(); return Promise.reject(new TypeError('The demo sends nothing.')); }
    return get(input, init);
  };
  if (navigator.sendBeacon) navigator.sendBeacon = () => false;

  // Opened on its own rather than inside the website: say what it is.
  if (window.top === window && window.name !== 'npl-demo') {
    addEventListener('DOMContentLoaded', () => {
      const a = document.createElement('a');
      a.href = '/#demo';
      a.textContent = 'Better NPal demo · made-up data · back to the website';
      a.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647;background:#FFC845;color:#0F1B2D;font:700 13px/1 system-ui,sans-serif;padding:10px 14px;border-radius:999px;text-decoration:none;box-shadow:0 4px 16px rgba(0,0,0,.2)';
      document.body.append(a);
    });
  }
})();
