# CommonGround

CommonGround helps candidates find Indian startup founders whose work overlaps with their own, inspect the public sources behind every factor, and draft a concise, grounded introduction without API keys or third-party AI costs.

- **Live application:** [https://commonground-seven-puce.vercel.app/](https://commonground-seven-puce.vercel.app/)
- **Source repository:** [https://github.com/abbasahamed/CommonGround](https://github.com/abbasahamed/CommonGround)
- **Methodology Google Doc:** [Methodology Doc](https://docs.google.com/document/d/1L_Riu5r7Jhypy9l0V--nE6PHsCODKiKndxzxO9XybDA/edit) *(final public link-sharing verification and post-review sync pending owner check before submission)*

[Copyright](COPYRIGHT.md) · [Third-party notices](THIRD_PARTY_NOTICES.md)

## For reviewers — 90-second walkthrough

1. **Open the live application:** Visit [commonground-seven-puce.vercel.app](https://commonground-seven-puce.vercel.app/) or run locally (`npm ci && npm run dev`).
2. **Select the synthetic sample:** Click **`Try a synthetic sample`** on the landing page to load **Aarav Kulkarni (Platform engineering)**—a clearly labelled synthetic early-career engineer with 9 confirmed facts (IIT Bombay CS, Flipkart internship, TypeScript/Playwright/OpenTelemetry projects, and Bengaluru/internship preferences).
3. **Inspect strongly relevant founders:** Open top matches such as **Lalit Keshre (Groww)** for shared Flipkart work history, **Abhinav Asthana (Postman)** or **Neha Gupta (Keploy)** for API testing overlap, or **Nakul Aggarwal (BrowserStack)** for shared IIT Bombay education and Playwright testing alignment.
4. **Review the draft & supporting evidence:** Click **`Draft introduction`** on Founder Profile to inspect how the draft expresses confirmed personal overlap alongside company sources and goal-aware **Recommended outreach path** guidance.
5. **Edit & approve in Studio:** Modify any line in Email Studio, notice unverified edits drop line-level claim attribution automatically, save a revision (`#draft=<id>`), and inspect the `Reviewed` + owned-inbox checkboxes required before any `mailto:` handoff.
6. **Check Outreach Tracker:** Visit Tracker to see saved revisions, filter controls, and explicit separation between local self-tests and manually recorded founder outcomes.

### Three core product decisions

- **Evidence before personalisation:** Ranking uses weighted transparent factors (`30` skills/projects, `25` industries, `20` roles, `15` shared background, `10` location/remote) plus an explicit `"Limited evidence"` / `"Possible match"` caveat when checked coverage is below 50%.
- **Candidate confirmation and privacy:** Uploaded PDFs run client-side via a lazy same-origin worker, default to `pending` suggestions preserving original lines, never auto-import unconfirmed claims, and keep profiles/drafts in browser-local IndexedDB.
- **No mandatory API keys or runtime LLM:** Drafting runs deterministically in TypeScript (`$0` runtime cost). An offline **Qwen3.5 4B (`Q4_K_M`, 3.03 GB)** benchmark in `experiments/ai/` confirmed valid grounding (`24/24`) but lost paired prompt selection checks (`0` wins, `5` ties, `19` losses) against a simpler deterministic selector, so runtime AI was left out.

## Product preview

| Landing                                                                            | Discovery                                                                             |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| ![CommonGround landing and interactive catalog demo](docs/screenshots/landing.jpg) | ![Ranked founder discovery using a synthetic profile](docs/screenshots/discovery.jpg) |

[Email Studio with a synthetic draft](docs/screenshots/studio.jpg) · [Candidate profile on mobile](docs/screenshots/profile-mobile.jpg)

## Local setup and verification

CommonGround supports Node `22.13+` (`22.x`) and `24+`. Local release checks were executed on **Node `26.14.0`**; hosted Vercel builds run on **Node `24.x`** (`engines.node`: `^22.13.0 || >=24.0.0`).

```sh
npm ci
npm run dev
```

For production static verification and local E2E testing:

```sh
npm run typecheck
npm run lint
npm run format:check
npm test
npm run test:catalog
npm run build
npx playwright install chromium --only-shell
COMMONGROUND_MAILPIT=/path/to/mailpit npm run test:e2e -- --workers=1
python3 tests/mailpit_smoke.py /path/to/mailpit
npm audit --omit=dev
```

Loopback Mailpit (`https://github.com/axllent/mailpit/releases`) is local-only development test infrastructure (`scripts/local_capture.py`). Hosted static builds on Vercel exclude any capture handler and serve `/vendor/pdf.worker.min.mjs` only on PDF upload.

## Deployment on Vercel

- **Build & Output:** `npm ci`, `npm run build` (`output: "export"` -> `out/`), Node `24.x`.
- **Optional Env:** `NEXT_PUBLIC_SITE_URL` (`https://commonground-seven-puce.vercel.app`) for canonical metadata on `/`.
- **Headers (`vercel.json`):** `trailingSlash: true`, `X-Robots-Tag: noindex, nofollow` on `/app` and `/app/*`, HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `Permissions-Policy`, and an enforced SHA-256 hash CSP without `'unsafe-eval'`.

## Catalog, contacts, and limits

Catalog snapshot `india-2026-12-06-e` covers **75 Indian startups** and **75 founders**:

- **Contact records (`251` total):** **177 sourced route records** + **74 unavailable placeholder records** (`unavailable` explicitly marks founders lacking a published direct business email).
- **Founder-scoped public records (`35` unique founders, `46.7%`):** **34** unique founders with verified public profiles (GitHub, personal site, or corroborated X), plus **2** direct founder routes (**1** source-linked business email with raw string omitted via `addressWithheld: true`, and **1** founder-authored contact form; one founder holds both an email source and public profiles).
- **Company & infrastructure signals:** **59** official careers portals, **18** official community/GitHub routes, **75 / 75** company alternatives, and **75 / 75** passive DNS `mx_present` records (`0 / 75` verified deliverable mailboxes).
- **Evidence ledger (`462` total items):** **177 contact-related items** and **285 company/founder evidence items**, referencing **334 unique source URLs** (`evidence` items are not necessarily unique URLs).

Important clarifications: contact records include unavailable placeholders; sourced routes are not automatically outreach channels (e.g., business support or public GitHub repos); public profiles are not confirmed email inboxes; company routes are not founder email addresses; and zero real founder emails or SMTP mailbox probes were executed. Self-tests address only user-attested personal mailboxes and record handoff attempts separately from receipt confirmations or manual outcomes.

[Detailed engineering & validation reference](docs/ENGINEERING.md)
