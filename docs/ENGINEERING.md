# Engineering and validation

CommonGround is a static Next.js application. Catalog lookup, deterministic ranking and draft generation run in the browser. Profile, draft and tracker records live in IndexedDB without application-managed encryption at rest. PDF intake loads a same-origin worker on demand. The original file and unconfirmed extracted text are transient. The release uses no runtime AI, accounts, secrets, mandatory API keys or paid services.

## Evidence and contacts

The catalog (`india-2026-12-06-e`) contains 75 startups, 75 founders, 251 contact records and 462 evidence items. Public facts have stable source references, checked dates and evidence types. Contact records classify routes distinctly into direct founder contacts, founder public professional profiles, official company careers pages, official developer community/repository routes, and commercial business support forms—while keeping company author pages inside founder identity evidence rather than outreach channels. Passive DNS establishes domain-level routing only.

Research identified one directly attributed founder business email (source-linked with the raw address withheld), one founder-authored form, and 35 founders overall with verified founder-scoped public routes (`46.7%`), alongside 59 official careers portals, 18 official community/repository channels, and 75 founders with at least one documented company alternative. It has zero established mailbox deliverability or catch-all verification: public profiles are not confirmed direct inboxes, listed careers portals do not verify current openings, and public GitHub repositories are not described as accepting external contributions without source support. The Founder Profile includes a goal-aware "Recommended outreach path" grounded strictly in catalog evidence without recommending unsolicited pitches inside customer support tickets or GitHub issues.

## Matching and personalisation

The ranker groups evidence by supported factors, de-duplicates overlapping positive signals and orders supported weighted points. Fit summarizes how well the assessed factors agree. Coverage shows how much of the weighting could be assessed. A high fit paired with low coverage has limited evidence.

A bounded evaluation used 40 synthetic cases with 30 judged targets. The judged target appeared in the top five for 30 of 30 cases in this version, compared with 19 of 30 in the previous ranker. Cases share domains and the same fixed catalog. The result measures retrieval on that set. The drafting evaluation used synthetic introductions and checked whether referenced facts were supported. It did not measure real replies or recipient outcomes.

## Transport and evaluation limits

- Studio can prepare an explicitly reviewed self-test for an inbox the user owns. It blocks catalog domains and stores approval against the exact saved revision. A handoff and a user-confirmed receipt are separate tracker events. Founder outcomes are recorded manually.
- The owner confirmed receipt in a historical synthetic external test. Persistence in that test's original tracker remains unverified. Current transport checks used loopback Mailpit and simulated handoff and receipt.
- Mapped was reviewed through publicly available material because the authenticated walkthrough was unavailable.
- Performance timings were measured in a local browser laboratory. Automated accessibility checks and targeted keyboard checks cover selected states and do not establish WCAG conformance.
- All candidate examples in the documentation are synthetic. The four screenshots use an empty or explicitly labeled synthetic profile.

## Snapshot validation

A separate checkout was assembled from an audited checkpoint and validated from a clean Node 26.14.0 installation. TypeScript, ESLint, formatting, 23 catalog checks within 113 unit tests, all 35 serial Chromium tests, one standalone SMTP smoke check, and a production static export passed. The dependency audit reported zero known vulnerabilities at validation time. All seven routes, nested refreshes, same-origin PDF worker delivery, local profile and draft persistence, and the hosted capture endpoint's absence were verified locally. The static output is suitable for an HTTPS host with directory indexes and the correct JavaScript MIME type for `.mjs`.

[Setup and commands](../README.md) · [Third-party notices](../THIRD_PARTY_NOTICES.md)
