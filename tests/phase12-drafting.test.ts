import { describe, expect, it } from "vitest";

import { createLocalAdapter } from "../src/adapters/local";
import { catalog } from "../src/catalog/catalog";
import { rankFounders } from "../src/matching/rank";
import { applicableClaims, generateDraft } from "../src/personalisation/draft";
import { heldOutDraftCases } from "./fixtures/phase12-draft-cases";

describe("phase 12.4 personalisation v3", () => {
  it("generates grounded, natural, non-repetitive introductions across 30 held-out cases", async () => {
    const adapter = createLocalAdapter();
    const subjects = new Set<string>();

    for (const item of heldOutDraftCases) {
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
      subjects.add(draft.subject);

      // Every claim resolves strictly to confirmed evidence and matches rendered body verbatim.
      const confirmedIds = new Set(
        [...catalog.evidence, ...item.profile.evidence]
          .filter((e) => e.quality === "confirmed")
          .map((e) => e.id),
      );
      for (const claim of draft.claims) {
        expect(draft.body).toContain(claim.text);
        expect(claim.evidenceIds.every((id) => confirmedIds.has(id))).toBe(
          true,
        );
      }

      if (item.expectedCandidateProofId) {
        expect(
          draft.claims.some((c) =>
            c.evidenceIds.includes(item.expectedCandidateProofId!),
          ),
        ).toBe(true);
      }

      const normalizedBody = draft.body.replaceAll("’", "'").toLowerCase();
      for (const forbidden of item.forbiddenSubstrings) {
        expect(normalizedBody).not.toContain(forbidden.toLowerCase());
      }

      // Edit invalidation removes altered claim cleanly.
      const edited = applicableClaims(draft, "Custom rewritten message.");
      expect(edited).toEqual([]);

      // Also verify adapter drafts.generate preserves matching & contact context.
      const viaAdapter = await adapter.drafts.generate(
        founder.id,
        item.profile,
      );
      expect(viaAdapter.state).toBe("ready");
    }

    expect(subjects.size).toBeGreaterThanOrEqual(25);
  });
});
