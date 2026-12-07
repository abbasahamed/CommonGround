"use client";

import { Bookmark } from "lucide-react";
import { useCallback, useSyncExternalStore } from "react";

import {
  readShortlist,
  SHORTLIST_CHANGE,
  shortlistStorageKey,
  toggleShortlist,
  writeShortlist,
} from "../src/persistence/bookmarks";
import { PERSONAL_ID, PROFILE_CHANGE } from "./local-pointers";
import { useActiveProfile } from "./workspace";

const EMPTY: string[] = [];
const snapshotCache = new Map<string, { raw: string | null; ids: string[] }>();

function getStableShortlistSnapshot(profileId: string): string[] {
  if (typeof window === "undefined" || !profileId) return EMPTY;
  const key = shortlistStorageKey(profileId);
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    return EMPTY;
  }
  const cached = snapshotCache.get(key);
  if (cached && cached.raw === raw) return cached.ids;
  const ids = readShortlist(profileId);
  const stableIds = ids.length ? ids : EMPTY;
  snapshotCache.set(key, { raw, ids: stableIds });
  return stableIds;
}

function subscribeShortlist(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(SHORTLIST_CHANGE, listener);
  window.addEventListener(PROFILE_CHANGE, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(SHORTLIST_CHANGE, listener);
    window.removeEventListener(PROFILE_CHANGE, listener);
  };
}

/**
 * Profile-scoped shortlist hook synchronized across Discover, Founder Profile,
 * Shortlist, Workspace, and browser tabs.
 */
export function useShortlist() {
  const { id, hydrated } = useActiveProfile();
  const profileId = hydrated ? (id ?? PERSONAL_ID) : "";

  const ids = useSyncExternalStore(
    subscribeShortlist,
    () => (profileId ? getStableShortlistSnapshot(profileId) : EMPTY),
    () => EMPTY,
  );

  const toggle = useCallback(
    (founderId: string) => {
      if (!profileId) return false;
      return toggleShortlist(profileId, founderId).saved;
    },
    [profileId],
  );

  const remove = useCallback(
    (founderId: string) => {
      if (!profileId) return;
      const next = readShortlist(profileId).filter(
        (item) => item !== founderId,
      );
      writeShortlist(profileId, next);
    },
    [profileId],
  );

  const isSaved = useCallback(
    (founderId: string) => ids.includes(founderId),
    [ids],
  );

  return {
    profileId,
    ids,
    count: ids.length,
    isSaved,
    toggle,
    remove,
  };
}

export function BookmarkButton({
  founderId,
  founderName,
  variant = "icon",
  className = "",
}: {
  founderId: string;
  founderName: string;
  variant?: "icon" | "pill";
  className?: string;
}) {
  const { isSaved, toggle, profileId } = useShortlist();
  const saved = isSaved(founderId);

  const onClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    toggle(founderId);
  };

  if (variant === "pill") {
    return (
      <button
        type="button"
        aria-pressed={saved}
        disabled={!profileId}
        onClick={onClick}
        data-bookmark-founder={founderId}
        className={`btn min-h-11 px-4 text-sm transition-colors ${
          saved
            ? "border border-accent/35 bg-accent-soft font-semibold text-accent-strong"
            : "btn-secondary"
        } ${className}`}
      >
        <Bookmark
          aria-hidden
          className={`size-4 shrink-0 ${saved ? "fill-current text-accent" : ""}`}
        />
        <span>{saved ? "Saved to shortlist" : "Save to shortlist"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      aria-pressed={saved}
      disabled={!profileId}
      onClick={onClick}
      data-bookmark-founder={founderId}
      title={
        saved
          ? `Remove ${founderName} from shortlist`
          : `Save ${founderName} to shortlist`
      }
      className={`relative z-10 inline-flex size-10 shrink-0 items-center justify-center rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] ${
        saved
          ? "border-accent/35 bg-accent-soft text-accent-strong hover:bg-accent-soft/80"
          : "border-transparent bg-transparent text-ink-3 hover:border-line hover:bg-surface hover:text-ink"
      } ${className}`}
    >
      <Bookmark
        aria-hidden
        className={`size-4 ${saved ? "fill-current text-accent" : ""}`}
      />
      <span className="sr-only">
        {saved
          ? `Remove ${founderName} from shortlist`
          : `Save ${founderName} to shortlist`}
      </span>
    </button>
  );
}
