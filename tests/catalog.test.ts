import { describe, expect, it } from "vitest";

import seed from "../src/catalog/seed.json";
import { catalog, validateCatalog } from "../src/catalog/catalog";
import {
  classifyContact,
  recommendedOutreachPath,
} from "../src/catalog/contact-guidance";

describe("curated catalog", () => {
  it("validates the versioned roster and preserves the six baseline records", () => {
    expect(catalog.companies).toHaveLength(75);
    expect(catalog.founders).toHaveLength(75);
    expect(catalog.contacts).toHaveLength(251);
    expect(catalog.evidence).toHaveLength(462);
    expect(catalog.contacts.filter((contact) => contact.address)).toEqual([]);
    const sourceOnly = catalog.contacts.filter(
      (contact) => contact.addressWithheld,
    );
    expect(sourceOnly).toHaveLength(1);
    expect(sourceOnly[0]).toMatchObject({
      attribution: "published",
      scope: "founder",
      channel: "email",
      sourceUrl: expect.stringContaining("github.com/"),
    });
    expect(() =>
      validateCatalog({
        ...seed,
        contacts: seed.contacts.map(({ addressWithheld, ...contact }) =>
          addressWithheld ? contact : { ...contact, addressWithheld },
        ),
      }),
    ).toThrow();
    expect(
      catalog.founders.every((founder) =>
        catalog.contacts.some(
          (contact) =>
            contact.founderId === founder.id &&
            contact.scope === "founder" &&
            contact.routingSourceUrl &&
            contact.routingCheckedAt,
        ),
      ),
    ).toBe(true);
    expect(
      catalog.contacts
        .filter((contact) => contact.address !== undefined)
        .every(
          (contact) =>
            contact.scope === "founder" &&
            contact.attribution === "published" &&
            contact.channel === "email" &&
            contact.evidenceIds.length > 0,
        ),
    ).toBe(true);
    expect(
      catalog.contacts
        .filter(
          (contact) =>
            contact.attribution === "published" ||
            contact.attribution === "company",
        )
        .every(
          (contact) =>
            Boolean(contact.owner) &&
            Boolean(contact.channel) &&
            Boolean(contact.purpose) &&
            Boolean(contact.sourceUrl) &&
            contact.evidenceIds.length > 0,
        ),
    ).toBe(true);
    const coveredFounders = new Set(
      catalog.contacts
        .filter(
          (contact) =>
            contact.attribution === "published" ||
            contact.attribution === "company",
        )
        .map((contact) => contact.founderId),
    );
    expect(coveredFounders.size).toBeGreaterThanOrEqual(60);
  });

  it("rejects globally duplicated IDs", () => {
    const invalid = structuredClone(seed);
    invalid.companies[1].id = invalid.companies[0].id;
    expect(() => validateCatalog(invalid)).toThrow(/unique/i);
  });

  it("rejects duplicate company domains despite differing paths and www", () => {
    const invalid = structuredClone(seed);
    invalid.companies[1].website = `${invalid.companies[0].website}/about`;
    expect(() => validateCatalog(invalid)).toThrow(
      /duplicate company domains/i,
    );
  });

  it("rejects duplicate records for a founder in the same company", () => {
    const invalid = structuredClone(seed);
    invalid.founders.push({ ...invalid.founders[0], id: "duplicate-kedar" });
    expect(() => validateCatalog(invalid)).toThrow(/duplicate founder/i);
  });

  it("rejects a founder referencing a missing company", () => {
    const invalid = structuredClone(seed);
    invalid.founders[0].companyId = "missing-company";
    expect(() => validateCatalog(invalid)).toThrow(/missing company/i);
  });

  it("rejects evidence attributed to another entity", () => {
    const invalid = structuredClone(seed);
    invalid.founders[0].experience = invalid.founders[1].experience;
    expect(() => validateCatalog(invalid)).toThrow(
      /invalid evidence reference/i,
    );
  });

  it("rejects missing public source metadata", () => {
    const invalid = structuredClone(seed);
    invalid.evidence[0].locator = "";
    expect(() => validateCatalog(invalid)).toThrow();
  });

  it.each([
    "javascript:alert(1)",
    "https://private@valid.example/",
    "not-a-url",
    "https://127.0.0.1:4400/",
  ])("rejects an unsafe or invalid source URL %s", (url) => {
    const invalid = structuredClone(seed);
    invalid.evidence[0].url = url;
    expect(() => validateCatalog(invalid)).toThrow();
  });

  it("rejects a guessed mailbox and incomplete routing evidence", () => {
    const invalid = structuredClone(seed);
    invalid.contacts[0].routingSourceUrl = undefined;
    Object.assign(invalid.contacts[0], { address: "fictional@example.test" });
    expect(() => validateCatalog(invalid)).toThrow(/contact attribution/i);
  });
});

describe("release evidence gates", () => {
  it("rejects duplicate names normalized for punctuation and case", () => {
    const invalid = structuredClone(seed);
    invalid.companies[1].name = "Hyper-Verge";
    expect(() => validateCatalog(invalid)).toThrow(
      /duplicate normalized company/i,
    );
  });
  it("requires confirmed India relationship evidence", () => {
    const invalid = structuredClone(seed);
    invalid.companies[0].indiaRelation = "Unverified";
    expect(() => validateCatalog(invalid)).toThrow(/confirmed India/i);
  });
  it("requires the confirmed product description and correct sector", () => {
    const invalid = structuredClone(seed);
    invalid.companies[0].description = "Unverified";
    invalid.companies[0].industries[0] = "ai wrongly classified";
    expect(() => validateCatalog(invalid)).toThrow(/confirmed product/i);
    expect(() => validateCatalog(invalid)).toThrow(/primary sector/i);
  });
  it("requires a founder on each company and confirmed founder role evidence", () => {
    const invalid = structuredClone(seed);
    invalid.founders.shift();
    invalid.founders[0].role = "Unsupported role";
    expect(() => validateCatalog(invalid)).toThrow(/no founder/i);
    expect(() => validateCatalog(invalid)).toThrow(/confirmed founder role/i);
  });
  it("rejects an impossible or future checked date", () => {
    const invalid = structuredClone(seed);
    invalid.companies[0].checkedAt = "2026-02-30";
    expect(() => validateCatalog(invalid)).toThrow();
    invalid.companies[0].checkedAt = "2999-01-01";
    expect(() => validateCatalog(invalid)).toThrow(/future verification/i);
  });
  it("rejects a business-route link lacking provenance at that URL", () => {
    const invalid = structuredClone(seed);
    const route = invalid.contacts.find(
      (item) => item.attribution === "company",
    )!;
    route.sourceUrl = "https://www.example.com/fake";
    expect(() => validateCatalog(invalid)).toThrow(/matching provenance/i);
  });

  it("requires a confirmed, associated source for a displayed company stage", () => {
    const invalid = structuredClone(seed);
    const stage = invalid.evidence.find(({ id }) => id === "sarvam-ai-stage")!;
    stage.quality = "pending";
    expect(() => validateCatalog(invalid)).toThrow(/disclosed stage evidence/i);
  });

  it("rejects markup embedded in public catalog copy", () => {
    const invalid = structuredClone(seed);
    invalid.companies[0].selectionRationale = "<b>Unsupported claim</b>";
    expect(() => validateCatalog(invalid)).toThrow();
  });

  it("rejects duplicate contact routes differing only by trailing slash", () => {
    const invalid = structuredClone(seed) as typeof catalog;
    const route = invalid.contacts.find(
      (item) => item.attribution === "company" && item.sourceUrl,
    )!;
    invalid.contacts.push({
      ...route,
      id: `${route.id}-dup`,
      sourceUrl: route.sourceUrl!.endsWith("/")
        ? route.sourceUrl!.slice(0, -1)
        : `${route.sourceUrl}/`,
    });
    expect(() => validateCatalog(invalid)).toThrow(
      /duplicate founder contact route/i,
    );
  });

  it("rejects private personal email domains in contact records", () => {
    const invalid = structuredClone(seed) as typeof catalog;
    const evId = "personal-email-test-ev";
    invalid.contacts.push({
      id: "personal-email-test",
      founderId: invalid.founders[0].id,
      scope: "founder",
      channel: "email",
      attribution: "published",
      routing: "unknown",
      owner: invalid.founders[0].name,
      sourceUrl: "https://example.org/about",
      address: "founder@gmail.com",
      purpose: "Personal test",
      checkedAt: "2026-12-06",
      evidenceIds: [evId],
    });
    invalid.evidence.push({
      id: evId,
      subject: "contact",
      subjectId: "personal-email-test",
      summary: "Synthetic test record.",
      origin: "public",
      quality: "confirmed",
      url: "https://example.org/about",
      locator: "About page",
      checkedAt: "2026-12-06",
    });
    expect(() => validateCatalog(invalid)).toThrow(/personal email domain/i);
  });

  it("rejects sourced contact routes missing owner attribution", () => {
    const invalid = structuredClone(seed);
    const route = invalid.contacts.find(
      (item) => item.attribution === "company",
    )!;
    delete (route as { owner?: string }).owner;
    expect(() => validateCatalog(invalid)).toThrow(/contact attribution/i);
  });

  it("classifies contacts cleanly and prioritizes safe outreach paths", () => {
    const emailSource = catalog.contacts.find(
      (c) =>
        c.scope === "founder" &&
        c.channel === "email" &&
        c.attribution === "published",
    )!;
    const founderProfile = catalog.contacts.find(
      (c) => c.scope === "founder" && c.channel === "profile",
    )!;
    const careers = catalog.contacts.find((c) => c.channel === "careers")!;
    const community = catalog.contacts.find(
      (c) =>
        c.attribution === "company" &&
        c.channel === "profile" &&
        c.sourceUrl?.includes("github.com/"),
    )!;
    const support = catalog.contacts.find(
      (c) => c.attribution === "company" && c.channel === "form",
    )!;
    const unknown = catalog.contacts.find(
      (c) => c.attribution === "unavailable",
    )!;

    expect(classifyContact(emailSource).category).toBe("DIRECT CONTACT");
    expect(classifyContact(founderProfile).category).toBe(
      "PROFESSIONAL PROFILE",
    );
    expect(classifyContact(careers).category).toBe("CAREER ROUTE");
    expect(classifyContact(community).category).toBe("COMMUNITY ROUTE");
    expect(classifyContact(support).category).toBe("BUSINESS SUPPORT");
    expect(classifyContact(unknown).category).toBe("UNKNOWN");

    expect(
      recommendedOutreachPath([founderProfile, careers, support], "internship")
        .category,
    ).toBe("CAREER ROUTE");
    expect(
      recommendedOutreachPath([community, support], "collaboration").category,
    ).toBe("COMMUNITY ROUTE");
    const supportOnly = recommendedOutreachPath([support], "internship");
    expect(supportOnly.category).toBe("BUSINESS SUPPORT");
    expect(supportOnly.primaryRoute).toBeUndefined();
    expect(recommendedOutreachPath([unknown]).category).toBe("UNKNOWN");
  });
});
