# Engineering and validation

CommonGround is a static Next.js application (`output: "export"`). Catalog lookup, deterministic ranking, and draft generation run client-side in TypeScript. Candidate profiles, drafts, approvals, and tracker events persist locally in browser IndexedDB without application-managed encryption at rest. PDF intake lazy-loads a same-origin worker (`5 MiB`, `10`-page, `100,000`-char caps) and treats the file and unconfirmed extracted text as transient. No runtime AI, accounts, API keys, secrets, or paid services are used.

## Data model and honest contact accounting (`india-2026-12-06-e`)

- **Companies & Founders:** `75` startups across `8` primary sectors and `75` founders (`24 / 24` schema and provenance checks in `tests/catalog.test.ts`).
- **Contact records (`251` total):** Composed of `177` sourced route records and `74` `unavailable` placeholder records (`98.7%` of founders do not publish a verified direct business email; CommonGround never guesses email patterns).
- **Evidence items (`462` total):** Composed of `177` contact-related evidence records and `285` company/founder evidence records, backed by `334` distinct source URLs (multiple evidence items may cite distinct sections/facts from one domain URL).
- **Founder-scoped breakdown (`35` unique founders):** `34` unique founders with verified `PROFESSIONAL PROFILE` links and `2` direct founder routes (`1` source-linked business email with `addressWithheld: true`, and `1` founder-authored contact form; `Nishant Modak` carries both an attributed email source and public profiles).
- **Company alternatives & DNS:** `59` official `CAREER ROUTE` pages, `18` `COMMUNITY ROUTE` channels, `75 / 75` company alternatives, and `75 / 75` passive DoH `mx_present` domain records (`0 / 75` independently established deliverable mailboxes).
- **Appropriate routing boundaries:** Contact records include `unavailable` placeholders; sourced routes are not automatically outreach targets (customer support forms and public GitHub issues are flagged explicitly against unsolicited cold pitches); founder public profiles are not confirmed email inboxes; company routes are not founder email addresses; and `IDENTITY EVIDENCE` author bios stay inside `founder.experience`.

## Matching, personalisation, and resume extraction

- **Matching (`src/matching/rank.ts`):** Five explicit factors (`skills` `30%`, `industries` `25%`, `roles` `20%`, `background` `15%` across `22` catalog-grounded founder organizations, `location` `10%`), ordered by supported weighted points with `techStrength` and `projectProofCount` tie-breaks when candidate technical facts exist. Sparse matches below `50%` coverage display an explicit **`Limited evidence`** / **`Possible match`** qualifier alongside `Fit describes how well the available facts match. Coverage describes how much evidence we could actually compare.` On mobile (`< 48rem`), unranked **Explore** rows collapse behind an interactive `"Explore N additional founders"` control unless filters are active or zero ranked matches exist.
- **Person-level drafting (`src/personalisation/draft.ts`):** Prioritizes verified two-sided common ground—shared employers, shared education, or founder technical background overlapping a confirmed project—citing both candidate and founder evidence IDs inside `claims[]` whenever supported, while removing internal confirmation/schema jargon (`"My confirmed skills include..."`, `"My work experience includes..."`, etc.) and enforcing proper casing for `Playwright`, `TypeScript`, `JavaScript`, `React`, `Next.js`, `Kubernetes`, `OpenTelemetry`, `PostgreSQL`, `GitHub`, `Node.js`, and `SOC 2`.
- **Safety & Attribution:** Line-level `applicableClaims` strips claim marks automatically when candidate edits a paragraph; negative, aspirational, pending, and prompt-injection text stay excluded downstream; `stripUrls()` unwraps Markdown links and `(live at ...)` wrappers while retaining original `sourceLine` text.
- **Evaluations:** Evaluated corpora and synthetic candidate tests (including the updated 9-fact synthetic reviewer showcase **Aarav Kulkarni**) are synthetic/fixture-backed; no independent reply-rate or live user study was conducted.

## Transport, security, and runtime environments

- **Self-test isolation:** Studio locks approvals (`Reviewed` + `Owns inbox`) to the exact saved draft revision (`#draft=<id>` fragment), blocks catalog company domains, and separates hosted `mailto:` attempts, local loopback Mailpit capture (`v1.34.1`, local-only), user receipt confirmation, and manual founder outcomes.
- **Node environment distinction:** Local development and test verification ran on **Node `26.14.0`** (`Node 22.13+` / `24+` supported); production static exports deploy on Vercel **Node `24.x`** with exact build-synchronized inline-script SHA-256 CSP hashes in [vercel.json](../vercel.json).
- **Reference limitation:** Mapped (`mpped.com`) was evaluated solely from public pages and documentation because an eligible US 18+ account was unavailable. Obsolete `/review/` preview routes were removed from the static export and `vercel.json`.

[Quickstart and reviewer walkthrough](../README.md) · [Third-party notices](../THIRD_PARTY_NOTICES.md)
