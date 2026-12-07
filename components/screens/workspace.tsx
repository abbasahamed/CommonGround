"use client";

import {
  ArrowRight,
  Bookmark,
  History,
  PenLine,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";

import type {
  Draft,
  OutreachEvent,
  Recommendation,
} from "../../src/domain/contracts";
import { useShortlist } from "../bookmarks";
import {
  DirectoryReason,
  DirectoryScore,
  humanMatchReason,
} from "../directory-match";
import {
  ErrorNotice,
  Loading,
  Monogram,
  Notice,
  OverlapMotif,
  PageHeader,
} from "../ui";
import {
  catalog,
  companyFor,
  founderFor,
  isSample,
  sampleCandidates,
  useActiveProfile,
  useAdapter,
  workspace,
} from "../workspace";

const eventLabels: Record<OutreachEvent["kind"], string> = {
  draft_saved: "Draft saved",
  handoff_opened: "Mail app handoff attempted",
  capture_received: "Captured in test inbox",
  test_confirmed: "Self-test confirmed",
  test_failed: "Self-test failed",
  outcome_recorded: "Outcome recorded",
};

function greetingForHour(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function candidateFirstName(displayName: string): string {
  const cleaned = displayName
    .replace(/^Synthetic candidate\s*·\s*/i, "")
    .replace(/\s*\(.*?\)\s*/g, " ")
    .trim();
  return cleaned.split(/\s+/)[0] || "there";
}

const subscribeEmpty = () => () => {};
const clientGreetingPrefix = () => greetingForHour(new Date().getHours());
const serverGreetingPrefix = () => "Welcome back";

export function WorkspaceScreen() {
  const { profile, state: profileState, select } = useActiveProfile();
  const { count: shortlistCount } = useShortlist();
  const timeGreeting = useSyncExternalStore(
    subscribeEmpty,
    clientGreetingPrefix,
    serverGreetingPrefix,
  );

  const [events] = useAdapter<OutreachEvent[]>(
    () => workspace().outreach.list(),
    [],
  );
  const [recommendations] = useAdapter<Recommendation[]>(
    () =>
      profileState.state === "loading"
        ? new Promise<never>(() => {})
        : profile
          ? workspace().discovery.list(profile)
          : Promise.resolve({ state: "empty", message: "No active profile." }),
    [
      profileState.state === "loading" ? "loading" : "settled",
      profile?.id,
      profile?.revision,
    ],
  );

  const allEvents = events.state === "ready" ? events.data : [];
  const draftFounderIds = [
    ...new Set(
      allEvents
        .filter((event) => event.kind === "draft_saved")
        .map((event) => event.founderId),
    ),
  ];
  const draftKey = draftFounderIds.join(",");
  const [savedDraftsState] = useAdapter<Draft[]>(async () => {
    const ids = draftKey ? draftKey.split(",") : [];
    if (!ids.length) return { state: "ready", data: [] };
    const results = await Promise.all(
      ids.slice(0, 5).map((id) => workspace().drafts.latest(id)),
    );
    return {
      state: "ready",
      data: results.flatMap((result) =>
        result.state === "ready" ? [result.data] : [],
      ),
    };
  }, [draftKey]);
  const savedDrafts =
    savedDraftsState.state === "ready" ? savedDraftsState.data : [];

  const ranked =
    recommendations.state === "ready"
      ? recommendations.data.filter((row) => row.tier === "ranked")
      : [];
  const confirmedCount =
    profile?.evidence.filter((fact) => fact.quality === "confirmed").length ??
    0;
  const pendingCount =
    profile?.evidence.filter((fact) => fact.quality === "pending").length ?? 0;
  const incompleteProfile = Boolean(profile && ranked.length === 0);
  const featured = ranked[0];
  const featuredFounder = featured ? founderFor(featured.founderId) : undefined;
  const featuredCompany = featured ? companyFor(featured.companyId) : undefined;
  const featuredHasDraft = Boolean(
    featuredFounder && draftFounderIds.includes(featuredFounder.id),
  );

  const profileStatusText =
    profileState.state === "loading"
      ? "Checking saved profile…"
      : profileState.state === "error"
        ? "Local storage unavailable"
        : !profile
          ? "No active profile"
          : pendingCount > 0 && ranked.length === 0
            ? `${confirmedCount} confirmed · ${pendingCount} awaiting review`
            : ranked.length > 0
              ? `Ready · ${confirmedCount} confirmed`
              : `${confirmedCount} confirmed · add overlap details`;

  const nextAction =
    profileState.state === "loading"
      ? {
          heading: "Checking your workspace",
          copy: "Loading your active profile and saved progress.",
          href: "/app/discover/",
          cta: "Open discovery",
        }
      : profileState.state === "error"
        ? {
            heading: "Local profile unavailable",
            copy: profileState.error.message,
            href: "/app/profile/",
            cta: "Check profile",
          }
        : !profile
          ? {
              heading: "Start with your profile",
              copy: "Import a resume PDF locally, add your background, or explore with a sample profile.",
              href: "/app/profile/",
              cta: "Create or import profile",
            }
          : {
              heading:
                pendingCount > 0
                  ? "Confirm your pending facts"
                  : "Add confirmed profile details",
              copy:
                pendingCount > 0
                  ? `You have ${pendingCount} extracted or edited fact${pendingCount === 1 ? "" : "s"} awaiting review before matching.`
                  : "Add confirmed skills, projects, preferred roles, or industries to score and rank founders.",
              href: "/app/profile/",
              cta: "Complete profile",
            };

  const firstName = profile ? candidateFirstName(profile.displayName) : "";

  return (
    <div className="min-w-0">
      <PageHeader
        title={
          profile ? `${timeGreeting}, ${firstName}.` : "Welcome to CommonGround"
        }
        lede={
          profile
            ? `${isSample(profile) ? "Sample profile (demo data)" : profile.displayName} · ${profileStatusText}`
            : "Match your background with founders and write introductions grounded in public sources."
        }
      />

      {/* CampusOne Today 2-column composition */}
      <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-9">
        {/* Primary Column: Signature Featured Card + Recommended Founders */}
        <div className="flex min-w-0 flex-col gap-7">
          {featured && featuredFounder && featuredCompany ? (
            <section
              aria-labelledby="featured-founder-h"
              className="featured-founder-card p-5 sm:p-6"
            >
              <div className="featured-founder-rings" aria-hidden="true" />
              <div className="relative flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-medium text-white/80">
                  <OverlapMotif size={16} tone="inverse" />
                  Featured match
                </span>
                <span className="num rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-medium text-white/95 ring-1 ring-white/15">
                  {Math.round(featured.fit ?? 0)} fit ·{" "}
                  {Math.round(featured.coverage * 100)}% coverage
                  {featured.coverage < 0.5 ? " · Limited evidence" : ""}
                </span>
              </div>

              <div className="featured-founder-divider relative my-4" />

              <div className="relative flex items-start gap-3.5 sm:gap-4">
                <Monogram
                  name={featuredFounder.name}
                  size={48}
                  tone="inverse"
                />
                <div className="min-w-0">
                  <h2
                    id="featured-founder-h"
                    className="font-serif text-[1.625rem] leading-[1.08] font-normal tracking-[-0.02em] text-white sm:text-[1.875rem]"
                  >
                    {featuredFounder.name}
                  </h2>
                  <p className="mt-1 text-sm text-white/80">
                    {featuredFounder.role}, {featuredCompany.name}
                    {featuredCompany.location
                      ? ` · ${featuredCompany.location}`
                      : ""}
                  </p>
                </div>
              </div>

              <p className="relative mt-4 max-w-[54ch] text-sm leading-relaxed text-white/90">
                {humanMatchReason(featured)}
              </p>

              <div className="relative mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/app/studio/?id=${featuredFounder.id}`}
                    prefetch={false}
                    className="btn btn-featured-primary"
                  >
                    <PenLine aria-hidden className="size-4" />
                    {featuredHasDraft
                      ? "Resume introduction"
                      : "Write an introduction"}
                  </Link>
                  <Link
                    href={`/app/founder/?id=${featuredFounder.id}`}
                    prefetch={false}
                    className="btn btn-featured-secondary"
                  >
                    Inspect common ground
                  </Link>
                </div>
                <Link
                  href="/app/discover/"
                  className="inline-flex min-h-9 items-center gap-1 text-xs font-medium text-white/80 hover:text-white hover:underline"
                >
                  Open discovery <ArrowRight aria-hidden className="size-3.5" />
                </Link>
              </div>
            </section>
          ) : (
            <section
              aria-labelledby="next-step"
              className="rounded-[1.75rem] bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-medium text-ink-3">
                  <OverlapMotif size={16} />
                  Getting started
                </span>
                <span className="num text-xs font-medium text-ink-3">
                  {catalog.founders.length} founders cataloged
                </span>
              </div>
              <h2
                id="next-step"
                className="mt-3 text-[1.375rem] leading-tight font-semibold tracking-[-0.025em] text-ink"
              >
                {nextAction.heading}
              </h2>
              <p className="mt-1.5 max-w-[52ch] text-sm leading-relaxed text-ink-2">
                {nextAction.copy}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
                <Link className="btn btn-primary" href={nextAction.href}>
                  {nextAction.cta} <ArrowRight aria-hidden size={16} />
                </Link>
                {profileState.state === "empty" &&
                  sampleCandidates.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => select(sample.id)}
                    >
                      {sample.displayName.replace(
                        "Synthetic candidate · ",
                        "Sample: ",
                      )}
                    </button>
                  ))}
                {incompleteProfile && (
                  <Link className="btn btn-secondary" href="/app/discover/">
                    Open discovery
                  </Link>
                )}
              </div>
            </section>
          )}

          <section aria-labelledby="rec-h" className="min-w-0">
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <div className="min-w-0">
                <h2
                  id="rec-h"
                  className="text-[1.0625rem] font-semibold tracking-[-0.02em] text-ink"
                >
                  Recommended founders
                </h2>
                <p className="mt-0.5 text-[13px] text-ink-3">
                  {profile
                    ? "Recommended for you"
                    : "Explore matches once an active profile is selected."}
                </p>
              </div>
              {ranked.length > 0 && (
                <Link
                  href="/app/discover/"
                  className="inline-flex min-h-9 shrink-0 items-center text-[13px] font-semibold text-accent hover:underline"
                >
                  View all {ranked.length} ranked
                </Link>
              )}
            </div>

            {profileState.state === "loading" ||
            recommendations.state === "loading" ? (
              <Loading label="Checking recommendations" />
            ) : profileState.state === "error" ? (
              <ErrorNotice
                error={profileState.error}
                action={
                  <Link className="btn btn-secondary" href="/app/profile/">
                    Check profile
                  </Link>
                }
              />
            ) : recommendations.state === "error" ? (
              <ErrorNotice error={recommendations.error} />
            ) : !profile ? (
              <Notice
                title="No profile selected"
                action={
                  <Link className="btn btn-secondary" href="/app/profile/">
                    Open profile
                  </Link>
                }
              >
                Create a personal profile or try a sample above to see ranked
                matches.
              </Notice>
            ) : ranked.length === 0 ? (
              <Notice
                title="No ranked matches yet"
                action={
                  <Link className="btn btn-secondary" href="/app/discover/">
                    Explore all {catalog.founders.length}
                  </Link>
                }
              >
                {pendingCount > 0
                  ? `${pendingCount} profile fact${pendingCount === 1 ? " is" : "s are"} awaiting confirmation.`
                  : "No catalog founders met the evidence coverage floor yet."}
              </Notice>
            ) : (
              <ol className="rule-list rounded-[1.375rem] bg-surface px-4 shadow-[var(--shadow-card)] sm:px-5">
                {ranked.slice(0, 5).map((row) => {
                  const founder = founderFor(row.founderId);
                  const company = companyFor(row.companyId);
                  if (!founder || !company) return null;
                  const hasDraft = draftFounderIds.includes(founder.id);
                  return (
                    <li
                      key={founder.id}
                      className="workspace-row-link -mx-2 grid gap-3 rounded-lg px-2 py-3 hover:bg-paper/60 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <Monogram name={founder.name} size={36} />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-baseline gap-x-2">
                            <Link
                              href={`/app/founder/?id=${founder.id}`}
                              prefetch={false}
                              className="inline-flex min-h-9 items-center font-semibold tracking-[-0.015em] text-ink hover:text-accent hover:underline"
                            >
                              {founder.name}
                            </Link>
                            <span className="text-xs text-ink-3">
                              {founder.role}, {company.name}
                              {company.location ? ` · ${company.location}` : ""}
                            </span>
                          </div>
                          <div className="mt-0.5">
                            <DirectoryReason row={row} />
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-3 sm:justify-end">
                        <DirectoryScore row={row} />
                        <Link
                          href={`/app/studio/?id=${founder.id}`}
                          prefetch={false}
                          className="btn btn-ghost min-h-10 shrink-0 text-xs"
                        >
                          <PenLine aria-hidden className="size-3.5" />
                          {hasDraft ? "Resume" : "Draft"}
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>

        {/* Secondary Column: Compact Hairline Overview + Drafts & Activity */}
        <div className="flex min-w-0 flex-col gap-6">
          <section
            aria-label="Workspace overview"
            className="rounded-[1.25rem] bg-surface shadow-[var(--shadow-card)]"
          >
            <div className="grid grid-cols-2 divide-x divide-y divide-line">
              <Link
                href="/app/discover/"
                className="workspace-row-link block p-4 hover:bg-paper/60"
              >
                <span className="text-xs font-medium text-ink-3">Ranked</span>
                <p className="num mt-1.5 text-[1.75rem] leading-none font-light tracking-[-0.04em] text-ink">
                  {profile ? ranked.length : 0}
                </p>
                <span className="mt-1.5 block text-[11px] text-ink-3">
                  {profile ? ranked.length : 0} of {catalog.founders.length}{" "}
                  ranked
                </span>
              </Link>

              <Link
                href="/app/introductions/"
                className="workspace-row-link block p-4 hover:bg-paper/60"
              >
                <span className="text-xs font-medium text-ink-3">Drafts</span>
                <p className="num mt-1.5 text-[1.75rem] leading-none font-light tracking-[-0.04em] text-ink">
                  {draftFounderIds.length}
                </p>
                <span className="mt-1.5 block text-[11px] text-ink-3">
                  {draftFounderIds.length} saved{" "}
                  {draftFounderIds.length === 1 ? "draft" : "drafts"}
                </span>
              </Link>

              <Link
                href="/app/shortlist/"
                className="workspace-row-link block p-4 hover:bg-paper/60"
              >
                <span className="text-xs font-medium text-ink-3">
                  Shortlist
                </span>
                <p className="num mt-1.5 text-[1.75rem] leading-none font-light tracking-[-0.04em] text-ink">
                  {shortlistCount}
                </p>
                <span className="mt-1.5 block text-[11px] text-ink-3">
                  {shortlistCount} saved{" "}
                  {shortlistCount === 1 ? "founder" : "founders"}
                </span>
              </Link>

              <Link
                href="/app/tracker/"
                className="workspace-row-link block p-4 hover:bg-paper/60"
              >
                <span className="text-xs font-medium text-ink-3">Outreach</span>
                <p className="num mt-1.5 text-[1.75rem] leading-none font-light tracking-[-0.04em] text-ink">
                  {allEvents.length}
                </p>
                <span className="mt-1.5 block text-[11px] text-ink-3">
                  {allEvents.length
                    ? `${allEvents.length} recorded ${allEvents.length === 1 ? "event" : "events"}`
                    : "No activity yet"}
                </span>
              </Link>
            </div>
          </section>

          <Link
            href="/app/profile/"
            className="flex items-center justify-between gap-3 border-y border-line py-3 text-sm transition-colors hover:text-accent"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <UserRound aria-hidden className="size-4 shrink-0 text-accent" />
              <span className="truncate font-medium text-ink">
                {profile
                  ? profile.displayName.replace("Synthetic candidate · ", "")
                  : "Candidate profile"}
              </span>
              <span className="truncate text-xs text-ink-3">
                {profileStatusText}
              </span>
            </span>
            <ArrowRight aria-hidden className="size-4 shrink-0 text-ink-3" />
          </Link>

          <section aria-labelledby="drafts-h" className="min-w-0">
            <div className="mb-2.5 flex items-baseline justify-between gap-2">
              <h2
                id="drafts-h"
                className="text-[1.0625rem] font-semibold tracking-[-0.02em] text-ink"
              >
                Saved drafts
              </h2>
              <Link
                href="/app/introductions/"
                className="inline-flex min-h-9 items-center text-[13px] font-semibold text-accent hover:underline"
              >
                All introductions
              </Link>
            </div>
            {events.state === "loading" ? (
              <Loading label="Loading drafts" />
            ) : savedDrafts.length ? (
              <ul className="rule-list rounded-[1.25rem] bg-surface px-4 shadow-[var(--shadow-card)]">
                {savedDrafts.map((draft) => {
                  const founder = founderFor(draft.founderId);
                  const company = founder && companyFor(founder.companyId);
                  return (
                    <li key={draft.id} className="py-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-start gap-2.5">
                          <Monogram
                            name={founder?.name ?? draft.founderId}
                            size={32}
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-ink">
                              {founder?.name ?? draft.founderId}
                              {company && (
                                <span className="font-normal text-ink-3">
                                  {" "}
                                  · {company.name}
                                </span>
                              )}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-ink-2">
                              {draft.subject}
                            </p>
                            <p className="num mt-0.5 text-[11px] text-ink-3">
                              rev {draft.revision} ·{" "}
                              {draft.origin === "user_edited"
                                ? "edited by you"
                                : "template"}
                            </p>
                          </div>
                        </div>
                        <a
                          href={`/app/studio/?id=${draft.founderId}#draft=${draft.id}`}
                          className="btn btn-secondary min-h-9 shrink-0 px-3 text-xs"
                        >
                          Resume draft
                        </a>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="flex items-center justify-between gap-3 border-t border-line py-3">
                <p className="flex items-center gap-2 text-sm text-ink-3">
                  <Bookmark
                    aria-hidden
                    className="size-4 shrink-0 text-ink-3"
                  />
                  No saved drafts yet.
                </p>
                <Link
                  href="/app/discover/"
                  className="shrink-0 text-xs font-semibold text-accent hover:underline"
                >
                  Start an introduction
                </Link>
              </div>
            )}
          </section>

          <section aria-labelledby="activity-h" className="min-w-0">
            <div className="mb-2.5 flex items-baseline justify-between gap-2">
              <h2
                id="activity-h"
                className="text-[1.0625rem] font-semibold tracking-[-0.02em] text-ink"
              >
                Recent activity
              </h2>
              <Link
                href="/app/tracker/"
                className="inline-flex min-h-9 items-center text-[13px] font-semibold text-accent hover:underline"
              >
                Open tracker
              </Link>
            </div>
            {events.state === "loading" ? (
              <Loading label="Loading activity" />
            ) : events.state === "error" ? (
              <ErrorNotice error={events.error} />
            ) : allEvents.length ? (
              <ol className="rule-list rounded-[1.25rem] bg-surface px-4 shadow-[var(--shadow-card)]">
                {allEvents.slice(0, 5).map((event) => {
                  const founder = founderFor(event.founderId);
                  return (
                    <li
                      key={event.id}
                      className="flex items-baseline justify-between gap-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-ink">
                          {eventLabels[event.kind]}
                        </span>
                        <span className="text-ink-2">
                          {" "}
                          · {founder?.name ?? event.founderId}
                        </span>
                        {event.kind === "outcome_recorded" && (
                          <span className="text-ink-3"> ({event.outcome})</span>
                        )}
                      </div>
                      <time
                        dateTime={event.at}
                        className="num shrink-0 text-ink-3"
                      >
                        {new Date(event.at).toLocaleString([], {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </time>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <div className="flex items-center justify-between gap-3 border-t border-line py-3">
                <p className="flex items-center gap-2 text-sm text-ink-3">
                  <History aria-hidden className="size-4 shrink-0 text-ink-3" />
                  No outreach yet.
                </p>
                <Link
                  href="/app/tracker/"
                  className="shrink-0 text-xs font-semibold text-accent hover:underline"
                >
                  View tracker
                </Link>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
