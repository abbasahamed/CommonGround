import {
  openDB,
  type DBSchema,
  type IDBPDatabase,
  type IDBPTransaction,
} from "idb";

import {
  candidateProfileSchema,
  draftSchema,
  outreachEventSchema,
  themePreferenceSchema,
  type CandidateProfile,
  type Draft,
  type LocalPersistenceState,
  type OutreachEvent,
  type ThemePreference,
} from "../domain/contracts";

type Approval = {
  key: string;
  id: string;
  mode: "owned_mailbox" | "local_capture";
  draft: Draft;
  recipient?: string;
};

export class InvalidAction extends Error {}

interface CommonGroundDb extends DBSchema {
  profiles: { key: string; value: CandidateProfile };
  drafts: { key: string; value: Draft; indexes: { founder: string } };
  approvals: { key: string; value: Approval; indexes: { id: string } };
  events: { key: string; value: OutreachEvent };
  settings: { key: "theme"; value: ThemePreference };
}

export class RevisionConflict extends Error {
  constructor() {
    super("This record changed. Reload it before saving your edits.");
  }
}

export function createPersistence(dbName = "commonground") {
  let connection: Promise<IDBPDatabase<CommonGroundDb>> | undefined;

  function database() {
    if (!globalThis.indexedDB)
      return Promise.reject(new Error("IndexedDB is unavailable."));
    connection ??= openDB<CommonGroundDb>(dbName, 2, {
      upgrade(db, oldVersion, _newVersion, transaction) {
        if (oldVersion === 0) {
          db.createObjectStore("profiles", { keyPath: "id" });
          db.createObjectStore("drafts", { keyPath: "id" });
          db.createObjectStore("events", { keyPath: "id" });
          db.createObjectStore("settings");
        }
        transaction.objectStore("drafts").createIndex("founder", "founderId");
        db.createObjectStore("approvals", { keyPath: "key" }).createIndex(
          "id",
          "id",
          { unique: true },
        );
      },
      blocking() {
        void connection?.then((db) => {
          db.close();
          connection = undefined;
        });
      },
      terminated() {
        connection = undefined;
      },
    }).catch((error: unknown) => {
      connection = undefined;
      throw error;
    });
    return connection;
  }

  async function status(): Promise<LocalPersistenceState> {
    try {
      await (await database()).count("settings");
      return { state: "available" };
    } catch {
      return {
        state: "unavailable",
        message: "Local storage is unavailable in this browser.",
      };
    }
  }

  async function saveProfile(
    input: CandidateProfile,
    expectedRevision: number | null,
  ) {
    const next = candidateProfileSchema.parse({
      ...input,
      revision: expectedRevision === null ? 0 : expectedRevision + 1,
    });
    const tx = (await database()).transaction("profiles", "readwrite");
    const current = await tx.store.get(next.id);
    if ((current?.revision ?? null) !== expectedRevision) {
      await tx.done;
      throw new RevisionConflict();
    }
    await Promise.all([tx.store.put(next), tx.done]);
    return next;
  }

  async function saveDraft(input: Draft, expectedRevision: number | null) {
    const next = draftSchema.parse({
      ...input,
      revision: expectedRevision === null ? 0 : expectedRevision + 1,
    });
    const event = outreachEventSchema.parse({
      id: crypto.randomUUID(),
      founderId: next.founderId,
      draftId: next.id,
      draftRevision: next.revision,
      kind: "draft_saved",
      at: next.updatedAt,
    });
    const tx = (await database()).transaction(
      ["drafts", "events", "profiles"],
      "readwrite",
    );
    const drafts = tx.objectStore("drafts");
    const current = await drafts.get(next.id);
    if (
      (current?.revision ?? null) !== expectedRevision ||
      (current &&
        (current.founderId !== next.founderId ||
          current.profileId !== next.profileId ||
          current.profileRevision !== next.profileRevision))
    ) {
      await tx.done;
      throw new RevisionConflict();
    }
    if (
      next.profileId &&
      !next.profileId.startsWith("sample-") &&
      !(await tx.objectStore("profiles").get(next.profileId))
    ) {
      await tx.done;
      throw new RevisionConflict();
    }
    await Promise.all([
      drafts.put(next),
      tx.objectStore("events").add(event),
      tx.done,
    ]);
    return next;
  }

  async function deleteProfile(profileId: string, expectedRevision: number) {
    const tx = (await database()).transaction(
      ["profiles", "drafts", "approvals", "events"],
      "readwrite",
    );
    const profiles = tx.objectStore("profiles");
    const profile = await profiles.get(profileId);
    if (
      !profile ||
      profile.mode !== "personal" ||
      profile.revision !== expectedRevision
    ) {
      await tx.done;
      throw new RevisionConflict();
    }
    const drafts = tx.objectStore("drafts");
    const approvals = tx.objectStore("approvals");
    const events = tx.objectStore("events");
    // Version 1 did not store profile identity. Ambiguous drafts may contain private data.
    const belongs = (draft: Draft) =>
      !draft.profileId || draft.profileId === profileId;
    const removed = new Set(
      (await drafts.getAll()).filter(belongs).map(({ id }) => id),
    );
    const removedApprovals = (await approvals.getAll()).filter(({ draft }) =>
      belongs(draft),
    );
    for (const entry of removedApprovals) removed.add(entry.draft.id);
    const removedEvents = (await events.getAll()).filter((event) =>
      removed.has(event.draftId),
    );
    await Promise.all([
      profiles.delete(profileId),
      ...[...removed].map((draftId) => drafts.delete(draftId)),
      ...removedApprovals.map(({ key }) => approvals.delete(key)),
      ...removedEvents.map(({ id }) => events.delete(id)),
      tx.done,
    ]);
    return true;
  }

  async function requireCurrentDraft<
    Stores extends
      ["drafts", "profiles"] | ["drafts", "profiles", "approvals", "events"],
    Mode extends "readonly" | "readwrite",
  >(draft: Draft, tx: IDBPTransaction<CommonGroundDb, Stores, Mode>) {
    const current = await tx.objectStore("drafts").get(draft.id);
    if (
      !current?.profileId ||
      current.revision !== draft.revision ||
      current.founderId !== draft.founderId ||
      current.profileId !== draft.profileId ||
      current.profileRevision !== draft.profileRevision ||
      current.datasetVersion !== draft.datasetVersion ||
      current.subject !== draft.subject ||
      current.body !== draft.body
    ) {
      await tx.done;
      throw new RevisionConflict();
    }
    if (!current.profileId.startsWith("sample-")) {
      const profile = await tx.objectStore("profiles").get(current.profileId);
      if (!profile || profile.revision !== current.profileRevision) {
        await tx.done;
        throw new InvalidAction(
          "Your profile changed. Regenerate and save a draft against the current profile first.",
        );
      }
    }
    return draftSchema.parse(current);
  }

  async function checkReview(draft: Draft) {
    const tx = (await database()).transaction(
      ["drafts", "profiles"],
      "readonly",
    );
    const current = await requireCurrentDraft(draft, tx);
    await tx.done;
    return current;
  }

  async function approve(
    draft: Draft,
    mode: Approval["mode"],
    recipient?: string,
  ) {
    const tx = (await database()).transaction(
      ["drafts", "profiles", "approvals", "events"],
      "readwrite",
    );
    const current = await requireCurrentDraft(draft, tx);
    const approvals = tx.objectStore("approvals");
    const key = `${current.id}:${current.revision}:${mode}`;
    const existing = await approvals.get(key);
    if (existing) {
      await tx.done;
      if (existing.recipient !== recipient)
        throw new InvalidAction(
          "This revision already has an approved recipient. Save a new revision to change it.",
        );
      return { approval: existing, isNew: false };
    }
    const approval = {
      key,
      id: crypto.randomUUID(),
      mode,
      draft: draftSchema.parse(current),
      recipient,
    };
    const writes = [approvals.add(approval)];
    if (mode === "owned_mailbox") {
      const event = eventFor(approval, { kind: "handoff_opened", mode });
      await Promise.all([
        tx.objectStore("events").add(event),
        ...writes,
        tx.done,
      ]);
    } else {
      await Promise.all([...writes, tx.done]);
    }
    return { approval, isNew: true };
  }

  type TestEvent =
    | { kind: "handoff_opened" | "test_confirmed"; mode: "owned_mailbox" }
    | { kind: "capture_received"; mode: "local_capture"; messageId: string }
    | { kind: "test_failed"; mode: Approval["mode"] };
  function eventFor(approval: Approval, event: TestEvent) {
    return outreachEventSchema.parse({
      id: `${approval.id}-${event.kind.replaceAll("_", "-")}`,
      approvalId: approval.id,
      founderId: approval.draft.founderId,
      draftId: approval.draft.id,
      draftRevision: approval.draft.revision,
      at: new Date().toISOString(),
      ...event,
    });
  }

  async function recordTest(approvalId: string, result: TestEvent) {
    const tx = (await database()).transaction(
      ["approvals", "events"],
      "readwrite",
    );
    const approval = await tx
      .objectStore("approvals")
      .index("id")
      .get(approvalId);
    if (!approval || approval.mode !== result.mode) {
      await tx.done;
      throw new InvalidAction(
        "An approved test for this transport is required.",
      );
    }
    const events = tx.objectStore("events");
    const event = eventFor(approval, result);
    if (result.mode === "owned_mailbox") {
      const handoff = await events.get(
        eventFor(approval, { kind: "handoff_opened", mode: "owned_mailbox" })
          .id,
      );
      if (
        !handoff ||
        (result.kind === "test_confirmed" &&
          (await events.get(
            eventFor(approval, { kind: "test_failed", mode: "owned_mailbox" })
              .id,
          )))
      ) {
        await tx.done;
        throw new InvalidAction(
          "Receipt can only be reported for a recorded handoff attempt without a recorded launch failure.",
        );
      }
    }
    const existing = await events.get(event.id);
    if (!existing) await Promise.all([events.add(event), tx.done]);
    else await tx.done;
    return outreachEventSchema.parse(existing ?? event);
  }

  async function recordOutcome(
    founderId: string,
    outcome: "replied" | "meeting" | "closed",
  ) {
    const tx = (await database()).transaction(
      ["drafts", "events"],
      "readwrite",
    );
    const draft = sortDrafts(
      await tx.objectStore("drafts").index("founder").getAll(founderId),
    )[0];
    if (!draft) {
      await tx.done;
      throw new InvalidAction(
        "Save a draft for this founder before logging an outcome.",
      );
    }
    const events = tx.objectStore("events");
    const previous = (await events.getAll())
      .filter(
        (event) =>
          event.founderId === founderId && event.kind === "outcome_recorded",
      )
      .sort(sortEvents)[0];
    if (previous?.kind === "outcome_recorded" && previous.outcome === outcome) {
      await tx.done;
      return previous;
    }
    const at = new Date(
      Math.max(Date.now(), previous ? Date.parse(previous.at) + 1 : 0),
    ).toISOString();
    const event = outreachEventSchema.parse({
      id: crypto.randomUUID(),
      founderId,
      draftId: draft.id,
      draftRevision: draft.revision,
      at,
      kind: "outcome_recorded",
      outcome,
    });
    await Promise.all([events.add(event), tx.done]);
    return event;
  }

  function sortDrafts(drafts: Draft[]) {
    return drafts
      .map((draft) => draftSchema.parse(draft))
      .sort(
        (a, b) =>
          b.updatedAt.localeCompare(a.updatedAt) ||
          b.revision - a.revision ||
          a.id.localeCompare(b.id),
      );
  }

  function sortEvents(left: OutreachEvent, right: OutreachEvent) {
    return right.at.localeCompare(left.at) || left.id.localeCompare(right.id);
  }

  return {
    async captured(approvalId: string) {
      const event = await (
        await database()
      ).get("events", `${approvalId}-capture-received`);
      return event && outreachEventSchema.parse(event);
    },
    status,
    saveProfile,
    saveDraft,
    deleteProfile,
    checkReview,
    approve,
    recordTest,
    recordOutcome,
    async listDrafts(founderId: string) {
      return sortDrafts(
        await (
          await database()
        ).getAllFromIndex("drafts", "founder", founderId),
      );
    },
    async getProfile(id: string) {
      const stored = await (await database()).get("profiles", id);
      return stored && candidateProfileSchema.parse(stored);
    },
    async getDraft(id: string) {
      const stored = await (await database()).get("drafts", id);
      return stored && draftSchema.parse(stored);
    },
    async listOutreach() {
      return (await (await database()).getAll("events"))
        .map((event) => outreachEventSchema.parse(event))
        .sort(sortEvents);
    },
    async getTheme() {
      return themePreferenceSchema.parse(
        (await (await database()).get("settings", "theme")) ?? "system",
      );
    },
    async saveTheme(theme: ThemePreference) {
      await (
        await database()
      ).put("settings", themePreferenceSchema.parse(theme), "theme");
      return theme;
    },
  };
}
