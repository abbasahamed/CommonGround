import { describe, expect, it } from "vitest";

import { createLocalAdapter } from "../src/adapters/local";
import { catalog } from "../src/catalog/catalog";
import { candidateProfileSchema, draftSchema } from "../src/domain/contracts";
import { sampleCandidates } from "../src/fixtures/candidates";
import { rankFounders } from "../src/matching/rank";

describe("local workspace adapters", () => {
  const work = createLocalAdapter();

  it("ranks distinct samples differently and resolves all scored evidence", () => {
    const platform = rankFounders(catalog, sampleCandidates[0]);
    const ml = rankFounders(catalog, sampleCandidates[1]);
    expect(platform[0].founderId).not.toBe(ml[0].founderId);
    for (const item of [...platform, ...ml]) {
      for (const factor of item.factors) {
        expect(
          factor.evidenceIds.every((id) =>
            [
              ...catalog.evidence,
              ...sampleCandidates.flatMap((profile) => profile.evidence),
            ].some((fact) => fact.id === id),
          ),
        ).toBe(true);
      }
    }
    expect(rankFounders(catalog, sampleCandidates[0])).toEqual(platform);
    expect(
      rankFounders(catalog).every(
        (row) => row.tier === "explore" && row.fit === null,
      ),
    ).toBe(true);
  });

  it("rejects dangling candidate evidence references", () => {
    expect(
      candidateProfileSchema.safeParse({
        ...sampleCandidates[0],
        education: ["missing"],
      }).success,
    ).toBe(false);
  });

  it("provides empty and missing founder states", async () => {
    expect(
      await work.discovery.list(undefined, { search: "nonexistent" }),
    ).toMatchObject({ state: "empty" });
    expect(await work.discovery.detail("missing")).toMatchObject({
      state: "error",
      error: { code: "not_found" },
    });
  });

  it("returns a grounded draft with candidate and catalog evidence IDs", async () => {
    const profile = sampleCandidates[0];
    const draft = await work.drafts.generate("abhinav-asthana", profile);
    if (draft.state !== "ready") throw new Error("Expected a draft preview.");
    const evidence = [...catalog.evidence, ...profile.evidence];
    expect(draft.data.claims).toHaveLength(2);
    expect(
      draft.data.claims.every((claim) =>
        claim.evidenceIds.every((id) =>
          evidence.some((fact) => fact.id === id),
        ),
      ),
    ).toBe(true);
    expect(draft.data.body).toContain("API development");
    expect(draftSchema.safeParse({ ...draft.data, evidence: [] }).success).toBe(
      false,
    );
  });
});

it("retains evidence only for complete unchanged generated lines", async () => {
  const { applicableClaims } = await import("../src/personalisation/draft");
  const state = await createLocalAdapter().drafts.generate(
    "abhinav-asthana",
    sampleCandidates[0],
  );
  if (state.state !== "ready") throw new Error("Expected generated draft");
  const [first, second] = state.data.claims;
  expect(
    applicableClaims(state.data, `${first.text}\n${second.text} at Postman`),
  ).toEqual([first]);
  expect(applicableClaims(state.data, `Quoted ${first.text}`)).toEqual([]);
});
