import { z } from "zod";

import {
  companySchema,
  contactSchema,
  evidenceSchema,
  founderSchema,
  id,
  primarySectors,
} from "../domain/contracts";
import seed from "./seed.json";

const catalogSchema = z
  .object({
    version: id,
    companies: z.array(companySchema).min(1),
    founders: z.array(founderSchema).min(1),
    contacts: z.array(contactSchema),
    evidence: z.array(evidenceSchema),
  })
  .strict()
  .superRefine((catalog, ctx) => {
    function require(condition: unknown, message: string) {
      if (!condition) ctx.addIssue({ code: "custom", message });
    }

    const allIds = [
      ...catalog.companies,
      ...catalog.founders,
      ...catalog.contacts,
      ...catalog.evidence,
    ].map(({ id }) => id);
    require(new Set(allIds).size ===
      allIds.length, "Catalog IDs must be globally unique.");
    const normal = (value: string) =>
      value
        .normalize("NFKC")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, "");
    require(new Set(catalog.companies.map(({ name }) => normal(name))).size ===
      catalog.companies.length, "Duplicate normalized company names.");
    const companyDomains = catalog.companies.map(({ website }) =>
      new URL(website).hostname.replace(/^www\./, ""),
    );
    require(new Set(companyDomains).size ===
      companyDomains.length, "Duplicate company domains.");
    const founderKeys = catalog.founders.map(({ companyId, name }) =>
      [companyId, normal(name)].join("/"),
    );
    require(new Set(founderKeys).size ===
      founderKeys.length, "Duplicate founder within company.");
    const companies = new Set(catalog.companies.map(({ id }) => id));
    const founders = new Set(catalog.founders.map(({ id }) => id));
    const founderCompanies = new Set(
      catalog.founders.map(({ companyId }) => companyId),
    );
    const contacts = new Set(catalog.contacts.map(({ id }) => id));
    const byEvidenceId = new Map(
      catalog.evidence.map((evidence) => [evidence.id, evidence]),
    );

    function checkEvidence(
      references: string[],
      subject: "company" | "founder" | "contact",
      subjectId: string,
    ) {
      require(new Set(references).size ===
        references.length, `Duplicate evidence reference for ${subjectId}.`);
      for (const reference of references) {
        const evidence = byEvidenceId.get(reference);
        require(evidence?.subject === subject &&
          evidence.subjectId ===
            subjectId, `Invalid evidence reference ${reference} for ${subjectId}.`);
      }
    }

    const today = new Date().toISOString().slice(0, 10);
    for (const company of catalog.companies) {
      checkEvidence(company.evidenceIds, "company", company.id);
      require(primarySectors.some(
        (sector) => sector === company.industries[0],
      ), `Invalid primary sector for ${company.id}.`);
      require(new Set(company.industries.map(normal)).size ===
        company.industries.length, `Duplicate sectors for ${company.id}.`);
      require(new Set(company.productTopics?.map(normal)).size ===
        (company.productTopics?.length ??
          0), `Duplicate topics for ${company.id}.`);
      require(company.checkedAt <=
        today, `Future verification date for ${company.id}.`);
      const product = byEvidenceId.get(`${company.id}-product`);
      const india = byEvidenceId.get(`${company.id}-india`);
      require(company.evidenceIds[0] === product?.id &&
        product?.quality === "confirmed" &&
        product.summary ===
          company.description, `Missing confirmed product evidence for ${company.id}.`);
      require(india !== undefined &&
        company.evidenceIds.includes(india.id) &&
        india.quality === "confirmed" &&
        india.summary === company.indiaRelation &&
        /\b(?:india|indian|bengaluru|bangalore|mumbai|chennai|delhi|gurugram|gurgaon|pune|hyderabad|ahmedabad|kochi|surat|vadodara|kolkata|coimbatore|chandigarh)\b/i.test(
          india.summary,
        ), `Missing confirmed India evidence for ${company.id}.`);
      if (company.stage) {
        const stage = byEvidenceId.get(`${company.id}-stage`);
        require(stage !== undefined &&
          stage.quality === "confirmed" &&
          company.evidenceIds.includes(
            stage.id,
          ), `Missing disclosed stage evidence for ${company.id}.`);
      }
      require(founderCompanies.has(
        company.id,
      ), `No founder for ${company.id}.`);
    }
    for (const founder of catalog.founders) {
      require(companies.has(
        founder.companyId,
      ), `Missing company for ${founder.id}.`);
      checkEvidence(founder.experience, "founder", founder.id);
      const role = byEvidenceId.get(`${founder.id}-role`);
      require(role !== undefined &&
        role.quality === "confirmed" &&
        founder.experience.includes(role.id) &&
        role.summary.includes(founder.name) &&
        role.summary
          .toLowerCase()
          .includes(
            founder.role.toLowerCase(),
          ), `Missing confirmed founder role for ${founder.id}.`);
      require(founder.checkedAt <=
        today, `Future founder verification date for ${founder.id}.`);
    }
    const personalEmailDomains = new Set([
      "gmail.com",
      "yahoo.com",
      "outlook.com",
      "hotmail.com",
      "icloud.com",
      "proton.me",
      "protonmail.com",
    ]);
    for (const contact of catalog.contacts) {
      require(founders.has(
        contact.founderId,
      ), `Missing founder for ${contact.id}.`);
      checkEvidence(contact.evidenceIds, "contact", contact.id);
      require(contact.checkedAt <= today &&
        (!contact.routingCheckedAt ||
          contact.routingCheckedAt <=
            today), `Future contact verification date for ${contact.id}.`);
      if (contact.address) {
        const domain = contact.address.split("@").at(-1)?.toLowerCase() ?? "";
        require(!personalEmailDomains.has(
          domain,
        ), `Personal email domain not permitted for ${contact.id}.`);
      }
      if (contact.sourceUrl) {
        const hasConfirmedSource = contact.evidenceIds.some((id) => {
          const fact = byEvidenceId.get(id);
          return (
            fact?.url === contact.sourceUrl && fact?.quality === "confirmed"
          );
        });
        require(hasConfirmedSource, `Contact source lacks matching provenance for ${contact.id}.`);
      }
    }
    const contactKeys = catalog.contacts.map(
      ({ founderId, scope, channel, sourceUrl }) =>
        [
          founderId,
          scope,
          channel,
          sourceUrl ? sourceUrl.replace(/\/+$/, "").toLowerCase() : "",
        ].join("/"),
    );
    require(new Set(contactKeys).size ===
      contactKeys.length, "Duplicate founder contact route.");
    for (const evidence of catalog.evidence) {
      require(!!evidence.checkedAt &&
        evidence.checkedAt <=
          today, `Invalid verification date for ${evidence.id}.`);
      const owners = {
        company: companies,
        founder: founders,
        contact: contacts,
        candidate: new Set<string>(),
      };
      require(evidence.origin === "public" &&
        owners[evidence.subject].has(
          evidence.subjectId,
        ), `Expected public evidence with a catalog subject for ${evidence.id}.`);
    }
  });

export type Catalog = z.infer<typeof catalogSchema>;
export const validateCatalog = (value: unknown) => catalogSchema.parse(value);
export const catalog: Catalog =
  typeof window === "undefined" ? validateCatalog(seed) : (seed as Catalog);
