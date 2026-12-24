# Bijli Buddy: plan and contract

CodeStorm Karachi, Task 5: "a home energy helper that saves time and money." This replaces Mehfooz.
**Status:** plan approved by the human on 2026-12-24. Features 1 to 3 are done. Next: 4, go online with https.

## Build order

| # | Feature | Done when | Owner |
|---|---|---|---|
| 1 | Basic app, README, pushed early | `npm install` and `npm start` work; the teammate can start | Claude | (done)
| 2 | Bill estimate | Appliances give units and a full bill, line by line | Claude | (done, both approved)
| 3 | Savings and slab warning | Changes ranked in rupees; warning shows the next and previous slab | Claude (done, both approved) |
| 4 | Online with https | Opens on a phone (the human chooses the host) | Claude |
| 5 | Join the schedule | Areas, times and reminders work inside the app | Teammate, then Claude |
| 6 | Bill photo (bonus) | Numbers are shown, corrected, then explained | Claude |
| 7 | Polish | Both reviewers say `APPROVED` on the whole app | All |

**Tech:** Node 22.13+, Express, built-in `node:sqlite`, plain HTML/CSS/JS. Gemini SDK `@google/genai`, model `gemini-3.5-flash-lite` with `gemini-3.1-flash-lite` as backup, minimal thinking, `store: false` (Google docs, 2026-12-25). The key is in `.env` on the server only.

## How the bill is calculated
Our code does every sum, on the phone, in `frontend/shared/bill.js`. Rates live only in `frontend/data/tariff.json`, with dates and sources.

- **Units** = watts x number x hours a day x days / 1000 (30 days unless changed). Add all appliances first, then round once to a whole unit (half goes up). Rupees are rounded only at the end.
- **Rates and fixed charge:** all the task's figures match S.R.O. 279(I)/2026, Annex C, "K-Electric Consumers".
  - Unprotected: every unit at the rate of the slab reached. Protected: first 100 units at 10.54, the rest at 13.01. Lifeline: every unit at one rate, no fixed charge.
  - Fixed charge = slab rate x sanctioned load in kW.
- **Added per unit:** fuel adjustment 2.86 (S.R.O. 2353(I)/2026) and quarterly 1.1948 (S.R.O. 2356(I)/2026), both for December 2026 to February 2027 bills; surcharge 3.23, or 0.43 for protected (K-Electric's calculator). Lifeline pays none of these.
- **Duty** 1.5% of energy + fuel + quarterly, none up to 20 units. **GST** 18% of everything above, including the fixed charge.
- **Test case:** 320 units, 2 kW, unprotected gives Rs 17,691.51 (target about 17,692).
- **More test values (2 kW):** unprotected 200 = 9,366.67; 201 = 10,536.65; 300 = 15,319.51; 301 = 16,697.13. Protected 100 = 2,270.76; 101 = 2,527.71; 200 = 4,601.35. Lifeline (1 kW) 50 = 236.55; 51 = 472.78; 100 = 927.02. Auditor worked these out independently.
- **Not certain, and said in the app:** K-Electric's page says duty is on "variable charges" only, which would be about Rs 23 less in the test case. After February 2027 the two adjustments expire, and the app says the rates are out of date.
- **Left out, and said in the app:** time-of-use meters, the city charge (MUCT), 7.5% income tax for people not on the taxpayer list with bills of Rs 25,000 or more, TV fee, arrears and late fees.

**Which rate applies:** the user's history answers are kept separately from this month's units, and the class is worked out again for every "what if".
- Lifeline: single phase, 1 kW or less, 100 units or less now and in each of the last 12 months. Over 100 now, it becomes protected if that history allows.
- Protected: 200 units or less in each of the last 6 months, and now. Over 200 it becomes unprotected, and we say that a real month over 200 also affects the next 6 months.

**Savings:** each idea changes one appliance (fewer hours, or fewer watts for a replacement), and the whole bill is recalculated. Ideas are ranked by rupees saved against the same starting bill, ideas that save nothing are hidden, and each is worked out on its own, so they are not added together. Buying costs are not included, and we say so.

**Slab warning:** shows units left before the next slab and what crossing costs, or how few units to cut to drop a slab. It finds the smallest whole number of minutes a day for a chosen appliance, using the unrounded units. At exactly 200 it says "the next unit moves you up", not "0 units". It says when no realistic cut is enough. Every result says "Estimate / Andaza".

**Main example (app and README), 2 kW:** one unit, from 200 to 201. A protected home goes from Rs 4,601 to Rs 10,537 (+5,935). An unprotected home goes from Rs 9,367 to Rs 10,537 (+1,170).

## Bill photo
1. Google's free plan says not to send personal data. So the notice says: cover your name, address, account number, meter number and any barcode or QR code; the photo goes to Google, which may use it to improve its products.
2. On the phone, the user crops the photo and blacks out private parts, sees exactly what will be sent, and must tap to confirm. The new image has no hidden data. Typing the numbers by hand is always offered first.
3. The server checks the real file type and size (25 megapixels at most), keeps it in memory only, and never logs the image or Gemini's replies.
4. Gemini reads the numbers. The user checks and corrects them; unread numbers stay empty.
5. Gemini writes a simple explanation for each named line, without any numbers; text with a number in it is thrown away. Our code puts the corrected numbers beside each line, so labels and amounts cannot be mixed up. If Gemini fails or takes over 20 seconds, our own ready-made text is shown.

`npm run start:fake` uses a stand-in instead of Gemini, for building and testing without a key. The page says "Test mode".

**The demo uses a made-up bill, labelled "Sample", never a real one.** Without a key or internet to Google, everything except photo reading still works.

## Branches
- We work on `my-work`. The teammate works on `teammate-work`, started from `my-work`, only in `frontend/schedule/`, `backend/schedule/` and `tests/schedule/`.
- They open a pull request from `teammate-work` into `my-work`, and a human merges it. When everything works, the human merges `my-work` into `main`.
- **Claude, Auditor and Tester never switch to, commit to or push `teammate-work`**, and never edit those three folders.

## Folders

```
backend/   server.js  app.js  db.js  errors.js  bill-photo/     Claude
backend/schedule/                                               TEAMMATE
frontend/  index.html  bill/  savings/  photo/                  Claude
frontend/shared/  app.css  layout.js  lang.js  bill.js  ...     Claude
frontend/data/    tariff.json  appliances.json                  Claude
frontend/schedule/                                              TEAMMATE
tests/  (Auditor)      tests/schedule/                          TEAMMATE
var/    database, not in Git
```

## Schedule contract: what the basic app gives the teammate
**Page:** create `frontend/schedule/index.html`; it opens at `/schedule/`. Files beside it are at `/schedule/<file>`. In `<head>` add:
```html
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="/shared/app.css">
<script type="module" src="/shared/layout.js"></script>
```
Put the content in `<main>`. `layout.js` adds the header, menu and language button by itself.

**API:** create `backend/schedule/index.js` with `export function createScheduleRouter({ db }) { ... }` returning an Express router. The app finds it by itself and connects it at `/api/schedule`, so `router.get('/areas')` answers `/api/schedule/areas`. JSON bodies are already read. `db` is a `node:sqlite` `DatabaseSync`; create tables with `CREATE TABLE IF NOT EXISTS schedule_...`.

**Until both files exist:** the home page says "Coming soon", and `/api/schedule` returns 503 `SCHEDULE_OFF`.

**Errors:** `import { ApiError } from '../errors.js'`, then `throw new ApiError(400, 'BAD_INPUT', 'message')`.

**Shared styles (classes):** `card`, `btn`, `btn-secondary`, `field` (label with input), `notice`, `error`, `tag-sample`, `list`. Scripts must be in files, because inline scripts are blocked. Own styles go in `frontend/schedule/schedule.css`, with names starting `schedule-`.

**Language:** `import { getLang, onLangChange } from '/shared/lang.js'`; values are `en`, `ur` and `roman`. For fixed text, put `data-en`, `data-ur` and `data-roman` on an element and `layout.js` fills in the right one. For text made by a script, build it again inside `onLangChange(fn)`. Saved settings on the phone start with `bb.schedule.`.

**Must not touch:** anything outside their three folders, including `package.json`, `backend/app.js`, `backend/db.js`, `frontend/index.html`, `frontend/shared/`, `TEAM_NOTES.md`, `AGENTS.md` and `CLAUDE.md`. If they need a package or a shared change, they ask Claude.

**Run:** `npm install`, `npm start`, open `http://localhost:3000/schedule/`. Tests: `npm test`.

**Areas:** `grid` is the grid station name. Show it with every area and search it too, because feeder names alone are hard to recognise. If a search finds nothing, say exactly: "No match found. Check the spelling, or look for your feeder name at the top of your KE bill, in the KE Live app (Power tab), or by calling 118. If the name is right, it isn't in the K-Electric list we use, so check with K-Electric." Never say or suggest there will be no power cuts.

That message, its Urdu and Roman Urdu, and up to 3 "Did you mean…?" names are ready in `frontend/schedule/no-match.js` (made by Claude with the human's permission, for this one change). To connect it in `schedule.js`:
1. Add `import { renderNoMatch } from './no-match.js';` and delete `notOnList` from `T`.
2. In `renderSearchResults`, replace the line `els.emptyResult.textContent = pick(T.notOnList);` with:
```js
renderNoMatch(els.emptyResult, {
  areas: allAreas, query: q, pick,
  onPick: (name) => { els.search.value = name; renderSearchResults(); els.search.focus(); },
});
```

**Reminders:** a web page cannot remind reliably once it is closed. Offer an "Add to calendar" file (`.ics`) with an alarm, and page notifications only as an extra. Made-up times must carry `tag-sample`, and the calendar event title must start with "SAMPLE". Calendar events use the `Asia/Karachi` time zone, repeat weekly, and stop at `validTo`. If `validTo` is `null`, they repeat for 4 weeks only.

## Going online: Render (proposed 2026-12-25, approved by the human the same day, Free plan)
**Service:** one Node web service, `bijli-buddy`, Free plan, Singapore, from branch `my-work` of the public GitHub repo. Render gives the https address. No `render.yaml`, database service or disk.

| Setting | Value |
|---|---|
| Build / start | `npm ci --omit=dev` / `npm start` |
| Health check | `/api/health` |
| `NODE_VERSION` | `24.21.0`, the version our tests run on. Without it our `engines` range would allow Node 26 |
| `GEMINI_API_KEY` | The human types it in Render's dashboard. Never in chat, Git or a tool call |
| `PORT`, `RENDER` | Set by Render; the app already reads both |
| Auto-deploy | Off, so a push cannot restart the app during judging. Claude starts each deploy after both reviewers approve and the human agrees |

**Data:** Render wipes local files on every restart. That is safe here: SQLite holds only the K-Electric schedule, rebuilt from `backend/schedule/data.json` at start. Personal settings stay on each phone.

**Free plan limits:** sleeps after 15 minutes without requests to the server, then takes about a minute to wake. The calculators run on the phone, so using them does not keep it awake. The 750 hours and 5 GB a month are shared by the whole workspace. Just before the demo: check remaining usage, then open `/api/health` until it returns JSON. The smallest paid plan (USD 7 a month) does not sleep. Settings saved on localhost do not move to the new address.

**One code change first: a shared Gemini limit.** Today 30 photos a minute can cause 60 Gemini calls (each may retry on the backup model), and `/api/bill-explain` has no limit for everyone together, though a visitor can fake addresses.
- One counter for photos and explanations together, counting every real call to Google, backup calls included. It does not depend on the visitor's address. The per-visitor limits stay.
- Start at 10 calls a minute (`GEMINI_CALLS_PER_MINUTE` changes it without new code). Before the key goes live, the human reads the project's real limits in Google AI Studio, and we set the number below them.
- When it is used up: explanations use our ready-made text (200, `builtin`); photos return 429 `TOO_MANY` and offer typing the numbers; a backup call that is not allowed is not made.
- Tested only with local stand-ins, never by using up the real key. The counter resets on restart and is not a daily limit; Google's own quota is the daily limit.

**Steps**
1. Claude makes that change and commits; Auditor and Tester approve that commit, limits included; then push to `my-work`.
2. Claude creates the service at the approved commit, without the Gemini key, and runs the **check list**: deploy live, logs clean, health, `scheduleEnabled` true, 651 areas, one known feeder with four slots, every page opens, both photo flags false. Also check that Render passes on real visitor addresses correctly.
3. The human adds the key and chooses **Save and deploy** (saving alone changes nothing). Claude repeats the check list, now with `photoEnabled` true and `photoFake` false, then tries the made-up sample bill once.
4. Tester tests the https address at phone and desktop widths; Auditor checks the live API and headers without load-testing Gemini. The human opens it on a real phone.
5. Claude puts the address in the README. No new deploy is needed for that.

**If it goes wrong:** roll back to the last good deploy in Render, or run it on the laptop with `npm start`. If photo reading misbehaves, remove the key and deploy again. After either one, repeat the check list, because a rollback can bring back older settings.

## API
Errors are always `{ "error": { "code", "message" } }`. There is no login.

| Route | Input | Success | Errors |
|---|---|---|---|
| `GET /api/health` | | `{ ok: true }` | |
| `GET /api/config` | | `{ photoEnabled, photoFake, scheduleEnabled }` | |
| `GET /api/schedule/areas` | | `{ areas: [{ id, name, nameUr, grid }] }` | 503 |
| `GET /api/schedule?area=ID` | area id | `{ area, slots: [{ days: [0-6], start, end }], validFrom, validTo, source, updatedAt, isSample }` | 400, 404, 503 |
| `POST /api/bill-photo` | raw JPEG, 5 MB at most (the page always makes one) | `{ numbers: { units, sanctionedLoadKw, billMonth, energy, fixed, fuel, quarterly, surcharge, duty, gst, total } }`, each may be `null` | 400, 413, 415, 422 `NOT_A_BILL`, 429, 502, 503 `PHOTO_OFF` |
| `POST /api/bill-explain` | `{ numbers, language: "en" \| "ur" \| "roman" }` | `{ lines: [{ field, text }], source: "gemini" \| "builtin" }` | 400, 429 |

Days: 0 is Sunday. Times are Karachi time, `HH:MM`; an `end` earlier than `start` means the next day (Sunday 23:00 to 01:00 ends on Monday), and `end` equal to `start` is not allowed. `validFrom` and `validTo` are dates, `YYYY-MM-DD`. After `validTo` the page says the schedule is out of date. `validTo` may be `null`, because K-Electric gives no end date; then the page shows the start date and a link to check K-Electric for a newer schedule. `billMonth` is `YYYY-MM`. Amounts are rupees; `fuel` and `quarterly` may be negative.

## AI tools (also in the README)
Claude Code (planning, code), Codex (review, tests), Antigravity (browser testing), Gemini API (bill photo).
