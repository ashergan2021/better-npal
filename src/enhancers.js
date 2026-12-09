(function () {
  'use strict';
  const NPL = (globalThis.NPL = globalThis.NPL || {});

  // Works out what is on the open page: saves a fresh summary of the pages the Overview
  // is built from, and shows the new view of any page that has one (views.js, mc.js).
  // PeopleSoft swaps content in place, so this re-runs when the page changes.

  // Pages can show another week or semester after NPal's own buttons are used. Only
  // the view a page opens with is saved, so browsing around never overwrites "now".
  const saved = new Set();

  function shouldSave(key, d) {
    if (saved.has(key)) return false;
    saved.add(key);
    return key !== 'week' || d.monday === NPL.timetable.isoOf(NPL.timetable.mondayOf(new Date()));
  }

  function attempt(key, read) {
    try { return read(document); } catch (err) { console.warn('[Better NPal] could not read', key, err); return null; }
  }

  let linkUsed = false;

  function scan() {
    if (NPL.mc.isBusy()) return;
    for (const [key, read] of Object.entries(NPL.parsers.READERS)) {
      const d = attempt(key, read);
      if (!d) continue;
      if (shouldSave(key, d)) NPL.store.saveSnapshot(key, d);
      NPL.views.show(key, d);
      return;
    }
    // MC and leave: shown, never saved.
    const list = attempt('leaves', NPL.parsers.leaves);
    if (list) {
      NPL.mc.listed(list.rows.map((r) => r.no));
      NPL.views.show('leaves', list);
      if (!linkUsed) { linkUsed = true; NPL.mc.openFromLink(); }
      return;
    }
    const form = attempt('leaveForm', NPL.mc.read);
    if (form) { NPL.views.show('leaveForm', form); return; }
    NPL.views.hide();
    headPage();
  }

  // Other pages keep NPal's content. They get the section's name above the title, and
  // the title the sidebar uses until NPal moves on to another step of the page.
  let firstTitle = null;
  function headPage() {
    const root = document.documentElement;
    const { page, section } = NPL.routes.detectPage(location.href);
    const title = document.getElementById('PT_PAGETITLE1');
    if (!NPL.isTop || !title || !section) return;
    const now = NPL.parsers.clean(title.textContent);
    if (firstTitle == null) firstTitle = now;
    const quoted = (s) => JSON.stringify(s);
    root.style.setProperty('--npl-crumb', quoted(NPL.routes.SECTIONS.find((s) => s.id === section).label));
    root.style.setProperty('--npl-title', quoted(page ? page.label : now));
    NPL.flag('titled', !!page && now === firstTitle);
  }

  async function start() {
    if (document.getElementById('npl-overview')) return;
    await NPL.views.prepare();
    scan();
    const again = NPL.debounce(scan, 250);
    const ours = (m) => (m.target.nodeType === 1 && m.target.closest('.npl-root')) || [...m.addedNodes, ...m.removedNodes].every((n) => n.nodeType === 1 && n.classList.contains('npl-root'));
    new MutationObserver((list) => { if (!list.every(ours)) again(); }).observe(document.body, { childList: true, subtree: true });
  }

  NPL.enhancers = { start, scan };
})();
