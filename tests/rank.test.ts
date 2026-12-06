import { expect, test } from "vitest";
import { rankFounders } from "../src/matching/rank";
import { catalog } from "../src/catalog/catalog";
import { sampleCandidates } from "../src/fixtures/candidates";
import type { CandidateProfile } from "../src/domain/contracts";

const ml = sampleCandidates[1];
const row = (
  profile: CandidateProfile,
  founderId = "kedar-kulkarni",
  data = catalog,
) => rankFounders(data, profile).find((item) => item.founderId === founderId)!;
const factor = (item: ReturnType<typeof row>, name: string) =>
  item.factors.find((part) => part.factor === name)!;

test("strong overlap counts a shared product source once", () => {
  const result = row(ml);
  expect(result).toMatchObject({ fit: 100, coverage: 0.3, tier: "ranked" });
  expect(
    result.factors.map(({ weight }) => weight).reduce((a, b) => a + b),
  ).toBe(100);
  expect(factor(result, "skills").evidenceIds).toContain(ml.skills[0]);
});

test("keeps unknown, evidenced non-match and Explore separate", () => {
  const result = row(ml, "harshil-mathur");
  expect(result).toMatchObject({ fit: null, tier: "explore", coverage: 0.45 });
  expect(factor(result, "skills").score).toBeNull();
  expect(factor(result, "industry").score).toBe(0);
  expect(
    rankFounders(catalog).every(
      (item) => item.coverage === 0 && item.fit === null,
    ),
  ).toBe(true);
});

test("ignores pending candidate skills and disputed catalog evidence", () => {
  const pending = structuredClone(ml);
  pending.evidence[0].quality = "pending";
  expect(factor(row(pending), "skills").score).toBeNull();
  const disputed = structuredClone(catalog);
  disputed.evidence.find((item) => item.id === "hyperverge-product")!.quality =
    "disputed";
  expect(row(ml, "kedar-kulkarni", disputed)).toMatchObject({
    coverage: 0,
    tier: "explore",
  });
});

test("matches an explicitly shared institution, without inferring a connection", () => {
  const profile = structuredClone(ml);
  profile.education = ["candidate-school"];
  profile.evidence.push({
    id: "candidate-school",
    subject: "candidate",
    subjectId: profile.id,
    summary: "B.Tech at Indian Institute of Technology Madras",
    origin: "user",
    quality: "confirmed",
  });
  expect(factor(row(profile), "background")).toMatchObject({
    score: 1,
    evidenceIds: expect.arrayContaining(["candidate-school"]),
  });
  profile.evidence.at(-1)!.summary = "Applying to IIT Madras";
  expect(factor(row(profile), "background").score).toBe(0);
});

test("normalizes city aliases and treats unproven remote arrangements as unknown", () => {
  const profile = {
    ...ml,
    preferences: { roles: [], industries: [], cities: ["Bangalore"] },
    skills: [],
  };
  expect(row(profile)).toMatchObject({
    tier: "explore",
    coverage: 0.1,
    fit: null,
  });
  expect(factor(row(profile), "location").score).toBe(1);
  profile.preferences = { ...profile.preferences, cities: [] };
  const remote = {
    ...profile,
    preferences: { ...profile.preferences, remote: true },
  };
  expect(factor(row(remote, "nakul-aggarwal"), "location").score).toBe(1);
  expect(factor(row(remote), "location").score).toBeNull();
});

test("applies combined search, industry and city filters", () => {
  expect(
    rankFounders(catalog, ml, {
      search: "hyper",
      industry: "ai",
      location: "Bangalore",
    }).map(({ founderId }) => founderId),
  ).toEqual(["kedar-kulkarni"]);
  expect(
    rankFounders(catalog, ml, {
      search: "hyperverge",
      industry: "ai",
      location: "Chennai",
    }),
  ).toEqual([]);
});

test("keeps ties and normalized aliases stable across input ordering", () => {
  const profile = structuredClone(sampleCandidates[0]);
  profile.evidence[0].summary = "API contract testing, TS";
  expect(factor(row(profile, "abhinav-asthana"), "skills").score).toBe(1);
  const reversed = { ...catalog, founders: [...catalog.founders].reverse() };
  expect(rankFounders(reversed, profile)).toEqual(
    rankFounders(catalog, profile),
  );
  for (const item of rankFounders(reversed, profile)) {
    expect(item.coverage).toBeGreaterThanOrEqual(0);
    expect(item.coverage).toBeLessThanOrEqual(1);
    if (item.fit !== null) expect(item.fit).toBeLessThanOrEqual(100);
  }
});
