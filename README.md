# Bijli Buddy

A home energy helper for K-Electric homes in Karachi. CodeStorm Karachi, Task 5: "saves time and money."

## Try it

**Live link:** https://msie-pleasant-jungle-wine.trycloudflare.com

The app runs on our own laptop behind a temporary Cloudflare address, so the link works only while that laptop is on. If it does not open, follow "Run it" below.

On the Bill page, tap "Try a sample home": it shows 201 units and about Rs 10,537.

## Why: one unit can cost Rs 5,935

A home with a 2 kW connection uses 201 units in a month instead of 200:

| Home | 200 units | 201 units | One extra unit costs |
|---|---|---|---|
| Protected (200 units or less in each of the last 6 months) | Rs 4,601 | Rs 10,537 | **Rs 5,935** |
| Unprotected | Rs 9,367 | Rs 10,537 | **Rs 1,170** |

These are estimates for December 2026 to February 2027 bills. Time-of-use meters are not covered.

## Run it

1. Install [Node.js](https://nodejs.org) 22.13 or newer, up to version 26.
2. Download the project and start it:

```
git clone https://github.com/Muhammad-Talha745/CodeStorm.git
cd CodeStorm
npm install
npm start
```

3. Open http://localhost:3000. Stop the app with Ctrl+C.

No account, key or database setup is needed. Run the tests with `npm test`.

**Bill photo:** copy `.env.example` to `.env` and add a Gemini API key. Without a key, people can still type the numbers. To try the photo steps without a key, run `npm run start:fake`: nothing goes to Google, and the answer is always our made-up sample bill.

## Status

- [x] Basic app
- [x] Bill estimate from home appliances
- [x] Savings list and slab warning
- [x] Load-shedding schedule with reminders (651 K-Electric feeders)
- [x] Bill photo explained by Gemini (optional; the app works without it)

The plan and API contract are in [TEAM_NOTES.md](TEAM_NOTES.md).

## Where the rates come from

- Rates and fixed charges: S.R.O. 279(I)/2026, Annex C, on [ke.com.pk](https://ke.com.pk/tariff-structure/)
- Fuel adjustment: S.R.O. 2353(I)/2026. Quarterly adjustment: S.R.O. 2356(I)/2026
- Surcharge, duty and GST: K-Electric's tariff page and calculator

## AI tools used

| Tool | Used for |
|---|---|
| Claude Code (Anthropic) | Planning and writing code |
| Codex (OpenAI) | Code review and tests. Our teammate also used it for the load-shedding schedule |
| Antigravity (Google) | Testing the app in a browser. Our teammate also used it for the load-shedding schedule |
| Gemini API (Google), model `gemini-3.5-flash-lite`, with `gemini-3.1-flash-lite` as backup | In the app: reading a bill photo and explaining its lines. All sums are done by our own code |
