import { expect, test } from "vitest";
import { catalog } from "../src/catalog/catalog";
import { publicUrl } from "../src/domain/contracts";
import { sampleCandidates } from "../src/fixtures/candidates";
import { rankFounders } from "../src/matching/rank";
import { applicableClaims, generateDraft } from "../src/personalisation/draft";

test("unsafe external URL schemes and misleading authority are rejected", () => {
  for (const value of [
    "data:text/plain,inert",
    "javascript:void(0)",
    "https://name@catalog.example.org",
    "https://127.0.0.1/",
  ])
    expect(publicUrl.safeParse(value).success).toBe(false);
  expect(publicUrl.safeParse("https://www.postman.com/company/").success).toBe(
    true,
  );
});

test("a stale product cannot contribute technical proof or verified draft copy", () => {
  const founder = catalog.founders.find((f) => f.id === "abhinav-asthana")!;
  const company = catalog.companies.find((c) => c.id === founder.companyId)!;
  const source = catalog.evidence.find((e) => e.id === company.evidenceIds[0])!;
  const identity = catalog.evidence.find((e) => e.id === founder.id + "-role")!;
  const stale = { ...source, quality: "stale" as const };
  const altered = {
    ...catalog,
    evidence: catalog.evidence.map((e) => (e.id === stale.id ? stale : e)),
  };
  const match = rankFounders(altered, sampleCandidates[0]).find(
    (row) => row.founderId === founder.id,
  )!;
  expect(match.factors.find((f) => f.factor === "skills")?.score).toBeNull();
  const draft = generateDraft(
    founder,
    company,
    stale,
    identity,
    catalog.version,
    sampleCandidates[0],
    match,
  );
  expect(draft.evidence.map((e) => e.id)).toEqual([identity.id]);
  expect(
    applicableClaims(draft, draft.claims[0].text + " Extra claim."),
  ).toEqual([]);
});
