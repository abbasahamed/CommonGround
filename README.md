# CommonGround

CommonGround helps candidates find Indian startup founders whose work overlaps with their own, understand the evidence behind a match, and draft a short introduction. It replaces a generic outreach list with a directory of sourced companies and reasons you can inspect before writing.

This repository is a release snapshot of the completed application. It is publicly viewable for evaluation. [Copyright](COPYRIGHT.md) · [Third-party notices](THIRD_PARTY_NOTICES.md)

## Product preview

| Landing                                                                            | Discovery                                                                             |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| ![CommonGround landing and interactive catalog demo](docs/screenshots/landing.jpg) | ![Ranked founder discovery using a synthetic profile](docs/screenshots/discovery.jpg) |

[Email Studio with a synthetic draft](docs/screenshots/studio.jpg) · [Candidate profile on mobile](docs/screenshots/profile-mobile.jpg)

## How it works

- Review suggested facts from a text PDF or enter a profile manually. The parser runs on demand in a same-origin browser worker.
- Filter 75 Indian startups and 75 founders. The deterministic ranker orders supported weighted points, de-duplicates shared positive evidence and shows conditional fit separately from the evidence available.
- Inspect founder and company sources. Draft an introduction from a supported project or skill and an optional introduction goal. Edits and source marks remain tied to their own draft revision.
- Review and self-test an exact saved revision. The tracker records local draft activity, test attempts and receipt confirmations separately from manually recorded founder outcomes.

## Architecture

Next.js App Router statically exports the seven product routes. React, TypeScript, Tailwind CSS and Zod provide the UI and contracts. A bundled catalog feeds deterministic matching and drafting. IndexedDB stores profiles, drafts, approvals and tracker events in the current browser. The Python launcher and Mailpit are development-only test infrastructure. No account, API key, runtime AI or paid dependency is needed.

## Local setup

Use Node 22.13+ within the Node 22 line, or Node 24+. The release verification used Node 26.14.0.

```sh
npm ci
npm run dev
```

Open `http://127.0.0.1:3000/` and select a clearly labeled synthetic sample or create a profile. For the static production export run `npm run build`, then `npm run preview`. A static HTTPS host should serve directory indexes and every asset under `out/`, including `/vendor/pdf.worker.min.mjs` with a JavaScript MIME type.

## Verify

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
npm audit
```

Use a verified [Mailpit release](https://github.com/axllent/mailpit/releases) and Python 3. Tests bind only to loopback. Run `python3 scripts/local_capture.py --mailpit /path/to/mailpit` to exercise local capture manually at `http://127.0.0.1:4400/`. Its envelope is fixed to a reserved synthetic inbox. Hosted builds contain no local SMTP handler. Without Mailpit, Playwright skips SMTP-dependent cases.

## Evidence, privacy and limits

Sources include official product pages, founder-authored pages, company careers and support pages, public repositories, and passive DNS. Records separate scope, attribution, source date and domain routing. Contact alternatives provide context or a published route, with no guarantee that they reach the founder. The public catalog links to the one identified founder-published business email without redistributing the address. No mailbox deliverability was established.

Raw PDFs and full extracted text are transient; confirmed facts and drafts are stored locally without application-managed encryption at rest. Hosted self-test prepares an explicit user-reviewed handoff to a user-attested owned inbox and blocks catalog domains. A handoff event describes an attempt; only the user can report receipt. The application sends no founder emails.

[Engineering validation, sourcing and known limits](docs/ENGINEERING.md)
