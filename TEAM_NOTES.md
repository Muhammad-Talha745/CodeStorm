# Mehfooz: plan and contract

CodeStorm Karachi, Task 3: "a safety app that gets help moving in one tap."
**Status:** Auditor approved this plan (0 blockers, 0 majors). Waiting for the human's approval. Nothing is built yet.

## Plan

| # | Feature | Done when | Owner | Status |
|---|---|---|---|---|
| 1 | Basic app: server, home page, emergency bar, shared location code, README | Runs with `npm install` and `npm start`; the teammate can plug in Spots | Claude | todo |
| 2 | SOS and trusted contacts | One tap opens a ready message; SMS works when WhatsApp, location or internet fails | Claude | todo |
| 3 | Nearest help | Closest hospitals and police stations from the saved file, with call and directions | Claude | todo |
| 4 | Works offline | After one visit, SOS, contacts and the nearest list open with no internet | Claude | todo |
| 5 | Unsafe spots | Mark a manhole or broken light with a photo and location | Teammate | todo |
| 6 | Voice note (bonus) | Speech becomes an editable message; the app works fully without it | Claude | todo |
| 7 | Join everything, demo polish | Both reviewers say `APPROVED` on the whole app | All | todo |

Each feature is committed on `my-work` and reviewed. The human approves every push. Feature 1 is pushed first.

### How each part behaves
- **SOS:** location is prepared when the page opens (if already allowed). On tap, the SOS screen shows at once with an editable message and working buttons.
  - Recent location ready: WhatsApp opens on that same tap, to the main contact.
  - Not ready: our own 4-second limit runs, because the browser's limit does not count the permission question. If location arrives in time we add it and try to open WhatsApp. After that nothing opens by itself: the user taps a button. We never auto-open if the user has started typing or tapped something.
  - The buttons always stay: WhatsApp for each contact, SMS for each contact, and "Copy message". No group SMS: it can lose the text on iPhone and shows contacts each other's numbers.
  - Numbers are saved in international form (03001234567 becomes +923001234567).
  - We say when a contact is added that opening WhatsApp passes it the number and message, with location, before Send is pressed.
- **No location:** the message still opens, says the location is not available, and has a box to type a landmark. An old or rough location is labelled with its age and accuracy.
- **No contacts yet:** SOS shows the emergency bar and a short "add a contact" form.
- **Always shown on SOS:** "You must press Send. / Send ka button aap ko khud dabana hai." We never show "sent" or "help is coming".
- **Nearest help:** distance is a straight line, and says so. Without location, the user picks a Karachi area from a list saved in the project, and distances say "from the centre of (area)". Each place has call, directions (Google Maps link) and coordinates to copy when offline. If a place has no number, it offers 1122 (hospital) or 15 (police), labelled as the emergency number and not the place's own.
- **Offline:** all Claude's pages, their files and `places.json` are saved on the first visit, and only then do we show "Ready offline". Map pictures are not saved, which OpenStreetMap's rules require.
- **Voice:** record up to 60 seconds. The app picks an audio format the phone supports, and turns the microphone off when finished or when leaving the page. The user sees "What we heard" next to the short message, edits it, and must tap "I checked this, use it" or "Use my own words". Nothing goes to SOS by itself. If Gemini fails or is slow (15 seconds), they type instead, and typed text is never lost.
- **Test mode:** with `APP_TEST_MODE=1`, every call, SMS and WhatsApp button shows its link in a box instead of opening it, under a "TEST MODE" banner. The server writes the mode into each HTML page, so it also holds offline. Testing runs on port 3001, the normal app on port 3000, so saved pages never mix. Real app opening needs a short check by a human on a phone, to a teammate's number.

### Tech
- Node 22.13 or newer, Express, built-in `node:sqlite` (nothing to compile), plain HTML/CSS/JS, Leaflet stored in the project.
- Gemini: SDK `@google/genai`, model `gemini-helium` (stable, has a free tier, accepts audio), `client.interactions.create` with a JSON schema and `store: false`. Checked in Google's docs on 2026-12-24.
- Map data: OpenStreetMap, ODbL, credit "© OpenStreetMap contributors" on every page that uses it. A trial download found 890 hospitals and 145 police stations, but only about 43 with a phone field.

### Privacy
Contacts, the SOS message and the user's position are never sent to our server. They leave the phone when the user opens WhatsApp or SMS (WhatsApp gets the draft before Send is pressed) or opens a map or directions link. Unsafe spots are different: the pin, note and photo go to our server and are public. Voice audio goes to Google only after a clear notice. On the free tier Google may use it to improve its products, and the notice says so. The server does not save audio.

### Risks
- **Phones need HTTPS** for location and microphone. `localhost` works on the laptop, but a phone demo needs a hosted or tunnel address.
- **Data quality:** some OpenStreetMap "hospitals" are small clinics. We show the "emergency" label only where the data has it, and tell people to call first.
- **Emergency numbers:** Chhipa's own site lists 1020. Karachi Police lists 15, 115 and 1122. We have not tested that they answer, and Edhi 115 had a reported outage in 2020.
- **Map pictures need internet.** The lists and SOS do not.

## Folder contract

```
backend/
  server.js        starts the app                         Claude
  app.js           createApp(), mounts everything         Claude
  db.js            opens SQLite                           Claude
  voice/           Gemini                                 Claude
  spots/           index.js and anything it needs         TEAMMATE ONLY
frontend/
  index.html       home and SOS                           Claude
  contacts/  nearest/  voice/                             Claude
  shared/          app.css, emergency-bar.js, location.js Claude
  vendor/leaflet/                                         Claude
  data/places.json                                        Claude
  spots/           index.html, spots.js, spots.css        TEAMMATE ONLY
scripts/fetch-places.js    refreshes places.json          Claude
tests/                     Auditor; Spots tests in tests/spots/
var/                       database and photos, not in Git
```

The teammate works on a branch named `spots`, made from `my-work`, and opens a pull request into `my-work`, which a human merges. This is the one exception to "work only on `my-work`"; it does not apply to the agents. Ask Claude before changing any file outside the two Spots folders and `tests/spots/`.

### What the basic app gives Spots
- **Server:** `backend/spots/index.js` exports `createSpotsRouter({ db, uploadsDir })` (ES module) and returns an Express router. The app mounts it at `/api/spots`.
- **Before Spots exists:** `spotsEnabled` is true only when both `backend/spots/index.js` and `frontend/spots/index.html` exist. Until then home shows "Coming soon" with no link, and `/api/spots` returns 503 `SPOTS_OFF`.
- **Database:** `db` is a `node:sqlite` `DatabaseSync`. Spots creates its own table with `CREATE TABLE IF NOT EXISTS spots`.
- **Installed already:** `multer` for uploads and `sharp` for photos. `uploadsDir` is `var/uploads/spots`.
- **Page:** `/spots/`. Load `/shared/app.css`, `/vendor/leaflet/leaflet.css`, `/vendor/leaflet/leaflet.js` (gives `window.L`) and `<script type="module" src="/shared/emergency-bar.js"></script>`, which adds the emergency bar by itself.
- **Location:** `import { getLocation } from '/shared/location.js'`, then `await getLocation({ timeoutMs })` gives `{ lat, lng, accuracyM, timestamp }` (timestamp in milliseconds) or throws an error with `code` `DENIED`, `UNAVAILABLE`, `TIMEOUT` or `UNSUPPORTED`.

## API contract

Every error looks like `{ "error": { "code": "BAD_INPUT", "message": "..." } }`. Times are ISO 8601 in UTC. There is no login, so writing routes have rate limits.

| Route | Input | Success | Errors |
|---|---|---|---|
| `GET /api/health` | none | 200 `{ ok: true }` | |
| `GET /api/config` | none | 200 `{ voiceEnabled, spotsEnabled, testMode }` | |
| `POST /api/voice-message` | raw audio body, `Content-Type` `audio/webm`, `audio/mp4`, `audio/ogg` or `audio/wav`, 5 MB at most | 200 `{ transcript, message, language }`; language is `ur`, `roman-ur`, `en` or `mixed` | 400 `BAD_INPUT`, 413 `TOO_LARGE`, 415 `BAD_TYPE`, 422 `NO_SPEECH`, 429 `RATE_LIMITED`, 502 `AI_FAILED`, 503 `VOICE_OFF` |
| `GET /api/spots` | none | 200 `{ spots: [Spot] }`, newest first, 500 at most | 503 `SPOTS_OFF` |
| `POST /api/spots` | multipart: `type`, `lat`, `lng`, `note` (optional, 300 characters), `photo` (JPEG, PNG or WebP, 5 MB at most) | 201 `{ spot: Spot }` | 400, 413, 415, 429, 503 |
| `GET /api/spots/:id/photo` | none | 200 image | 404 `NOT_FOUND` |

`Spot` = `{ id, type: "manhole" | "light", lat, lng, note, photoUrl, isSample, createdAt }`. `isSample` is set by the server only, and the page must label it "Sample".

**For Spots:**
- Shrink the photo in the browser, and always re-save it on the server with `sharp` (limit 25 megapixels, longest side 1600 px, no metadata). Someone can skip the browser step, and originals can hide the owner's location. Never store or serve the original.
- Choose the file name on the server. Show notes as text, never as HTML. Keep `lat` 24.5 to 25.7 and `lng` 66.4 to 67.7.
- Before sending, tell the user that the photo and pin are public, and to avoid faces and number plates.

**Gemini rule:** the message may only contain what was said. If it has a number that is not in the transcript, the server returns the transcript as the message. That check cannot catch every added fact, so the user's own check above is required. `Content-Type` may include codec details, such as `audio/webm;codecs=opus`.

**`places.json`:** `{ source, licence, fetchedAt, areas: [{ name, nameUr, lat, lng }], places: [{ id, kind: "hospital" | "police", name, nameUr, lat, lng, phone, emergency }] }`. `phone` is `null` unless OpenStreetMap has a valid one. There is no server route: the phone does the sorting, so it works offline.

## AI tools used (will also be in the README)
Claude Code (planning, code), Codex (code review, tests), Antigravity (testing in the browser), Gemini API (voice note feature).
