"use client";

import {
  Bookmark,
  ChevronRight,
  Compass,
  HardDrive,
  LayoutGrid,
  ListChecks,
  Mail,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import type { LocalPersistenceState } from "../src/domain/contracts";
import { Monogram } from "./ui";
import { Wordmark } from "./wordmark";
import { isSample, useActiveProfile, workspace } from "./workspace";

export { Wordmark };

const nav: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/app/", label: "Workspace", icon: LayoutGrid },
  { href: "/app/discover/", label: "Discover", icon: Compass },
  { href: "/app/shortlist/", label: "Shortlist", icon: Bookmark },
  { href: "/app/introductions/", label: "Introductions", icon: Mail },
  { href: "/app/tracker/", label: "Tracker", icon: ListChecks },
];

function StorageStatus() {
  const [status, setStatus] = useState<LocalPersistenceState>();
  useEffect(() => {
    workspace().storage.status().then(setStatus);
  }, []);
  if (!status) return null;
  const ok = status.state === "available";
  return (
    <p
      className={`flex items-start gap-2 text-xs ${ok ? "text-ink-3" : "text-danger"}`}
      role={ok ? undefined : "alert"}
    >
      <HardDrive aria-hidden className="mt-0.5 size-3.5 shrink-0" />
      {ok
        ? "Saved in this browser only"
        : `Local storage unavailable. ${status.message}`}
    </p>
  );
}

function CandidateIdentityLink({
  compact = false,
  active = false,
}: {
  compact?: boolean;
  active?: boolean;
}) {
  const { profile, state } = useActiveProfile();

  const displayName = profile
    ? profile.displayName
        .replace(/^Synthetic candidate\s*·\s*/i, "")
        .replace(/\s*\(.*?\)\s*/g, "")
        .trim()
    : state.state === "loading"
      ? "Loading…"
      : state.state === "error"
        ? "Unavailable"
        : "Personal profile";

  const subLabel = isSample(profile)
    ? "Sample · Demo"
    : profile
      ? "Personal profile"
      : "No profile yet";

  if (compact) {
    return (
      <Link
        href="/app/profile/"
        aria-current={active ? "page" : undefined}
        data-profile-identity-link="true"
        className={`inline-flex min-h-9 max-w-[8.5rem] sm:max-w-[12.5rem] items-center gap-1.5 rounded-full border px-2 py-1 text-left text-xs shadow-xs transition-colors ${
          active
            ? "border-accent/40 bg-accent-soft text-accent-strong"
            : "border-line bg-surface text-ink hover:border-line-strong"
        }`}
      >
        <Monogram name={displayName} size={24} />
        <span className="min-w-0 flex-1 truncate font-semibold text-ink">
          {displayName}
        </span>
        <ChevronRight
          aria-hidden
          className={`size-3.5 shrink-0 ${active ? "text-accent" : "text-ink-3"}`}
        />
        <span className="sr-only">Open candidate profile</span>
      </Link>
    );
  }

  return (
    <Link
      href="/app/profile/"
      aria-current={active ? "page" : undefined}
      data-profile-identity-link="true"
      className={`group flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left text-sm transition-all ${
        active
          ? "bg-surface text-ink shadow-[0_1px_2px_oklch(0_0_0/0.06),0_0_0_1px_var(--accent)]"
          : "border-t border-line hover:bg-sunk/70"
      }`}
    >
      <Monogram name={displayName} size={36} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold text-ink">
          {displayName}
        </span>
        <span className="block truncate text-xs text-ink-3">{subLabel}</span>
      </span>
      <ChevronRight
        aria-hidden
        className={`size-4 shrink-0 transition-transform group-hover:translate-x-0.5 ${
          active ? "text-accent" : "text-ink-3 group-hover:text-ink"
        }`}
      />
      <span className="sr-only">Open candidate profile</span>
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const directory = path.startsWith("/app/discover");
  const isProfileRoute = path.startsWith("/app/profile");

  const active = (href: string) => {
    if (isProfileRoute) return false;
    if (href === "/app/") return path === href || path === "/app";
    if (href === "/app/discover/") {
      return (
        path.startsWith("/app/discover") || path.startsWith("/app/founder")
      );
    }
    if (href === "/app/introductions/") {
      return (
        path.startsWith("/app/introductions") || path.startsWith("/app/studio")
      );
    }
    return path.startsWith(href);
  };

  return (
    <div
      className={`workspace-shell min-h-dvh md:grid ${
        directory
          ? "directory-shell md:grid-cols-[244px_minmax(0,1fr)]"
          : "md:grid-cols-[244px_minmax(0,1fr)]"
      }`}
    >
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-ink px-3 py-2 text-paper focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      {/* Desktop rail matching CampusOne neutral sidebar */}
      <aside
        aria-label="Workspace navigation and profile"
        className="workspace-rail sticky top-0 hidden h-dvh flex-col gap-6 border-r border-line px-4 py-6 md:flex"
      >
        <Link
          href="/app/"
          aria-label="CommonGround workspace home"
          className="px-2 py-1"
        >
          <Wordmark />
        </Link>
        <nav aria-label="Workspace" className="mt-2">
          <ul className="space-y-1">
            {nav.map(({ href, label, icon: Icon }) => {
              const isSelected = active(href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={isSelected ? "page" : undefined}
                    className={`flex min-h-[42px] items-center gap-3 rounded-xl px-3 py-2 text-[15px] transition-all duration-150 ${
                      isSelected
                        ? "bg-surface font-semibold text-ink shadow-[0_1px_2px_oklch(0_0_0/0.06),0_0_0_1px_var(--line)]"
                        : "font-medium text-ink-2 hover:bg-sunk hover:text-ink"
                    }`}
                  >
                    <Icon
                      aria-hidden
                      className={`size-[18px] shrink-0 ${isSelected ? "text-accent" : "text-ink-2"}`}
                    />
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="mt-auto space-y-3">
          <CandidateIdentityLink active={isProfileRoute} />
          <StorageStatus />
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex min-h-14 min-w-0 items-center justify-between gap-2 border-b border-line bg-paper/90 px-3 backdrop-blur-md sm:px-4 md:hidden">
        <Link
          href="/app/"
          aria-label="CommonGround workspace home"
          className="shrink-0"
        >
          <Wordmark />
        </Link>
        <CandidateIdentityLink compact active={isProfileRoute} />
      </header>

      <main
        id="main"
        tabIndex={-1}
        className={
          directory
            ? "directory-main w-full min-w-0 px-4 pt-5 pb-32 md:px-7 md:pt-8 md:pb-16 xl:px-10"
            : "mx-auto w-full max-w-[1088px] px-4 pt-5 pb-32 sm:px-7 md:px-11 md:pt-10 md:pb-16"
        }
      >
        {children}
        <div className="mt-16 md:hidden">
          <StorageStatus />
        </div>
      </main>

      {/* Mobile floating glass dock modeled on CampusOne */}
      <nav
        aria-label="Workspace"
        className="fixed inset-x-2 sm:inset-x-3 bottom-3 z-30 mx-auto grid max-w-[30rem] grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,0.9fr)_minmax(0,1.3fr)_minmax(0,0.9fr)] gap-0.5 rounded-[1.75rem] border border-line/90 bg-surface/92 p-1.5 shadow-[var(--shadow-float)] backdrop-blur-xl md:hidden"
      >
        {nav.map(({ href, label, icon: Icon }) => {
          const isSelected = active(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={isSelected ? "page" : undefined}
              className={`flex min-h-[50px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-[1.125rem] px-0.5 py-1 text-[9px] leading-tight tracking-[-0.02em] min-[370px]:text-[10px] sm:text-[11px] transition-colors ${
                isSelected
                  ? "bg-accent-soft font-semibold text-mark"
                  : "font-medium text-ink-2 hover:bg-sunk/60"
              }`}
            >
              <Icon
                aria-hidden
                className={`size-[18px] shrink-0 sm:size-[19px] ${isSelected ? "text-accent" : ""}`}
              />
              <span className="max-w-full truncate">{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
