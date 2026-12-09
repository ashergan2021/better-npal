(function () {
  'use strict';
  const NPL = (globalThis.NPL = globalThis.NPL || {});

  // Runs at document_start, before NPal paints. chrome.storage is async, so the
  // last-known flags and theme colours are cached in this site's localStorage and
  // applied synchronously here; main.js confirms them once storage loads. Without
  // this, every page would first paint as stock NPal and then snap to the reskin.
  const KEY = 'npl:boot';
  const root = document.documentElement;
  const isTop = (() => { try { return window.top === window; } catch (e) { return false; } })();
  const ATTRS = ['on', 'top', 'home', 'view', 'titled', 'sending', 'collapsed', 'dark', 'theme', 'font'];

  function read() {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; }
  }

  // Called by main.js with the real settings, so the next page boots correctly.
  function save(state) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage blocked */ }
  }

  // Undo everything boot applied (sign-in page, reskin off, failed start).
  function clear() {
    for (const a of ATTRS) root.removeAttribute('data-npl-' + a);
    const style = document.getElementById('npl-boot-style');
    if (style) style.remove();
  }

  const isLanding = () => /\.PT_LANDINGPAGE\.GBL/.test(location.pathname);
  // Pages with a view of their own (views.js). Their NPal version stays hidden while
  // the view is prepared, so one page doesn't flash before the other.
  const hasView = () => /\.(N_CTT_WEEK_SCH_FL|N_CTT_CLASS_TB_FL|N_XM_CURTRM_RLT_FL|N_SS_EXAM_HIST_FL|N_ATT_ABS_SUMM_FL|N_SF_VW_FIN_ACC_FL|N_INDVID_TMTBL_FL|N_SS_IND_EXAMTT_FL|N_MC_LEAVE_REQ_FL)\.GBL/.test(location.pathname);

  NPL.boot = { save, clear, KEY };

  const state = read();
  if (!state || !state.on || /[?&]cmd=(login|logout|expire)\b/.test(location.search)) return;

  root.setAttribute('data-npl-on', '');
  if (state.theme) root.setAttribute('data-npl-theme', state.theme);
  if (state.font) root.setAttribute('data-npl-font', state.font);
  if (state.dark) root.setAttribute('data-npl-dark', '');
  if (isTop) {
    root.setAttribute('data-npl-top', '');
    if (state.collapsed) root.setAttribute('data-npl-collapsed', '');
    if (isLanding() && (state.overviewHome !== false || location.hash === '#overview')) root.setAttribute('data-npl-home', '');
    if (hasView()) {
      root.setAttribute('data-npl-view', '');
      // If the view never arrives, NPal's page must.
      addEventListener('load', () => setTimeout(() => { if (!document.getElementById('npl-view')) root.removeAttribute('data-npl-view'); }, 3000), { once: true });
    }
  }
  if (state.css) {
    const style = document.createElement('style');
    style.id = 'npl-boot-style';
    style.textContent = state.css;
    root.append(style);
  }

  // The sign-in page shares the homepage URL; never hide or restyle it.
  document.addEventListener('DOMContentLoaded', () => {
    if (document.querySelector('form#login')) clear();
  }, { once: true });
})();
