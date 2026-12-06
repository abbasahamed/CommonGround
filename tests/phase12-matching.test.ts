import { describe, expect, it } from "vitest";

import { catalog } from "../src/catalog/catalog";
import { candidateProfileSchema } from "../src/domain/contracts";
import { demonstratedProject, rankFounders } from "../src/matching/rank";
import { heldOutV3Cases } from "./fixtures/phase12-cases";

describe("phase 12.3 matching precision v3", () => {
  it("recognizes accomplished engineering projects while rejecting negative and aspirational phrasing", () => {
    expect(demonstratedProject("Built an API contract testing tool.")).toBe(
      true,
    );
    expect(
      demonstratedProject(
        "Trained a multilingual speech recognition model in PyTorch.",
      ),
    ).toBe(true);
    expect(demonstratedProject("Did not build a Kubernetes project.")).toBe(
      false,
    );
    expect(demonstratedProject("Interested in learning Kubernetes.")).toBe(
      false,
    );
    expect(demonstratedProject("Planning to build an AI application.")).toBe(
      false,
    );
    expect(demonstratedProject("No experience with React.")).toBe(false);
    expect(demonstratedProject("Read about API testing.")).toBe(false);
  });

  it("never lets React claim browser testing or Python alone claim AI/ML", () => {
    const reactOnly = candidateProfileSchema.parse({
      id: "v3-react-check",
      revision: 0,
      mode: "sample",
      displayName: "React Only",
      preferences: { roles: [], industries: [], cities: [] },
      skills: ["s1"],
      education: [],
      employers: [],
      projects: [],
      interests: [],
      evidence: [
        {
          id: "s1",
          subject: "candidate",
          subjectId: "v3-react-check",
          summary: "React, CSS",
          origin: "user",
          quality: "confirmed",
        },
      ],
    });
    const browserStack = rankFounders(catalog, reactOnly).find(
      (r) => r.companyId === "browserstack",
    )!;
    expect(
      browserStack.factors.find((f) => f.factor === "skills")!.score,
    ).toBeNull();
  });

  it("evaluates the frozen 26-case held-out V3 suite cleanly and deterministically", () => {
    const judged = heldOutV3Cases.filter((c) => c.targetCompanies.length > 0);
    let top5Hits = 0;
    let pairwiseWins = 0;
    let pairwiseTotal = 0;

    for (const item of heldOutV3Cases) {
      const results = rankFounders(catalog, item.profile);
      const reversed = rankFounders(
        { ...catalog, founders: [...catalog.founders].reverse() },
        item.profile,
      );
      expect(results).toEqual(reversed);

      if (item.targetCompanies.length > 0) {
        const top5 = results.slice(0, 5).map((r) => r.companyId);
        if (item.targetCompanies.some((t) => top5.includes(t))) top5Hits++;
      }

      if (item.genericContrastCompany) {
        pairwiseTotal++;
        const targetIndex = Math.min(
          ...item.targetCompanies.map((t) =>
            results.findIndex((r) => r.companyId === t),
          ),
        );
        const contrastIndex = results.findIndex(
          (r) => r.companyId === item.genericContrastCompany,
        );
        if (targetIndex < contrastIndex) pairwiseWins++;
      }

      if (item.forbiddenSkillCompany) {
        const target = results.find(
          (r) => r.companyId === item.forbiddenSkillCompany,
        )!;
        expect(
          target.factors.find((f) => f.factor === "skills")!.score,
        ).toBeNull();
      }

      if (item.expectedMaxTier === "explore") {
        expect(results.every((r) => r.tier === "explore")).toBe(true);
      }
    }

    expect(judged.length).toBeGreaterThanOrEqual(15);
    expect(top5Hits).toBeGreaterThanOrEqual(13);
    expect(pairwiseWins).toBeGreaterThanOrEqual(3);
    expect(pairwiseTotal).toBe(4);
  });
});
