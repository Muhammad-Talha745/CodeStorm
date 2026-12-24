# Bijli Buddy

A home energy helper for K-Electric homes in Karachi. CodeStorm Karachi, Task 5: "saves time and money."

## Why: one unit can cost Rs 5,935

A home with a 2 kW connection uses 201 units in a month instead of 200:

| Home | 200 units | 201 units | One extra unit costs |
|---|---|---|---|
| Protected (200 units or less in each of the last 6 months) | Rs 4,601 | Rs 10,537 | **Rs 5,935** |
| Unprotected | Rs 9,367 | Rs 10,537 | **Rs 1,170** |

These are estimates for December 2026 to February 2027 bills. Time-of-use meters are not covered.

## Run it

Needs Node.js 22.13 or newer.

```
npm install
npm start
```

Open http://localhost:3000. Run the tests with `npm test`.

**Bill photo:** copy `.env.example` to `.env` and add a Gemini API key. Without a key, people can still type the numbers. To try the photo steps without a key, run `npm run start:fake`: nothing goes to Google, and the answer is always our made-up sample bill.

## Status

- [x] Basic app
- [x] Bill estimate from home appliances
- [x] Savings list and slab warning
- [ ] Load-shedding schedule with reminders
- [x] Bill photo explained by Gemini (optional; the app works without it). Tested with a fake reply so far, not yet with the real Gemini

The plan and API contract are in [TEAM_NOTES.md](TEAM_NOTES.md).

## Where the rates come from

- Rates and fixed charges: S.R.O. 279(I)/2026, Annex C, on [ke.com.pk](https://ke.com.pk/tariff-structure/)
- Fuel adjustment: S.R.O. 2353(I)/2026. Quarterly adjustment: S.R.O. 2356(I)/2026
- Surcharge, duty and GST: K-Electric's tariff page and calculator

## AI tools used

| Tool | Used for |
|---|---|
| Claude Code (Anthropic) | Planning and writing code |
| Codex (OpenAI) | Code review and tests |
| Antigravity (Google) | Testing the app in a browser |
| Gemini API (Google), model `gemini-helium` | In the app: reading a bill photo and explaining its lines. All sums are done by our own code |
