"use client";

import { ArrowRight, Search, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import type { Draft, OutreachEvent } from "../../src/domain/contracts";
import { ErrorNotice, Loading, Monogram, Notice, OverlapMotif } from "../ui";
import {
  companyFor,
  founderFor,
  useActiveProfile,
  useAdapter,
  workspace,
} from "../workspace";

type IntroFilter = "all" | "draft" | "approved";

const filterOptions: [IntroFilter, string][] = [
  ["all", "All"],
  ["draft", "Draft"],
  ["approved", "Approved"],
];

function formatDate(iso: string) {
  return new Date(iso).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

type DraftStatusInfo = {
  group: "draft" | "approved";
  label: string;
  tone: "neutral" | "accent" | "good" | "danger";
};

function deriveDraftStatus(
  draft: Draft,
  events: OutreachEvent[],
): DraftStatusInfo {
  const revEvents = events.filter(
    (e) =>
      e.founderId === draft.founderId &&
      e.draftId === draft.id &&
      e.draftRevision === draft.revision,
  );
  if (revEvents.some((e) => e.kind === "test_confirmed")) {
    return {
      group: "approved",
      label: "Reviewed & approved · Receipt confirmed",
      tone: "good",
    };
  }
  if (revEvents.some((e) => e.kind === "capture_received")) {
    return {
      group: "approved",
      label: "Reviewed & approved · Captured locally",
      tone: "good",
    };
  }
  if (revEvents.some((e) => e.kind === "handoff_opened")) {
    return {
      group: "approved",
      label: "Reviewed & approved · Handoff opened",
      tone: "accent",
    };
  }
  if (revEvents.some((e) => e.kind === "test_failed")) {
    return {
      group: "draft",
      label: "Draft · Self-test failed",
      tone: "danger",
    };
  }
  return {
    group: "draft",
    label: "Draft",
    tone: "neutral",
  };
}

export function IntroductionsScreen() {
  const { id: activeProfileId } = useActiveProfile();
  const [filter, setFilter] = useState<IntroFilter>("all");
  const [query, setQuery] = useState("");

  const [eventsState, reload] = useAdapter<OutreachEvent[]>(
    () => workspace().outreach.list(),
    [],
  );

  const allEvents = useMemo(
    () => (eventsState.state === "ready" ? eventsState.data : []),
    [eventsState],
  );

  const founderIdsKey = useMemo(
    () => [...new Set(allEvents.map((event) => event.founderId))].join(","),
    [allEvents],
  );

  const [draftsState] = useAdapter<Draft[]>(async () => {
    const ids = founderIdsKey ? founderIdsKey.split(",") : [];
    if (!ids.length) return { state: "ready", data: [] };
    const results = await Promise.all(
      ids.map((id) => workspace().drafts.latest(id)),
    );
    const list = results.flatMap((res) =>
      res.state === "ready" ? [res.data] : [],
    );
    list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return { state: "ready", data: list };
  }, [founderIdsKey]);

  const savedDrafts = useMemo(
    () => (draftsState.state === "ready" ? draftsState.data : []),
    [draftsState],
  );

  const enriched = useMemo(
    () =>
      savedDrafts.map((draft) => {
        const founder = founderFor(draft.founderId);
        const company = founder ? companyFor(founder.companyId) : undefined;
        const status = deriveDraftStatus(draft, allEvents);
        return { draft, founder, company, status };
      }),
    [savedDrafts, allEvents],
  );

  const draftCount = enriched.filter((d) => d.status.group === "draft").length;
  const approvedCount = enriched.filter(
    (d) => d.status.group === "approved",
  ).length;

  const needle = query.trim().toLowerCase();
  const visible = useMemo(
    () =>
      enriched.filter(({ draft, founder, company, status }) => {
        if (filter !== "all" && status.group !== filter) return false;
        if (!needle) return true;
        return [founder?.name, company?.name, draft.subject]
          .filter(Boolean)
          .some((text) => text!.toLowerCase().includes(needle));
      }),
    [enriched, filter, needle],
  );

  if (eventsState.state === "loading" || draftsState.state === "loading") {
    return <Loading label="Loading introductions" />;
  }

  if (eventsState.state === "error") {
    return (
      <div className="mt-6">
        <ErrorNotice
          error={eventsState.error}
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
    );
  }

  if (savedDrafts.length === 0) {
    return (
      <div className="mt-6 rounded-[1.5rem] bg-surface p-6 shadow-[var(--shadow-card)]">
        <div className="mb-2 flex items-center gap-2 text-xs font-medium text-ink-3">
          <OverlapMotif size={18} tone="muted" />
          Introductions workspace
        </div>
        <Notice
          title="No introductions yet."
          action={
            <Link className="btn btn-primary" href="/app/discover/">
              Write an introduction.
            </Link>
          }
        >
          Open any founder and save a draft in the studio to keep revisions and
          self-test readiness organized here.
        </Notice>
      </div>
    );
  }

  return (
    <div className="min-w-0">
      <section
        aria-label="Introductions controls"
        className="mt-4 flex flex-col gap-3 border-b border-line pb-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-2">
            <span className="num whitespace-nowrap">
              <strong className="font-semibold text-ink">
                {savedDrafts.length}
              </strong>{" "}
              {savedDrafts.length === 1 ? "introduction" : "introductions"}
            </span>
            <span className="num whitespace-nowrap">
              <strong className="font-semibold text-ink">{draftCount}</strong>{" "}
              {draftCount === 1 ? "draft" : "drafts"}
            </span>
            <span className="num whitespace-nowrap">
              <strong className="font-semibold text-ink">
                {approvedCount}
              </strong>{" "}
              approved
            </span>
          </div>

          <div
            role="radiogroup"
            aria-label="Filter introductions"
            className="inline-flex flex-wrap gap-1 rounded-[0.875rem] bg-sunk p-[3px]"
          >
            {filterOptions.map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={filter === value}
                onClick={() => setFilter(value)}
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
          <label className="relative min-w-0 w-full sm:max-w-xs">
            <span className="sr-only">
              Search introductions by founder, company or subject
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
              onChange={(e) => setQuery(e.target.value)}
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
        aria-labelledby="saved-introductions-heading"
        className="workspace-panel mt-5"
      >
        <div className="flex items-baseline justify-between border-b border-line pb-3">
          <h2 id="saved-introductions-heading" className="headline text-lg">
            Saved drafts
          </h2>
          <p className="num text-xs text-ink-3">
            {visible.length} of {savedDrafts.length}
          </p>
        </div>

        {visible.length === 0 ? (
          <p className="py-6 text-sm text-ink-3">
            No saved introductions match this filter.
          </p>
        ) : (
          <ul className="rule-list">
            {visible.map(({ draft, founder, company, status }) => {
              const otherProfile =
                Boolean(activeProfileId) &&
                Boolean(draft.profileId) &&
                draft.profileId !== activeProfileId;
              return (
                <li
                  key={draft.id}
                  className="grid gap-3 py-4 lg:grid-cols-[minmax(0,1.4fr)_auto] lg:items-center lg:gap-5"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <Monogram
                      name={founder?.name ?? draft.founderId}
                      size={36}
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <Link
                          href={`/app/founder/?id=${draft.founderId}`}
                          prefetch={false}
                          className="headline inline-flex min-h-9 items-center text-lg hover:text-accent hover:underline"
                        >
                          {founder?.name ?? draft.founderId}
                        </Link>
                        {company && (
                          <span className="text-sm text-ink-2">
                            {company.name}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-sm font-medium text-ink">
                        {draft.subject}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-medium ${
                            status.tone === "good"
                              ? "bg-ok/12 text-ok"
                              : status.tone === "accent"
                                ? "bg-accent-soft text-accent-strong"
                                : status.tone === "danger"
                                  ? "bg-danger/10 text-danger"
                                  : "bg-sunk text-ink-2"
                          }`}
                        >
                          {status.label}
                        </span>
                        <span className="num text-ink-3">
                          rev {draft.revision} ·{" "}
                          {draft.origin === "user_edited"
                            ? "edited by you"
                            : "template"}{" "}
                          · updated {formatDate(draft.updatedAt)}
                        </span>
                        {otherProfile && (
                          <span className="text-mark">
                            Saved under another profile
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                    <a
                      href={`/app/studio/?id=${draft.founderId}#draft=${draft.id}`}
                      className="btn btn-secondary min-h-10 px-3.5 text-xs"
                    >
                      Open draft
                      <ArrowRight aria-hidden className="size-3.5" />
                    </a>
                    <Link
                      href={`/app/founder/?id=${draft.founderId}`}
                      prefetch={false}
                      className="btn btn-ghost min-h-10 px-3 text-xs"
                    >
                      Founder profile
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
