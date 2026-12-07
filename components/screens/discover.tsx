"use client";

import { ArrowUpRight, ChevronDown, ChevronUp, Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import type { Recommendation } from "../../src/domain/contracts";
import { BookmarkButton } from "../bookmarks";
import { ErrorNotice, Loading, Monogram, Notice } from "../ui";
import { DirectoryReason, DirectoryScore } from "../directory-match";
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

const industries = [
  ...new Set(catalog.companies.flatMap((c) => c.industries)),
].sort();
const locations = [
  ...new Set(
    catalog.companies.flatMap((c) => (c.location ? [c.location] : [])),
  ),
].sort();

function SamplePicker() {
  const { select } = useActiveProfile();
  return (
    <div className="flex flex-wrap gap-2">
      {sampleCandidates.map((sample) => (
        <button
          key={sample.id}
          type="button"
          className="btn btn-secondary"
          onClick={() => select(sample.id)}
        >
          {sample.displayName.replace("Synthetic candidate · ", "Sample: ")}
        </button>
      ))}
      <Link href="/app/profile/" className="btn btn-ghost">
        Create my profile
      </Link>
    </div>
  );
}

function Row({
  row,
  rank,
  query,
}: {
  row: Recommendation;
  rank?: number;
  query: string;
}) {
  const founder = founderFor(row.founderId)!;
  const company = companyFor(row.companyId)!;
  const href = `/app/founder/?id=${founder.id}${query ? `&from=${encodeURIComponent(query)}` : ""}`;
  return (
    <li className={`directory-row ${rank ? "" : "directory-explore-row"}`}>
      <div
        className="directory-person flex min-w-0 items-start gap-3"
        data-directory-cell="founder"
      >
        <Monogram name={founder.name} size={36} />
        <div className="min-w-0">
          <h3 className="directory-name">
            <Link
              className="directory-row-link"
              href={href}
              prefetch={false}
              onClick={() => {
                try {
                  sessionStorage.setItem(
                    "cg-discover-scroll",
                    JSON.stringify({ query, y: window.scrollY }),
                  );
                } catch {
                  /* Scroll restoration is optional in private browsing. */
                }
              }}
            >
              {founder.name}
            </Link>
          </h3>
          <p className="mt-1 text-xs leading-snug text-ink-3">
            {founder.role}
            {company.location ? `, ${company.location}` : ""}
          </p>
        </div>
      </div>
      <div className="directory-company min-w-0" data-directory-cell="company">
        <p className="text-sm font-semibold leading-tight">{company.name}</p>
        <p className="directory-description mt-1 text-xs leading-snug text-ink-2">
          {company.description}
        </p>
      </div>
      <div className="directory-reason min-w-0" data-directory-cell="reason">
        <DirectoryReason row={row} />
      </div>
      <div className="directory-metric" data-directory-cell="score">
        <DirectoryScore row={row} />
      </div>
      <div className="directory-actions" data-directory-cell="action">
        <BookmarkButton
          founderId={founder.id}
          founderName={founder.name}
          variant="icon"
        />
        <span className="directory-action" aria-hidden>
          <ArrowUpRight className="size-4" />
        </span>
      </div>
    </li>
  );
}

export function DiscoverHeader() {
  const { profile, state } = useActiveProfile();
  return (
    <header className="directory-heading">
      <div>
        <h1 className="directory-title">Founder discovery</h1>
        <p className="mt-1 text-sm text-ink-2">
          Find Indian startup founders by their work.
        </p>
      </div>
      <Link href="/app/profile/" className="directory-profile min-h-11">
        <span className="text-xs text-ink-3">
          {state.state === "loading"
            ? "Active profile"
            : state.state === "error"
              ? "Profile unavailable · Check profile"
              : profile
                ? "Matching as · Edit profile"
                : "No active profile"}
        </span>
        <span>
          <strong>
            {state.state === "loading"
              ? "Loading profile…"
              : state.state === "error"
                ? "Retry in profile"
                : profile
                  ? profile.displayName.replace("Synthetic candidate · ", "")
                  : "Open profile"}
          </strong>
          {profile && isSample(profile) && (
            <span className="text-xs text-mark">(synthetic)</span>
          )}
        </span>
      </Link>
    </header>
  );
}

export function DiscoverScreen() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const searchInput = useRef<HTMLInputElement>(null);
  const { profile, state: profileState } = useActiveProfile();
  const [exploreExpanded, setExploreExpanded] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 48rem)");
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  const filters = useMemo(
    () => ({
      search: params.get("q") ?? undefined,
      industry: params.get("industry") ?? undefined,
      location: params.get("location") ?? undefined,
    }),
    [params],
  );
  const [result] = useAdapter<Recommendation[]>(
    () =>
      profileState.state === "loading"
        ? new Promise<never>(() => {})
        : workspace().discovery.list(profile, filters),
    [
      profileState.state === "loading" ? "loading" : "settled",
      profile?.id,
      profile?.revision,
      filters.search,
      filters.industry,
      filters.location,
    ],
  );

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, {
      scroll: false,
    });
  };
  const clearFilters = () => {
    if (searchInput.current) searchInput.current.value = "";
    router.replace(pathname, { scroll: false });
  };
  const hasFilters = Boolean(
    filters.search || filters.industry || filters.location,
  );
  const query = params.toString();

  useEffect(() => {
    if (result.state !== "ready" || profileState.state === "loading") return;
    try {
      const raw = sessionStorage.getItem("cg-discover-scroll");
      if (!raw) return;
      const position = JSON.parse(raw) as { query: string; y: number };
      if (position.query !== query) return;
      const frame = requestAnimationFrame(() => {
        sessionStorage.removeItem("cg-discover-scroll");
        window.scrollTo({ top: position.y, behavior: "instant" });
      });
      return () => cancelAnimationFrame(frame);
    } catch {
      /* A blocked or invalid session value cannot block discovery. */
    }
  }, [query, result.state, profileState.state]);

  const rows = result.state === "ready" ? result.data : [];
  const ranked = rows.filter((row) => row.tier === "ranked");
  const explore = rows.filter((row) => row.tier === "explore");
  const canCollapseExplore =
    !isDesktop && !hasFilters && ranked.length > 0 && explore.length > 0;
  const showExplore = !canCollapseExplore || exploreExpanded;
  const pendingProfileFacts =
    profile?.evidence.filter((fact) => fact.quality === "pending").length ?? 0;

  return (
    <div>
      {/* Filters */}
      <form
        role="search"
        aria-label="Filter founders"
        onSubmit={(event) => event.preventDefault()}
        className="directory-toolbar"
      >
        <label className="relative col-span-2 md:col-span-1">
          <span className="sr-only">Search founder, role or company</span>
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3"
          />
          <input
            ref={searchInput}
            type="search"
            className="field pl-9"
            placeholder="Founder, role or company"
            defaultValue={filters.search}
            onChange={(event) => setParam("q", event.target.value)}
          />
        </label>
        <label>
          <span className="sr-only">Industry</span>
          <select
            className="field"
            value={filters.industry ?? ""}
            onChange={(event) => setParam("industry", event.target.value)}
          >
            <option value="">All industries</option>
            {industries.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Startup location</span>
          <select
            className="field"
            value={filters.location ?? ""}
            onChange={(event) => setParam("location", event.target.value)}
          >
            <option value="">All locations</option>
            {locations.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        {hasFilters && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={clearFilters}
          >
            <X aria-hidden className="size-4" /> Clear
          </button>
        )}
      </form>

      {profileState.state === "error" && (
        <div className="mt-8">
          <ErrorNotice
            error={profileState.error}
            action={
              <Link className="btn btn-secondary" href="/app/profile/">
                Open profile
              </Link>
            }
          />
        </div>
      )}

      {profileState.state === "empty" && (
        <div className="mt-8">
          <Notice
            title="Rank founders against a profile"
            action={<SamplePicker />}
          >
            Samples are synthetic and clearly labelled. Your own profile stays
            in this browser.
          </Notice>
        </div>
      )}

      {profile &&
        result.state === "ready" &&
        ranked.length === 0 &&
        !hasFilters && (
          <div className="mt-6">
            <Notice
              title="All founders are in Explore for this profile"
              action={
                <Link className="btn btn-secondary" href="/app/profile/">
                  Update profile
                </Link>
              }
            >
              {pendingProfileFacts > 0
                ? `${pendingProfileFacts} fact${pendingProfileFacts === 1 ? " is" : "s are"} still awaiting confirmation. Confirm facts or add skills, roles, or industries to score matches.`
                : "No founders matched your confirmed profile facts above the evidence threshold yet. Add skills, projects, or preferred industries to rank matches."}
            </Notice>
          </div>
        )}

      <div aria-live="polite">
        {result.state === "loading" && <Loading label="Ranking founders" />}
        {result.state === "error" && (
          <div className="mt-8">
            <ErrorNotice
              error={result.error}
              action={
                <Link className="btn btn-secondary" href="/app/profile/">
                  Check profile
                </Link>
              }
            />
          </div>
        )}
        {result.state === "empty" && (
          <div className="mt-8">
            <Notice
              title="No founders match these filters"
              action={
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={clearFilters}
                >
                  Clear filters
                </button>
              }
            >
              The catalog has {catalog.founders.length} founders. Location
              filters match the startup&apos;s listed city only.
            </Notice>
          </div>
        )}
      </div>

      {rows.length > 0 && (
        <div className="directory-results-nav">
          <nav
            aria-label="Result sections"
            className="flex flex-wrap items-center gap-2"
          >
            {ranked.length > 0 && (
              <a
                className="directory-tab"
                href="#ranked-heading"
                aria-label={`Jump to Ranked ${ranked.length}`}
              >
                Ranked <span>{ranked.length}</span>
              </a>
            )}
            {explore.length > 0 && (
              <a
                className="directory-tab"
                href="#explore-heading"
                aria-label={`Jump to Explore ${explore.length}`}
              >
                Explore <span>{explore.length}</span>
              </a>
            )}
          </nav>
          <p role="status" className="text-sm text-ink-2">
            {rows.length} {rows.length === 1 ? "founder" : "founders"}
          </p>
        </div>
      )}

      {ranked.length > 0 && (
        <section aria-labelledby="ranked-heading" className="directory-section">
          <div className="directory-section-title">
            <h2 id="ranked-heading" tabIndex={-1} className="headline text-lg">
              Ranked for you
            </h2>
            <p className="text-xs text-ink-3">
              Weighted by confirmed overlap. Fit is match relevance, not hiring
              probability.
            </p>
          </div>
          <DirectoryColumns />
          <ol className="directory-rows">
            {ranked.map((row, index) => (
              <Row
                key={row.founderId}
                row={row}
                rank={index + 1}
                query={query}
              />
            ))}
          </ol>
        </section>
      )}

      {explore.length > 0 && (
        <section
          aria-labelledby="explore-heading"
          className="directory-section"
        >
          <div className="directory-section-title">
            <h2 id="explore-heading" tabIndex={-1} className="headline text-lg">
              Explore
            </h2>
            <p className="text-xs text-ink-3">
              Founders without a fit score for this profile.
            </p>
          </div>
          {canCollapseExplore && (
            <div className="mb-3">
              <button
                type="button"
                className="btn btn-secondary min-h-11"
                aria-expanded={exploreExpanded}
                aria-controls="explore-list"
                onClick={() => setExploreExpanded((value) => !value)}
              >
                {exploreExpanded ? (
                  <ChevronUp aria-hidden className="size-4" />
                ) : (
                  <ChevronDown aria-hidden className="size-4" />
                )}
                {exploreExpanded
                  ? `Hide ${explore.length} additional founders`
                  : `Explore ${explore.length} additional founders`}
              </button>
            </div>
          )}
          {showExplore && (
            <>
              <DirectoryColumns />
              <ul id="explore-list" className="directory-rows">
                {explore.map((row) => (
                  <Row key={row.founderId} row={row} query={query} />
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </div>
  );
}

function DirectoryColumns() {
  return (
    <div aria-hidden="true" className="directory-columns">
      <span>Founder</span>
      <span>Company &amp; product</span>
      <span>Match reason</span>
      <span>Fit &amp; coverage</span>
      <span />
    </div>
  );
}
