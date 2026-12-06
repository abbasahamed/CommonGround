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
  return (
    <Link
      href="/app/profile/"
      className="group block border-t border-line pt-4 text-sm"
    >
      <span className="eyebrow block">Active profile</span>
      <span className="mt-1 block truncate font-semibold group-hover:text-accent">
        {profile
          ? profile.displayName.replace("Synthetic candidate · ", "")
          : state.state === "loading"
            ? "Loading…"
            : state.state === "error"
              ? "Unavailable"
              : "No profile yet"}
      </span>
      {isSample(profile) && (
        <span className="mt-0.5 block text-xs text-mark">Synthetic sample</span>
      )}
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
          ? "directory-shell md:grid-cols-[204px_minmax(0,1fr)]"
          : "md:grid-cols-[192px_minmax(0,1fr)] lg:grid-cols-[224px_minmax(0,1fr)]"
      }`}
    >
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-ink px-3 py-2 text-paper focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      {/* Desktop rail */}
      <aside
        aria-label="Workspace navigation and profile"
        className="workspace-rail sticky top-0 hidden h-dvh flex-col gap-6 border-r border-line px-4 py-6 md:flex"
      >
        <Link href="/app/" aria-label="CommonGround workspace home">
          <Wordmark />
        </Link>
        <nav aria-label="Workspace">
          <ul className="space-y-0.5">
            {nav.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active(href) ? "page" : undefined}
                  className={`flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-[14px] font-medium transition-colors ${active(href) ? "bg-accent-soft font-semibold text-accent" : "text-ink-2 hover:bg-accent-soft hover:text-ink"}`}
                >
                  <Icon aria-hidden className="size-4" />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-auto space-y-4">
          <ProfileChip />
          <StorageStatus />
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex min-h-14 items-center border-b border-line bg-surface px-4 md:hidden">
        <Link href="/app/" aria-label="CommonGround workspace home">
          <Wordmark />
        </Link>
      </header>

      <main
        id="main"
        tabIndex={-1}
        className={
          directory
            ? "directory-main w-full min-w-0 px-4 pt-4 pb-28 md:px-6 md:pt-5 md:pb-16 xl:px-8"
            : "mx-auto w-full max-w-[1180px] px-4 pt-6 pb-28 sm:px-8 md:pt-9 md:pb-16 lg:px-12"
        }
      >
        {children}
        <div className="mt-16 md:hidden">
          <StorageStatus />
        </div>
      </main>

      {/* Mobile tab bar */}
      <nav
        aria-label="Workspace"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {nav.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={active(href) ? "page" : undefined}
            className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold ${active(href) ? "bg-accent-soft text-accent" : "text-ink-3"}`}
          >
            <Icon aria-hidden className="size-5" />
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
