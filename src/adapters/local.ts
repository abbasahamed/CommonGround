import { ZodError } from "zod";

import { catalog } from "../catalog/catalog";
import {
  candidateProfileSchema,
  draftSchema,
  type AdapterState,
} from "../domain/contracts";
import { rankFounders } from "../matching/rank";
import { applicableClaims, generateDraft } from "../personalisation/draft";
import { captureLocally, localCaptureAvailable } from "../test-transport/local";
import {
  createPersistence,
  InvalidAction,
  RevisionConflict,
} from "../persistence/indexed-db";
import { prepareSelfTest } from "../test-transport/mailto";
import { sampleCandidates } from "../fixtures/candidates";
import { clearShortlist } from "../persistence/bookmarks";
import type { FounderDetail, WorkspaceAdapter } from "./workspace";

const ready = <T>(data: T): AdapterState<T> => ({ state: "ready", data });
const empty = (message: string) => ({ state: "empty", message }) as const;
const error = (
  code:
    | "invalid_input"
    | "unsupported"
    | "not_found"
    | "storage"
    | "conflict"
    | "unavailable",
  message: string,
) => ({ state: "error", error: { code, message } }) as const;

async function readOrSave<T>(
  operation: () => Promise<T>,
): Promise<AdapterState<NonNullable<T>>> {
  try {
    const data = await operation();
    if (data === undefined || data === null)
      return empty("No saved record yet.");
    return ready(data);
  } catch (cause) {
    if (cause instanceof InvalidAction)
      return error("invalid_input", cause.message);
    if (cause instanceof RevisionConflict)
      return error("conflict", cause.message);
    if (cause instanceof ZodError)
      return error("invalid_input", "The record could not be validated.");
    return error(
      "storage",
      "Local data could not be read or saved. Keep a copy of your edits.",
    );
  }
}

function founderDetail(id: string): FounderDetail | undefined {
  const founder = catalog.founders.find((item) => item.id === id);
  if (!founder) return;
  const company = catalog.companies.find(
    (item) => item.id === founder.companyId,
  )!;
  const contacts = catalog.contacts.filter(
    (item) => item.founderId === founder.id,
  );
  const ids = new Set([
    ...company.evidenceIds,
    ...founder.experience,
    ...contacts.flatMap((contact) => contact.evidenceIds),
  ]);
  return {
    founder,
    company,
    contacts,
    evidence: catalog.evidence.filter((item) => ids.has(item.id)),
  };
}

const blockedDomains = catalog.companies.map((company) =>
  new URL(company.website).hostname.replace(/^www\./, ""),
);
for (const contact of catalog.contacts) {
  if (contact.address)
    blockedDomains.push(contact.address.split("@").at(-1)!.toLowerCase());
}

export function createLocalAdapter(dbName?: string): WorkspaceAdapter {
  const store = createPersistence(dbName);
  return {
    profile: {
      delete: async (id, revision) => {
        const result = await readOrSave(() =>
          store.deleteProfile(id, revision),
        );
        if (result.state === "ready" && result.data) {
          clearShortlist(id);
        }
        return result;
      },
      get: (id) => {
        const sample = sampleCandidates.find((item) => item.id === id);
        return sample
          ? Promise.resolve(ready(structuredClone(sample)))
          : readOrSave(() => store.getProfile(id));
      },
      save: (profile, revision) =>
        profile.mode === "sample" ||
        sampleCandidates.some((sample) => sample.id === profile.id)
          ? Promise.resolve(
              error(
                "invalid_input",
                "Make a personal copy to edit a synthetic example.",
              ),
            )
          : readOrSave(() => store.saveProfile(profile, revision)),
    },
    resume: {
      async import(file) {
        let ResumeImportErrorCtor:
          typeof import("../resume/pdf").ResumeImportError | undefined;
        try {
          const { importResume, ResumeImportError } =
            await import("../resume/pdf");
          ResumeImportErrorCtor = ResumeImportError;
          return ready(await importResume(file));
        } catch (cause) {
          if (ResumeImportErrorCtor && cause instanceof ResumeImportErrorCtor)
            return error(cause.code, cause.message);
          return error(
            "unavailable",
            "PDF import is unavailable. Enter your profile manually.",
          );
        }
      },
    },
    discovery: {
      async list(profile, filters) {
        const parsed = profile && candidateProfileSchema.safeParse(profile);
        if (parsed && !parsed.success)
          return error("invalid_input", "Check the candidate profile.");
        const rows = rankFounders(catalog, parsed?.data, filters);
        return rows.length
          ? ready(rows)
          : empty("No founders match these filters.");
      },
      async detail(id) {
        const detail = founderDetail(id);
        return detail
          ? ready(detail)
          : error("not_found", "This founder is unavailable.");
      },
    },
    drafts: {
      get: (id) => readOrSave(() => store.getDraft(id)),
      list: (id) => readOrSave(() => store.listDrafts(id)),
      latest: (id) => readOrSave(async () => (await store.listDrafts(id))[0]),
      async generate(id, profile) {
        const detail = founderDetail(id);
        if (!detail) return error("not_found", "This founder is unavailable.");
        const parsed = candidateProfileSchema.safeParse(profile);
        if (!parsed.success)
          return error(
            "invalid_input",
            "Confirm your candidate profile before drafting.",
          );
        const anchor = detail.evidence.find(
          (item) => item.id === detail.company.evidenceIds[0],
        );
        const founderFact = detail.evidence.find(
          (item) => item.id === `${id}-role` && item.quality === "confirmed",
        );
        if (!founderFact)
          return empty(
            "This founder has no confirmed identity and role evidence.",
          );
        const match = rankFounders(catalog, parsed.data).find(
          (row) => row.founderId === id,
        );
        const founderBackground = detail.evidence.filter(
          (item) =>
            detail.founder.experience.includes(item.id) &&
            item.quality === "confirmed" &&
            !item.id.endsWith("-role"),
        );
        return ready(
          generateDraft(
            detail.founder,
            detail.company,
            anchor?.quality === "confirmed" ? anchor : undefined,
            founderFact,
            catalog.version,
            parsed.data,
            match,
            detail.contacts,
            founderBackground,
          ),
        );
      },
      save(draft, revision) {
        if (!founderDetail(draft.founderId))
          return Promise.resolve(
            error("not_found", "This founder is unavailable."),
          );
        const edited = revision !== null || draft.origin === "user_edited";
        return readOrSave(() =>
          store.saveDraft(
            draftSchema.parse({
              ...draft,
              ...(edited && {
                origin: "user_edited",
                claims: applicableClaims(draft, draft.body),
                sourceClaims: draft.sourceClaims ?? draft.claims,
              }),
              updatedAt: new Date().toISOString(),
            }),
            revision,
          ),
        );
      },
    },
    testEmail: {
      localAvailable: localCaptureAvailable,
      async handoff(draft, request) {
        return readOrSave(async () => {
          if (draft.datasetVersion !== catalog.version)
            throw new InvalidAction(
              "Refresh the draft against the current catalog.",
            );
          let prepared;
          try {
            prepared = prepareSelfTest(request, draft, blockedDomains);
          } catch (cause) {
            throw new InvalidAction(
              cause instanceof Error
                ? cause.message
                : "Check the test recipient.",
            );
          }
          const { approval, isNew } = await store.approve(
            draft,
            "owned_mailbox",
            request.ownedAddress,
          );
          return { approvalId: approval.id, mailto: prepared.mailto, isNew };
        });
      },
      confirmReceipt(approvalId, attested) {
        if (attested !== true)
          return Promise.resolve(
            error(
              "invalid_input",
              "Confirm that you found the message in your own inbox.",
            ),
          );
        return readOrSave(() =>
          store.recordTest(approvalId, {
            kind: "test_confirmed",
            mode: "owned_mailbox",
          }),
        );
      },
      recordLaunchFailure: (approvalId) =>
        readOrSave(() =>
          store.recordTest(approvalId, {
            kind: "test_failed",
            mode: "owned_mailbox",
          }),
        ),
      async capture(draft, approvedRevision) {
        if (
          draft.datasetVersion !== catalog.version ||
          draft.revision !== approvedRevision
        )
          return error(
            "conflict",
            "Review the current saved revision before capturing.",
          );
        return readOrSave(async () => {
          const { approval } = await store.approve(draft, "local_capture");
          const existing = await store.captured(approval.id);
          if (existing) return existing;
          let messageId;
          try {
            messageId = await captureLocally(
              approval.id,
              approval.draft.subject,
              approval.draft.body,
            );
          } catch (cause) {
            await store.recordTest(approval.id, {
              kind: "test_failed",
              mode: "local_capture",
            });
            throw new InvalidAction(
              cause instanceof Error ? cause.message : "Local capture failed.",
            );
          }
          return store.recordTest(approval.id, {
            kind: "capture_received",
            mode: "local_capture",
            messageId,
          });
        });
      },
      prepare(draft, input) {
        return readOrSave(async () => {
          if (draft.datasetVersion !== catalog.version)
            throw new InvalidAction(
              "Refresh the draft against the current catalog.",
            );
          const current = await store.checkReview(draft);
          try {
            return prepareSelfTest(input, current, blockedDomains);
          } catch (cause) {
            throw new InvalidAction(
              cause instanceof Error
                ? cause.message
                : "Check the test recipient.",
            );
          }
        });
      },
    },
    outreach: {
      recordOutcome: (id, outcome) =>
        readOrSave(() => store.recordOutcome(id, outcome)),
      async list() {
        const result = await readOrSave(store.listOutreach);
        return result.state === "ready" && !result.data.length
          ? empty("No outreach activity yet.")
          : result;
      },
    },
    theme: {
      get: () => readOrSave(store.getTheme),
      save: (theme) => readOrSave(() => store.saveTheme(theme)),
    },
    storage: { status: store.status },
  };
}
