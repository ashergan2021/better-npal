# Better NPal (unofficial)

An extension for Chrome and Microsoft Edge that redesigns Ngee Ann Polytechnic's NPal student portal in place. Not made, endorsed or supported by NP.

**Website and privacy policy:** [npal.ashergan.com](https://npal.ashergan.com) · **Download:** [latest release](https://github.com/ashergan2021/better-npal/releases/latest)

![The Overview, with made-up data](store/images/1-overview.png)

- **One Overview:** GPA and how it has moved, diploma progress, next class, the week's timetable, tests and exams, absences, and fees.
- **New pages:** weekly and class schedules, results, absences, fees, tests, exams and MC requests are redrawn. Every other NPal page keeps its content in a new layout.
- **Shorter MC form:** one screen, with your missed classes beside it. It fills in NPal's own form and shrinks photos to fit NPal's 2 MB limit.
- **Search:** ⌘K / Ctrl+K jumps to any NPal page.
- **Add to calendar:** saves the timetable and test and exam dates as an `.ics` file for Google, Apple or Outlook Calendar.
- **Exam countdown:** once NP publishes the dates, the Overview counts down to the next paper.
- **Attendance %:** an estimate per module from the timetable and absences, flagged at 70% or lower (the user's chosen line; NP publishes no figure).
- **Sign-in page:** NPal's sign-in page in the chosen theme. NP's form, button, links and terms are kept; only the look and order change.
- **Keyboard:** vim-style movement, `1`–`9` for sections, `:` for commands, `?` for the full list.
- **19 themes and 6 fonts,** including dark, vaporwave, girlypop and Comic.
- **You stay in control:** the only thing it can submit is an MC or leave request, to NPal, when you press Submit. Nothing goes to any other site.

## Install

1. Download `better-npal.zip` from the [latest release](https://github.com/ashergan2021/better-npal/releases/latest) and unzip it into a folder you'll keep. Or build it yourself: `npm install` and `npm run pack` make `dist/better-npal`.
2. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and choose the unzipped folder (or `dist/better-npal`).
4. Sign in to [NPal](https://npalstudent.np.edu.sg/) and click **Fill in my Overview**.

Keep the folder where it is: the browser loads the extension from there. `npm run pack` also makes `dist/better-npal-<version>.zip` to share.

To update a copy that is already loaded, click the reload arrow on Better NPal in `chrome://extensions`, then refresh NPal.

**Show NPal's version** on a redrawn page shows NP's own content. **Classic view** in the sidebar turns the whole redesign off.

## Privacy

- The only permission is `storage`, and it runs only on `npalstudent.np.edu.sg`: NPal's pages (`/psc/`) and its sign-in page (`/psp/student/`). On the sign-in page, `src/signin.js` only moves NP's links and notes; it never reads, fills or sends the form, and that page has no ID or password box anyway (NP's Sign In hands over to its own sign-in service).
- **Fill in** and **Refresh** open eight of your own view-only NPal pages, one at a time. The MC form and the week buttons use NPal's own buttons. That is the only network traffic it creates.
- It saves results, timetable, absences, test dates, and the fees, payments and financial support on the account page, in this browser. The toolbar button lists them and can clear them.
- It keeps no copy of an MC request: not the answers, not the file.
- **Add to calendar** builds the `.ics` file in the browser (`src/calendar.js`) and saves it to the downloads folder. Nothing is uploaded.
- Lecturers' names are shown on the schedule pages, but never saved.
- It never reads your name, NRIC, student number or photo.

`test/safety.test.mjs` guards these rules: which NPal buttons can be pressed, that Submit needs a real click, and no other sites.

## How the MC form submits

1. Nothing is typed into NPal's form until you press **Submit to NP**, except the reason, because NPal's fields depend on it.
2. It fills in NPal's form, uploads the file, then checks that NPal kept every answer.
3. If anything differs, it stops before NPal's Submit and shows you NPal's form with the reason.
4. It says "Sent" only once NPal lists the request or stamps its time. Otherwise it asks you to check your requests before sending again.

## Limits

- **Attendance % is an estimate.** Hours absent out of the class hours on the usual timetable since classes started. The start date is NPal's first class date, else the third Monday of April or October; the student can change it on the absences page. Holidays and breaks aren't known, so the real figure may be a little lower. Every absence counts, MC or not.
- **Diploma progress is a guide.** It assumes a three-year, six-semester diploma, because NPal has no page with the official figure.
- **Only the current week is exact.** Other weeks repeat the semester timetable, so holidays, term breaks and one-off changes are missing.
- **The MC form has not sent a real request yet.** It was built from NPal's live form and tested on a stand-in. Check that your first request appears in NPal's list.
- **Test and exam dates are unproven.** NP had not published either timetable when this was built, so that reader, and the countdown and calendar dates built on it, have only been tested on a guessed layout.
- **NP can change NPal.** If a page can't be read, the Overview names it and keeps what was saved before.

## Development

Plain JavaScript, no build step. Load the project folder itself as an unpacked extension while working on it.

| Command | What it does |
| --- | --- |
| `npm test` | Unit tests for page readers, timetable, routes, keys and themes |
| `npm run test:browser` | Runs the extension in Chromium on made-up NPal pages; screenshots go to `test/browser/shots` |
| `npm run pack` | Checks, unit tests, then builds `dist/` |
| `npm run store` | Remakes the Chrome Web Store pictures in `store/images` from made-up pages |
| `npm run site:shots` | Remakes the website's pictures in `store/site/img` from made-up pages |
| `npm run site:dev` | Runs the website and its live demo at http://localhost:8788 |
| `npm run site:deploy` | Puts the website live at https://npal.ashergan.com |

Page readers are in `src/parsers.js`, the redrawn pages in `src/views.js`, the MC form in `src/mc.js`, and NPal's pages and links in `src/routes.js`. `src/npal.js` decides which of NPal's buttons can be pressed, and `src/press.js` presses them from inside NPal's page, because Chrome won't follow NPal's `javascript:` links for an extension's own scripts. Styling is in `src/theme.css` (shell and Overview) and `src/pages.css` (every other page). Test pages in `test/fixtures` use invented data only. Never commit a saved NPal page.

## Website

https://npal.ashergan.com is `store/site/index.html`, plus the privacy policy and a live demo. The demo is the extension's real content scripts on the made-up pages from `test/fixtures`: `store/demo/worker.mjs` serves those pages under `/psc/` and adds the scripts listed in `manifest.json`, and `store/demo/demo.js` stands in for `chrome.storage`, fixes the clock at the test day and blocks anything that would send. `npm run site:build` copies the extension into `store/site/ext` for it (not committed). The demo asks NP's site for nothing. The whole site is kept out of search results by `store/site/_headers`.

## Chrome Web Store and Edge Add-ons

`store/submit.html` has every answer the Chrome Web Store's form asks for, with copy buttons, and `store/edge.html` the same for Microsoft Edge Add-ons (same zip; `store/images/edge-logo-300.png` is its store logo). The privacy policy is `store/site/privacy/index.html`, live at https://npal.ashergan.com/privacy; if what the extension saves or sends changes, update it, `faq/faq.html` and both stores' privacy answers together. For an update, raise the version in `manifest.json` and `package.json`, run `npm run pack`, and upload the new zip to both stores.
