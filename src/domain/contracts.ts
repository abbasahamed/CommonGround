import { z } from "zod";

export const id = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(128);
const text = z
  .string()
  .trim()
  .min(1)
  .max(2000)
  .refine((value) => !/[\u0000-\u001f\u007f<>]/.test(value));
const date = z.iso.date();
export const publicUrl = z.url().refine((value) => {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return (
    url.protocol === "https:" &&
    !url.username &&
    !url.password &&
    /\.[a-z]{2,}$/i.test(url.hostname) &&
    !/\.(?:local|test|example|invalid)$/i.test(url.hostname)
  );
});

export const evidenceSchema = z
  .object({
    id,
    subject: z.enum(["candidate", "founder", "company", "contact"]),
    subjectId: id,
    summary: text,
    origin: z.enum(["cv", "user", "public"]),
    quality: z.enum(["confirmed", "pending", "stale", "disputed"]),
    url: publicUrl.optional(),
    locator: text.optional(),
    checkedAt: date.optional(),
  })
  .strict()
  .superRefine((evidence, ctx) => {
    if (
      evidence.origin === "public" &&
      (!evidence.url || !evidence.checkedAt || !evidence.locator)
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Public evidence requires a URL, date and locator.",
      });
    }
  });

export const preferencesSchema = z
  .object({
    roles: z.array(text),
    industries: z.array(text),
    cities: z.array(text),
    remote: z.boolean().optional(),
    intent: z
      .enum(["internship", "networking", "advice", "learning", "collaboration"])
      .optional(),
  })
  .strict();

export const candidateProfileSchema = z
  .object({
    id,
    revision: z.number().int().nonnegative(),
    mode: z.enum(["sample", "personal"]),
    displayName: text.max(100),
    education: z.array(id),
    employers: z.array(id),
    skills: z.array(id),
    interests: z.array(id),
    projects: z.array(id),
    preferences: preferencesSchema,
    evidence: z.array(evidenceSchema),
  })
  .strict()
  .superRefine((profile, ctx) => {
    const evidence = new Map(profile.evidence.map((item) => [item.id, item]));
    const references = [
      ...profile.education,
      ...profile.employers,
      ...profile.skills,
      ...profile.interests,
      ...profile.projects,
    ];
    if (
      evidence.size !== profile.evidence.length ||
      profile.evidence.some(
        (item) =>
          item.subject !== "candidate" ||
          item.subjectId !== profile.id ||
          item.origin === "public",
      ) ||
      references.some((reference) => !evidence.has(reference))
    ) {
      ctx.addIssue({
        code: "custom",
        message:
          "Profile evidence must be unique, candidate-owned and fully resolved.",
      });
    }
  });

export const primarySectors = [
  "AI",
  "SaaS",
  "Developer tools",
  "Cloud infrastructure",
  "Fintech",
  "Consumer technology",
  "Cybersecurity",
  "Deep tech",
] as const;

export const companySchema = z
  .object({
    id,
    name: text,
    website: publicUrl,
    description: text,
    industries: z.array(text).min(1),
    productTopics: z.array(text.max(65)).max(5).optional(),
    stage: z.enum(["early-stage", "growth-stage", "scaleup"]).optional(),
    location: text.optional(),
    indiaRelation: text,
    selectionRationale: text,
    checkedAt: date,
    evidenceIds: z.array(id).min(1),
  })
  .strict();

export const founderSchema = z
  .object({
    id,
    name: text,
    role: text,
    companyId: id,
    profileUrl: publicUrl.optional(),
    experience: z.array(id).min(1),
    checkedAt: date,
  })
  .strict();

export const contactSchema = z
  .object({
    id,
    founderId: id,
    scope: z.enum(["founder", "company"]),
    channel: z.enum(["email", "form", "profile", "careers"]).optional(),
    attribution: z.enum(["published", "company", "unconfirmed", "unavailable"]),
    routing: z.enum(["mx_present", "implicit_possible", "no_route", "unknown"]),
    owner: text.optional(),
    sourceUrl: publicUrl.optional(),
    address: z.email().optional(),
    addressWithheld: z.literal(true).optional(),
    purpose: text.optional(),
    checkedAt: date,
    routingSourceUrl: publicUrl.optional(),
    routingCheckedAt: date.optional(),
    evidenceIds: z.array(id),
  })
  .strict()
  .superRefine((contact, ctx) => {
    const publishedRoute =
      contact.attribution === "company" || contact.attribution === "published";
    const invalid =
      (contact.attribution === "published" && contact.scope !== "founder") ||
      (contact.attribution === "company" && contact.scope !== "company") ||
      (publishedRoute &&
        (!contact.channel ||
          !contact.owner ||
          !contact.sourceUrl ||
          !contact.purpose ||
          !contact.evidenceIds.length)) ||
      (publishedRoute &&
        contact.channel === "email" &&
        !contact.address &&
        !contact.addressWithheld) ||
      (contact.addressWithheld &&
        (contact.attribution !== "published" ||
          contact.channel !== "email" ||
          Boolean(contact.address))) ||
      (!publishedRoute &&
        (contact.address ||
          contact.channel ||
          contact.sourceUrl ||
          contact.evidenceIds.length)) ||
      (contact.address && contact.channel !== "email") ||
      (contact.routing !== "unknown" &&
        (!contact.routingSourceUrl || !contact.routingCheckedAt));
    if (invalid)
      ctx.addIssue({
        code: "custom",
        message: "Contact attribution and routing require consistent evidence.",
      });
  });

export const factorSchema = z.enum([
  "skills",
  "role",
  "industry",
  "background",
  "location",
]);
export const matchingFactorSchema = z
  .object({
    factor: factorSchema,
    weight: z.number().positive().max(100),
    score: z.number().min(0).max(1).nullable(),
    reason: text,
    evidenceIds: z.array(id),
  })
  .strict()
  .refine((factor) => factor.score === null || factor.evidenceIds.length > 0);
export const recommendationSchema = z
  .object({
    founderId: id,
    companyId: id,
    tier: z.enum(["ranked", "explore"]),
    fit: z.number().min(0).max(100).nullable(),
    coverage: z.number().min(0).max(1),
    factors: z.array(matchingFactorSchema).length(5),
  })
  .strict()
  .refine(
    (item) =>
      (item.tier === "ranked") === (item.fit !== null) &&
      new Set(item.factors.map((factor) => factor.factor)).size === 5 &&
      item.factors.reduce((sum, factor) => sum + factor.weight, 0) === 100 &&
      Math.abs(
        item.coverage -
          item.factors
            .filter((factor) => factor.score !== null)
            .reduce((sum, factor) => sum + factor.weight, 0) /
            100,
      ) < 1e-9,
  );

export const draftSchema = z
  .object({
    id,
    founderId: id,
    revision: z.number().int().nonnegative(),
    datasetVersion: id,
    profileRevision: z.number().int().nonnegative(),
    profileId: id.optional(),
    sourceClaims: z
      .array(z.object({ text, evidenceIds: z.array(id).min(1) }).strict())
      .optional(),
    subject: z
      .string()
      .trim()
      .min(1)
      .max(200)
      .refine((value) => !/[\u0000-\u001f\u007f]/.test(value)),
    body: z
      .string()
      .trim()
      .min(1)
      .max(3000)
      .refine(
        (value) =>
          !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value),
      ),
    origin: z.enum(["template", "user_edited"]),
    evidence: z.array(evidenceSchema),
    claims: z.array(
      z.object({ text, evidenceIds: z.array(id).min(1) }).strict(),
    ),
    updatedAt: z.iso.datetime(),
  })
  .strict()
  .superRefine((draft, ctx) => {
    const evidence = new Map(draft.evidence.map((fact) => [fact.id, fact]));
    if (
      evidence.size !== draft.evidence.length ||
      (draft.origin === "user_edited" &&
        draft.claims.some(
          (claim) =>
            !draft.sourceClaims?.some(
              (source) =>
                source.text === claim.text &&
                source.evidenceIds.join() === claim.evidenceIds.join(),
            ),
        )) ||
      [...draft.claims, ...(draft.sourceClaims ?? [])].some((claim) =>
        claim.evidenceIds.some(
          (reference) => evidence.get(reference)?.quality !== "confirmed",
        ),
      )
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Template claims must resolve to confirmed draft evidence.",
      });
    }
  });

const eventBase = z.object({
  id,
  founderId: id,
  draftId: id,
  draftRevision: z.number().int().nonnegative(),
  at: z.iso.datetime(),
  approvalId: id.optional(),
});
export const outreachEventSchema = z.discriminatedUnion("kind", [
  eventBase.extend({ kind: z.literal("draft_saved") }).strict(),
  eventBase
    .extend({
      kind: z.literal("handoff_opened"),
      mode: z.literal("owned_mailbox"),
    })
    .strict(),
  eventBase
    .extend({
      kind: z.literal("capture_received"),
      messageId: text.optional(),
      mode: z.literal("local_capture"),
    })
    .strict(),
  eventBase
    .extend({
      kind: z.literal("test_confirmed"),
      mode: z.literal("owned_mailbox"),
    })
    .strict(),
  eventBase
    .extend({
      kind: z.literal("test_failed"),
      mode: z.enum(["local_capture", "owned_mailbox"]),
    })
    .strict(),
  eventBase
    .extend({
      kind: z.literal("outcome_recorded"),
      outcome: z.enum(["replied", "meeting", "closed"]),
    })
    .strict(),
]);

export const testTransportStateSchema = z.discriminatedUnion("state", [
  z
    .object({
      state: z.literal("prepared"),
      mailto: z.string().startsWith("mailto:"),
    })
    .strict(),
  z.object({ state: z.literal("handed_off") }).strict(),
  z.object({ state: z.literal("captured_locally"), messageId: text }).strict(),
  z
    .object({
      state: z.literal("receipt_confirmed"),
      confirmation: z.literal("user_reported"),
    })
    .strict(),
  z.object({ state: z.literal("failed"), message: text }).strict(),
]);

export const localPersistenceStateSchema = z.discriminatedUnion("state", [
  z.object({ state: z.literal("available") }).strict(),
  z.object({ state: z.literal("unavailable"), message: text }).strict(),
]);
export const themePreferenceSchema = z.enum(["system", "light", "dark"]);
export const adapterErrorSchema = z
  .object({
    code: z.enum([
      "invalid_input",
      "unsupported",
      "not_found",
      "storage",
      "conflict",
      "unavailable",
    ]),
    message: text,
  })
  .strict();

export function adapterStateSchema<T extends z.ZodType>(data: T) {
  return z.discriminatedUnion("state", [
    z.object({ state: z.literal("loading") }).strict(),
    z.object({ state: z.literal("empty"), message: text }).strict(),
    z.object({ state: z.literal("ready"), data }).strict(),
    z.object({ state: z.literal("error"), error: adapterErrorSchema }).strict(),
  ]);
}

export type Evidence = z.infer<typeof evidenceSchema>;
export type CandidateProfile = z.infer<typeof candidateProfileSchema>;
export type Company = z.infer<typeof companySchema>;
export type Founder = z.infer<typeof founderSchema>;
export type Contact = z.infer<typeof contactSchema>;
export type Factor = z.infer<typeof factorSchema>;
export type MatchingFactor = z.infer<typeof matchingFactorSchema>;
export type Recommendation = z.infer<typeof recommendationSchema>;
export type Draft = z.infer<typeof draftSchema>;
export type OutreachEvent = z.infer<typeof outreachEventSchema>;
export type TestTransportState = z.infer<typeof testTransportStateSchema>;
export type LocalPersistenceState = z.infer<typeof localPersistenceStateSchema>;
export type ThemePreference = z.infer<typeof themePreferenceSchema>;
export type AdapterError = z.infer<typeof adapterErrorSchema>;
export type AdapterState<T> =
  | { state: "loading" }
  | { state: "empty"; message: string }
  | { state: "ready"; data: T }
  | { state: "error"; error: AdapterError };
