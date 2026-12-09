(function () {
  'use strict';
  const NPL = (globalThis.NPL = globalThis.NPL || {});

  // Everything stays in chrome.storage.local on this device. Nothing is sent anywhere.
  const DATA = 'npl:data';
  const ENABLED = 'npl:enabled';

  // After the extension reloads, already-open tabs keep running old content
  // scripts whose chrome.* APIs throw. Treat that as 'no data' instead of crashing.
  const alive = () => { try { return !!(chrome.runtime && chrome.runtime.id); } catch (e) { return false; } };
  const NOOP = { get: async () => ({}), set: async () => {}, remove: async () => {} };
  const area = () => (alive() ? chrome.storage.local : NOOP);

  async function isEnabled() {
    const got = await area().get(ENABLED);
    return got[ENABLED] !== false;
  }

  async function setEnabled(on) {
    await area().set({ [ENABLED]: !!on });
  }

  async function getData() {
    const got = await area().get(DATA);
    return got[DATA] || {};
  }

  // Saves one page's summary (e.g. "fees") with the time it was read. Writes are
  // queued so two pages saving at once can't drop each other's summary.
  let dataQueue = Promise.resolve();
  function saveSnapshot(key, value) {
    dataQueue = dataQueue.then(async () => {
      await area().set({ [DATA]: { ...(await getData()), [key]: { value, at: Date.now() } } });
    }).catch(() => {});
    return dataQueue;
  }

  const PREFS = 'npl:prefs';

  async function getPrefs() {
    const got = await area().get(PREFS);
    return got[PREFS] || {};
  }

  // Writes are queued so two quick toggles can't overwrite each other.
  let prefsQueue = Promise.resolve();
  function setPrefs(patch) {
    prefsQueue = prefsQueue.then(async () => {
      const prefs = { ...(await getPrefs()), ...patch };
      await area().set({ [PREFS]: prefs });
    }).catch(() => {});
    return prefsQueue;
  }

  async function clearData() {
    await area().remove(DATA);
  }

  function onChange(key, fn) {
    if (!alive()) return;
    chrome.storage.onChanged.addListener((changes, name) => {
      if (name === 'local' && changes[key]) fn(changes[key].newValue || {});
    });
  }
  const onDataChange = (fn) => onChange(DATA, fn);
  const onPrefsChange = (fn) => onChange(PREFS, fn);

  NPL.store = { alive, isEnabled, setEnabled, getData, saveSnapshot, clearData, onDataChange, onPrefsChange, getPrefs, setPrefs };
})();
