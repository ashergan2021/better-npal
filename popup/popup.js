(async function () {
  'use strict';
  const DATA = 'npl:data';
  const ENABLED = 'npl:enabled';
  const LABELS = { week: 'This week’s timetable', schedule: 'Semester timetable', results: 'Latest results', history: 'Past results', absences: 'Attendance', fees: 'Fees', tests: 'Common tests', exams: 'Exams' };

  const toggle = document.getElementById('enabled');
  const list = document.getElementById('saved');

  const PREFS = 'npl:prefs';
  const got = await chrome.storage.local.get([DATA, ENABLED, PREFS]);
  toggle.checked = got[ENABLED] !== false;
  toggle.addEventListener('change', () => chrome.storage.local.set({ [ENABLED]: toggle.checked }));

  const prefs = got[PREFS] || {};
  const savePrefs = (patch) => Object.assign(prefs, patch) && chrome.storage.local.set({ [PREFS]: prefs });
  const home = document.getElementById('overviewHome');
  home.checked = prefs.overviewHome !== false;
  home.addEventListener('change', () => savePrefs({ overviewHome: home.checked }));
  const themeSel = document.getElementById('theme');
  for (const t of NPL.themes.THEMES) themeSel.append(new Option(t.label + (t.dark ? ' (dark)' : ''), t.id));
  themeSel.value = prefs.theme || NPL.themes.DEFAULT;
  themeSel.addEventListener('change', () => savePrefs({ theme: themeSel.value }));
  const fontSel = document.getElementById('font');
  for (const f of NPL.themes.FONTS) fontSel.append(new Option(f.label, f.id));
  fontSel.value = NPL.themes.fontOf(prefs.font) ? prefs.font : 'theme';
  fontSel.addEventListener('change', () => savePrefs({ font: fontSel.value }));

  function render(data) {
    list.replaceChildren(...Object.keys(LABELS).map((k) => {
      const li = document.createElement('li');
      const name = document.createElement('span');
      const when = document.createElement('span');
      name.textContent = LABELS[k];
      when.textContent = data[k] ? new Date(data[k].at).toLocaleDateString('en-SG', { day: 'numeric', month: 'short' }) : 'Not yet';
      li.append(name, when);
      return li;
    }));
  }
  render(got[DATA] || {});

  document.getElementById('clear').addEventListener('click', async () => {
    await chrome.storage.local.remove(DATA);
    render({});
  });
})();
