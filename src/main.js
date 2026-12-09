(async function () {
  'use strict';
  const NPL = globalThis.NPL;

  // Leave sign-in, sign-out and session-expired pages alone.
  if (document.querySelector('form#login') || /[?&]cmd=(login|logout|expire)\b/.test(location.search)) { NPL.boot.clear(); return; }
  if (!NPL.store.alive()) { NPL.boot.clear(); return; }

  // Cache what the next page needs for its first paint (see boot.js).
  const remember = (prefs, on) => {
    const theme = NPL.themes.byId[prefs.theme] || NPL.themes.byId[NPL.themes.DEFAULT];
    const font = NPL.themes.fontOf(prefs.font) ? prefs.font : null;
    NPL.boot.save({ on, theme: theme.id, font, dark: !!theme.dark, css: NPL.themes.cssFor(theme.id, font),
      collapsed: !!prefs.navCollapsed, overviewHome: prefs.overviewHome });
  };

  try {
    if (!(await NPL.store.isEnabled())) {
      NPL.boot.clear();
      NPL.boot.save({ on: false });
      if (NPL.isTop) NPL.shell.mountRestoreButton();
      return;
    }

    const prefs = await NPL.store.getPrefs();
    remember(prefs, true);
    NPL.flag('on');
    NPL.themes.apply(prefs.theme);
    NPL.themes.applyFont(prefs.font);
    NPL.flag('collapsed', !!prefs.navCollapsed);
    // Keep every frame (NPal puts some reports in iframes) on the chosen theme.
    NPL.store.onPrefsChange((next) => {
      remember(next, true);
      NPL.themes.applyFont(next.font);
      if (document.documentElement.getAttribute('data-npl-theme') === next.theme) return;
      // Chosen elsewhere (popup, another tab): paint it in rather than snapping.
      if (NPL.isTop) NPL.paintTheme(() => NPL.themes.apply(next.theme)); else NPL.themes.apply(next.theme);
    });

    const page = NPL.routes.detectPage(location.href);
    if (NPL.isTop) {
      NPL.flag('top');
      NPL.shell.mount(page);
      NPL.keys.start();
      // The Overview is optional: it replaces the homepage unless turned off in the
      // popup, and is always reachable from the sidebar (#overview).
      const wantsOverview = () => prefs.overviewHome !== false || location.hash === '#overview';
      if (page.key === 'home' && wantsOverview()) await NPL.overview.mount();
      else NPL.flag('home', false);
      // On NPal's own homepage, the sidebar's Overview link only changes the hash.
      addEventListener('hashchange', () => { if (page.key === 'home' && wantsOverview()) NPL.overview.mount(); });
    }
    await NPL.enhancers.start();
  } catch (err) {
    NPL.clearFlags();
    NPL.boot.clear();
    for (const el of document.querySelectorAll('.npl-root')) el.remove();
    console.warn('[Better NPal] failed to start; NPal is unchanged.', err);
  }
})();
