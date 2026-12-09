// Runs in NPal's own page (manifest: "world": "MAIN"). NPal's buttons are javascript:
// links, and Chrome won't follow those for an extension's own scripts. npal.js marks the
// one button to press and calls; this presses it. npal.js decides what may be pressed.
document.addEventListener('npl:press', () => {
  const boxes = [...document.querySelectorAll('iframe[id^="ptModFrame"]')].map((f) => { try { return f.contentDocument; } catch (e) { return null; } });
  for (const d of [document, ...boxes]) {
    const button = d && d.querySelector('[data-npl-press]');
    if (!button) continue;
    button.removeAttribute('data-npl-press');
    button.click();
    return;
  }
});
