"use client";

import {
  Compass,
  HardDrive,
  LayoutGrid,
  ListChecks,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import type { LocalPersistenceState } from "../src/domain/contracts";
import { Wordmark } from "./wordmark";
import { isSample, useActiveProfile, workspace } from "./workspace";

export { Wordmark };

const nav: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/app/", label: "Workspace", icon: LayoutGrid },
  { href: "/app/discover/", label: "Discover", icon: Compass },
  { href: "/app/profile/", label: "Profile", icon: UserRound },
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

function ProfileChip() {
  const { profile, state } = useActiveProfile();
  const display = profile
    ? profile.displayName.replace("Synthetic candidate · ", "")
    : state.state === "loading"
      ? "Loading…"
      : state.state === "error"
        ? "Unavailable"
        : "No profile yet";
  const initials =
    display
      .split(" ")
      .filter(Boolean)
      .map((part) => part[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "CG";

  return (
    <Link
      href="/app/profile/"
      className="group flex items-center gap-2.5 rounded-[0.875rem] border-t border-line px-1.5 pt-3.5 pb-1 text-sm transition-colors hover:bg-sunk/60"
    >
      <span
        aria-hidden
        className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-mark"
      >
        {initials}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold text-ink group-hover:text-accent">
          {display}
        </span>
        <span className="block truncate text-xs text-ink-3">
          {isSample(profile) ? "Synthetic sample" : "Browser profile"}
        </span>
      </span>
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const directory = path.startsWith("/app/discover");
  const active = (href: string) =>
    href === "/app/"
      ? path === href || path === "/app"
      : path.startsWith(href) ||
        (href === "/app/discover/" &&
          (path.startsWith("/app/founder") || path.startsWith("/app/studio")));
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
          <ProfileChip />
          <StorageStatus />
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex min-h-14 items-center border-b border-line bg-paper/90 px-4 backdrop-blur-md md:hidden">
        <Link href="/app/" aria-label="CommonGround workspace home">
          <Wordmark />
        </Link>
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
        className="fixed inset-x-3 bottom-3 z-30 mx-auto grid max-w-[29rem] grid-cols-4 gap-0.5 rounded-[1.75rem] border border-line/90 bg-surface/92 p-1.5 shadow-[var(--shadow-float)] backdrop-blur-xl md:hidden"
      >
        {nav.map(({ href, label, icon: Icon }) => {
          const isSelected = active(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={isSelected ? "page" : undefined}
              className={`flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-[1.125rem] py-1 text-[11px] leading-tight transition-colors ${
                isSelected
                  ? "bg-accent-soft font-semibold text-mark"
                  : "font-medium text-ink-2 hover:bg-sunk/60"
              }`}
            >
              <Icon
                aria-hidden
                className={`size-[19px] ${isSelected ? "text-accent" : ""}`}
              />
              {label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
