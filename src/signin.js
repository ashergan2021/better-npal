(function () {
  'use strict';

  // NPal's sign-in page (/psp/student/?cmd=login). It has no ID or password box: its one
  // button hands the student to NP's own sign-in service, where Better NPal never runs.
  // This only changes how the page looks. It never reads, fills, presses or submits the
  // form, and keeps NP's notices, terms and links, moved into a tidier order.

  const root = document.documentElement;
  let state = null;
  try { state = JSON.parse(localStorage.getItem('npl:boot') || 'null'); } catch (e) { /* storage blocked */ }
  if (state && state.on === false) return; // Classic view

  function on() {
    root.setAttribute('data-npl-signin', '');
    if (!state) return;
    if (state.theme) root.setAttribute('data-npl-theme', state.theme);
    if (state.font) root.setAttribute('data-npl-font', state.font);
    if (state.css && !document.getElementById('npl-signin-theme')) {
      // The cached theme rule, aimed at this page instead of NPal's other pages.
      const style = document.createElement('style');
      style.id = 'npl-signin-theme';
      style.textContent = state.css.split('html[data-npl-on]').join('html[data-npl-signin]');
      root.append(style);
    }
  }

  function off() {
    for (const a of ['signin', 'signin-ready', 'theme', 'font']) root.removeAttribute('data-npl-' + a);
    const style = document.getElementById('npl-signin-theme');
    if (style) style.remove();
  }

  const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };

  function glyph() {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 64 64');
    const add = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); svg.append(e); };
    add('rect', { x: 8, y: 11, width: 48, height: 42, rx: 7, fill: 'none', stroke: 'currentColor', 'stroke-width': 6 });
    add('rect', { x: 8, y: 11, width: 17, height: 42, rx: 7, fill: 'currentColor' });
    add('path', { d: 'M33 24h13M33 32h9M33 40h11', stroke: '#FFD166', 'stroke-width': 5, 'stroke-linecap': 'round' });
    return svg;
  }

  // NP's notes are one block of text and links split by <br>s. Each line is moved, as is,
  // into a group: a row of links, the app's QR codes, the terms (under the button), or fine print.
  // The terms go right under NP's Sign In, which is what they are about.
  function under(entry, p) {
    const box = [...entry.children].find((c) => c.classList.contains('ps_box-button'));
    if (box) box.after(p); else entry.append(p);
  }

  function arrange(info, entry) {
    const lines = [[]];
    for (const n of [...info.childNodes]) {
      if (n.nodeName === 'BR') { lines.push([]); continue; }
      lines[lines.length - 1].push(n);
    }
    const links = el('ul', 'npl-si-links');
    const fine = el('div', 'npl-si-fine');
    const app = el('div', 'npl-si-app');
    for (const line of lines) {
      const tags = line.filter((n) => n.nodeType === 1);
      const words = line.filter((n) => n.nodeType === 3).map((n) => n.textContent.replace(/[|\s]/g, '')).join('');
      if (!tags.length && !words) continue;
      if (!words && tags.every((t) => t.tagName === 'A' && t.getAttribute('href'))) {
        for (const a of tags) links.append(el('li', null, a));
      } else if (tags.some((t) => t.tagName === 'IMG' || t.querySelector('img'))) {
        app.append(...line);
      } else {
        const p = el('p', null, ...line);
        if (/\bQR\b/.test(p.textContent)) app.prepend(p);
        else if (/terms and conditions/i.test(p.textContent) && entry) { p.className = 'npl-si-terms'; under(entry, p); }
        else fine.append(p);
      }
    }
    info.before(...[links, fine, app].filter((g) => g.childNodes.length));
    info.setAttribute('data-npl-moved', '');
  }

  function tidy() {
    const main = document.querySelector('form#login .signonMain');
    const h1 = main.querySelector('nav h1');
    if (h1) h1.append(el('span', 'npl-si-brand', el('span', 'npl-si-mark', glyph()), el('span', 'npl-si-name', el('b', null, 'NPal'), el('small', null, 'Ngee Ann Polytechnic'))));
    const entry = main.querySelector('.ps_signinentry');
    if (entry) entry.prepend(el('div', 'npl-si-hello', el('h2', null, 'Welcome back'), el('p', null, 'Your timetable missed you.')));
    const info = main.querySelector('#id_loginInformation .font_resize');
    if (info) arrange(info, entry);
    main.after(el('p', 'npl-si-credit', 'Restyled by Better NPal, an unofficial extension. Signing in is still handled by NP.'));
  }

  if (/[?&]cmd=(login|logout)\b/.test(location.search)) on();
  document.addEventListener('DOMContentLoaded', () => {
    if (!document.querySelector('form#login .signonMain')) { off(); return; }
    on();
    try { tidy(); } catch (err) { console.warn('[Better NPal] could not tidy the sign-in page.', err); }
    root.setAttribute('data-npl-signin-ready', '');
  }, { once: true });
})();
