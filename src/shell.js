(function () {
  'use strict';
  const NPL = (globalThis.NPL = globalThis.NPL || {});
  const h = (...a) => NPL.h(...a);

  const I = {
    search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-3.5-3.5',
    collapse: 'M4 5h16v14H4zM9 5v14M15.5 10l-2 2 2 2',
    expand: 'M4 5h16v14H4zM9 5v14M13.5 10l2 2-2 2',
    menu: 'M4 7h16M4 12h16M4 17h16',
    classic: 'M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4',
    out: 'M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10',
    theme: 'M12 3a9 9 0 1 0 0 18c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.3A4.7 4.7 0 0 0 21 9.7C21 5.9 17 3 12 3zM7.5 12.5h.01M9 8h.01M14 7h.01M17 10.5h.01',
    font: 'M4 19l5-14h1l5 14M6 14h7M15.5 12.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM18 12v7',
    keys: 'M3 7h18v11H3zM7 11h.01M11 11h.01M15 11h.01M8 15h8',
    help: 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7M12 17h.01'
  };
  const isMac = navigator.platform.includes('Mac');

  // The logo: the reskin's own layout (sidebar + content) as a glyph. Matches icons/.
  function brandGlyph() {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 64 64');
    svg.setAttribute('width', '22');
    svg.setAttribute('height', '22');
    const add = (tag, attrs) => { const el = document.createElementNS(NS, tag); for (const k in attrs) el.setAttribute(k, attrs[k]); svg.append(el); };
    add('rect', { x: 8, y: 11, width: 48, height: 42, rx: 7, fill: 'none', stroke: 'currentColor', 'stroke-width': 6 });
    add('rect', { x: 8, y: 11, width: 17, height: 42, rx: 7, fill: 'currentColor' });
    add('path', { d: 'M33 24h13M33 32h9M33 40h11', stroke: 'var(--npl-brand-accent, #FFD166)', 'stroke-width': 5, 'stroke-linecap': 'round' });
    return svg;
  }

  // Sidebar + search palette, mounted once in the top frame of every NPal page.
  function mount(page) {
    if (document.getElementById('npl-shell')) return;
    const { SECTIONS, sectionHref, sectionPages, pageHref, logoutHref } = NPL.routes;
    const faqHref = chrome.runtime.getURL ? chrome.runtime.getURL('faq/faq.html') : null;

    // The section you're in opens to list its pages (NPal hides them in a dropdown).
    const subPages = (s) => (page.section !== s.id || s.id === 'home' ? null : h('ul', { class: 'npl-sub', 'aria-label': s.label + ' pages' },
      sectionPages(s.id).map((p) => h('li', null, h('a', {
        class: 'npl-sub-item' + (page.key === p.id ? ' is-active' : ''), href: pageHref(p),
        target: p.url ? '_blank' : null, rel: p.url ? 'noopener noreferrer' : null,
        'aria-current': page.key === p.id ? 'page' : null
      }, p.label)))));

    const nav = h('nav', { class: 'npl-nav', 'aria-label': 'NPal' },
      SECTIONS.map((s) => [h('a', {
        class: 'npl-nav-item' + (page.section === s.id ? ' is-active' : ''),
        href: sectionHref(s),
        'data-tip': s.label,
        'aria-current': page.section === s.id && !page.page ? 'page' : null
      }, NPL.icon(s.icon), h('span', { class: 'npl-label' }, s.label)), subPages(s)])
    );

    const collapseBtn = h('button', {
      class: 'npl-icon-btn npl-collapse-btn', type: 'button', onclick: toggleNav,
      'aria-label': 'Collapse sidebar', 'aria-controls': 'npl-shell', 'aria-expanded': 'true',
      title: 'Collapse sidebar  [',
    }, NPL.icon(I.collapse, 18));

    const footBtn = (icon, label, onclick, href) => (href
      ? h('a', { class: 'npl-link-btn', href, 'data-tip': label }, NPL.icon(icon, 16), h('span', { class: 'npl-label' }, label))
      : h('button', { class: 'npl-link-btn', type: 'button', onclick, 'data-tip': label }, NPL.icon(icon, 16), h('span', { class: 'npl-label' }, label)));

    const shell = h('aside', { id: 'npl-shell', class: 'npl-root npl-shell' },
      h('div', { class: 'npl-brand' },
        h('a', { class: 'npl-brand-link', href: NPL.routes.homeHref(), 'aria-label': 'Better NPal overview' },
          h('span', { class: 'npl-brand-mark', 'aria-hidden': 'true' }, brandGlyph()),
          h('span', { class: 'npl-brand-text' },
            h('span', { class: 'npl-brand-name' }, 'Better NPal'))),
        collapseBtn),
      h('div', { class: 'npl-shell-body' },
        h('button', { class: 'npl-search-btn', type: 'button', onclick: () => openPalette(), 'data-tip': 'Search', 'aria-label': 'Search NPal' },
          NPL.icon(I.search, 16),
          h('span', { class: 'npl-label npl-search-label' }, 'Search'),
          h('kbd', { class: 'npl-label' }, isMac ? '⌘K' : 'Ctrl K')),
        nav,
        h('div', { class: 'npl-shell-foot' },
          footBtn(I.theme, 'Theme', () => openPalette({ mode: 'theme' })),
          footBtn(I.font, 'Font', () => openPalette({ mode: 'font' })),
          footBtn(I.keys, 'Keyboard shortcuts', openHelp),
          footBtn(I.classic, 'Classic view', classicView),
          faqHref ? footBtn(I.help, 'FAQ & disclaimer', null, faqHref) : null,
          footBtn(I.out, 'Sign out', null, logoutHref()),
          h('p', { class: 'npl-fineprint npl-label' }, 'Unofficial. Not affiliated with NP.')))
    );

    const toggle = h('button', {
      class: 'npl-root npl-menu-toggle', type: 'button', 'aria-label': 'Menu', 'aria-controls': 'npl-shell',
      onclick: () => NPL.flag('nav-open', !document.documentElement.hasAttribute('data-npl-nav-open'))
    }, NPL.icon(I.menu, 20));

    // Mounted on <html>, outside <body>, so the body offset in theme.css doesn't move it.
    document.documentElement.append(shell, toggle);
    syncNavButton();
    glides.nav = NPL.glide(nav, '.npl-nav-item, .npl-sub-item');
    glides.foot = NPL.glide(shell.querySelector('.npl-shell-foot'), '.npl-link-btn');

    document.documentElement.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openPalette();
        return;
      }
    });
  }

  const has = (name) => document.documentElement.hasAttribute('data-npl-' + name);
  const glides = {};

  function toggleNav() {
    const collapsed = !has('collapsed');
    NPL.flag('collapsed', collapsed);
    // The rail changes width under the highlight; let the next hover place it afresh.
    for (const g of Object.values(glides)) g.hide();
    slidePage(collapsed ? 184 : -184);
    syncNavButton();
    NPL.store.setPrefs({ navCollapsed: collapsed });
  }

  // FLIP: the page snaps to its new offset once, then glides there with a transform,
  // so NPal's heavy layout is computed one time instead of every frame.
  function slidePage(fromX) {
    if (innerWidth < 900 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = document.getElementById('npl-overview') || document.getElementById('PT_WRAPPER');
    if (!el || !el.animate) return;
    el.animate([{ transform: 'translateX(' + fromX + 'px)' }, { transform: 'none' }],
      { duration: 240, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
  }

  function syncNavButton() {
    const btn = document.querySelector('.npl-collapse-btn');
    if (!btn) return;
    const collapsed = has('collapsed');
    btn.replaceChildren(NPL.icon(collapsed ? I.expand : I.collapse, 18));
    btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    btn.setAttribute('aria-label', collapsed ? 'Expand sidebar' : 'Collapse sidebar');
    btn.title = (collapsed ? 'Expand sidebar' : 'Collapse sidebar') + '  [';
  }

  async function classicView() {
    NPL.boot.save({ on: false });
    await NPL.store.setEnabled(false);
    location.reload();
  }

  // Shown when the reskin is off, so it can be turned back on in one click.
  function mountRestoreButton() {
    if (document.getElementById('npl-restore')) return;
    const btn = h('button', {
      id: 'npl-restore', class: 'npl-root npl-restore', type: 'button',
      onclick: async () => { await NPL.store.setEnabled(true); location.reload(); }
    }, 'Bring back Better NPal');
    document.documentElement.append(btn);
  }

  // ---- Palette: search, ':' commands, and the theme picker share one component ----

  function setTheme(id) {
    if (document.documentElement.getAttribute('data-npl-theme') !== id) NPL.paintTheme(() => NPL.themes.apply(id));
    NPL.store.setPrefs({ theme: id });
  }

  function setFont(id) {
    if (currentFont() !== id) NPL.paintTheme(() => NPL.themes.applyFont(id));
    NPL.store.setPrefs({ font: id });
  }
  const currentFont = () => document.documentElement.getAttribute('data-npl-font') || 'theme';

  // The theme and font palettes preview the highlighted choice and revert on Esc.
  const PICKERS = {
    theme: { current: () => document.documentElement.getAttribute('data-npl-theme'), show: (id) => NPL.themes.apply(id), keep: setTheme },
    font: { current: currentFont, show: (id) => NPL.themes.applyFont(id), keep: setFont }
  };

  function commands() {
    const t = NPL.themes;
    return [
      { label: 'Refresh Overview', hint: 'Command', keys: 'refresh update sync setup fill read overview', run: () => NPL.overview.refreshFromAnywhere() },
      { label: 'Pick a theme', hint: 'Command', keys: 'theme themes colour color picker', run: () => openPalette({ mode: 'theme' }) },
      { label: 'Pick a font', hint: 'Command', keys: 'font fonts typeface picker', run: () => openPalette({ mode: 'font' }) },
      ...t.THEMES.map((th) => ({ label: 'Theme: ' + th.label, hint: 'Command', keys: 'theme ' + th.id + ' ' + th.label.toLowerCase(), run: () => setTheme(th.id) })),
      ...t.FONTS.map((f) => ({ label: 'Font: ' + f.label, hint: 'Command', keys: 'font typeface ' + f.id + ' ' + f.label.toLowerCase(), run: () => setFont(f.id) })),
      { label: 'Toggle sidebar', hint: 'Command', keys: 'sidebar collapse expand nav rail', run: toggleNav },
      { label: 'Keyboard shortcuts', hint: 'Command', keys: 'help keys keyboard shortcuts vim', run: openHelp },
      { label: 'Classic view', hint: 'Command', keys: 'classic off disable original', run: classicView }
    ];
  }

  const words = (q) => q.toLowerCase().replace(/^:/, '').trim().split(/\s+/).filter(Boolean);
  const matches = (item, ws) => ws.every((w) => (item.keys + ' ' + item.label.toLowerCase()).includes(w));

  const MODES = {
    search: {
      placeholder: 'Search pages, forms and commands',
      items: (q, index) => {
        const pages = NPL.routes.search(q, index);
        const cmds = q.trim() ? commands().filter((c) => matches(c, words(q))) : [];
        return pages.slice(0, 9).concat(cmds.slice(0, 4));
      }
    },
    command: {
      placeholder: 'Command, e.g. theme nord, refresh, sidebar',
      prefix: ':',
      items: (q) => commands().filter((c) => matches(c, words(q)))
    },
    theme: {
      placeholder: 'Theme',
      items: (q) => NPL.themes.THEMES
        .filter((th) => !q.trim() || th.label.toLowerCase().includes(q.trim().toLowerCase()))
        .map((th) => ({ label: th.label, hint: th.dark ? 'Dark' : 'Light', pick: th.id, swatch: [th.tokens.bg, th.tokens.surface, th.tokens.navy, th.tokens.ink] }))
    },
    font: {
      placeholder: 'Font',
      items: (q) => NPL.themes.FONTS
        .filter((f) => !q.trim() || f.label.toLowerCase().includes(q.trim().toLowerCase()))
        .map((f) => ({ label: f.label, hint: f.stack ? 'Aa Bb 123' : 'Per theme', pick: f.id, font: f.stack }))
    }
  };

  let palette = null;

  function openPalette(opts) {
    const mode = (opts && opts.mode) || 'search';
    if (palette) { palette.close(true); }
    const spec = MODES[mode];
    const index = NPL.routes.searchIndex();
    const returnFocus = document.activeElement;
    const picker = PICKERS[mode];
    const original = picker && picker.current();
    let results = [];
    let active = 0;
    let picked = false;

    const list = h('ul', { class: 'npl-pal-list', role: 'listbox', id: 'npl-pal-list', 'aria-label': 'Results' });
    const glide = NPL.glide(list, '.npl-pal-item', { manual: true, className: 'is-tint', duration: 220 });
    const input = h('input', {
      class: 'npl-pal-input', type: 'text', placeholder: spec.placeholder,
      role: 'combobox', 'aria-expanded': 'true', 'aria-autocomplete': 'list',
      'aria-label': spec.placeholder, 'aria-controls': 'npl-pal-list', autocomplete: 'off', spellcheck: 'false'
    });
    const kbd = (k) => h('kbd', null, k);
    const overlay = h('div', { class: 'npl-root npl-pal-overlay', onmousedown: (e) => { if (e.target === overlay) close(); } },
      h('div', { class: 'npl-pal', role: 'dialog', 'aria-modal': 'true', 'aria-label': spec.placeholder },
        h('div', { class: 'npl-pal-head' },
          spec.prefix ? h('span', { class: 'npl-pal-prefix', 'aria-hidden': 'true' }, spec.prefix) : NPL.icon(I[mode] || I.search, 18),
          input, kbd('Esc')),
        list,
        h('div', { class: 'npl-pal-foot' },
          h('span', null, kbd('↑'), kbd('↓'), ' move'),
          h('span', null, kbd('Enter'), picker ? ' keep' : ' open'),
          picker ? h('span', null, kbd('Esc'), ' revert') : h('span', null, kbd('?'), ' all shortcuts'))));

    // Each highlighted theme or font fades in as a preview.
    function preview() {
      const r = results[active];
      if (!picker || !r || picker.current() === r.pick) return;
      NPL.paintTheme(() => picker.show(r.pick));
    }

    function render() {
      // Search caps its rows; the theme and font pickers list every choice (the list scrolls).
      results = picker ? spec.items(input.value, index) : spec.items(input.value, index).slice(0, 14);
      active = Math.min(active, Math.max(results.length - 1, 0));
      list.replaceChildren(...(results.length ? results.map((r, i) =>
        h('li', { role: 'option', id: 'npl-opt-' + i, 'aria-selected': i === active ? 'true' : 'false' },
          h(r.href ? 'a' : 'button', {
            class: 'npl-pal-item' + (i === active ? ' is-active' : ''), href: r.href || null, type: r.href ? null : 'button', tabindex: '-1',
            target: r.external ? '_blank' : null, rel: r.external ? 'noopener noreferrer' : null,
            onmousemove: () => { if (active !== i) { active = i; render(); preview(); } },
            onclick: (e) => { if (!r.href) { e.preventDefault(); pick(r); } }
          },
            r.swatch ? h('span', { class: 'npl-swatch', 'aria-hidden': 'true' }, r.swatch.map((c) => h('span', { style: { background: c } }))) : null,
            h('span', { class: 'npl-pal-label', style: r.font ? { fontFamily: r.font } : null }, r.label),
            h('span', { class: 'npl-pal-hint', style: r.font ? { fontFamily: r.font } : null }, picker && r.pick === original ? 'Current' : r.hint)))
      ) : [h('li', { class: 'npl-pal-empty' }, 'Nothing matches “' + input.value.trim() + '”. Not even in NPal’s menus.')]));
      if (results.length) {
        input.setAttribute('aria-activedescendant', 'npl-opt-' + active);
        const el = document.getElementById('npl-opt-' + active);
        if (el) el.scrollIntoView({ block: 'nearest' });
        glide.sync(el && el.firstChild);
      } else { input.removeAttribute('aria-activedescendant'); glide.hide(); }
    }

    function pick(r) {
      if (!r) return;
      picked = true;
      if (picker) { picker.keep(r.pick); close(); return; }
      close();
      if (r.run) r.run();
      else if (r.external) window.open(r.href, '_blank', 'noopener,noreferrer');
      else if (r.href) location.href = r.href;
    }

    function close(silent) {
      if (picker && !picked && picker.current() !== original) NPL.paintTheme(() => picker.show(original));
      overlay.remove();
      palette = null;
      if (!silent && returnFocus && returnFocus.focus) returnFocus.focus();
    }

    input.addEventListener('input', () => { active = 0; render(); preview(); });
    input.addEventListener('keydown', (e) => {
      const down = e.key === 'ArrowDown' || (e.ctrlKey && (e.key === 'n' || e.key === 'j'));
      const up = e.key === 'ArrowUp' || (e.ctrlKey && (e.key === 'p' || e.key === 'k'));
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (down) { e.preventDefault(); active = Math.min(active + 1, results.length - 1); render(); preview(); }
      else if (up) { e.preventDefault(); active = Math.max(active - 1, 0); render(); preview(); }
      else if (e.key === 'Enter') { e.preventDefault(); pick(results[active]); }
      else if (e.key === 'Tab') e.preventDefault();
    });

    document.documentElement.append(overlay);
    palette = { input, close };
    render();
    if (picker) { active = Math.max(0, results.findIndex((r) => r.pick === original)); render(); }
    input.focus();
  }

  // ---- ? cheat sheet, generated from the key table ----

  function openHelp() {
    if (document.querySelector('.npl-help-overlay')) return;
    const returnFocus = document.activeElement;
    const groups = {};
    for (const b of NPL.keys.BINDINGS) {
      if (b.hidden) continue;
      (groups[b.group] = groups[b.group] || []).push(b);
    }
    const close = () => { overlay.remove(); if (returnFocus && returnFocus.focus) returnFocus.focus(); };
    const closeBtn = h('button', { type: 'button', class: 'npl-icon-btn is-dark', 'aria-label': 'Close', onclick: close }, NPL.icon('M6 6l12 12M18 6L6 18', 16));
    const overlay = h('div', {
      class: 'npl-root npl-help-overlay', onmousedown: (e) => { if (e.target === overlay) close(); },
      onkeydown: (e) => { if (e.key === 'Escape' || e.key === '?') { e.preventDefault(); close(); } }
    },
      h('div', { class: 'npl-help', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'npl-help-title' },
        h('div', { class: 'npl-help-head' }, h('h2', { class: 'npl-h2', id: 'npl-help-title' }, 'Keyboard shortcuts'), closeBtn),
        h('div', { class: 'npl-help-grid' },
          Object.keys(groups).map((g) => h('section', null,
            h('h3', { class: 'npl-h3' }, g),
            h('dl', { class: 'npl-help-list' }, groups[g].flatMap((b) => [
              h('dt', null, (b.help ? [b.help] : b.seq).map((k) => h('kbd', null, k))),
              h('dd', null, b.label)
            ])))),
          h('section', null,
            h('h3', { class: 'npl-h3' }, 'Anywhere'),
            h('dl', { class: 'npl-help-list' },
              h('dt', null, h('kbd', null, isMac ? '⌘' : 'Ctrl'), h('kbd', null, 'K')), h('dd', null, 'Search'),
              h('dt', null, h('kbd', null, 'Esc')), h('dd', null, 'Close a panel'))))));
    document.documentElement.append(overlay);
    closeBtn.focus();
  }

  // h moves focus into the sidebar; on narrow screens that means opening the drawer.
  function revealNav() {
    if (innerWidth < 900) NPL.flag('nav-open', true);
  }

  NPL.shell = { mount, mountRestoreButton, openPalette, openHelp, revealNav, toggleNav, setTheme, setFont };
})();
