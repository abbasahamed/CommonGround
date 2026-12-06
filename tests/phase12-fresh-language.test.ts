import { describe, expect, it } from "vitest";

import { catalog } from "../src/catalog/catalog";
import { sampleCandidates } from "../src/fixtures/candidates";
import { rankFounders } from "../src/matching/rank";
import { applicableClaims, generateDraft } from "../src/personalisation/draft";
import { freshLanguageCases } from "./fixtures/phase12-fresh-language-cases";

describe("phase 12.5 fresh post-fix language safety evaluation", () => {
  it("generates truthful, grounded, grammatically clean drafts across all 14 fresh cases", () => {
    for (const item of freshLanguageCases) {
      const founder = catalog.founders.find((f) => f.id === item.founderId)!;
      const company = catalog.companies.find((c) => c.id === item.companyId)!;
      const coEv = catalog.evidence.find(
        (e) => e.id === company.evidenceIds[0],
      );
      const roleEv = catalog.evidence.find(
        (e) => e.id === `${founder.id}-role` && e.quality === "confirmed",
      )!;
      const contacts = catalog.contacts.filter(
        (c) => c.founderId === founder.id,
      );
      const founderBg = catalog.evidence.filter(
        (e) =>
          founder.experience.includes(e.id) &&
          e.quality === "confirmed" &&
          !e.id.endsWith("-role"),
      );
      const match = rankFounders(catalog, item.profile).find(
        (r) => r.founderId === founder.id,
      );

      const draft = generateDraft(
        founder,
        company,
        coEv,
        roleEv,
        catalog.version,
        item.profile,
        match,
        contacts,
        founderBg,
      );

      const normalizedBody = draft.body.replaceAll("’", "'");
      const lowerBody = normalizedBody.toLowerCase();

      for (const expected of item.supportedClaims) {
        expect(lowerBody).toContain(
          expected.replaceAll("’", "'").toLowerCase(),
        );
      }
      for (const temporal of item.prohibitedTemporal) {
        expect(lowerBody).not.toContain(
          temporal.replaceAll("’", "'").toLowerCase(),
        );
      }
      for (const exp of item.prohibitedExperience) {
        expect(lowerBody).not.toContain(exp.replaceAll("’", "'").toLowerCase());
      }

      expect(lowerBody).not.toContain("understand the engineering behind it");
      expect(lowerBody).not.toContain("stood out to me around");
      expect(lowerBody).not.toContain(
        "overlaps closely with what i've been exploring",
      );
      expect(lowerBody).not.toContain("my confirmed skills include");
      expect(lowerBody).not.toContain("my work experience includes");
      expect(lowerBody).not.toContain("shared background link");
      expect(lowerBody).not.toContain("through a team's official channels");
      expect(lowerBody).not.toContain(
        "what judgment call would you approach differently today",
      );

      const confirmedIds = new Set(
        [...catalog.evidence, ...item.profile.evidence]
          .filter((e) => e.quality === "confirmed")
          .map((e) => e.id),
      );
      for (const claim of draft.claims) {
        expect(draft.body.split("\n")).toContain(claim.text);
        expect(claim.evidenceIds.every((id) => confirmedIds.has(id))).toBe(
          true,
        );
      }
      expect(applicableClaims(draft, draft.body)).toEqual(draft.claims);

      const proofIds = new Set(
        draft.claims.flatMap((c) =>
          c.evidenceIds.filter((id) => id.startsWith(item.profile.id)),
        ),
      );
      if (item.expectedProofType === "none") {
        expect(proofIds.size).toBe(0);
      } else {
        const expectedPrefix = {
          project: "-pr-",
          skill: "-sk-",
          employer: "-em-",
          interest: "-in-",
        }[item.expectedProofType];
        expect([...proofIds].some((id) => id.includes(expectedPrefix))).toBe(
          true,
        );
      }
    }
  });

  it("reviewer sample showcases diverse fits, two-sided background attribution, and proper technical casing", async () => {
    const sample = sampleCandidates[0];
    expect(sample.evidence.length).toBeGreaterThanOrEqual(8);
    const ranked = rankFounders(catalog, sample).filter(
      (r) => r.tier === "ranked",
    );
    expect(ranked.length).toBeGreaterThanOrEqual(20);
    expect(
      new Set(ranked.map((r) => Math.round(r.fit ?? 0))).size,
    ).toBeGreaterThan(5);

    const adapter = await import("../src/adapters/local").then((m) =>
      m.createLocalAdapter(),
    );
    const groww = await adapter.drafts.generate("lalit-keshre", sample);
    if (groww.state !== "ready") throw new Error("Expected Groww draft.");
    expect(groww.data.body).toContain("Flipkart");
    expect(
      groww.data.claims.some(
        (c) =>
          c.evidenceIds.includes("sample-platform-em-1") &&
          c.evidenceIds.includes("lalit-keshre-background"),
      ),
    ).toBe(true);

    const browserstack = await adapter.drafts.generate(
      "nakul-aggarwal",
      sample,
    );
    if (browserstack.state !== "ready")
      throw new Error("Expected BrowserStack draft.");
    expect(browserstack.data.body).toContain("IIT Bombay");
    expect(browserstack.data.body).toContain("Playwright");
    expect(browserstack.data.body).toContain("React");
    expect(
      browserstack.data.claims.some(
        (c) =>
          c.evidenceIds.includes("sample-platform-ed-1") &&
          c.evidenceIds.includes("nakul-aggarwal-background"),
      ),
    ).toBe(true);
  });
});
