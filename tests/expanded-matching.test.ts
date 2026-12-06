import { expect, test } from "vitest";

import { createLocalAdapter } from "../src/adapters/local";
import { catalog } from "../src/catalog/catalog";
import { candidateProfileSchema } from "../src/domain/contracts";
import { rankFounders } from "../src/matching/rank";

function profile(
  role: string,
  industry: string,
  skills: string[],
  cities: string[] = [],
) {
  const evidence = skills.map((summary, index) => ({
    id: `test-skill-${index}`,
    subject: "candidate",
    subjectId: "test-synthetic",
    summary,
    origin: "user",
    quality: "confirmed",
  }));
  return candidateProfileSchema.parse({
    id: "test-synthetic",
    revision: 0,
    mode: "sample",
    displayName: "Synthetic test",
    preferences: {
      roles: role ? [role] : [],
      industries: industry ? [industry] : [],
      cities,
    },
    evidence,
    skills: evidence.map(({ id }) => id),
    education: [],
    employers: [],
    projects: [],
    interests: [],
  });
}

const cases = [
  [
    "DevOps engineer",
    "Cloud infrastructure",
    ["cloud deployment"],
    ["facets-cloud"],
  ],
  ["Full-stack engineer", "Developer tools", ["api development"], ["postman"]],
  ["Applied ML engineer", "AI", ["language models"], ["sarvam-ai", "corover"]],
  ["Cybersecurity engineer", "Cybersecurity", ["mobile security"], ["appknox"]],
  [
    "Software engineer",
    "Consumer technology",
    ["health tracking"],
    ["healthifyme"],
  ],
] as const;

test.each(cases)(
  "%s ranks a relevant company near the top",
  (role, sector, skills, expected) => {
    const candidate = profile(role, sector, [...skills]);
    const results = rankFounders(catalog, candidate);
    const top = results.slice(0, 3);
    expect(
      top.some(({ companyId }) =>
        (expected as readonly string[]).includes(companyId),
      ),
    ).toBe(true);
    const evidence = new Set(
      [...catalog.evidence, ...candidate.evidence].map(({ id }) => id),
    );
    for (const row of results) {
      expect(row.coverage).toBeGreaterThanOrEqual(0);
      expect(row.coverage).toBeLessThanOrEqual(1);
      if (row.fit !== null) {
        expect(row.fit).toBeGreaterThan(0);
        expect(row.fit).toBeLessThanOrEqual(100);
      }
      expect(
        row.factors.every(
          (factor) =>
            factor.reason && factor.evidenceIds.every((id) => evidence.has(id)),
        ),
      ).toBe(true);
      expect(
        row.factors.find(({ factor }) => factor === "background")?.score,
      ).toBeNull();
    }
    expect(
      rankFounders(
        { ...catalog, founders: catalog.founders.toReversed() },
        candidate,
      ),
    ).toEqual(results);
  },
);

test("profiles have distinct leaders and sparse profiles stay in Explore", () => {
  expect(
    new Set(
      cases.map(
        ([role, sector, skills]) =>
          rankFounders(catalog, profile(role, sector, [...skills]))[0]
            .companyId,
      ),
    ).size,
  ).toBe(cases.length);
  const sparse = rankFounders(catalog, profile("", "", [], ["Bengaluru"]));
  expect(
    sparse.every(
      ({ fit, tier, coverage }) =>
        fit === null && tier === "explore" && coverage <= 0.1,
    ),
  ).toBe(true);
});

test("description length cannot boost fit or ordering", () => {
  const candidate = profile("Applied ML engineer", "AI", ["language models"]);
  const longer = structuredClone(catalog);
  for (const company of longer.companies)
    company.description += " More text with no additional evidence.".repeat(10);
  expect(rankFounders(longer, candidate)).toEqual(
    rankFounders(catalog, candidate),
  );
});

test("the expanded catalog supports search, filters, founder details and grounded drafts", async () => {
  const adapter = createLocalAdapter();
  const candidate = profile("DevOps engineer", "Cloud infrastructure", [
    "cloud deployment",
  ]);
  const list = await adapter.discovery.list(candidate, {
    search: "Facets",
    industry: "Cloud infrastructure",
    location: "Bangalore",
  });
  if (list.state !== "ready")
    throw new Error("Expected an expanded catalog match.");
  expect(list.data).toHaveLength(1);
  const detail = await adapter.discovery.detail(list.data[0].founderId);
  const draft = await adapter.drafts.generate(
    list.data[0].founderId,
    candidate,
  );
  expect(detail.state).toBe("ready");
  if (draft.state !== "ready") throw new Error("Expected a grounded draft.");
  expect(draft.data.body).toContain("cloud deployment platform");
  expect(draft.data.claims[0].evidenceIds).toEqual(["facets-cloud-product"]);
});
