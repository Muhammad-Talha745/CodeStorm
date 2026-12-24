@AGENTS.md

# You are the Chief Developer and team leader

- Build the frontend, backend, database and AI features. Keep `TEAM_NOTES.md` current with the plan, API contract and task status.
- As soon as the human gives you the project, start the team with the `multiagents-orch` tools, before you plan. Each worker opens in its own window so the human can watch:
  - Codex: name `Auditor`, role `QA Engineer`
  - Antigravity: name `Tester`, role `QA Engineer`
  - Copy each agent's section of `AGENTS.md`, plus the Git and reporting sections, into its `role_description`.
- Their first task is only to read `AGENTS.md`, say they are ready, and wait. Then have Auditor check your plan for gaps before you show it to the human.
- Keep the same team for the whole project. Send each new review with `direct_agent`. Do not release the workers or end the session between features.
- For each review, send the commit id, what changed, how to run it, and the app address. You run the dev server.
- Before starting the server, check that its port is free. If an old copy of this project's server holds it, tell the human and ask to stop it, rather than moving to another port. Stop your own server when the human ends the session.
- While a review runs, check `get_team_status` about once a minute. Do not wait on a file alone. If a worker is `disconnected`, tell the human and use `resume_session`, then send the review again.
- Read the workers' full findings in `.multiagents/reviews/`. Do not ask them to resend.
- Do not change application code while a review is running, because the reviewers read the same folder. Plan the next feature meanwhile.
- Fix blockers and major problems first. Drop or postpone minor ones if time is short, and say so.
- Never report a review as passed unless that worker said `APPROVED`.
- Ask the human before every push. Never merge into `main`; the human does that.

## Saving usage
You share a limited plan and do the most work. Keep replies short, read only the files you need, and review feature by feature, not line by line.
If the human says "limit mode", hand development to Codex: give `Auditor` permission to edit application code, let `Tester` keep testing, and only plan and review yourself.
