"use client";

import { ArrowRight, PenLine, Search, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import type { Recommendation } from "../../src/domain/contracts";
import { BookmarkButton, useShortlist } from "../bookmarks";
import { DirectoryReason, DirectoryScore } from "../directory-match";
import { ErrorNotice, Loading, Monogram, Notice, OverlapMotif } from "../ui";
import {
  companyFor,
  founderFor,
  isSample,
  useActiveProfile,
  useAdapter,
  workspace,
} from "../workspace";

export function ShortlistScreen() {
  const { ids } = useShortlist();
  const { profile, state: profileState } = useActiveProfile();
  const [query, setQuery] = useState("");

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

  const recommendationsByFounder = useMemo(() => {
    const map = new Map<string, Recommendation>();
    if (recommendations.state === "ready") {
      for (const row of recommendations.data) {
        map.set(row.founderId, row);
      }
    }
    return map;
  }, [recommendations]);

  const savedFounders = useMemo(
    () =>
      ids.flatMap((founderId) => {
        const founder = founderFor(founderId);
        const company = founder ? companyFor(founder.companyId) : undefined;
        if (!founder || !company) return [];
        return [
          { founder, company, row: recommendationsByFounder.get(founder.id) },
        ];
      }),
    [ids, recommendationsByFounder],
  );

  const needle = query.trim().toLowerCase();
  const visible = useMemo(() => {
    if (!needle) return savedFounders;
    return savedFounders.filter(({ founder, company }) =>
      [founder.name, founder.role, company.name, company.location]
        .filter(Boolean)
        .some((text) => text!.toLowerCase().includes(needle)),
    );
  }, [needle, savedFounders]);

  if (profileState.state === "loading") {
    return <Loading label="Loading shortlist" />;
  }

  return (
    <div className="min-w-0">
      {profileState.state === "error" && (
        <div className="mt-6">
          <ErrorNotice
            error={profileState.error}
            action={
              <Link className="btn btn-secondary" href="/app/profile/">
                Check profile
              </Link>
            }
          />
        </div>
      )}

      {savedFounders.length === 0 ? (
        <div className="mt-6 rounded-[1.5rem] bg-surface p-6 shadow-[var(--shadow-card)]">
          <div className="mb-2 flex items-center gap-2 text-xs font-medium text-ink-3">
            <OverlapMotif size={18} tone="muted" />
            Saved founders
          </div>
          <Notice
            title="No saved founders yet."
            action={
              <Link className="btn btn-primary" href="/app/discover/">
                Discover founders.
              </Link>
            }
          >
            Save founders from discovery or a founder&apos;s page to keep a
            focused review list for{" "}
            {profile
              ? isSample(profile)
                ? "this sample profile"
                : "your profile"
              : "this browser"}
            .
          </Notice>
        </div>
      ) : (
        <>
          <section
            aria-label="Shortlist controls"
            className="mt-4 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4"
          >
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-2">
              <p role="status" className="num">
                <strong className="font-semibold text-ink">
                  {savedFounders.length}
                </strong>{" "}
                saved {savedFounders.length === 1 ? "founder" : "founders"}
              </p>
              {profile && (
                <span className="text-xs text-ink-3">
                  For{" "}
                  {profile.displayName.replace("Synthetic candidate · ", "")}
                  {isSample(profile) ? " (sample)" : ""}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative min-w-0 w-full sm:w-64">
                <span className="sr-only">
                  Search saved founders or companies
                </span>
                <Search
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3"
                />
                <input
                  type="search"
                  className="field pl-9"
                  placeholder="Founder or company"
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
            aria-labelledby="shortlist-heading"
            className="workspace-panel mt-5"
          >
            <div className="flex items-baseline justify-between border-b border-line pb-3">
              <h2 id="shortlist-heading" className="headline text-lg">
                Saved for review
              </h2>
              <p className="num text-xs text-ink-3">
                {visible.length} of {savedFounders.length}
              </p>
            </div>

            {visible.length === 0 ? (
              <p className="py-6 text-sm text-ink-3">
                No saved founders match &ldquo;{query}&rdquo;.
              </p>
            ) : (
              <ul className="rule-list">
                {visible.map(({ founder, company, row }) => (
                  <li
                    key={founder.id}
                    className="grid gap-3 py-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(13rem,17rem)_auto] lg:items-center lg:gap-5"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <Monogram name={founder.name} size={36} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-2">
                          <Link
                            href={`/app/founder/?id=${founder.id}`}
                            prefetch={false}
                            className="headline inline-flex min-h-9 items-center text-lg hover:text-accent hover:underline"
                          >
                            {founder.name}
                          </Link>
                          <span className="text-sm text-ink-2">
                            {founder.role}, {company.name}
                            {company.location ? ` · ${company.location}` : ""}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-2">
                          {company.description}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1 text-xs">
                      {profile ? (
                        row ? (
                          <div className="space-y-1">
                            <DirectoryReason row={row} />
                            <DirectoryScore row={row} />
                          </div>
                        ) : (
                          <p className="text-ink-3">
                            {recommendations.state === "loading"
                              ? "Checking match overlap…"
                              : "Limited catalog evidence for a scored match."}
                          </p>
                        )
                      ) : (
                        <p className="text-ink-3">
                          <Link
                            href="/app/profile/"
                            className="font-medium text-accent hover:underline"
                          >
                            Add a profile
                          </Link>{" "}
                          to evaluate match overlap.
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                      <Link
                        href={`/app/studio/?id=${founder.id}`}
                        prefetch={false}
                        className="btn btn-primary min-h-10 px-3.5 text-xs"
                      >
                        <PenLine aria-hidden className="size-3.5" />
                        Write introduction
                      </Link>
                      <Link
                        href={`/app/founder/?id=${founder.id}`}
                        prefetch={false}
                        className="btn btn-secondary min-h-10 px-3 text-xs"
                      >
                        View founder
                        <ArrowRight aria-hidden className="size-3.5" />
                      </Link>
                      <BookmarkButton
                        founderId={founder.id}
                        founderName={founder.name}
                        variant="icon"
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
