import { z } from "zod";

import { applicableClaims } from "../../src/personalisation/draft";
import { draftSchema, type Draft } from "../../src/domain/contracts";

const planIdSchema = z.enum(["advice", "tradeoff", "first-step", "reading"]);
const selectionSchema = z
  .object({
    plan: planIdSchema,
    evidenceIds: z.array(z.string()).min(1).max(2),
  })
  .strict();

type PlanId = z.infer<typeof planIdSchema>;
type Option = { id: PlanId; ask: string };
export type ModelInput = {
  facts: { id: string; subject: string; summary: string }[];
  options: Option[];
};

export type Model = (input: ModelInput, signal: AbortSignal) => Promise<string>;
type FallbackReason =
  | "unavailable"
  | "timeout"
  | "cancelled"
  | "resource"
  | "malformed"
  | "ungrounded"
  | "insufficient";
export type Refinement =
  | { state: "refined"; draft: Draft; plan: PlanId }
  | { state: "fallback"; draft: Draft; reason: FallbackReason };

export class InferenceLimit extends Error {}

export function draftOptions(topic: string | undefined): Option[] {
  const advice: Option = {
    id: "advice",
    ask: "What is one skill you would suggest an early-career engineer work on first?",
  };
  if (!topic) return [advice];
  return [
    advice,
    {
      id: "tradeoff",
      ask: `If you have a moment, what trade-off should a new engineer pay attention to when learning about ${topic}?`,
    },
    {
      id: "first-step",
      ask: `Would you suggest a small project for someone starting to explore ${topic}?`,
    },
    {
      id: "reading",
      ask: `Is there a resource you would recommend for learning more about ${topic}?`,
    },
  ];
}

export function renderPlan(draft: Draft, option: Option): Draft {
  const paragraphs = draft.body.split("\n\n");
  paragraphs[paragraphs.length - 2] = option.ask;
  const body = paragraphs.join("\n\n");
  const claims = applicableClaims(draft, body);
  if (claims.length !== draft.claims.length)
    throw new Error("Refinement must preserve every existing claim.");
  return draftSchema.parse({ ...draft, body, claims });
}

export async function refineDraft(
  draft: Draft,
  options: Option[],
  model?: Model,
  limits: { timeoutMs: number; signal?: AbortSignal } = { timeoutMs: 10_000 },
): Promise<Refinement> {
  const fallback = (reason: FallbackReason): Refinement => ({
    state: "fallback",
    draft,
    reason,
  });

  if (limits.signal?.aborted) return fallback("cancelled");
  if (!model) return fallback("unavailable");
  const evidenceIds = [
    ...new Set(draft.claims.flatMap((claim) => claim.evidenceIds)),
  ];
  const evidence = new Map(draft.evidence.map((fact) => [fact.id, fact]));
  const facts = evidenceIds.flatMap((id) => {
    const fact = evidence.get(id);
    return fact?.quality === "confirmed"
      ? [{ id, subject: fact.subject, summary: fact.summary }]
      : [];
  });
  if (
    draft.origin !== "template" ||
    draft.revision !== 0 ||
    !draft.profileId?.startsWith("phase06-synthetic-") ||
    facts.length !== evidenceIds.length ||
    facts.length === 0 ||
    facts[0].subject !== "company" ||
    options.length < 2
  ) {
    return fallback("insufficient");
  }
  const input = { facts, options };
  if (JSON.stringify(input).length > 3000) return fallback("resource");

  const controller = new AbortController();
  const cancel = () => controller.abort();
  limits.signal?.addEventListener("abort", cancel, { once: true });
  const timer = setTimeout(cancel, limits.timeoutMs);
  try {
    const raw = await new Promise<string>((resolve, reject) => {
      controller.signal.addEventListener(
        "abort",
        () => reject(controller.signal.reason),
        {
          once: true,
        },
      );
      Promise.resolve()
        .then(() => model(input, controller.signal))
        .then(resolve, reject);
    });
    if (raw.length > 512) return fallback("resource");
    let decoded: unknown;
    try {
      decoded = JSON.parse(raw);
    } catch {
      return fallback("malformed");
    }
    const selected = selectionSchema.safeParse(decoded);
    if (!selected.success) return fallback("malformed");
    const { plan, evidenceIds: cited } = selected.data;
    const option = options.find((item) => item.id === plan);
    if (
      !option ||
      cited.length !== facts.length ||
      new Set(cited).size !== facts.length ||
      cited.some((id) => !evidenceIds.includes(id))
    ) {
      return fallback("ungrounded");
    }
    try {
      return { state: "refined", draft: renderPlan(draft, option), plan };
    } catch {
      return fallback("ungrounded");
    }
  } catch (error) {
    if (limits.signal?.aborted) return fallback("cancelled");
    if (controller.signal.aborted) return fallback("timeout");
    return fallback(
      error instanceof InferenceLimit ? "resource" : "unavailable",
    );
  } finally {
    clearTimeout(timer);
    limits.signal?.removeEventListener("abort", cancel);
  }
}
