(function () {
  'use strict';
  const NPL = (globalThis.NPL = globalThis.NPL || {});

  // NPal's pages, grouped the way students look for them. Every page opens
  // directly from its component address, which skips NPal's tiles and the
  // dropdown it hides sub-pages in.
  const ORIGIN = 'https://npalstudent.np.edu.sg';
  const SS = 'N_SELF_SERVICE.';

  // comp: PeopleSoft menu.component. link: extra parameter for pages that share a
  // component. alias: opens the same page as another entry, so it is in search only.
  const PAGES = [
    { id: 'week', section: 'timetable', label: 'Weekly schedule', comp: SS + 'N_CTT_WEEK_SCH_FL', npal: 'My Weekly Schedule', keys: 'timetable classes lessons this week room' },
    { id: 'schedule', section: 'timetable', label: 'Class schedule', comp: SS + 'N_CTT_CLASS_TB_FL', npal: 'My Class Schedule', keys: 'timetable classes lessons semester' },
    { id: 'tests', section: 'timetable', label: 'My common tests', comp: 'A_COMMON_TEST_MENU.N_INDVID_TMTBL_FL', npal: 'My Common Test Timetable', keys: 'ct test timetable seat' },
    { id: 'exams', section: 'timetable', label: 'My exams', comp: SS + 'N_SS_IND_EXAMTT_FL', npal: 'My Exam Timetable', keys: 'exam timetable seat venue' },
    { id: 'alltests', section: 'timetable', label: 'All common tests', comp: SS + 'N_SCH_COMMON_TEFL', npal: 'Master Common Test Timetable', keys: 'ct test timetable master' },
    { id: 'allexams', section: 'timetable', label: 'All exams', comp: SS + 'N_SS_VW_EXAM_TT_FL', npal: 'Master Exam Timetable', keys: 'exam timetable master' },

    { id: 'results', section: 'results', label: 'Latest results', comp: 'N_XM_CUR_TRM_RSLT.N_XM_CURTRM_RLT_FL', npal: 'Exam Results (Current)', keys: 'grades gpa marks semester' },
    { id: 'history', section: 'results', label: 'Past results', comp: SS + 'N_SS_EXAM_HIST_FL', npal: 'Exam Results (History)', keys: 'grades gpa cumulative cgpa previous' },
    { id: 'statement', section: 'results', label: 'Statement of results', comp: SS + 'N_SS_STRSLT_FL', npal: 'Statement of Results', keys: 'transcript print pdf' },
    { id: 'plp', section: 'results', label: 'PLP results (latest)', comp: 'N_XM_CUR_TRM_RSLT.N_PLP_XM_CURSLT_FL', npal: 'PLP Results(Current)', keys: 'personalised learning pathway minor' },
    { id: 'plphistory', section: 'results', label: 'PLP results (past)', comp: 'N_XM_CUR_TRM_RSLT.N_PLP_XM_HISRST_FL', npal: 'PLP Results(History)', keys: 'personalised learning pathway minor' },
    { id: 'reviewappeal', section: 'results', label: 'Appeal for review of results', comp: SS + 'N_OSSC_STDNT_FL', link: 'N_OSSC_STDNT_FL_LINK', npal: 'Appeal for Review of Results', keys: 'regrade remark' },
    { id: 'outcome', section: 'results', label: 'Outcome of appeals', comp: 'A_APPEALS_MENU.N_EXAM_APP_RSLT_FL', npal: 'Outcome of Appeal(s)', keys: 'appeal result' },

    { id: 'absences', section: 'attendance', label: 'Absence summary', comp: SS + 'N_ATT_ABS_SUMM_FL', npal: 'Absence Summary', keys: 'attendance absent missed' },
    { id: 'leave', section: 'attendance', label: 'Submit MC or leave', comp: SS + 'N_MC_LEAVE_REQ_FL', npal: 'Submit MC/Leave Request', keys: 'medical certificate sick absence loa' },

    { id: 'acadprofile', section: 'academic', label: 'Academic profile', comp: 'N_COMMON_SS.N_SS_PRFENRL_CP_FL', npal: 'My Academic Profile', keys: 'course class diploma' },
    { id: 'advisor', section: 'academic', label: 'My advisor', comp: 'N_COMMON_SS.N_SS_MYADVSR_FL', npal: 'My Advisor', keys: 'mentor care person pem' },
    { id: 'staff', section: 'academic', label: 'Staff directory', comp: SS + 'N_SS_STAFF_SCH_FL', npal: 'Staff Directory Search', keys: 'lecturer tutor email phone contact' },
    { id: 'catalog', section: 'academic', label: 'Module catalogue', comp: SS + 'N_SS_MODCAT_FL', npal: 'Module Catalog', keys: 'modules synopsis catalog' },
    { id: 'ranking', section: 'academic', label: 'Elective ranking', comp: SS + 'N_GN_RANK_REG_FL', npal: 'Generic Ranking/Registration', keys: 'elective preference ranking selection registration option' },
    { id: 'dpp', section: 'academic', label: 'Diploma Plus', comp: SS + 'N_DPP_APPL', npal: 'Diploma Plus Application', keys: 'certificate dpp' },
    { id: 'progress', section: 'academic', label: 'Progress report', comp: 'SA_LEARNER_SERVICES.SAA_SS_DPR_ADB', npal: 'Progress Report', keys: 'degree audit graduation' },
    { id: 'news', section: 'academic', label: 'Events & announcements', comp: SS + 'N_NOTIFICATION_FL', npal: 'Campus Events & Announcements', keys: 'news notices campus' },

    { id: 'fees', section: 'fees', label: 'Financial account', comp: SS + 'N_SF_VW_FIN_ACC_FL', npal: 'View Financial Account', keys: 'school fees outstanding balance owe' },
    { id: 'voucher', section: 'fees', label: 'Fee voucher', comp: SS + 'N_FEE_VCHR_FL', npal: 'Fee Voucher', keys: 'school fees bill invoice' },
    { id: 'payments', section: 'fees', label: 'Online payments', comp: SS + 'N_SSF_PAYMENT_FL', npal: 'Internet Transactions', keys: 'pay school fees internet transactions' },
    { id: 'giro', section: 'fees', label: 'GIRO deductions', comp: SS + 'N_SSF_GIRO_INQ_FL', npal: 'GIRO Deduction Status', keys: 'bank status' },
    { id: 'giroapply', section: 'fees', label: 'Apply for GIRO', comp: SS + 'N_RCV_GIRO_BNK_ACC', npal: 'Apply for GIRO Deduction', keys: 'bank deduction' },
    { id: 'giroreview', section: 'fees', label: 'GIRO account review', comp: SS + 'N_RCV_GIR_BNKRV_FL', npal: 'GIRO Deduction Acct Review', keys: 'bank deduction' },
    { id: 'paynow', section: 'fees', label: 'Refunds by PayNow', comp: 'N_STUDENT_FINANCIALS.N_SF_GIRO_PMTBK_FL', npal: 'Refund via Paynow - NRIC/FIN', keys: 'bank refund' },
    { id: 'refundacct', section: 'fees', label: 'Refund account', comp: 'N_STUDENT_FINANCIALS.N_SF_GIRO_PMNTBKFL', npal: 'View Refund Account', keys: 'bank' },
    { id: 'disbursed', section: 'fees', label: 'Payments from NP', comp: SS + 'N_SS_REFUND_DTL_FL', npal: 'Disbursements from NP', keys: 'refund bursary allowance' },
    { id: 'bursary', section: 'fees', label: 'Scholarships & bursaries', comp: SS + 'N_SS_SCH_HIST_FL', npal: 'Application for SCH/BUR/GRNT', keys: 'scholarship bursary grant financial aid' },

    { id: 'cca', section: 'cca', label: 'CCA records', comp: SS + 'N_SS_CCA_OWNREC_FL', npal: 'Inquire CCA Records', keys: 'pearls points' },
    { id: 'ccaprint', section: 'cca', label: 'Print CCA records', comp: SS + 'N_OSSC_STDNT_FL', link: 'N_PRINT_CCA_RECORDS', npal: 'Print CCA Records', keys: 'pearls pdf' },
    { id: 'ccaown', section: 'cca', label: 'Add own records', comp: SS + 'N_SS_CCA_ENTER_FL', npal: 'Enter own P&E records', keys: 'pearls participation enrichment' },
    { id: 'ccasignup', section: 'cca', label: 'Sign up for a CCA', comp: SS + 'N_CAMS_SIGN_PGP_FL', npal: 'Sign Up for CCA', keys: 'club join' },
    { id: 'clubs', section: 'cca', label: 'Club membership', comp: SS + 'N_CAMS_CLUBMBR_FL', npal: 'Club Membership', keys: 'cca' },
    { id: 'clubattend', section: 'cca', label: 'Club attendance', comp: SS + 'N_CAMS_ATND_PGP_FL', npal: 'Club Activity Attendance', keys: 'cca' },
    { id: 'clubgroup', section: 'cca', label: 'Club training groups', comp: SS + 'N_CAMS_TRNG_GRP_FL', npal: 'Club Training Group', keys: 'cca' },
    { id: 'clubdelete', section: 'cca', label: 'Delete activity or group', comp: SS + 'N_CAMS_DEL_PGP_FL', npal: 'Delete Activity/Training Group', keys: 'cca club' },
    { id: 'clubstats', section: 'cca', label: 'Club sign-up statistics', comp: SS + 'N_CAMS_STAT_CMP_FL', npal: 'Club Sign-up Statistics', keys: 'cca' },
    { id: 'leader', section: 'cca', label: 'Student leader form', comp: SS + 'N_CAMS_PDPA_ACK_FL', npal: 'Student Leader Acknowledgement', keys: 'pdpa cca' },
    { id: 'ep', section: 'cca', label: 'My enrichment programmes', comp: SS + 'N_EP_LIST_CMP_FL', npal: 'My Enrichment Programmes', keys: 'ep' },
    { id: 'epapply', section: 'cca', label: 'Apply for enrichment', comp: SS + 'N_EP_APPL_CMP_FL', npal: 'List Of EP for Application', keys: 'ep programme' },
    { id: 'tcp', section: 'cca', label: 'My TCP list', comp: SS + 'N_ADV_TCP_ACT_FL', npal: 'My TCP List', keys: 'talent' },
    { id: 'ippt', section: 'cca', label: 'IPPT results', comp: SS + 'N_SS_NAPFA_INQ_FL', npal: 'IPPT Test Results', keys: 'napfa fitness' },
    { id: 'pearls', section: 'cca', label: 'About CCA PEARLS', url: 'https://portal.np.edu.sg/dept/sdar/pearls/Pages/default.aspx', npal: 'CCA PEARLS Information', keys: 'points guide' },

    { id: 'request', section: 'requests', label: 'Service request', comp: SS + 'N_OSSC_STDNT_FL', npal: 'Service Request', keys: 'one stop letter certify student card document' },
    { id: 'withdraw', section: 'requests', alias: true, label: 'Course withdrawal', comp: SS + 'N_OSSC_STDNT_FL', npal: 'Course Withdrawal Request', keys: 'quit leave service request' },
    { id: 'transfer', section: 'requests', label: 'Appeal for course transfer', comp: 'A_APPEALS_MENU.N_EXA_TRANSFER_SSF', npal: 'Appeal for Course Transfer', keys: 'change diploma' },
    { id: 'transfercancel', section: 'requests', label: 'Cancel course transfer', comp: 'A_APPEALS_MENU.N_EXA_TRANS_CAN_FL', npal: 'Cancel Appeal Course Transfer', keys: 'change diploma' },
    { id: 'dismissal', section: 'requests', label: 'Appeal against dismissal', comp: 'A_APPEALS_MENU.N_EXA_DISMISSAL_FL', npal: 'Appeal against Dismissal', keys: '' },
    { id: 'prereg', section: 'requests', label: 'Course registration & fees', comp: 'N_PRE_REG_FL.N_AD_PRE_REG_FL', npal: 'Course Reg. & Fees Payment', keys: 'enrolment freshman new student' },
    { id: 'upload', section: 'requests', label: 'Upload forms', comp: 'N_PRE_REG_FL.N_PREREG_DOCUPL_FL', npal: 'Form / Document Upload', keys: 'enrolment document' },
    { id: 'photo', section: 'requests', label: 'Upload photo', comp: 'N_PRE_REG_FL.N_SS_PRG_PHOTO_FL', npal: 'Photo Upload', keys: 'enrolment student card' },
    { id: 'singpass', section: 'requests', label: 'Singpass registration', comp: 'N_PRE_REG_FL.N_AD_PRE_SPREG_FL', npal: 'Singpass Registration', keys: 'enrolment' },
    { id: 'forms', section: 'requests', label: 'Compulsory forms', comp: 'N_PRE_REG_FL.N_AD_PRE_COMP_FL', npal: 'Compulsory Forms', keys: 'enrolment' },
    { id: 'optforms', section: 'requests', label: 'Optional forms', comp: 'N_PRE_REG_FL.N_AD_PRE_OPTNAL_FL', npal: 'Optional Forms', keys: 'enrolment' },

    { id: 'person', section: 'profile', label: 'Personal details', comp: 'SCC_PROFILE_FL.SCC_PERSON_DTLS_FL', npal: 'Personal Details', keys: 'name birth' },
    { id: 'contact', section: 'profile', label: 'Contact details', comp: 'SCC_PROFILE_FL.SCC_CONTCT_DTLS_FL', npal: 'Contact Details', keys: 'email phone mobile' },
    { id: 'address', section: 'profile', label: 'Addresses', comp: 'SCC_PROFILE_FL.SCC_ADDR_DTLS_FL', npal: 'Addresses', keys: 'home mailing' },
    { id: 'emergency', section: 'profile', label: 'Emergency contacts', comp: 'SCC_PROFILE_FL.SCC_EMERG_CNTCT_FL', npal: 'Emergency Contacts', keys: 'next of kin parent' },
    { id: 'household', section: 'profile', label: 'Household details', comp: 'CC_PORTFOLIO_2.N_SS_HSE_DTL_FL', npal: 'Household Details', keys: 'income family' },
    { id: 'relations', section: 'profile', label: 'Relationships', comp: 'CC_PORTFOLIO_2.N_SS_RELATION_FL', npal: 'Relationships', keys: 'family parent' }
  ];

  const ICON = {
    home: 'M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
    calendar: 'M4 6h16v14H4zM4 10h16M9 3v4M15 3v4',
    chart: 'M5 20V11M12 20V5M19 20v-6',
    check: 'M9 4h6v3H9zM9 5.5H6V21h12V5.5h-3M9 14l2.2 2.2L15.5 12',
    cap: 'M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5',
    card: 'M3 7h18v12H3zM3 11h18M7 15h3',
    star: 'M12 4l2.5 5.1 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8z',
    doc: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
    person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4 4-6 8-6s7 2 8 6'
  };

  // scname: the section names in NPal's own tile addresses.
  const SECTIONS = [
    { id: 'home', label: 'Overview', icon: ICON.home },
    { id: 'timetable', label: 'Timetable', icon: ICON.calendar, scname: 'ADMN_TIMETABLE' },
    { id: 'results', label: 'Results', icon: ICON.chart },
    { id: 'attendance', label: 'Attendance & leave', icon: ICON.check },
    { id: 'academic', label: 'Academic', icon: ICON.cap, scname: 'ADMN_ACADEMIC_MATTERS', also: ['ADMN_ELECTIVE_PREFERENCE_RANKI'] },
    { id: 'fees', label: 'Fees & money', icon: ICON.card, scname: 'ADMN_FINANCIAL_SERVICES' },
    { id: 'cca', label: 'CCA & development', icon: ICON.star, scname: 'ADMN_STUDENT_DEVELOPMENT' },
    { id: 'requests', label: 'Requests & enrolment', icon: ICON.doc, scname: 'ADMN_STUDENT_SERVICES' },
    { id: 'profile', label: 'Profile', icon: ICON.person, scname: 'ADMN_FLUID_PERSONAL_PROFILE' }
  ];

  // The pages people open most, one click from the Overview.
  const SHORTCUTS = [
    { page: 'leave', icon: ICON.check },
    { page: 'results', icon: ICON.chart },
    { page: 'week', icon: ICON.calendar },
    { page: 'request', icon: ICON.doc },
    { page: 'staff', icon: ICON.person }
  ];

  const byId = Object.fromEntries(PAGES.map((p) => [p.id, p]));
  const sectionPages = (id) => PAGES.filter((p) => p.section === id && !p.alias);

  // PeopleSoft keeps page state per browser window, named in the address
  // (/psc/student/, /psc/student_2/). Links stay in the window they are clicked in.
  function windowName(pathname) {
    const m = /^\/psc\/(student(?:_\d+)?)\//.exec(pathname == null ? (typeof location === 'undefined' ? '' : location.pathname) : pathname);
    return m ? m[1] : 'student';
  }

  const componentPath = (comp, win) => '/psc/' + (win || windowName()) + '/EMPLOYEE/SA/c/' + comp + '.GBL';

  function pageHref(page, win) {
    const p = typeof page === 'string' ? byId[page] : page;
    if (p.url) return p.url;
    return componentPath(p.comp, win) + '?NavColl=true' + (p.link ? '&pslnkid=' + p.link : '');
  }

  const homeHref = () => componentPath('NUI_FRAMEWORK.PT_LANDINGPAGE') + '#overview';
  const sectionHref = (s) => (s.id === 'home' ? homeHref() : pageHref(sectionPages(s.id)[0]));
  const logoutHref = () => '/psp/student/EMPLOYEE/SA/?cmd=logout';

  // Works out which NPal page an address is: { key, section, page }.
  function detectPage(href) {
    const none = { key: 'other', section: null };
    let url;
    try { url = new URL(href, ORIGIN); } catch (e) { return none; }
    const comp = (url.pathname.split('/c/')[1] || '').replace(/\.GBL$/, '');
    if (!comp) return none;
    if (comp === 'NUI_FRAMEWORK.PT_LANDINGPAGE') return { key: 'home', section: 'home' };
    if (comp === 'NUI_FRAMEWORK.PT_AGSTARTPAGE_NUI') {
      const sc = url.searchParams.get('scname');
      const s = sc && SECTIONS.find((x) => x.scname === sc || (x.also || []).includes(sc));
      return s ? { key: 'section', section: s.id } : none;
    }
    const link = url.searchParams.get('pslnkid');
    const same = PAGES.filter((p) => p.comp === comp && !p.alias);
    const page = same.find((p) => p.link && p.link === link) || same.find((p) => !p.link) || same[0];
    return page ? { key: page.id, section: page.section, page } : none;
  }

  // NP runs two semesters: April and October. Same wording as NPal ("October Semester 2026").
  function termFor(date) {
    const y = date.getFullYear();
    const m = date.getMonth();
    if (m >= 3 && m <= 8) return 'April Semester ' + y;
    return 'October Semester ' + (m >= 9 ? y : y - 1);
  }

  // Rough teaching window of a semester, used only to stop repeating a finished
  // semester's timetable. Returns null for wording it doesn't know.
  function termWindow(term) {
    const m = /^(April|October) Semester (\d{4})$/.exec((term || '').trim());
    if (!m) return null;
    const y = Number(m[2]);
    return m[1] === 'April' ? { from: new Date(y, 3, 1), to: new Date(y, 8, 1) } : { from: new Date(y, 9, 1), to: new Date(y + 1, 2, 1) };
  }

  const sectionById = Object.fromEntries(SECTIONS.map((s) => [s.id, s]));

  function searchIndex() {
    const out = [{ label: 'Overview', hint: 'Home', href: homeHref(), keys: 'home overview dashboard' }];
    for (const p of PAGES) {
      const s = sectionById[p.section];
      out.push({ label: p.label, hint: s.label, href: pageHref(p), external: !!p.url, keys: [p.label, p.npal, p.keys, s.label].join(' ').toLowerCase() });
    }
    return out;
  }

  // Every word must match; matches in the visible label rank first.
  function search(query, index) {
    const q = query.toLowerCase().trim();
    const list = index || searchIndex();
    if (!q) {
      const top = SHORTCUTS.map((s) => byId[s.page].label);
      return list.filter((r) => r.hint === 'Home' || top.includes(r.label))
        .concat(['fees', 'absences', 'cca'].map((id) => list.find((r) => r.label === byId[id].label)));
    }
    // Words match from their start ("gpa" must not find "Singpass").
    const has = (text, w) => (' ' + text.replace(/[^a-z0-9]+/g, ' ')).includes(' ' + w);
    const words = q.replace(/[^a-z0-9]+/g, ' ').trim().split(' ');
    return list
      .map((r, i) => {
        if (!words.every((w) => has(r.keys, w))) return null;
        const label = r.label.toLowerCase();
        const score = label.startsWith(q) ? 0 : words.every((w) => has(label, w)) ? 1 : words.some((w) => has(label, w)) ? 2 : 3;
        return { r, score, i };
      })
      .filter(Boolean)
      .sort((a, b) => a.score - b.score || a.i - b.i)
      .map((x) => x.r);
  }

  NPL.routes = { ORIGIN, PAGES, SECTIONS, SHORTCUTS, byId, sectionPages, windowName, componentPath, pageHref, homeHref, sectionHref, logoutHref, detectPage, termFor, termWindow, searchIndex, search };
})();
