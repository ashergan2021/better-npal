// Stand-in NPal pages with invented data. The element structure, ids and class names
// follow NPal's; the student, modules, grades and amounts are made up.

const pad = (n) => String(n).padStart(2, '0');
export const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const dmy = (d, z) => (z ? pad(d.getDate()) + '/' + pad(d.getMonth() + 1) : d.getDate() + '/' + (d.getMonth() + 1)) + '/' + d.getFullYear();
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const mondayOf = (d) => addDays(d, -((d.getDay() + 6) % 7));

const CSS = ['PSSTYLEDEF_FMODE_3', 'PSSTYLEDEF_FMODE_P858_1', 'PTS_NUI_FFSTYLE_1', 'PTNUI_LIST_CSS_1', 'SSS_STYLESHEET_1', 'N_OAL_GRID_SS_1', 'N_BASE_A_STYLES_1',
  'N_PT_BRAND_FLUID_TEMPLATE_NEW_1_N_PT_DEFAULT_MACROSET_857_1'];

const span = (id, text, cls) => `<div id="win0div${id}" class="ps_box-edit psc_disabled psc_has_value ${cls || 'psc_label-none'}"><span id="${id}" class="ps_box-value">${text}</span></div>`;

// How NPal sizes its frame, as measured on the live site: a header as wide as the whole
// window, content that scrolls inside a box, and a footer pinned under it.
const FRAME_CSS = `<style>.ps_header_bar, .ps_header_bar_cont { width: 100vw; }
#PT_WRAPPER { display: flex; flex-direction: column; height: 100vh; } #PT_MID_SECTION { flex: 1; display: flex; overflow: hidden; } #PT_CONTENT, #PT_MAIN { flex: 1; display: flex; min-width: 0; overflow: hidden; }
.ps_pagecontainer, .ps_pspagecontainer { flex: 1; min-width: 0; height: 100%; } .ps_apps_content { height: 100%; overflow: auto; } #PT_FOOTER { height: 104px; } #PT_FOOTER .psc_halign-center { text-align: center; }</style>`;

// NPal's page frame: header bar, the photo/name/number band, content, footer.
export function frame(title, body, note, opts = {}) {
  return `<!doctype html><html lang="en" class="ps_default"><head><meta charset="utf-8"><title>${title}</title>
${CSS.map((c) => `<link rel="stylesheet" href="/cs/student/cache/${c}.css">`).join('\n')}
${FRAME_CSS}</head>
<body class="PSPAGE" style="margin:0"><form class="PSForm" id="N_PAGE" method="post" action="/psc/student/EMPLOYEE/SA/c/X.GBL">
<div id="win0divPSTOOLSHIDDENS" class="ps_box-toolshiddens"><input type="hidden" name="ICStateNum" value="1"><div id="pt_modals" class="ps_modal_controller"></div></div>
<div id="PT_WRAPPER" class="ps_wrapper pst_side1-disabled pst_panel-mode">
 <div id="PT_HEADER" class="ps_header"><div id="PT_HEADER_PANEL" class="ps_header_panel"><div class="ps_pspagecontainer_hdr"><div class="ps_box-group psc_layout ps_header_bar-container">
  <div class="ps_header_bar"><div id="win0hdrdivHEADER_BAR_CONT" class="ps_header_bar_cont">
   <div id="win0hdrdivPT_NAV_CONT" class="ps_back_cont"><div class="ps_system_cont"><div id="win0hdrdivN_DERIVED_DUMMY_HOME_LINK" class="ps_box-button psc_image_only psc_toolaction-home ps_header_button"><span class="ps-button-wrapper"><a id="N_DERIVED_DUMMY_HOME_LINK" class="ps-button" href="#">Home</a></span></div></div></div>
   <div id="win0hdrdivPT_ACTION_CONT" class="ps_actions_cont"><div id="win0hdrdivPT_PAGETITLE1" class="ps_system_cont ps_target-title"><h1 id="PT_PAGETITLE1" class="ps_pagetitle"><span id="PT_PAGETITLE1lbl" class="ps-text">${title}</span></h1></div></div>
   <div class="ps_system_cont"><div class="ps_header_button psc_header-all"><div id="win0hdrdivPT_ACTION_MENU" class="ps_box-button psc_menu-act ps_header_button"><span class="ps-button-wrapper"><a id="PT_ACTION_MENU$PIMG" class="ps-button" href="javascript:void(0)"><span class="ps-text">Actions</span><img class="ps-img" src="/cs/student/cache/PT_HEADER_ACTIONS_1.svg" alt=""></a></span></div></div></div>
  </div></div>
  <div id="win0hdrdivPT_CUSTOM_BOTTOM" class="ps_header_bar_custom ps_target-custbottom"><div class="ps_box-group">
   <div class="ps_box-group psc_layout ps_apps_pageheader"><div class="ps_box-group psc_layout">
    <div id="win0divEMPL_PHOTO_EMPLOYEE_PHOTO"><img id="EMPL_PHOTO_EMPLOYEE_PHOTO" class="ps-img" width="50" height="63" alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACw="></div>
    ${span('N_NAME_PRI_VW_N_OFFICIAL_NAME', 'SAMPLE STUDENT')}${span('LS_SS_PERS_SRCH_EMPLID$13$', 'S00000000A')}</div></div>
   ${note ? `<div class="ps_box-group psc_layout psa_header_confirmation"><div class="ps_box-group psc_layout n_confirmation-title"><div class="ps_box-htmlarea"><div class="ps-htmlarea">${note}</div></div></div></div>` : ''}
  </div></div>${opts.said ? `<div id="win0hdrdivPT_CONFIRM_CONT" class="ps_box-group psc_layout ps_header_confirmation"><div id="win0hdrdivPT_CONFIRMATION" class="ps_box-group psc_layout psc_confirmation-animate psc_open" style="position:absolute;left:0;right:0"><div id="win0hdrdivPT_CONFIRM_AREA" class="ps_box-group psc_layout psc_confirmation-area" style="background:#c8ead6"><div id="win0hdrdivPT_CONFIRM_MSG" class="ps_box-longedit psc_disabled psc_has_value psc_confirmation-msg"><span id="PT_CONFIRM_MSG" class="ps_box-value">${opts.said}</span></div></div></div></div>` : ''}</div></div></div></div>
 <div id="PT_MID_SECTION"><div id="PT_CONTENT"><div id="PT_MAIN" class="ps_main"><div class="ps_pagecontainer"><div class="ps_pspagecontainer"><div class="ps_box-group psc_layout ps_apps_content">${body}</div></div></div></div></div></div>
 <div id="PT_FOOTER" class="ps_footer"><div id="win0divPSPAGECONTAINER_FTR" class="ps_pspagecontainer_ftr"><div class="ps_box-group psc_layout ps_apps_content"><div class="ps_box-group psc_layout psc_halign-center">${opts.foot || ''}</div><div class="ps_box-group"><div class="ps_box-htmlarea"><div class="ps-htmlarea">FAQ | Contact Us | T&amp;C</div></div></div></div></div></div>
</div></form><script>${KEYS}</script>${opts.script ? `<script>${opts.script}</script>` : ''}</body></html>`;
}

// NPal watches every key on the page and keeps Enter for itself, which stops Enter from
// pressing any button. keysSeen: what reached it.
const KEYS = `window.keysSeen = []; document.onkeydown = (e) => { window.keysSeen.push(e.key); }; document.onkeypress = (e) => { if (e.key === 'Enter') return false; };`;

// NPal's buttons are javascript: links, which Chrome won't follow for an extension's own
// scripts. Keep them that way here, or the tests pass on buttons that fail on NPal.
const button = (id, text, cls, run) => `<div id="win0div${id}" class="ps_box-button ${cls || ''}"><span class="ps-button-wrapper"><a id="${id}" class="ps-button" role="button" onclick="event.stopPropagation()" href="javascript:${run || 'void(0)'};">${text}</a></span></div>`;
const htmlarea = (id, html) => `<div id="${id}" class="ps_box-htmlarea"><div class="ps-htmlarea">${html}</div></div>`;

const grid = (name, heads, rows) => `<div id="win0div${name}$0" class="ps_box-grid-flex psc_grid-nohbar"><div class="ps_box-gridc"><div class="ps_box-gridc-right"><div class="ps_box-grid"><table class="ps_grid-flex">
<thead class="ps_grid-head"><tr class="ps_grid-head-row">${heads.map((x) => `<th class="ps_grid-col"><div class="ps_grid-col-label"><span class="ps-text">${x}</span></div></th>`).join('')}</tr></thead>
<tbody class="ps_grid-body">${rows.map((r, i) => `<tr id="${name}$0_row_${i}" class="ps_grid-row">${r.map((c) => `<td class="ps_grid-cell">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div></div></div>`;

// ---- Timetable ----

const CLASSES = [
  { day: 0, start: 9, len: 2, code: 'QX 10101 LA01', title: 'DESIGN THINKING AND UX', room: 'BLK 99 # 01-01' },
  { day: 0, start: 13, len: 2, code: 'QX 10202 TA01', title: 'DATA FOR DECISIONS', room: 'BLK 98 # 02-12' },
  { day: 1, start: 10, len: 3, code: 'QX 10303 PA01', title: 'INTRODUCTION TO AI', room: 'BLK 97 # 05-20' },
  { day: 2, start: 10, len: 2, code: 'QX 10101 TA01', title: 'DESIGN THINKING AND UX', room: 'BLK 99 # 03-03' },
  { day: 2, start: 11, len: 1, code: 'QX 10404 WA01', title: 'CLASH EXAMPLE', room: 'BLK 99 # 03-04', skip: true },
  { day: 3, start: 9, len: 1, code: 'QX 10202 LA01', title: 'DATA FOR DECISIONS', room: 'LT 90' },
  { day: 3, start: 10, len: 2, code: 'QX 10505 WA02', title: 'BUSINESS COMMUNICATION', room: 'BLK 96 # 04-08' },
  { day: 4, start: 15, len: 2, code: 'QX 10303 LA01', title: 'INTRODUCTION TO AI', room: 'LT 91' }
].filter((c) => !c.skip);

const DAY = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const ampm = (h) => ((h + 11) % 12 + 1) + ':00' + (h < 12 ? 'AM' : 'PM');

export function timetableGrid(headFor, classes = CLASSES) {
  const open = DAY.map(() => 0);
  let html = '<table id="WEEKLY_SCHED_HTMLAREA" class="PSLEVEL1GRIDNBO" cellspacing="0" width="100%"><tr><th class="N_SSSWEEKLYA1BACKGROUND">Time</th>' +
    DAY.map((d, i) => `<th class="N_SSSWEEKLYDAYBACKGROUND">${headFor(i)}</th>`).join('') + '</tr>';
  for (let h = 8; h <= 17; h++) {
    html += `<tr><style> .SSSTEXTWEEKLY { position: relative; } </style><td class="SSSWEEKLYTIMEBACKGROUND" rowspan="1"><span class="SSSTEXTWEEKLYTIME"><br>${ampm(h)}<br><br><br></span></td>`;
    DAY.forEach((_, d) => {
      if (open[d] > 0) { open[d]--; return; }
      const c = classes.find((x) => x.day === d && x.start === h);
      if (!c) { html += '<td class="PSLEVEL3GRID">&nbsp;</td>'; return; }
      open[d] = c.len - 1;
      html += `<td class="N_CLASS_TT_BGC_${/ L/.test(c.code) ? 3 : 4}" rowspan="${c.len}"><div><div class="SSSTEXTWEEKLY"><div class="toolttext">${c.title}</div><div>\n<b>${c.code}</b>\n<br>${c.room}<br>${c.dates ? c.dates + '<br>' : ''}SAMPLE LECTURER<br>LINE TWO\n</div></div></div></td>`;
    });
    html += '</tr>';
  }
  return html + '<tr></tr><tr></tr></table>';
}

const gridBox = (table) => `<div class="ps_box-grid-flex psc_grid-nohbar"><div class="ps_box-gridc"><div class="ps_box-grid"><table class="ps_grid-flex"><tbody class="ps_grid-body"><tr class="ps_grid-row"><td class="ps_grid-cell"><div id="win0divDERIVED_CLASS_S_HTMLAREA$0" class="ps_box-htmlarea psc_label-suppressed"><div>${table}</div></div></td></tr></tbody></table></div></div></div>`;

const ONLINE = [{ code: 'QX 10606', title: 'WORLD ISSUES ONLINE', section: 'LB09', hours: '2 hrs' }, { code: 'QX 10505', title: 'BUSINESS COMMUNICATION', section: 'LB02', hours: '1.5 hrs' }];
const online = (rec) => grid(rec, ['Module', 'Class', 'Hours per week', 'Lecturer'], ONLINE.map((o, i) => [
  `<div class="ps_box-htmlarea"><div><tip style="display:none">${o.title}</tip><div>${o.code}</div></div></div>`,
  span('N_DERIVED_CLASS_CLASS_SECTION$' + i, o.section), span('N_DERIVED_CLASS_DESCR$' + i, o.hours), span('N_DERIVED_CLASS_NAME$' + i, 'SAMPLE\nLECTURER')]));

const weekBody = (now) => {
  const mon = mondayOf(now);
  const head = (i) => `${DAY[i]}<br>${addDays(mon, i).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`;
  return `<div class="ps_box-group psc_display-inline"><h2 class="ps_header-group"><span id="DERIVED_CLASS_S_DESCR100_2lbl" class="ps-text">Week of ${dmy(mon)} - ${dmy(addDays(mon, 5))}</span></h2></div>${button('N_CTT_004_WRK2_SSR_PREV_WEEK', '&lt;&lt; Previous Week', '', 'go(-1)')}${button('N_CTT_004_WRK2_SSR_NEXT_WEEK', 'Next Week &gt;&gt;', '', 'go(1)')}${gridBox(timetableGrid(head))}${online('N_CTT_WEEK_INFO')}`;
};
export function week(now) {
  const weeks = [-1, 0, 1, 2].map((n) => weekBody(addDays(now, n * 7)));
  return frame('My Weekly Schedule', weeks[1], 'Dates where displayed indicate the first and last sessions of the class in that venue.', { script: `const WEEKS = ${JSON.stringify(weeks)}; let at = 1;
function go(n) { setTimeout(() => { at = Math.max(0, Math.min(WEEKS.length - 1, at + n)); document.querySelector('#PT_MAIN .ps_apps_content').innerHTML = WEEKS[at]; document.querySelector('[name=ICStateNum]').value++; }, 200); }` });
}

export const schedule = (term) => frame('My Class Schedule', `${span('N_CTT_004_WRK_DESCR1', term)}${gridBox(timetableGrid((i) => DAY[i]))}${online('N_CLASS_INFO_VW')}`);

// ---- Results ----

const H = 'N_XM_HST_XMRSLT_';
export function history(terms) {
  let n = 0;
  const body = terms.map((t, i) => `<div class="ps_box-scrollarea-row">${span('TERM_TBL_DESCR$' + i, t.term, 'psc_strong psc_label-none')}${span('N_EXM_RS_HST_VW_A_SEM_STUDIED$' + i, t.sem)}${span('N_EXM_RS_HST_VW_A_EX_GPA$' + i, t.gpa)}${span('N_EXM_RS_HST_VW_A_EX_ACCUM_GPA$' + i, t.cgpa)}
${grid('N_XM_HST_XMRSLT_' + i, ['Subject', 'Number', 'Module', 'Units', 'Attempt', 'Grade', 'Supp'], t.modules.map((m) => { const k = n++; return [span(H + 'SUBJECT$' + k, 'QX'), span(H + 'CATALOG_NBR$' + k, m[0]), span(H + 'COURSE_TITLE_LONG$' + k, m[1]), span(H + 'N_UNT_TRNSFR$' + k, m[2]), span(H + 'N_ATTEMPTS2$' + k, '1'), span(H + 'A_FINAL_GRADE$' + k, m[3]), span('N_SS_EXAM_WRK_A_FINAL_GRADE$' + k, m[4] || '-')]; }))}</div>`).join('');
  return frame('Exam Results (History)', `${span('N_SS_EXAM_WRK_NATIONAL_ID', 'T0000000Z')}${span('N_XM_PRG_HST_VW_DESCR100$0', 'DIPLOMA IN SAMPLE STUDIES')}<div class="ps_box-scrollarea psc_border">${body}</div>`);
}
export const HISTORY = (y) => [
  { term: 'October Semester ' + (y - 1), sem: '02', gpa: '3.2500', cgpa: '3.1800', modules: [['20101', 'STATISTICS FOR BUSINESS', '4.00', 'B+'], ['20102', 'WEB DEVELOPMENT', '5.00', 'A'], ['20103', 'ACCOUNTING', '4.00', 'F', 'D'], ['20104', 'SPORTS AND WELLNESS', '2.00', 'P']] },
  { term: 'April Semester ' + (y - 1), sem: '01', gpa: '3.1000', cgpa: '3.1000', modules: [['20001', 'PROGRAMMING I', '5.00', 'B'], ['20002', 'MARKETING', '4.00', 'B+'], ['20003', 'ECONOMICS', '4.00', 'F']] }
];

const C = 'N_XM_CUR_XMRSLT_';
const LATEST = [['20003', 'ECONOMICS', '4.00', 'C+'], ['30101', 'DATABASES', '4.00', 'A'], ['30102', 'DIGITAL MARKETING', '4.00', 'A+'], ['30103', 'PROJECT MANAGEMENT', '4.00', 'B+']];
export const results = (term) => frame('Exam Results (Current)', `${span('N_SS_EXAM_WRK_NATIONAL_ID', 'T0000000Z')}<div class="ps_box-scrollarea psc_border"><h2 class="ps_header-group"><span id="app_label" class="ps-text">${term}</span></h2>${span('N_ACADPRG_UP_VW_DESCR100$0', 'DIPLOMA IN SAMPLE STUDIES')}${span('N_EXM_RS_CUR_VW_A_SEM_STUDIED$0', '03')}${span('N_EXM_RS_CUR_VW_A_EX_GPA$0', '3.6000')}${span('N_SS_EXAM_WRK_A_EX_ACCUM_GPA$0', '3.3400')}${span('N_SS_EXAM_WRK_DESCR_X1$0', 'PROCEED TO NEXT SEMESTER')}
${htmlarea('win0divIMPORTANT', '<b>IMPORTANT</b><p>Requests for review must be submitted between Fri 18 September, 2 pm and Thu 24 September, 5 pm. See <a href="https://www.np.edu.sg/appeals">how to appeal</a>.</p><style>body{color:red}</style>')}${htmlarea('win0divLEGEND', 'LEGEND<br>AD - DISTINCTION<br>F - FAIL')}
${grid('N_XM_CUR_XMRSLT', ['Module', 'Number', 'Units', 'Attempt', 'Grade'], LATEST.map((m, i) => [span('COURSE_TITLE_LONG$' + i, m[1]), span(C + 'CATALOG_NBR$' + i, m[0]), span(C + 'N_UNT_TRNSFR$' + i, m[2]), span(C + 'N_ATTEMPTS2$' + i, '1'), span(C + 'A_FINAL_GRADE$' + i, m[3])]))}</div>`);

// ---- Attendance, fees, tests ----

const A = 'N_ATT_ABSSUM_VW_';
export const absences = (term, rows) => frame('Absence Summary', grid('N_ATT_ABSSUM_VW', ['Term', 'Subject', 'Number', 'Module', 'Class', 'Date', 'From', 'To', 'Reason'], rows.map((r, i) => [
  span('N_TERM_VW_DESCR$' + i, term), span(A + 'SUBJECT$' + i, 'QX'), span(A + 'CATALOG_NBR$' + i, r.nbr), span(A + 'DESCR$' + i, r.title), span(A + 'CLASS_SECTION$' + i, r.section), span(A + 'CLASS_ATTEND_DT$' + i, dmy(r.date, true)), span(A + 'ATTEND_FROM_TIME$' + i, '09:00'), span(A + 'ATTEND_TO_TIME$' + i, '11:00'), span(A + 'ATTEND_REASON$' + i, r.reason || '&nbsp;')])));

const F = 'N_SF_ACCFIN_WRK_';
export const fees = (v) => frame('View Financial Account', `<img class="ps-img" src="/cs/student/cache/N_SF_NPLOGO_1.JPG" alt="" width="200">${htmlarea('win0divN_SF_HTML_WRK_HTMLAREA10', '<ol><li>Please allow up to 3 working days for payments to be cleared and updated.</li></ol>')}<div class="ps_box-group psc_border">${span(F + 'N_SF_AMT_PRVSEM$0', v.previous)}${span(F + 'N_SF_AMT_CURRSEM$0', v.current)}${span(F + 'TOTAL_AMOUNT_SF$0', v.total)}${span(F + 'DUE_AMT$0', v.toYou)}</div>
<div class="ps_box-dropdown"><div class="ps_box-label"><label class="ps-label" for="${F}N_TERM">*Term</label></div><div class="ps_box-control"><select id="${F}N_TERM" class="ps-dropdown"><option value="2640" selected>2640-October Semester 2026</option><option value="2620">April Semester 2026</option></select></div></div>
${grid('N_SF_CHARGE_1', ['Account Item', 'View Details', 'Balance (SGD)'], [[span('N_SF_CHARGE_1_DESCR$0', 'TUITION FEES'), button('N_SF_CHARGE_BTN$0', 'View Details'), span('N_SF_CHARGE_1_ACCOUNT_BALANCE$0', '1,234.50')]])}
${grid('N_SF_PAYMNT_WRK', ['Description', 'Effective Date', 'Payment Mode', 'Reference', 'View Details', 'Amount (SGD)'], [[span('N_SF_PAYMNT_WRK_DESCR$0', 'PAYMENT'), span('N_SF_PAYMNT_WRK_ITEM_EFFECTIVE_DT$0', '02/11/2026'), span('N_SF_PAYMNT_WRK_DESCR1$0', 'GIRO'), span('N_SF_PAYMNT_WRK_REF1_DESCR$0', 'REF000'), button('N_SF_PYMNT_BTN$0', 'View Details'), span('N_SF_PAYMNT_WRK_N_SF_SS_PYMNT_AMT$38$$0', '300.00')]])}
${grid('N_SF_OTHPAY_WRK', ['Description', 'Date', 'Amount'], [[span('N_SF_OTHPAY_WRK_DESCR$0', '&nbsp;'), span('N_SF_OTHPAY_WRK_POSTED_DATE$0', '&nbsp;'), span('N_SF_OTHPAY_WRK_N_SF_SS_PYMNT_AMT$46$$0', '&nbsp;')]])}`);

export const unavailable = (title, id) => frame(title, `<div class="ps_box-text"><span id="${id}" class="ps-text">Currently Unavailable</span></div>`);

// A guess at a published timetable: ordinary NPal grid with plain column headings.
export const papers = (title, name, rows) => frame(title, grid(name, ['Module', 'Description', 'Date', 'Start Time', 'Venue', 'Seat No'], rows.map((r) => [r.code, r.title, dmy(r.date, true), r.time, r.venue, r.seat])));

// A page with no view of its own: labels beside fields, a switch, tabs made of radio
// buttons, a long table with its headings in a second table, and NPal's message bar.
const longGrid = `<div class="ps_box-grid-flex"><div class="ps_box-gridc"><div class="ps_box-gridc-right"><div id="win0divSTAFF$colhdr$0" class="ps_box-grid ps_box-grid-head" style="width:700px"><table class="ps_grid-flex-head"><tr><th>Name</th><th>Email</th></tr></table></div>
<div id="win0divSTAFF$grid$0" class="ps_box-grid" style="width:700px;height:120px;overflow:auto"><table class="ps_grid-flex"><thead class="ps_grid-head"><tr class="ps_grid-head-row"><th class="ps_grid-col psc_num ptgrid-rownumber"></th><th class="ps_grid-col"><div class="ps_grid-col-label">Name</div></th><th class="ps_grid-col"><div class="ps_grid-col-label">Email</div></th></tr></thead><tbody class="ps_grid-body">${Array.from({ length: 8 }, (_, i) => `<tr class="ps_grid-row"><td class="ps_grid-cell psc_num ptgrid-rownumber">${i + 1}</td><td class="ps_grid-cell">Sample Person ${i + 1}</td><td class="ps_grid-cell">person${i + 1}@example.com</td></tr>`).join('')}</tbody></table></div></div></div></div>`;
export const staff = () => frame('Staff Directory Search', `<div class="ps_box-longedit psc_disabled"><span class="ps_box-value">Staff Directory Search</span></div>
<h2 class="ps_header-group" style="color:#d60;border-bottom:2px solid #d60"><span class="ps-text">Search</span></h2>
<div class="ps_box-edit psc_display-inline"><div class="ps_box-label" style="display:inline-block;width:363px"><label class="ps-label" for="rs">School / Department</label></div><div class="ps_box-control"><input id="rs" type="text" class="ps-edit"></div></div>
<div class="ps_box-checkbox ps_switch"><div class="ps_box-label"><label class="ps-label">Include former staff</label></div><div class="ps_box-control"><span class="ps_indicator"><span class="psc_on_container">On</span></span></div></div>
<div class="ps_box-group psc_layout ps_collection psc_distribute ps_button_bar psc_grouped"><div class="ps_box-radio psc_selected psc_wrap"><div class="ps_box-control"></div><div class="ps_box-label ps_right" style="background:#c8ead6"><label class="ps-label">By name</label></div></div><div class="ps_box-radio psc_wrap"><div class="ps_box-control"></div><div class="ps_box-label ps_right"><label class="ps-label">By module</label></div></div></div>${longGrid}`,
'Enter your search criteria in one or more of the fields below.', { said: 'This e-Service will take about 5 minutes to complete.', foot: button('SEARCH', 'Search', 'psc_primary') });

// MC and leave: the list, the form and the upload box, with a stand-in for NPal's
// server that answers late, replaces fields and counts every answer, as NPal does.
// window.NP holds what it received. NP.quirk makes it misbehave.
export const leave = () => frame('Submitted MC/Leave', '', '', { script: `
const F = 'N_ABS_FL_WRK_';
const NP = window.NP = { quirk: '', sent: [], submits: 0, form: null, rows: [{ no: 'MC-2600-001', from: '02/11/2026', to: '03/11/2026', reason: 'Medical/Hospitalisation Leave', missed: 'Lesson', status: 'Approved', note: '' }, { no: 'MC-2600-002', from: '25/11/2026', to: '25/11/2026', reason: 'Compassionate Leave', missed: 'Common Test', status: 'Rejected', note: 'Document not readable' }] };
const REASONS = { MC: 'Medical/Hospitalisation Leave', CMPL: 'Compassionate Leave', OTHR: 'Other' }, MISSED = { CL: 'Class Test', CT: 'Common Test', NC: 'Lesson' };
const $ = (id) => document.getElementById(id), main = () => document.querySelector('#PT_MAIN .ps_apps_content'), foot = () => document.querySelector('#PT_FOOTER .psc_halign-center');
const btn = (id, text, fn, off) => '<div class="ps_box-button"><a id="' + id + '" class="ps-button" onclick="event.stopPropagation()" href="javascript:' + (fn || 'void(0)') + ';"' + (off ? ' aria-disabled="true"' : '') + '>' + text + '</a></div>';
const val = (id, v) => '<div class="ps_box-edit psc_disabled"><span id="' + id + '" class="ps_box-value">' + v + '</span></div>';
const keep = () => { if (NP.form && $(F + 'START_DT')) for (const e of main().querySelectorAll('input[type=text]')) NP.form[e.id.slice(F.length)] = e.value; };
const server = (fn, ms) => setTimeout(() => { keep(); fn(); document.querySelector('[name=ICStateNum]').value++; }, ms || 150);
const centre = () => { const m = $('pt_modals').querySelector('.ps_modal_container'); m.style.position = 'absolute'; m.style.left = (innerWidth - m.querySelector('.ps_modal_content').firstElementChild.offsetWidth) / 2 + 'px'; m.style.top = '235px'; m.style.zIndex = 9999; };
const say = (text) => { $('pt_modals').innerHTML = '<div class="ps_modal_container" id="ptModTable_0"><div class="ps_modal_content"><div id="alertmsg" style="width:420px">' + text + '</div><a id="okbtn" class="ps-button" href="javascript:void(0)" onclick="$(\\'pt_modals\\').innerHTML=\\'\\'">OK</a></div></div>'; centre(); };
function list() {
  NP.form = null; $('PT_PAGETITLE1lbl').textContent = 'Submitted MC/Leave';
  main().innerHTML = '<table class="ps_grid-flex"><tbody>' + NP.rows.map((r, i) => '<tr id="NAMES$0_row_' + i + '"><td>' + val('N_ABSENCE_RSN_START_DT$' + i, r.from) + '</td><td>' + val('N_ABSENCE_RSN_END_DT$' + i, r.to) + '</td><td><a id="TRANSACTION$' + i + '" href="javascript:server(() => { NP.opened = ' + i + ' });">' + r.no + '</a></td><td>' + val('N_ABSENCE_RSN_N_ABSENCE_RSN$' + i, r.reason) + '</td><td>' + val('N_ABSENCE_RSN_N_APPROVAL_STATUS$' + i, r.status) + '</td><td>' + val('N_ABSENCE_RSN_DESCR250$' + i, r.note) + '</td><td>' + val('N_ABSENCE_RSN_N_MC_RELATED$' + i, r.missed) + '</td></tr>').join('') + '</tbody></table>';
  foot().innerHTML = btn('N_ABS_FL_WRK_PRINT_REPORT', 'Print', '') + btn('N_ABS_FL_WRK_TRANSFER2_PB', 'Apply Leave', 'server(() => { NP.form = { rsn: \\'MC\\', missed: \\'NC\\', file: null, ok: false }; showForm(); })');
}
const drop = (id, map, now, key) => '<div class="ps_box-dropdown"><div class="ps_box-label"><label class="ps-label" for="' + id + '">' + id + '</label></div><select id="' + id + '" onchange="const v = this.value; server(() => { NP.form.' + key + ' = v; showForm(); })">' + Object.entries(map).map(([v, t]) => '<option value="' + v + '"' + (v === now ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></div>';
const box = (id, max) => '<div class="ps_box-edit"><div class="ps_box-label"><label class="ps-label" for="' + F + id + '">' + id + '</label></div><input type="text" id="' + F + id + '" maxlength="' + max + '" value="' + (NP.form[id] || '') + '"></div>';
function showForm() {
  const s = NP.form; $('PT_PAGETITLE1lbl').textContent = 'Submit MC/Leave Request';
  if (NP.quirk === 'swap' && s.ok) s.START_DT = '01/01/2026';
  main().innerHTML = drop(F + 'N_ABSENCE_RSN', REASONS, s.rsn, 'rsn') + box('START_DT', 10) + box('END_DT', 10) + (s.rsn === 'MC' ? box('DESCR20', 20) + box('DATE_ISSUED', 10) + box('TELEPHONE_NBR', 15) : '') + box('DESCR254', 254) + drop(F + 'N_MC_RELATED', MISSED, s.missed, 'missed')
    + btn('N_SQR_ATTCH_WRK_ATTACHADD', 'Add', 'upload()') + btn('N_SQR_ATTCH_WRK_ATTACHVIEW', 'View', '', !s.file) + btn('N_SQR_ATTCH_WRK_ATTACHDELETE', 'Delete', '', !s.file)
    + '<div id="win0divN_ABS_FL_WRK_HTMLAREA1" class="ps_box-htmlarea"><div class="ps-htmlarea">NOTE: Students are to retain original MC/ Other Documents for 6 months.</div></div>'
    + '<div class="ps_box-checkbox"><input type="checkbox" id="' + F + 'N_SELECTED"' + (s.ok ? ' checked' : '') + ' onclick="const c = this.checked; server(() => { NP.form.ok = c; showForm(); })"><label for="' + F + 'N_SELECTED">I am aware that forgery of an MC is a serious offence.</label></div>' + val(F + 'N_SUBMIT_DTTM', '');
  foot().innerHTML = btn('N_SSF_PAY_FL_WK_CANCEL', 'Back', 'server(list)') + btn(F + 'SUBMIT_PB', 'Submit', 'send()');
}
function upload() {
  const f = document.createElement('iframe'); f.id = 'ptModFrame_0';
  f.style.cssText = 'border:0;height:404px;width:' + Math.round(innerWidth * 0.7) + 'px'; const wrap = document.createElement('div'); wrap.className = 'ps_modal_container'; const inside = document.createElement('div'); inside.className = 'ps_modal_content psc_has_iframe'; inside.append(f); wrap.append(inside); $('pt_modals').append(wrap); centre();
  const d = f.contentDocument; d.body.innerHTML = '<input type="file"><a href="javascript:parent.box.up();">Upload</a><a href="javascript:parent.box.done();">Done</a><a href="javascript:parent.box.cancel();">Cancel</a>';
  const [input, up, done, cancel] = d.body.children; input.id = '#ICOrigFileName'; up.id = '#ICUpload'; done.id = '#ICOK'; cancel.id = '#ICCancel'; up.style.display = done.style.display = 'none';
  const close = () => { $('pt_modals').innerHTML = ''; };
  input.onchange = () => { up.style.display = ''; };
  window.box = {}; window.box.up = () => { if (NP.quirk === 'upload') { close(); say('The file could not be uploaded.'); return; } const x = input.files[0]; setTimeout(() => { done.style.display = ''; NP.upload = { name: x.name, type: x.type, size: x.size }; }, 200); };
  window.box.done = () => { close(); server(() => { NP.form.file = NP.upload; showForm(); }); };
  window.box.cancel = close;
}
function send() {
  NP.submits++;
  if (NP.quirk === 'silent') return;
  server(() => {
    const s = NP.form;
    if (NP.quirk === 'refuse') { say('Your MC overlaps an earlier request.'); return; }
    NP.sent.push({ ...s });
    if (NP.quirk !== 'lost') NP.rows.push({ no: 'MC-2600-00' + (NP.rows.length + 1), from: s.START_DT, to: s.END_DT, reason: REASONS[s.rsn], missed: MISSED[s.missed], status: 'Pending', note: '' });
    list();
  }, 300);
}
list();` });

export const home = () => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Student Self Service</title></head><body class="PSPAGE" style="margin:0"><form class="PSForm" id="PT_LANDINGPAGE" method="post"><div id="PT_WRAPPER"><div id="stock-tiles">Academic Matters · Timetable · Financial Services</div></div></form></body></html>`;

export const login = () => `<!doctype html><html lang="en"><head><title>Sign in</title></head><body><form id="login" name="login"><input name="userid"><input name="pwd" type="password"></form></body></html>`;

// NPal's real sign-in page (/psp/student/?cmd=login), by structure: NP has commented out
// the ID and password boxes, so Sign In hands over to NP's own sign-in service. Its
// stylesheet, script and images load from the real site.
export const signin = () => `<!DOCTYPE html><html dir=ltr lang=en><head><title>Oracle PeopleSoft Sign-in</title>
<meta name="viewport" content="width=device-width,initial-scale=1.0,minimum-scale=1.0,user-scalable=yes">
<style id="ptfb" type="text/css">body{display:none;}</style>
<script>if (self === top) { var fb = document.getElementById("ptfb"); fb.parentNode.removeChild(fb); }</script>
<link type="text/css" href="/student/pt_custom_props.css" rel="stylesheet"><link type="text/css" href="/student/signin.css" rel="stylesheet">
<script type="text/javascript" src="/student/signin.js"></script></head>
<body onload="ptSignon().login();"><div id="pswrapper" role="main">
<form id="login" name="login" method="post" action="https://npalstudent.np.edu.sg/psc/student/EMPLOYEE/SA/c/NUI_FRAMEWORK.PT_LANDINGPAGE.GBL?" autocomplete="off">
<input type="hidden" id="lcsrf_token" name="lcsrf_token" value="SAMPLE-TOKEN"><input type="hidden" id="timezoneOffset" name="timezoneOffset" value="0">
<input type="hidden" id="ptmode" name="ptmode" value="f"><input type="hidden" id="ptlangcd" name="ptlangcd" value="ENG"><input type="hidden" id="ptinstalledlang" name="ptinstalledlang" value="ENG">
<div class="signonMain"><nav><h1 dir="ltr" aria-label="Oracle PeopleSoft Sign-in"><img src="/student/images/Header.png" class="ps-staticimg" alt="Oracle PeopleSoft Sign-in" title="Oracle PeopleSoft Sign-in"></h1></nav>
<div id="id_loginGroupingBorder" class="loginGroupingBorder"><div class="ps_signinentry">
<div id="ptloginerrorcont" class="ps_login_error"><div class="ps_login_error_inner" id="ps_login_error_inner" tabindex="-1" role="heading" aria-level="2">
<a id="error_link" name="error_link" tabindex="-1"><img src="/student/images/PT_LOGIN_ERROR.svg" alt="Error"></a>
<div class="psloginerror" id="discovery_error" name="discovery_error"></div><span class="psloginerror" id="login_error" name="login_error"></span></div>
<div class="ps_box-control psloginerror" id="browsercheck_error" name="browsercheck_error" aria-live="assertive" role="alert"></div></div>
<div class="ps_box-button"><input name="Submit" type="submit" class="ps-button" value="Sign In" aria-label='To enable screen reader mode, please check the checkbox "Enable Screen Reader Mode" before you sign in. Sign In'></div>
<br><br><br>
<div id="id_loginInformation" class="loginInformation"><div class="font_resize" style="margin-left: 18px;">
<A>This Service is for Authorised Users Only</A><br> <br>
<A href="https://www2.np.edu.sg/dst/npal/s2bc5755/student/pages/npal-student-helpfaq" target="_blank">NPal2 Help/FAQ</A> | <A href="mailto:ITCare@connect.np.edu.sg">Feedback</A> <br>
<A href="https://www1.np.edu.sg/npnet/StuPwdMgt/Pages/Public/selfservicereset.aspx" target="_blank">Forgot Password</A> | <A href="https://www1.np.edu.sg/npnet/StuPwdMgt/Pages/Public/Login.aspx/" target="_blank">Change Password</A><br><br>
As an added security measure, please <A href="https://www2.np.edu.sg/dst/npal/s2bc5755/student/pages/npal-clearcache" target="_blank">clear browser cache </A>after use.<br><br>
By clicking on the Sign In button, you agree to be bound by the terms specified in the <A href="https://www2.np.edu.sg/dst/npal/s2bc5755/student/pages/npal-student-termsofuse" target="_blank">Terms and Conditions.</A><br><br>
Scan the QR codes below to download the NP Go! mobile app for quick access to student services. <br><br>
<div align="center"><img src="/student/images/NPGO_apple.jpg" alt="Scan the QR code to download the NPGo Mobile App from Apple App Store.">&nbsp;&nbsp;&nbsp;<img src="/student/images/NPGO_google.jpg" alt="Scan the QR code to download the NPGo Mobile App from Google Play Store."></div><br>
</div></div></div></div></div></form></div></body></html>`;

// Every page the Overview reads, for a given "today".
export function site(now) {
  const m = now.getMonth();
  const y = m < 3 ? now.getFullYear() - 1 : now.getFullYear();
  const october = m >= 9 || m < 3;
  const term = (october ? 'October' : 'April') + ' Semester ' + y;
  const latest = october ? 'April Semester ' + y : 'October Semester ' + (y - 1);
  const day = (n) => addDays(now, -n);
  return {
    'N_SELF_SERVICE.N_CTT_WEEK_SCH_FL': week(now),
    'N_SELF_SERVICE.N_CTT_CLASS_TB_FL': schedule(term),
    'N_XM_CUR_TRM_RSLT.N_XM_CURTRM_RLT_FL': results(latest),
    'N_SELF_SERVICE.N_SS_EXAM_HIST_FL': history(HISTORY(y)),
    'N_SELF_SERVICE.N_ATT_ABS_SUMM_FL': absences(term, [
      { nbr: '10303', title: 'INTRODUCTION TO AI', section: 'PA01', date: day(1) }, { nbr: '10303', title: 'INTRODUCTION TO AI', section: 'LA01', date: day(3), reason: 'Medical leave' }, { nbr: '10202', title: 'DATA FOR DECISIONS', section: 'TA01', date: day(4), reason: 'Medical leave' }]),
    'N_SELF_SERVICE.N_SF_VW_FIN_ACC_FL': fees({ previous: '0.00', current: '1,234.50', total: '1,234.50', toYou: '20.00' }),
    'A_COMMON_TEST_MENU.N_INDVID_TMTBL_FL': unavailable('My Common Test Timetable', 'N_INDVID_TST_VW_ACAD_ORGlbl'),
    'N_SELF_SERVICE.N_SS_IND_EXAMTT_FL': unavailable('My Exam Timetable', 'N_SS_EXAMTT_WRK_lbl'),
    'N_SELF_SERVICE.N_MC_LEAVE_REQ_FL': leave(),
    'N_SELF_SERVICE.N_SS_STAFF_SCH_FL': staff(),
    'NUI_FRAMEWORK.PT_LANDINGPAGE': home()
  };
}
