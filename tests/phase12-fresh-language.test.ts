import { describe, expect, it } from "vitest";

import { catalog } from "../src/catalog/catalog";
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
});
