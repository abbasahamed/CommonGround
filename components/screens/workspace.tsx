"use client";

import {
  ArrowRight,
  Compass,
  FileText,
  ListChecks,
  PenLine,
  UserRound,
} from "lucide-react";
import Link from "next/link";

import type {
  Draft,
  OutreachEvent,
  Recommendation,
} from "../../src/domain/contracts";
import { DirectoryReason, DirectoryScore } from "../directory-match";
import { ErrorNotice, Loading, Notice, PageHeader } from "../ui";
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

export function WorkspaceScreen() {
  const { profile, state: profileState, select } = useActiveProfile();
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

  const profileStatusText =
    profileState.state === "loading"
      ? "Checking saved profile…"
      : profileState.state === "error"
        ? "Local storage unavailable"
        : !profile
          ? "No active profile"
          : pendingCount > 0 && ranked.length === 0
            ? `${confirmedCount} confirmed · ${pendingCount} awaiting confirmation`
            : ranked.length > 0
              ? `Ready · ${confirmedCount} confirmed ${confirmedCount === 1 ? "fact" : "facts"}`
              : `${confirmedCount} confirmed ${confirmedCount === 1 ? "fact" : "facts"} · needs overlap`;

  const nextAction =
    profileState.state === "loading"
      ? {
          heading: "Checking your workspace",
          copy: "Loading your active profile and local progress in this browser.",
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
              copy: "Import a CV PDF, enter your background manually, or explore with a clearly labeled synthetic sample.",
              href: "/app/profile/",
              cta: "Create or import profile",
            }
          : incompleteProfile
            ? {
                heading:
                  pendingCount > 0
                    ? "Confirm your pending facts"
                    : "Add confirmed profile details",
                copy:
                  pendingCount > 0
                    ? `You have ${pendingCount} extracted or edited fact${pendingCount === 1 ? "" : "s"} awaiting confirmation. Only confirmed facts rank founders.`
                    : "Add confirmed skills, projects, preferred roles, or industries to score and rank founders.",
                href: "/app/profile/",
                cta: "Complete profile",
              }
            : {
                heading: `${ranked.length} ranked founder${ranked.length === 1 ? "" : "s"} ready`,
                copy: "Inspect the source evidence behind each match, review contact routes, and prepare a grounded introduction.",
                href: "/app/discover/",
                cta: "Open discovery",
              };

  return (
    <div>
      <PageHeader
        title="Workspace"
        lede="Find a founder and prepare an introduction."
      />

      {/* Next-action banner + catalog count */}
      <section aria-labelledby="next-step" className="workspace-next">
        <div>
          <p className="eyebrow mb-2">Your next step</p>
          <h2 id="next-step" className="headline text-3xl">
            {nextAction.heading}
          </h2>
          <p className="mt-2 max-w-[48ch] text-sm text-ink-2">
            {nextAction.copy}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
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
                Explore all {catalog.founders.length} founders
              </Link>
            )}
          </div>
        </div>
        <div className="workspace-catalog">
          <Compass aria-hidden size={22} />
          <strong>{catalog.founders.length}</strong>
          <span>founders with public sources</span>
        </div>
      </section>

      {/* Real counts strip */}
      <section
        aria-label="Workspace overview"
        className="mt-4 grid gap-3 sm:grid-cols-3"
      >
        <Link href="/app/profile/" className="overview-link workspace-panel">
          <UserRound aria-hidden size={20} />
          <h2 className="headline text-lg">Candidate profile</h2>
          <p className="break-words text-sm font-medium text-ink">
            {profileState.state === "loading"
              ? "Loading profile…"
              : profileState.state === "error"
                ? "Unavailable"
                : (profile?.displayName.replace("Synthetic candidate · ", "") ??
                  "No active profile")}
            {profile && isSample(profile) && (
              <span className="text-mark"> (synthetic)</span>
            )}
          </p>
          <p className="text-xs text-ink-3">{profileStatusText}</p>
          <ArrowRight aria-hidden size={17} className="overview-arrow" />
        </Link>

        <Link href="/app/discover/" className="overview-link workspace-panel">
          <Compass aria-hidden size={20} />
          <h2 className="headline text-lg">Ranked matches</h2>
          <p className="num text-sm font-medium text-ink">
            {profile
              ? `${ranked.length} of ${catalog.founders.length} ranked`
              : `${catalog.founders.length} in catalog`}
          </p>
          <p className="text-xs text-ink-3">
            {profile
              ? ranked.length > 0
                ? "Ordered by supported weighted points"
                : "All founders available in Explore"
              : "Select or create a profile to rank"}
          </p>
          <ArrowRight aria-hidden size={17} className="overview-arrow" />
        </Link>

        <Link href="/app/tracker/" className="overview-link workspace-panel">
          <ListChecks aria-hidden size={20} />
          <h2 className="headline text-lg">Outreach tracker</h2>
          <p className="num text-sm font-medium text-ink">
            {draftFounderIds.length
              ? `${draftFounderIds.length} saved draft${draftFounderIds.length === 1 ? "" : "s"}`
              : "0 saved drafts"}
          </p>
          <p className="text-xs text-ink-3">
            {allEvents.length
              ? `${allEvents.length} recorded local event${allEvents.length === 1 ? "" : "s"}`
              : "No activity recorded yet"}
          </p>
          <ArrowRight aria-hidden size={17} className="overview-arrow" />
        </Link>
      </section>

      {/* Primary content: Recommended founders + Drafts & activity */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(18rem,1fr)]">
        <section aria-labelledby="rec-h" className="workspace-panel">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3">
            <div>
              <h2 id="rec-h" className="headline text-lg">
                Recommended founders
              </h2>
              <p className="text-xs text-ink-3">
                {profile
                  ? `Evidence-led matches for ${profile.displayName.replace("Synthetic candidate · ", "")}${isSample(profile) ? " (synthetic)" : ""}.`
                  : "Matches appear once an active profile is selected."}
              </p>
            </div>
            {ranked.length > 0 && (
              <Link
                href="/app/discover/"
                className="inline-flex min-h-11 items-center text-xs font-semibold text-accent hover:underline sm:min-h-9"
              >
                View all {ranked.length} ranked
              </Link>
            )}
          </div>

          {profileState.state === "loading" ||
          recommendations.state === "loading" ? (
            <Loading label="Checking recommendations" />
          ) : profileState.state === "error" ? (
            <div className="pt-4">
              <ErrorNotice
                error={profileState.error}
                action={
                  <Link className="btn btn-secondary" href="/app/profile/">
                    Check profile
                  </Link>
                }
              />
            </div>
          ) : recommendations.state === "error" ? (
            <div className="pt-4">
              <ErrorNotice error={recommendations.error} />
            </div>
          ) : !profile ? (
            <div className="pt-4">
              <Notice
                title="No profile selected"
                action={
                  <Link className="btn btn-secondary" href="/app/profile/">
                    Open profile
                  </Link>
                }
              >
                Create a personal profile or choose a synthetic sample above to
                see ranked founder recommendations.
              </Notice>
            </div>
          ) : ranked.length === 0 ? (
            <div className="pt-4">
              <Notice
                title="No ranked matches yet"
                action={
                  <Link className="btn btn-secondary" href="/app/discover/">
                    Browse Explore
                  </Link>
                }
              >
                {pendingCount > 0
                  ? `${pendingCount} profile fact${pendingCount === 1 ? " is" : "s are"} still awaiting confirmation.`
                  : "No catalog founders met the evidence coverage floor for this profile yet."}
              </Notice>
            </div>
          ) : (
            <ol className="rule-list">
              {ranked.slice(0, 5).map((row) => {
                const founder = founderFor(row.founderId);
                const company = companyFor(row.companyId);
                if (!founder || !company) return null;
                const hasDraft = draftFounderIds.includes(founder.id);
                return (
                  <li
                    key={founder.id}
                    className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <Link
                          href={`/app/founder/?id=${founder.id}`}
                          prefetch={false}
                          className="headline inline-flex min-h-11 items-center text-base hover:text-accent hover:underline sm:min-h-9"
                        >
                          {founder.name}
                        </Link>
                        <span className="text-xs text-ink-3">
                          {founder.role}, {company.name}
                          {company.location ? ` · ${company.location}` : ""}
                        </span>
                      </div>
                      <div className="mt-1">
                        <DirectoryReason row={row} />
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <DirectoryScore row={row} />
                      <Link
                        href={`/app/studio/?id=${founder.id}`}
                        prefetch={false}
                        className="btn btn-ghost min-h-11 shrink-0 text-xs sm:min-h-10"
                      >
                        <PenLine aria-hidden className="size-3.5" />
                        {hasDraft ? "Resume draft" : "Draft"}
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        <div className="min-w-0 space-y-5">
          <section aria-labelledby="drafts-h" className="workspace-panel">
            <div className="flex items-baseline justify-between gap-2 border-b border-line pb-3">
              <h2 id="drafts-h" className="headline text-lg">
                Saved drafts
              </h2>
              <Link
                href="/app/tracker/?show=drafts"
                className="inline-flex min-h-11 items-center text-xs font-semibold text-accent hover:underline sm:min-h-9"
              >
                All in tracker
              </Link>
            </div>
            {events.state === "loading" ? (
              <Loading label="Loading drafts" />
            ) : savedDrafts.length ? (
              <ul className="rule-list">
                {savedDrafts.map((draft) => {
                  const founder = founderFor(draft.founderId);
                  const company = founder && companyFor(founder.companyId);
                  return (
                    <li key={draft.id} className="py-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-ink">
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
                          <p className="num mt-1 text-[11px] text-ink-3">
                            rev {draft.revision} ·{" "}
                            {draft.origin === "user_edited"
                              ? "edited by you"
                              : "template"}
                          </p>
                        </div>
                        <a
                          href={`/app/studio/?id=${draft.founderId}#draft=${draft.id}`}
                          className="btn btn-secondary min-h-11 shrink-0 px-3 text-xs sm:min-h-10"
                        >
                          <FileText aria-hidden className="size-3.5" /> Resume
                          draft
                        </a>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="pt-4 text-sm text-ink-3">
                No saved drafts yet. Open a founder to start an introduction.
              </p>
            )}
          </section>

          <section aria-labelledby="activity-h" className="workspace-panel">
            <div className="flex items-baseline justify-between gap-2 border-b border-line pb-3">
              <h2 id="activity-h" className="headline text-lg">
                Recent activity
              </h2>
              <Link
                href="/app/tracker/"
                className="inline-flex min-h-11 items-center text-xs font-semibold text-accent hover:underline sm:min-h-9"
              >
                Open tracker
              </Link>
            </div>
            {events.state === "loading" ? (
              <Loading label="Loading activity" />
            ) : events.state === "error" ? (
              <div className="pt-4">
                <ErrorNotice error={events.error} />
              </div>
            ) : allEvents.length ? (
              <ol className="rule-list">
                {allEvents.slice(0, 5).map((event) => {
                  const founder = founderFor(event.founderId);
                  return (
                    <li
                      key={event.id}
                      className="flex items-baseline justify-between gap-3 py-3 text-xs"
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
              <p className="pt-4 text-sm text-ink-3">
                No local activity yet. Self-tests and manually recorded founder
                outcomes are tracked separately here.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
