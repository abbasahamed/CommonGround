"use client";

import { ArrowRight, Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";

import type {
  AdapterState,
  Draft,
  OutreachEvent,
} from "../../src/domain/contracts";
import {
  ErrorNotice,
  Loading,
  Monogram,
  Notice,
  OverlapMotif,
  Status,
} from "../ui";
import { companyFor, founderFor, useAdapter, workspace } from "../workspace";

const kindCopy: Record<
  OutreachEvent["kind"],
  { label: string; group: Filter; note?: string }
> = {
  draft_saved: { label: "Draft saved", group: "drafts" },
  handoff_opened: {
    label: "Mail app handoff attempted",
    group: "tests",
    note: "Mail app launch and delivery are unverified",
  },
  capture_received: {
    label: "Captured in test inbox",
    group: "tests",
    note: "Confirmed in Mailpit. No external delivery.",
  },
  test_confirmed: {
    label: "Self-test confirmed",
    group: "tests",
    note: "You reported receipt in your own mailbox",
  },
  test_failed: { label: "Self-test failed", group: "tests" },
  outcome_recorded: {
    label: "Outcome recorded",
    group: "outcomes",
    note: "Entered manually by you",
  },
};
type Filter = "all" | "drafts" | "tests" | "outcomes";
const filters: [Filter, string][] = [
  ["all", "All"],
  ["tests", "Self-tests"],
  ["outcomes", "Outcomes"],
  ["drafts", "Drafts"],
];

function selfTestStatus(founderEvents: OutreachEvent[]): string {
  const confirmed = founderEvents.find((e) => e.kind === "test_confirmed");
  if (confirmed) return "Self-test receipt confirmed (user-reported)";
  const captured = founderEvents.find((e) => e.kind === "capture_received");
  if (captured) return "Captured in test inbox (no external delivery)";
  const latestTest = founderEvents.find(
    (e) => e.kind === "handoff_opened" || e.kind === "test_failed",
  );
  if (latestTest?.kind === "handoff_opened")
    return "Mail app handoff attempted (receipt unconfirmed)";
  if (latestTest?.kind === "test_failed") return "Self-test failed";
  return "Not self-tested";
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function TrackerScreen() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const filter =
    filters.find(([value]) => value === params.get("show"))?.[0] ?? "all";
  const [query, setQuery] = useState("");
  const [events, reload] = useAdapter<OutreachEvent[]>(
    () => workspace().outreach.list(),
    [],
  );

  const [feedback, setFeedback] = useState<string>();
  const loading = useRef(false);
  async function mutate(action: () => Promise<AdapterState<OutreachEvent>>) {
    if (loading.current) return;
    loading.current = true;
    try {
      const result = await action();
      if (result.state === "ready") {
        setFeedback("Activity recorded.");
        reload();
      } else if (result.state === "error") setFeedback(result.error.message);
    } finally {
      loading.current = false;
    }
  }

  const all = events.state === "ready" ? events.data : [];
  const latestByFounder = new Map<string, OutreachEvent>();
  const eventsByFounder = new Map<string, OutreachEvent[]>();
  for (const event of all) {
    if (!latestByFounder.has(event.founderId))
      latestByFounder.set(event.founderId, event);
    const list = eventsByFounder.get(event.founderId) ?? [];
    list.push(event);
    eventsByFounder.set(event.founderId, list);
  }

  const founderIdsKey = [...latestByFounder.keys()].join(",");
  const [draftsState] = useAdapter<Record<string, Draft>>(async () => {
    const ids = founderIdsKey ? founderIdsKey.split(",") : [];
    if (!ids.length) return { state: "ready", data: {} };
    const entries = await Promise.all(
      ids.map(async (id) => [id, await workspace().drafts.latest(id)] as const),
    );
    const map: Record<string, Draft> = {};
    for (const [id, res] of entries) {
      if (res.state === "ready") map[id] = res.data;
    }
    return { state: "ready", data: map };
  }, [founderIdsKey]);
  const draftsByFounder = draftsState.state === "ready" ? draftsState.data : {};

  const needle = query.trim().toLowerCase();
  const matchesQuery = (founderId: string) => {
    if (!needle) return true;
    const founder = founderFor(founderId);
    const company = founder && companyFor(founder.companyId);
    const draft = draftsByFounder[founderId];
    return [founder?.name, company?.name, draft?.subject]
      .filter(Boolean)
      .some((text) => text!.toLowerCase().includes(needle));
  };

  const shownFounders = [...latestByFounder.values()].filter((event) => {
    if (!matchesQuery(event.founderId)) return false;
    if (filter === "all") return true;
    const list = eventsByFounder.get(event.founderId) ?? [];
    return list.some((item) => kindCopy[item.kind].group === filter);
  });

  const shown = all.filter(
    (e) =>
      (filter === "all" || kindCopy[e.kind].group === filter) &&
      matchesQuery(e.founderId),
  );

  const savedDraftCount = Object.keys(draftsByFounder).length;
  const selfTestCount = all.filter(
    (e) => kindCopy[e.kind].group === "tests",
  ).length;
  const outcomeCount = new Set(
    all.filter((e) => e.kind === "outcome_recorded").map((e) => e.founderId),
  ).size;

  return (
    <div>
      {events.state === "loading" && <Loading label="Reading history" />}
      {events.state === "error" && (
        <div className="mt-8">
          <ErrorNotice
            error={events.error}
            action={
              <button
                type="button"
                className="btn btn-secondary"
                onClick={reload}
              >
                Retry
              </button>
            }
          />
        </div>
      )}
      {events.state === "empty" && (
        <div className="mt-8 rounded-[1.5rem] bg-surface p-6 shadow-[var(--shadow-card)]">
          <div className="mb-2 flex items-center gap-2 text-xs font-medium text-ink-3">
            <OverlapMotif size={18} tone="muted" />
            Outreach activity
          </div>
          <Notice
            title="No activity yet"
            action={
              <Link className="btn btn-primary" href="/app/discover/">
                Find a founder
              </Link>
            }
          >
            Saving a draft in the studio adds it here. Self-tests and manual
            founder outcomes are recorded separately.
          </Notice>
        </div>
      )}

      {all.length > 0 && (
        <>
          {/* Open-canvas summary + CampusOne segmented controls */}
          <section
            aria-label="Tracker controls"
            className="mt-4 flex flex-col gap-3 border-b border-line pb-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-2">
                <span className="num whitespace-nowrap">
                  <strong className="font-semibold text-ink">
                    {latestByFounder.size}
                  </strong>{" "}
                  {latestByFounder.size === 1 ? "founder" : "founders"}
                </span>
                <span className="num whitespace-nowrap">
                  <strong className="font-semibold text-ink">
                    {savedDraftCount}
                  </strong>{" "}
                  saved {savedDraftCount === 1 ? "draft" : "drafts"}
                </span>
                <span className="num whitespace-nowrap">
                  <strong className="font-semibold text-ink">
                    {selfTestCount}
                  </strong>{" "}
                  {selfTestCount === 1 ? "self-test" : "self-tests"}
                </span>
                <span className="num whitespace-nowrap">
                  <strong className="font-semibold text-ink">
                    {outcomeCount}
                  </strong>{" "}
                  {outcomeCount === 1 ? "outcome" : "outcomes"}
                </span>
              </div>
              <div
                role="radiogroup"
                aria-label="Filter events"
                className="inline-flex flex-wrap gap-1 rounded-[0.875rem] bg-sunk p-[3px]"
              >
                {filters.map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={filter === value}
                    onClick={() =>
                      router.replace(
                        value === "all"
                          ? pathname
                          : `${pathname}?show=${value}`,
                        { scroll: false },
                      )
                    }
                    className={`min-h-10 min-w-11 rounded-[0.6875rem] px-3 text-[13px] font-medium transition-all ${
                      filter === value
                        ? "bg-surface text-ink shadow-[0_1px_3px_oklch(0_0_0/0.1),0_0_0_0.5px_oklch(0_0_0/0.04)]"
                        : "text-ink-2 hover:text-ink"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative min-w-0 w-full flex-1 sm:min-w-[14rem] sm:max-w-xs">
                <span className="sr-only">
                  Filter by founder, company or subject
                </span>
                <Search
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3"
                />
                <input
                  type="search"
                  className="field pl-9"
                  placeholder="Founder, company or subject"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
              {query && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setQuery("")}
                >
                  <X aria-hidden className="size-4" /> Clear
                </button>
              )}
            </div>
          </section>

          <section
            aria-labelledby="founders-h"
            className="workspace-panel mt-5"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3">
              <h2 id="founders-h" className="headline text-lg">
                By founder
              </h2>
              <div className="flex items-baseline gap-4">
                <Link
                  href="/app/introductions/"
                  className="text-xs font-semibold text-accent hover:underline"
                >
                  Open introductions
                </Link>
                <p className="num text-xs text-ink-3">
                  {shownFounders.length} of {latestByFounder.size}{" "}
                  {latestByFounder.size === 1 ? "founder" : "founders"}
                </p>
              </div>
            </div>
            {shownFounders.length ? (
              <ul className="rule-list">
                {shownFounders.map((event) => {
                  const founder = founderFor(event.founderId);
                  const company = founder && companyFor(founder.companyId);
                  const founderEvents =
                    eventsByFounder.get(event.founderId) ?? [];
                  const draft = draftsByFounder[event.founderId];
                  const outcome = founderEvents.find(
                    (e) => e.kind === "outcome_recorded",
                  );
                  const testSummary = selfTestStatus(founderEvents);
                  return (
                    <li
                      key={event.founderId}
                      className="grid gap-3 py-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(13rem,16rem)_auto] lg:items-center lg:gap-5"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <Monogram
                          name={founder?.name ?? event.founderId}
                          size={34}
                        />
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-baseline gap-x-2">
                            <Link
                              href={`/app/founder/?id=${event.founderId}`}
                              prefetch={false}
                              className="headline inline-flex min-h-11 items-center text-lg hover:text-accent hover:underline sm:min-h-9"
                            >
                              {founder?.name ?? event.founderId}
                            </Link>
                            <span className="text-sm text-ink-2">
                              {company?.name ?? "Removed from catalog"}
                            </span>
                          </p>
                          {draft && (
                            <p className="mt-0.5 truncate text-sm text-ink-2">
                              {draft.subject}
                            </p>
                          )}
                          <p className="num mt-0.5 text-xs text-ink-3">
                            {draft ? (
                              <>
                                Draft rev {draft.revision} (
                                {draft.origin === "user_edited"
                                  ? "edited by you"
                                  : "template"}
                                ) · saved{" "}
                                <span className="whitespace-nowrap">
                                  {formatTime(draft.updatedAt)}
                                </span>
                              </>
                            ) : (
                              `Latest: ${kindCopy[event.kind].label}, rev ${event.draftRevision}`
                            )}
                          </p>
                        </div>
                      </div>
                      <div className="space-y-1 text-sm">
                        <p className="flex items-center gap-1.5 font-semibold text-ink">
                          <span
                            aria-hidden
                            className={`size-2 shrink-0 rounded-full ${
                              outcome?.kind === "outcome_recorded"
                                ? "bg-ink"
                                : testSummary.includes("confirmed") ||
                                    testSummary.includes("Captured")
                                  ? "bg-accent"
                                  : "bg-line-strong"
                            }`}
                          />
                          {outcome?.kind === "outcome_recorded"
                            ? outcome.outcome
                            : "No contact recorded"}
                        </p>
                        <p className="text-xs text-ink-3">
                          Self-test: {testSummary}
                        </p>
                        <p className="num text-xs text-ink-3">
                          Updated {formatTime(event.at)}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                        <label>
                          <span className="sr-only">
                            Record outcome for{" "}
                            {founder?.name ?? event.founderId}
                          </span>
                          <select
                            className="field"
                            value=""
                            onChange={(change) => {
                              const value = change.target.value;
                              if (
                                value === "replied" ||
                                value === "meeting" ||
                                value === "closed"
                              )
                                void mutate(() =>
                                  workspace().outreach.recordOutcome(
                                    event.founderId,
                                    value,
                                  ),
                                );
                            }}
                          >
                            <option value="">Record outcome</option>
                            <option value="replied">Reply received</option>
                            <option value="meeting">Meeting arranged</option>
                            <option value="closed">Closed</option>
                          </select>
                        </label>
                        <a
                          href={`/app/studio/?id=${event.founderId}#draft=${draft?.id ?? event.draftId}`}

                          className="btn btn-secondary"
                        >
                          Open draft{" "}
                          <ArrowRight aria-hidden className="size-4" />
                        </a>
                        <Link
                          href={`/app/founder/?id=${event.founderId}`}
                          prefetch={false}
                          className="btn btn-ghost -ml-2.5 sm:ml-0"
                        >
                          Founder profile
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="py-6 text-sm text-ink-3">
                No tracked founders match this filter.
              </p>
            )}
            <div className="mt-3">
              <Status>{feedback}</Status>
            </div>
          </section>

          <section
            aria-labelledby="timeline-h"
            className="workspace-panel mt-5"
          >
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
              <h2 id="timeline-h" className="headline text-lg">
                Timeline
              </h2>
              <p className="num text-xs text-ink-3">
                {shown.length} {shown.length === 1 ? "event" : "events"}
              </p>
            </div>
            {shown.length ? (
              <ol className="rule-list">
                {shown.map((event) => {
                  const copy = kindCopy[event.kind];
                  const founder = founderFor(event.founderId);
                  const approvalId = event.approvalId;
                  const canConfirm =
                    event.kind === "handoff_opened" &&
                    approvalId &&
                    !all.some(
                      (item) =>
                        item.approvalId === approvalId &&
                        (item.kind === "test_confirmed" ||
                          item.kind === "test_failed"),
                    );
                  return (
                    <li
                      key={event.id}
                      className="grid grid-cols-[5.5rem_1fr] gap-4 py-3 text-sm sm:grid-cols-[9rem_1fr_auto]"
                    >
                      <time
                        dateTime={event.at}
                        className="num text-xs text-ink-3"
                      >
                        {formatTime(event.at)}
                      </time>
                      <p>
                        <span
                          className={`event-label ${event.kind === "outcome_recorded" ? "event-outcome" : ""}`}
                        >
                          {copy.label}
                        </span>
                        <span className="text-ink-2">
                          {" "}
                          , {founder?.name ?? event.founderId}
                        </span>
                        {event.kind === "outcome_recorded" && (
                          <span className="block text-xs text-ink-3">
                            {event.outcome}
                          </span>
                        )}
                        {canConfirm && (
                          <button
                            type="button"
                            className="btn btn-ghost mt-1"
                            onClick={() =>
                              void mutate(() =>
                                workspace().testEmail.confirmReceipt(
                                  approvalId,
                                  true,
                                ),
                              )
                            }
                          >
                            I received this test in my inbox
                          </button>
                        )}
                        {event.kind === "draft_saved" && (
                          <a
                            className="btn btn-ghost mt-1"
                            href={`/app/studio/?id=${event.founderId}#draft=${event.draftId}`}
                          >
                            Open saved draft
                          </a>
                        )}
                        {copy.note && (
                          <span className="block text-xs text-mark">
                            {copy.note}
                          </span>
                        )}
                      </p>
                      <span className="num col-start-2 text-xs text-ink-3 sm:col-start-3">
                        rev {event.draftRevision}
                      </span>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="py-6 text-sm text-ink-3">
                {filter === "tests"
                  ? "No self-test events."
                  : filter === "outcomes"
                    ? "No outcomes recorded."
                    : "No matching events."}
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
