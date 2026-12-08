# مساعد الحفظ · Hifz Helper

An offline-first, Arabic-first web app (installable PWA) that plans Quran memorisation and schedules revision with
spaced repetition. Your data stays on your phone: there is no server, no account and no network call.

> It is an organising tool only. It does **not** contain Quran text (memorise from the mushaf) and it does not replace a
> teacher who corrects recitation.

![Today screen](docs/screenshot-today.png)

## What it does
- **Plan:** choose a range of surahs (for example 78–114, juz' amma, starting from An-Nas) and a unit size (default 5 ayat).
  Surahs are split into units that never cross a surah boundary.
- **Today:** new units to memorise (default 1 a day) and the units due for revision. After reciting from memory you rate
  yourself: forgot / hard / good / excellent.
- **Spaced repetition:** a modified SM-2 schedule (`src/sm2.js`): 1 day, 3 days, then interval × ease. Because memorised Quran
  needs closer revision than ordinary flashcards, intervals are capped at 30 days.
- **Overload guard:** if more than 10 units are waiting for revision, new memorisation is paused for the day so old material
  is not lost (`buildSession` in `src/plan.js`).
- **Progress:** percentage of ayat in the plan, streak of consecutive active days, a bar chart of the last 7 days (new + reviews, `weekActivity` in `src/plan.js`), overdue and weak units.
- **Extend the plan:** Settings → add more surahs after finishing; surahs already in the plan are skipped and progress is kept (`addSurahs`).
- **Undo:** a mis-tap on "memorised" or on a review rating can be reverted with one button on the Today screen (last action only; `undoLast` in `src/plan.js` restores the old card and the daily counter).
- **Backup:** export/import the state as JSON from Settings.
- **Demo data:** one tap fills a sample plan so you can see the app working.

## Run it
No build step; the app itself has no dependencies (Playwright is a dev dependency used only by the browser test).
```bash
npm start            # serves the folder at http://localhost:8080 (needs python3)
npm test             # 46 tests with the built-in Node test runner (Node 20+)
npm ci && npx playwright install chromium && npm run e2e   # browser smoke test at 390px (needs Chromium)
```
Any static file server works; the app is plain ES modules.

## Install on your phone
Open the hosted/served page in the browser, then Android: menu → *Add to Home screen*; iPhone: Share → *Add to Home Screen*.
The service worker caches the app shell so it opens offline. (A public hosting URL is not set up yet.)

## Architecture
```
index.html, css/style.css, manifest.webmanifest, sw.js   PWA shell (RTL, 44px+ touch targets, offline cache)
src/surahs.js   114 surahs with ayah counts (test: 6236 total)
src/dates.js    timezone-safe YYYY-MM-DD arithmetic
src/sm2.js      scheduling function (pure, does not mutate its input)
src/plan.js     splitting into units, adding surahs, daily session, streak, progress (pure functions)
src/store.js    localStorage persistence with safe failure + JSON export/import
src/reminder.js daily reminder rules (pure: due time, once a day, text)
src/demo.js     sample state
src/app.js      DOM UI; text is inserted as DOM text nodes, never as raw HTML
tests/          surah data, SM-2, reminder rules, planning rules, storage, dates, PWA manifest/icons/cache list, XSS guard
```
State shape (version 1): `{ settings, queue[], cards{id→SM-2 card}, log{date→{new,reviews}} }`.

## Known limits
- Daily reminder (Settings tab): a notification once a day after the chosen time if work is left, plus an icon badge with the count where the device supports it. A web app cannot reliably notify while fully closed, so the reminder fires while the app is open or in the background. Needs the notification permission.
- The ayah counts follow the common Madinah mushaf numbering; check against your own mushaf if it differs.
- Single plan per device; no sync between devices (use export/import).
- Tested with the Node test runner and one manual headless-Chromium run at 390 px width; plus a Playwright smoke test (`e2e/smoke.mjs`: load demo, rate a review, progress screen with the 7-day chart, reload keeps state, no horizontal scroll, no console errors) that runs in CI. It is a smoke test, not full coverage.
