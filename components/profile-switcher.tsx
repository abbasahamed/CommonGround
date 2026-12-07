"use client";

import { Check, ChevronsUpDown, FlaskConical, UserRound } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import {
  ACTIVE_PROFILE,
  isProfileFormDirty,
  PERSONAL_ID,
  PROFILE_CHANGE,
  setProfileFormDirty,
  useHydrated,
  useLocal,
  writeLocal,
} from "./local-pointers";
import { Monogram } from "./ui";
import {
  isSample,
  sampleCandidates,
  useActiveProfile,
  workspace,
} from "./workspace";

function shortSampleTitle(displayName: string) {
  const track = displayName.match(/\(([^)]+)\)/)?.[1]?.trim();
  if (track) return `${track} sample`;
  return `${displayName.replace(/^Synthetic candidate\s*·\s*/i, "")} sample`;
}

export function ProfileSwitcher({ compact = false }: { compact?: boolean }) {
  const hydrated = useHydrated();
  const pathname = usePathname();
  const { profile, state } = useActiveProfile();
  const activePointer = useLocal(ACTIVE_PROFILE);
  const [open, setOpen] = useState(false);
  const [pendingTarget, setPendingTarget] = useState<string | null>(null);
  const [personalName, setPersonalName] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    let live = true;
    workspace()
      .profile.get(PERSONAL_ID)
      .then((res) => {
        if (!live) return;
        setPersonalName(res.state === "ready" ? res.data.displayName : null);
      });
    const refresh = () => {
      workspace()
        .profile.get(PERSONAL_ID)
        .then((res) => {
          if (!live) return;
          setPersonalName(res.state === "ready" ? res.data.displayName : null);
        });
    };
    window.addEventListener(PROFILE_CHANGE, refresh);
    return () => {
      live = false;
      window.removeEventListener(PROFILE_CHANGE, refresh);
    };
  }, [activePointer]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function applySwitch(nextId: string) {
    setProfileFormDirty(false);
    writeLocal(ACTIVE_PROFILE, nextId);
    window.dispatchEvent(new Event(PROFILE_CHANGE));
    setOpen(false);
    setPendingTarget(null);
    triggerRef.current?.focus();
  }

  function handleSelect(nextId: string) {
    if (nextId === activeId) {
      setOpen(false);
      triggerRef.current?.focus();
      return;
    }
    if (pathname.startsWith("/app/profile") && isProfileFormDirty()) {
      setOpen(false);
      setPendingTarget(nextId);
      return;
    }
    applySwitch(nextId);
  }

  function onMenuKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>(
        '[role="menuitemradio"]',
      ) ?? [],
    );
    if (!items.length) return;
    const idx = items.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      items[(idx + 1 + items.length) % items.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      items[(idx - 1 + items.length) % items.length]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      items[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      items[items.length - 1]?.focus();
    }
  }

  const activeId = activePointer ?? (profile ? profile.id : PERSONAL_ID);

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

  const options = [
    {
      id: PERSONAL_ID,
      label: personalName || "Personal profile",
      subtitle: personalName ? "Saved in this browser" : "Create or import CV",
      sample: false,
    },
    ...sampleCandidates.map((s) => ({
      id: s.id,
      label: shortSampleTitle(s.displayName),
      subtitle: "Synthetic sample · Read-only",
      sample: true,
    })),
  ];

  return (
    <div ref={containerRef} className="relative min-w-0">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        data-profile-switcher={hydrated ? "true" : undefined}
        onClick={() => {
          setOpen((v) => !v);
        }}
        className={
          compact
            ? "inline-flex min-h-9 max-w-[14rem] items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-left text-xs shadow-xs transition-colors hover:border-line-strong"
            : "group inline-flex min-h-11 max-w-full items-center gap-2.5 rounded-xl border border-line bg-surface px-3 py-1.5 text-left text-sm shadow-xs transition-colors hover:border-line-strong hover:bg-paper"
        }
      >
        <Monogram name={displayName} size={compact ? 24 : 28} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-ink">
            {displayName}
          </span>
          {!compact && (
            <span className="block truncate text-[11px] text-ink-3">
              {subLabel}
            </span>
          )}
        </span>
        <ChevronsUpDown
          aria-hidden
          className="size-4 shrink-0 text-ink-3 transition-colors group-hover:text-ink"
        />
        <span className="sr-only">Switch active profile</span>
      </button>

      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label="Active profile"
          onKeyDown={onMenuKeyDown}
          className="absolute top-full left-0 z-50 mt-2 w-64 rounded-2xl border border-line bg-surface p-1.5 shadow-xl md:right-0 md:left-auto"
        >
          <p className="px-2.5 py-1.5 text-[11px] font-semibold tracking-wide text-ink-3 uppercase">
            Switch profile
          </p>
          {options.map((opt) => {
            const active = activeId === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => handleSelect(opt.id)}
                className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs transition-colors ${
                  active
                    ? "bg-accent-soft text-accent-strong"
                    : "text-ink hover:bg-sunk/70"
                }`}
              >
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-surface text-ink-2 ring-1 ring-line">
                  {opt.sample ? (
                    <FlaskConical aria-hidden className="size-3.5" />
                  ) : (
                    <UserRound aria-hidden className="size-3.5" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-ink">
                    {opt.label}
                  </span>
                  <span className="block truncate text-[11px] text-ink-3">
                    {opt.subtitle}
                  </span>
                </span>
                {active && (
                  <Check aria-hidden className="size-4 shrink-0 text-accent" />
                )}
              </button>
            );
          })}
        </div>
      )}

      {pendingTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="switch-unsaved-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-5 shadow-xl">
            <h2 id="switch-unsaved-title" className="headline text-lg text-ink">
              Discard unsaved edits?
            </h2>
            <p className="mt-1.5 text-sm text-ink-2">
              You have unsaved changes in your current profile. Switching
              profiles now will discard them.
            </p>
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setPendingTarget(null);
                  triggerRef.current?.focus();
                }}
                className="btn btn-secondary min-h-9 px-3 text-xs"
              >
                Keep editing
              </button>
              <button
                type="button"
                onClick={() => applySwitch(pendingTarget)}
                className="btn min-h-9 bg-danger px-3.5 text-xs font-semibold text-white hover:opacity-90"
              >
                Discard &amp; switch
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
