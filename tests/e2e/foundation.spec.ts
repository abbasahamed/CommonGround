import { expect, test } from "@playwright/test";

import { syntheticResumePdf } from "../fixtures/pdf";
import type { CandidateProfile } from "../../src/domain/contracts";

const routes = [
  ["/", "Find founders worth writing to."],
  ["/app/", "Welcome to CommonGround"],
  ["/app/discover/", "Founder discovery"],
  ["/app/shortlist/", "Shortlist"],
  ["/app/introductions/", "Introductions"],
  ["/app/founder/?id=kedar-kulkarni", "Kedar Kulkarni"],
  ["/app/studio/?id=kedar-kulkarni", "Email studio"],
  ["/app/profile/", "Candidate profile"],
  ["/app/tracker/", "Outreach tracker"],
] as const;

for (const [path, heading] of routes) {
  test(`static export serves ${path}`, async ({ page }) => {
    const response = await page.goto(`http://127.0.0.1:4400${path}`);
    expect(response?.status()).toBe(200);
    await expect(
      page.getByRole("heading", { name: heading, exact: true }),
    ).toBeVisible();
  });
}

const testPage = "http://127.0.0.1:4401/tests/fixtures/browser.html";
const manual: CandidateProfile = {
  id: "manual-test",
  revision: 0,
  mode: "personal",
  displayName: "Synthetic manual entry",
  education: [],
  employers: [],
  skills: [],
  interests: [],
  projects: [],
  evidence: [],
  preferences: {
    roles: ["Platform engineer"],
    industries: ["Developer tools"],
    cities: [],
  },
};

test("extracts text from one synthetic PDF with the browser worker", async ({
  page,
}) => {
  await page.goto(testPage);
  const [worker, importResult] = await Promise.all([
    page.waitForEvent("worker"),
    page.evaluate(
      (source) =>
        window.phase2.resume.import(
          new File([source], "synthetic-resume.pdf", {
            type: "application/pdf",
          }),
        ),
      syntheticResumePdf(),
    ),
  ]);
  expect(worker.url()).toContain("/vendor/pdf.worker.min.mjs");
  expect(importResult).toMatchObject({
    state: "ready",
    data: {
      text: expect.stringContaining("TypeScript API testing"),
      pageCount: 1,
      nextStep: "manual_review",
    },
  });
});

test("rejects malformed and unsupported files and still saves manual entry", async ({
  page,
}) => {
  await page.goto(testPage);
  const result = await page.evaluate(async (profile) => {
    const malformed = await window.phase2.resume.import(
      new File(["%PDF-1.4\nInvalid content."], "malformed.pdf", {
        type: "application/pdf",
      }),
    );
    const unsupported = await window.phase2.resume.import(
      new File(["synthetic"], "resume.txt", { type: "text/plain" }),
    );
    const manual = await window.phase2.profile.save(profile, null);
    return { malformed, unsupported, manual };
  }, manual);
  expect(result.malformed).toMatchObject({
    state: "error",
    error: { code: "invalid_input" },
  });
  expect(result.unsupported).toMatchObject({
    state: "error",
    error: { code: "unsupported" },
  });
  expect(result.manual).toMatchObject({
    state: "ready",
    data: { id: manual.id },
  });
});

test("persists candidate profile, draft revision, tracker and theme across reload", async ({
  page,
}) => {
  await page.goto(testPage);
  const saved = await page.evaluate(async (profile) => {
    await window.phase2.profile.save(profile, null);
    await window.phase2.theme.save("dark");
    const draft = await window.phase2.drafts.generate(
      "kedar-kulkarni",
      profile,
    );
    if (draft.state !== "ready") throw new Error("No draft");
    await window.phase2.drafts.save(draft.data, null);
    const edited = await window.phase2.drafts.save(
      { ...draft.data, body: "Edited test draft" },
      0,
    );
    const stale = await window.phase2.drafts.save(draft.data, 0);
    return { id: draft.data.id, edited, stale };
  }, manual);
  expect(saved.edited).toMatchObject({
    state: "ready",
    data: { revision: 1, origin: "user_edited" },
  });
  expect(saved.stale).toMatchObject({
    state: "error",
    error: { code: "conflict" },
  });
  await page.reload();
  const restored = await page.evaluate(
    async (keys) => ({
      profile: await window.phase2.profile.get(keys.profileId),
      draft: await window.phase2.drafts.get(keys.draftId),
      events: await window.phase2.outreach.list(),
      theme: await window.phase2.theme.get(),
    }),
    { profileId: manual.id, draftId: saved.id },
  );
  expect(restored.profile).toMatchObject({
    state: "ready",
    data: { id: manual.id },
  });
  expect(restored.draft).toMatchObject({
    state: "ready",
    data: { body: "Edited test draft", revision: 1 },
  });
  expect(restored.events).toMatchObject({
    state: "ready",
    data: expect.arrayContaining([
      expect.objectContaining({ kind: "draft_saved", draftRevision: 1 }),
    ]),
  });
  expect(restored.theme).toEqual({ state: "ready", data: "dark" });
});

test("returns explicit errors if IndexedDB is unavailable", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(globalThis, "indexedDB", { value: undefined }),
  );
  await page.goto(testPage);
  const state = await page.evaluate(async () => ({
    storage: await window.phase2.storage.status(),
    profile: await window.phase2.profile.get("personal-candidate"),
  }));
  expect(state.storage).toMatchObject({ state: "unavailable" });
  expect(state.profile).toMatchObject({
    state: "error",
    error: { code: "storage" },
  });
});

test("prepares an owned self-test and rejects a catalog domain", async ({
  page,
}) => {
  await page.goto(testPage);
  const results = await page.evaluate(async (profile) => {
    await window.phase2.profile.save(profile, null);
    const draft = await window.phase2.drafts.generate(
      "abhinav-asthana",
      profile,
    );
    if (draft.state !== "ready") throw new Error("No draft");
    await window.phase2.drafts.save(draft.data, null);
    const input = {
      ownedAddress: "self@example.test",
      confirmsOwnership: true,
      approvedRevision: draft.data.revision,
    };
    return {
      prepare: await window.phase2.testEmail.prepare(draft.data, input),
      blocked: await window.phase2.testEmail.prepare(draft.data, {
        ...input,
        ownedAddress: "synthetic@postman.com",
      }),
    };
  }, manual);
  expect(results.prepare).toMatchObject({
    state: "ready",
    data: {
      state: "prepared",
      mailto: expect.stringMatching(/^mailto:self@example\.test\?subject=/),
    },
  });
  expect(results.blocked).toMatchObject({
    state: "error",
    error: { code: "invalid_input" },
  });
  expect(page.url()).toBe(testPage);
});
