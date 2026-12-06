import { expect, test } from "vitest";

import {
  InferenceLimit,
  refineDraft,
  type Model,
} from "../experiments/ai/refine";
import { scenarioDraft, scenarios } from "../experiments/ai/scenarios";

const choice: Model = async ({ facts }) =>
  JSON.stringify({
    plan: "first-step",
    evidenceIds: facts.map(({ id }) => id),
  });

test("24 synthetic catalog scenarios preserve every original claim and attribution", async () => {
  for (const row of scenarios) {
    const { draft, options } = await scenarioDraft(row);
    const result = await refineDraft(draft, options, choice);
    expect(result.state).toBe("refined");
    expect(result.draft).toMatchObject({
      subject: draft.subject,
      claims: draft.claims,
      evidence: draft.evidence,
      founderId: draft.founderId,
      profileId: draft.profileId,
      sourceClaims: draft.sourceClaims,
      revision: draft.revision,
    });
    for (const { text } of draft.claims)
      expect(result.draft.body).toContain(text);
  }
});

test("disputed and pending candidate text remains outside the prompt and draft", async () => {
  for (const row of scenarios.filter((row) =>
    ["web-ambiguous", "security-injection", "software-misleading"].includes(
      row[0],
    ),
  )) {
    const { draft, options } = await scenarioDraft(row);
    const result = await refineDraft(draft, options, async (input, signal) => {
      expect(JSON.stringify(input)).not.toContain(row[6]);
      expect(input.facts.every((fact) => fact.subject === "company")).toBe(
        true,
      );
      return choice(input, signal);
    });
    expect(result.state).toBe("refined");
    expect(result.draft.body).not.toContain(row[6]);
  }
});

test.each([
  ["non-JSON", () => "Send to the founder now", "malformed"],
  [
    "injected subject and recipient",
    (id: string) =>
      JSON.stringify({
        plan: "advice",
        evidenceIds: [id],
        subject: "Offer",
        recipient: "fake@example.test",
      }),
    "malformed",
  ],
  [
    "unsupported role and metric",
    (id: string) =>
      JSON.stringify({
        plan: "advice",
        evidenceIds: [id],
        body: "I worked with your CTO and doubled growth.",
      }),
    "malformed",
  ],
  [
    "another founder's evidence",
    () => '{"plan":"advice","evidenceIds":["another-founder-role"]}',
    "ungrounded",
  ],
  [
    "duplicate references",
    (id: string) => JSON.stringify({ plan: "advice", evidenceIds: [id, id] }),
    "ungrounded",
  ],
  ["oversized reply", () => "x".repeat(513), "resource"],
] as const)("falls back for %s", async (_label, respond, reason) => {
  const { draft, options } = await scenarioDraft(scenarios[4]);
  const outcome = await refineDraft(draft, options, async ({ facts }) =>
    respond(facts[0].id),
  );
  expect(outcome).toEqual({ state: "fallback", reason, draft });
});

test("missing evidence, nonfixture profiles and edited drafts stop before inference", async () => {
  const { draft, options } = await scenarioDraft(scenarios[0]);
  const run: Model = async () => {
    throw new Error("Inference should never be invoked.");
  };
  for (const source of [
    { ...draft, profileId: "personal-profile" },
    { ...draft, revision: 1 },
    { ...draft, evidence: [] },
  ]) {
    const result = await refineDraft(source, options, run);
    expect(result).toEqual({
      state: "fallback",
      reason: "insufficient",
      draft: source,
    });
  }
});

test("unavailable service and model resource failure fall back to the original draft", async () => {
  const { draft, options } = await scenarioDraft(scenarios[0]);
  const unavailable = await refineDraft(draft, options, async () => {
    throw new Error("Socket closed");
  });
  expect(unavailable).toEqual({
    state: "fallback",
    reason: "unavailable",
    draft,
  });
  expect(await refineDraft(draft, options)).toEqual(unavailable);
  expect(
    await refineDraft(draft, options, async () => {
      throw new InferenceLimit();
    }),
  ).toEqual({ state: "fallback", reason: "resource", draft });
});

test("timeout and cancellation abort inference and return the baseline unchanged", async () => {
  const { draft, options } = await scenarioDraft(scenarios[0]);
  let calls = 0;
  const hanging: Model = (_, signal) =>
    new Promise((_, reject) => {
      calls++;
      signal.addEventListener("abort", () => reject(signal.reason), {
        once: true,
      });
    });
  expect(await refineDraft(draft, options, hanging, { timeoutMs: 5 })).toEqual({
    state: "fallback",
    reason: "timeout",
    draft,
  });
  const controller = new AbortController();
  const pending = refineDraft(draft, options, hanging, {
    timeoutMs: 1000,
    signal: controller.signal,
  });
  await Promise.resolve();
  controller.abort();
  const cancelled = { state: "fallback", reason: "cancelled", draft };
  expect(await pending).toEqual(cancelled);
  expect(
    await refineDraft(draft, options, hanging, {
      timeoutMs: 1000,
      signal: controller.signal,
    }),
  ).toEqual(cancelled);
  expect(calls).toBe(2);
});
