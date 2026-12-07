import { expect, test, type Page } from "@playwright/test";

import { syntheticResumePdf } from "../fixtures/pdf";
import { sampleCandidates } from "../../src/fixtures/candidates";

const app = "http://127.0.0.1:4400";
const fixture = "http://127.0.0.1:4401/tests/fixtures/browser.html";
const pdf = (lines: string[]) => ({
  name: "synthetic-resume.pdf",
  mimeType: "application/pdf",
  buffer: Buffer.from(syntheticResumePdf(lines)),
});
const demoResume = [
  "Asha Fixture",
  "Education",
  "B.Tech at IIT Madras",
  "Professional Experience",
  "Intern at Fictional Systems",
  "Technical Skills: Computer vision, JS",
  "Interests: Open source",
  "Projects",
  "Built a synthetic image quality classifier",
];

async function captureEvidence(page: Page, filename: string) {
  if (process.env.COMMONGROUND_EVIDENCE === "1") {
    await page.screenshot({
      path: `reports/screenshots/phase04/${filename}.png`,
      fullPage: true,
      animations: "disabled",
    });
  }
}

async function switchActiveProfile(page: Page, option: RegExp) {
  await page.locator("button[data-profile-switcher]:visible").first().click();
  await page.getByRole("menuitemradio", { name: option }).click();
}

async function openSampleStudio(page: Page) {
  await page.goto(`${app}/app/profile/`);
  await switchActiveProfile(page, /Applied ML/i);
  await page.goto(`${app}/app/studio/?id=kedar-kulkarni`);
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.getByText("Saved revision 0.")).toBeVisible();
  await page.getByRole("checkbox", { name: /reviewed the exact/ }).check();
}

test("personal PDF to ranked founder, reviewed local delivery, manual outcome and reload", async ({
  page,
  request,
}) => {
  test.skip(
    !process.env.COMMONGROUND_MAILPIT,
    "Set COMMONGROUND_MAILPIT to run controlled SMTP.",
  );
  await page.goto(app);
  await page.getByRole("link", { name: "Open workspace" }).click();
  await expect(page).toHaveURL(/\/app\//);
  await page.goto(`${app}/app/profile/`);
  await page.locator("input[type=file]").setInputFiles(pdf(demoResume));
  await expect(
    page.getByRole("heading", { name: "Asha Fixture" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Resume imported" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Confirm Computer vision" }).click();
  await page
    .locator("#section-education")
    .getByRole("button", { name: /^Confirm / })
    .first()
    .click();
  await page
    .locator("#section-projects")
    .getByRole("button", { name: /^Confirm / })
    .first()
    .click();
  await page
    .getByRole("button", { name: /Add interest|Edit interests/i })
    .click();
  await page
    .getByRole("combobox", { name: "Confirmed interests" })
    .fill("Open-source tooling and model evaluation");
  await page
    .locator("#section-preferences")
    .getByRole("button", { name: "Edit preferences" })
    .click();
  await page
    .getByRole("combobox", { name: "Desired roles" })
    .fill("Applied ML engineer");
  await page.getByRole("combobox", { name: "Industries" }).fill("AI");
  await page
    .getByRole("combobox", { name: "Introduction goal" })
    .selectOption("internship");
  await page.getByRole("checkbox", { name: "Prefer remote work" }).check();
  await captureEvidence(page, "01-resume-review");
  await page.getByRole("button", { name: "Save profile", exact: true }).click();
  await expect(page.getByText(/Saved revision 0/)).toBeVisible();

  await page
    .getByRole("link", { name: "Discover", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("link", { name: "Kedar Kulkarni" }),
  ).toBeVisible();
  await expect(
    page.getByText("Computer vision", { exact: true }).first(),
  ).toBeVisible();
  await page.getByRole("link", { name: "Kedar Kulkarni" }).click();
  await expect(
    page.getByRole("heading", { name: "Kedar Kulkarni" }),
  ).toBeVisible();
  await page.getByText("Match evidence", { exact: true }).first().click();
  await expect(
    page.getByText("Both records name IIT Madras in education."),
  ).toBeVisible();
  await captureEvidence(page, "02-match-evidence");
  await page.getByRole("link", { name: /draft/i }).first().click();

  await expect(page.getByRole("textbox", { name: "Subject" })).toHaveValue(
    /HyperVerge/,
  );
  await expect(page.getByRole("textbox", { name: "Body" })).toHaveValue(
    /If your team considers engineering interns, who’s the right person to share my work with\?/,
  );
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.getByText("Saved revision 0.")).toBeVisible();
  await page.getByRole("checkbox", { name: /reviewed the exact/ }).check();
  const subject = "Synthetic fixture · reviewed CommonGround test";
  await page.getByRole("textbox", { name: "Subject" }).fill(subject);
  await expect(
    page.getByRole("button", { name: "Capture in local test inbox" }),
  ).toBeDisabled();
  const edited = `${await page.getByRole("textbox", { name: "Body" }).inputValue()}\n\nSynthetic test revision.`;
  await page.getByRole("textbox", { name: "Body" }).fill(edited);
  await page.getByRole("button", { name: "Save revision" }).click();
  await expect(page.getByText("Saved revision 1.")).toBeVisible();
  await expect(
    page.getByRole("checkbox", { name: /reviewed the exact/ }),
  ).not.toBeChecked();
  await expect(
    page.getByRole("heading", { name: "Preview with evidence marks" }),
  ).toBeVisible();
  await expect(page.locator("mark.evidence-mark").first()).toBeVisible();
  await page.getByRole("checkbox", { name: /reviewed the exact/ }).check();
  const capture = page.getByRole("button", {
    name: "Capture in local test inbox",
  });
  await capture.click();
  await expect(
    page.getByText("Captured in test inbox. No external delivery."),
  ).toBeVisible();
  await capture.click();
  await expect(
    page.getByText("Captured in test inbox. No external delivery."),
  ).toBeVisible();
  const inbox = await (
    await request.get("http://127.0.0.1:4402/api/v1/messages")
  ).json();
  const sent = inbox.messages.filter(
    (message: { Subject: string }) => message.Subject === subject,
  );
  expect(sent).toHaveLength(1);
  expect(sent[0].To).toEqual([
    expect.objectContaining({ Address: "self@example.test" }),
  ]);
  const captured = await (
    await request.get(`http://127.0.0.1:4402/api/v1/message/${sent[0].ID}`)
  ).json();
  expect(captured.Text.trimEnd().replaceAll("\r\n", "\n")).toBe(edited);
  await captureEvidence(page, "03-studio-capture");

  await page
    .getByRole("link", { name: "Tracker", exact: true })
    .first()
    .click();
  await expect(page.getByText("No contact recorded")).toBeVisible();
  await page
    .getByRole("combobox", { name: "Record outcome for Kedar Kulkarni" })
    .selectOption("meeting");
  await expect(
    page.getByText("Outcome recorded", { exact: true }),
  ).toBeVisible();
  const selfTests = page.getByRole("radio", { name: "Self-tests" });
  await selfTests.click();
  await expect(selfTests).toHaveAttribute("aria-checked", "true");
  await expect(
    page.getByText("Captured in test inbox", { exact: true }),
  ).toHaveCount(1);
  await page.reload();
  await expect(selfTests).toHaveAttribute("aria-checked", "true");
  await expect(
    page.getByText("Captured in test inbox", { exact: true }),
  ).toHaveCount(1);
  await expect(
    page
      .getByRole("region", { name: "By founder" })
      .getByText("meeting", { exact: true }),
  ).toBeVisible();
  await captureEvidence(page, "04-tracker-reload");
  await page.getByRole("link", { name: "Open draft" }).click();
  await expect(page.getByRole("textbox", { name: "Body" })).toHaveValue(edited);
});

test("sample remains usable after malformed input and unknown founder is recoverable", async ({
  page,
}) => {
  await page.goto(`${app}/app/profile/`);
  await page.locator("input[type=file]").setInputFiles({
    name: "bad.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4 broken"),
  });
  await expect(page.getByText(/PDF could not be read/)).toBeVisible();
  await switchActiveProfile(page, /Platform engineering/i);
  await page.goto(`${app}/app/discover/?q=nonexistent-company`);
  await expect(
    page.getByText("No founders match these filters", { exact: true }),
  ).toBeVisible();
  await page.goto(`${app}/app/founder/?id=unknown`);
  await expect(
    page.getByRole("heading", { name: "Founder not found" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Back to discovery" }).click();
  await expect(
    page.getByRole("link", { name: "Abhinav Asthana" }),
  ).toBeVisible();
});

test("transport failure stays distinct from a retry that Mailpit confirms", async ({
  page,
}) => {
  test.skip(
    !process.env.COMMONGROUND_MAILPIT,
    "Set COMMONGROUND_MAILPIT to run controlled SMTP.",
  );
  await openSampleStudio(page);
  await page.route("**/__commonground_capture", async (route) => {
    if (route.request().method() === "POST") await route.abort();
    else await route.continue();
  });
  const capture = page.getByRole("button", {
    name: "Capture in local test inbox",
  });
  await capture.click();
  await expect(
    page.getByText(/Local capture failed|Failed to fetch|could not/i).first(),
  ).toBeVisible();
  await page.goto(`${app}/app/tracker/?show=tests`);
  await expect(
    page.getByText("Self-test failed", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Captured in test inbox", { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText("Self-test confirmed", { exact: true }),
  ).toHaveCount(0);
  await page.unroute("**/__commonground_capture");
  await page.goto(`${app}/app/studio/?id=kedar-kulkarni`);
  await page.getByRole("checkbox", { name: /reviewed the exact/ }).check();
  await capture.click();
  await expect(
    page.getByText("Captured in test inbox. No external delivery."),
  ).toBeVisible();
});

test("hosted handoff is revision-bound, idempotent and does not infer receipt", async ({
  page,
}) => {
  await page.goto(fixture);
  const result = await page.evaluate(async (profile) => {
    const adapter = window.phase2;
    const generated = await adapter.drafts.generate("nakul-aggarwal", profile);
    if (generated.state !== "ready") throw new Error("Missing draft");
    const draft = generated.data;
    const input = {
      ownedAddress: "synthetic@example.test",
      confirmsOwnership: true,
      approvedRevision: 0,
    };
    const unsaved = await adapter.testEmail.handoff(draft, input);
    await adapter.drafts.save(draft, null);
    const wrongText = await adapter.testEmail.handoff(
      { ...draft, subject: "Altered" },
      input,
    );
    const unsafe = await adapter.testEmail.handoff(draft, {
      ...input,
      ownedAddress: "fake@browserstack.com",
    });
    const handoff = await adapter.testEmail.handoff(draft, input);
    if (handoff.state !== "ready") throw new Error("Handoff failed");
    const approval = handoff.data.approvalId;
    const duplicate = await adapter.testEmail.handoff(draft, input);
    const noAttestation = await adapter.testEmail.confirmReceipt(
      approval,
      false,
    );
    const missingAttempt = await adapter.testEmail.confirmReceipt(
      "nonexistent",
      true,
    );
    const before = await adapter.outreach.list();
    await adapter.drafts.save({ ...draft, body: "Edited" }, 0);
    const stale = await adapter.testEmail.handoff(draft, input);
    const confirmed = await adapter.testEmail.confirmReceipt(approval, true);
    await adapter.testEmail.confirmReceipt(approval, true);
    const after = await adapter.outreach.list();
    return {
      unsaved,
      wrongText,
      unsafe,
      duplicate,
      noAttestation,
      missingAttempt,
      stale,
      before,
      confirmed,
      after,
    };
  }, sampleCandidates[0]);
  for (const key of [
    "unsaved",
    "wrongText",
    "unsafe",
    "noAttestation",
    "missingAttempt",
    "stale",
  ] as const)
    expect(result[key].state).toBe("error");
  expect(result.duplicate).toMatchObject({
    state: "ready",
    data: { isNew: false },
  });
  expect(
    result.before.state === "ready" &&
      result.before.data.map((item) => item.kind).sort(),
  ).toEqual(["draft_saved", "handoff_opened"]);
  expect(result.confirmed).toMatchObject({
    state: "ready",
    data: { kind: "test_confirmed", draftRevision: 0 },
  });
  expect(
    result.after.state === "ready" &&
      result.after.data.filter((item) => item.kind === "test_confirmed"),
  ).toHaveLength(1);
  expect(page.url()).toBe(fixture);
});

test("migrates Phase 03 stores and deletes personal data only after confirmation", async ({
  page,
}) => {
  await page.goto(`${app}/`);
  await page.evaluate(async (sample) => {
    const open = indexedDB.open("commonground", 1);
    open.onupgradeneeded = () => {
      for (const name of ["profiles", "drafts", "events"])
        open.result.createObjectStore(name, { keyPath: "id" });
      open.result.createObjectStore("settings");
    };
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const savedProfile = {
      ...sample,
      id: "personal-candidate",
      mode: "personal",
      displayName: "Synthetic legacy profile",
      skills: [],
      projects: [],
      evidence: [],
    };
    const draft = {
      id: "legacy-draft",
      founderId: "kedar-kulkarni",
      revision: 0,
      datasetVersion: "india-seed-2026-12-06",
      profileRevision: 0,
      subject: "Synthetic legacy subject",
      body: "Synthetic legacy body",
      origin: "user_edited",
      evidence: [],
      claims: [],
      updatedAt: "2026-12-06T00:00:00Z",
    };
    const tx = db.transaction(
      ["profiles", "drafts", "events", "settings"],
      "readwrite",
    );
    tx.objectStore("profiles").put(savedProfile);
    tx.objectStore("drafts").put(draft);
    tx.objectStore("events").put({
      id: "legacy-event",
      founderId: draft.founderId,
      draftId: draft.id,
      draftRevision: 0,
      kind: "draft_saved",
      at: draft.updatedAt,
    });
    tx.objectStore("settings").put("dark", "theme");
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    localStorage.setItem("cg-profile", savedProfile.id);
  }, sampleCandidates[1]);
  await page.goto(`${app}/app/studio/?id=kedar-kulkarni`);
  await expect(page.getByRole("textbox", { name: "Subject" })).toHaveValue(
    "Synthetic legacy subject",
  );
  await expect(
    page.getByText(/Regenerate and review before testing/),
  ).toBeVisible();
  await page.goto(`${app}/app/profile/`);
  await expect(
    page.getByRole("heading", { name: "Synthetic legacy profile" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Delete personal profile" }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(
    page.getByRole("heading", { name: "Synthetic legacy profile" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Delete personal profile" }).click();
  await page
    .getByRole("button", { name: "Delete profile", exact: true })
    .click();
  await expect(
    page.getByText("Personal profile and related local history deleted."),
  ).toBeVisible();
  await page.goto(`${app}/app/tracker/`);
  await expect(
    page.getByText("No activity yet", { exact: true }),
  ).toBeVisible();
  await page.goto(`${app}/app/profile/`);
  await expect(
    page.getByRole("heading", { name: "Create your profile" }),
  ).toBeVisible();
  await page.locator("button[data-profile-switcher]:visible").first().click();
  await expect(
    page.getByRole("menuitemradio", { name: /Platform engineering/i }),
  ).toBeVisible();
});

test("mobile discovery restores the list scroll and the profile save stays above navigation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 740 });
  await page.goto(`${app}/app/discover/`);
  const target = page.getByRole("link", { name: "Harshil Mathur" });
  await target.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => window.scrollY);
  expect(before).toBeGreaterThan(0);
  await target.click();
  await page.getByRole("link", { name: "Discovery", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThanOrEqual(before - 100);
  await page.goto(`${app}/app/profile/`);
  const save = page.getByRole("button", { name: "Save profile" });
  await save.scrollIntoViewIfNeeded();
  const button = (await save.boundingBox())!;
  const nav = (await page
    .getByRole("navigation", { name: "Workspace" })
    .boundingBox())!;
  expect(button.y + button.height).toBeLessThanOrEqual(nav.y);
});

test("browser imports a second layout and describes blank and protected PDFs", async ({
  page,
}) => {
  await page.goto(`${app}/app/profile/`);
  const file = page.locator("input[type=file]");
  await file.setInputFiles(
    pdf([
      "Ravi Synthetic",
      "ACADEMICS",
      "BSc at Fixture College",
      "TECH STACK",
      "API contract testing | TS",
    ]),
  );
  await expect(
    page.getByRole("heading", { name: "Ravi Synthetic" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Resume imported" }),
  ).toBeVisible();
  await expect(page.getByText("2 skills detected")).toBeVisible();
  await expect(page.getByText("1 education entry detected")).toBeVisible();
  await file.setInputFiles(pdf([]));
  await expect(page.getByText(/No text was found/)).toBeVisible();
  const { encryptedPdfFixture } = await import("../fixtures/pdf");
  await file.setInputFiles({
    name: "protected.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(encryptedPdfFixture, "base64"),
  });
  await expect(page.getByText(/password-protected/)).toBeVisible();
});

test("the local route rejects cross-origin and unsafe payloads", async ({
  request,
}) => {
  test.skip(
    !process.env.COMMONGROUND_MAILPIT,
    "Set COMMONGROUND_MAILPIT to run controlled SMTP.",
  );
  const path = `${app}/__commonground_capture`;
  const payload = {
    approvalId: "00112233-4455-6677-8899-aabbccddeeff",
    subject: "Fixture",
    body: "Fixture body",
  };
  const crossOrigin = await request.post(path, {
    headers: { Origin: "http://localhost:4400" },
    data: payload,
  });
  expect(crossOrigin.status()).toBe(403);
  const extraRecipient = await request.post(path, {
    headers: { Origin: app },
    data: { ...payload, to: "nobody@example.test" },
  });
  expect(extraRecipient.status()).toBe(400);
  const injection = await request.post(path, {
    headers: { Origin: app },
    data: { ...payload, subject: "Title\r\nCc: other@example.test" },
  });
  expect(injection.status()).toBe(400);
});

test("a failed IndexedDB draft save rolls back both the draft and its event", async ({
  page,
}) => {
  await page.goto(fixture);
  const result = await page.evaluate(async (profile) => {
    const generated = await window.phase2.drafts.generate(
      "abhinav-asthana",
      profile,
    );
    if (generated.state !== "ready")
      throw new Error("Expected a generated draft.");
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (
      value: unknown,
      key?: IDBValidKey,
    ) {
      const request = put.call(this, value, key);
      if (this.name === "drafts")
        queueMicrotask(() => this.transaction.abort());
      return request;
    };
    try {
      return {
        attempt: await window.phase2.drafts.save(generated.data, null),
        draft: await window.phase2.drafts.get(generated.data.id),
        events: await window.phase2.outreach.list(),
      };
    } finally {
      IDBObjectStore.prototype.put = put;
    }
  }, sampleCandidates[0]);
  expect(result.attempt).toMatchObject({
    state: "error",
    error: { code: "storage" },
  });
  expect(result.draft.state).toBe("empty");
  expect(result.events.state).toBe("empty");
});

test("replaying a local approval ID returns the same captured message", async ({
  request,
}) => {
  test.skip(
    !process.env.COMMONGROUND_MAILPIT,
    "Set COMMONGROUND_MAILPIT to run controlled SMTP.",
  );
  const path = `${app}/__commonground_capture`;
  const subject = "Synthetic loopback replay fixture";
  const payload = {
    approvalId: "20012233-4455-6677-8899-aabbccddeeff",
    subject,
    body: "Fixture body",
  };
  const responses = await Promise.all(
    [1, 2].map(() =>
      request.post(path, { headers: { Origin: app }, data: payload }),
    ),
  );
  expect(responses.every((response) => response.ok())).toBe(true);
  expect(await responses[0].json()).toEqual(await responses[1].json());
  const inbox = await (
    await request.get("http://127.0.0.1:4402/api/v1/messages")
  ).json();
  expect(
    inbox.messages.filter(
      (message: { Subject: string }) => message.Subject === subject,
    ),
  ).toHaveLength(1);
});

test("studio can save a fully edited first draft without retaining invented evidence", async ({
  page,
}) => {
  await page.goto(`${app}/app/profile/`);
  await switchActiveProfile(page, /Applied ML/i);
  await page.goto(`${app}/app/studio/?id=kedar-kulkarni`);
  await page
    .getByRole("textbox", { name: "Subject" })
    .fill("Synthetic preview");
  await page
    .getByRole("textbox", { name: "Body" })
    .fill("This is a fully synthetic draft.");
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.getByText("Saved revision 0.")).toBeVisible();
  await expect(page.locator("mark.evidence-mark")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Body" })).toHaveValue(
    "This is a fully synthetic draft.",
  );
  await expect(page.locator("mark.evidence-mark")).toHaveCount(0);
});
