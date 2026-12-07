import { catalog } from "../catalog/catalog";

export const SHORTLIST_PREFIX = "cg-shortlist-v1:";
export const SHORTLIST_CHANGE = "cg-shortlist-change";

const KNOWN_FOUNDER_IDS = new Set(catalog.founders.map((f) => f.id));

function resolveStorage(storage?: Storage): Storage | undefined {
  if (storage) return storage;
  if (typeof window === "undefined") return undefined;
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

function notifyChange(profileId: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(SHORTLIST_CHANGE, { detail: { profileId } }),
  );
}

/** Returns the profile-scoped localStorage key for bookmarked founders. */
export function shortlistStorageKey(profileId: string): string {
  return `${SHORTLIST_PREFIX}${profileId}`;
}

/** Validates, filters to known catalog founders, and deduplicates shortlist IDs. */
export function sanitizeShortlistIds(
  rawIds: unknown,
  knownIds: ReadonlySet<string> = KNOWN_FOUNDER_IDS,
): string[] {
  if (!Array.isArray(rawIds)) return [];
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const item of rawIds) {
    if (typeof item !== "string") continue;
    if (!knownIds.has(item) || seen.has(item)) continue;
    seen.add(item);
    clean.push(item);
  }
  return clean;
}

/** Reads and validates the saved founder IDs for the given profile. */
export function readShortlist(
  profileId: string,
  storage?: Storage,
  knownIds: ReadonlySet<string> = KNOWN_FOUNDER_IDS,
): string[] {
  if (!profileId) return [];
  const target = resolveStorage(storage);
  if (!target) return [];
  try {
    const raw = target.getItem(shortlistStorageKey(profileId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return sanitizeShortlistIds(parsed, knownIds);
  } catch {
    return [];
  }
}

/** Persists a validated, deduplicated shortlist for the given profile. */
export function writeShortlist(
  profileId: string,
  founderIds: readonly string[],
  storage?: Storage,
  knownIds: ReadonlySet<string> = KNOWN_FOUNDER_IDS,
): string[] {
  const clean = sanitizeShortlistIds(founderIds, knownIds);
  const target = resolveStorage(storage);
  if (!target || !profileId) return clean;
  try {
    const key = shortlistStorageKey(profileId);
    if (clean.length === 0) {
      target.removeItem(key);
    } else {
      target.setItem(key, JSON.stringify(clean));
    }
    notifyChange(profileId);
  } catch {
    /* Storage quota or private browsing restriction. */
  }
  return clean;
}

/** Toggles one founder ID in the active profile's shortlist. */
export function toggleShortlist(
  profileId: string,
  founderId: string,
  storage?: Storage,
  knownIds: ReadonlySet<string> = KNOWN_FOUNDER_IDS,
): { ids: string[]; saved: boolean } {
  const current = readShortlist(profileId, storage, knownIds);
  if (!knownIds.has(founderId)) {
    return { ids: current, saved: false };
  }
  const exists = current.includes(founderId);
  const next = exists
    ? current.filter((id) => id !== founderId)
    : [...current, founderId];
  const ids = writeShortlist(profileId, next, storage, knownIds);
  return { ids, saved: !exists };
}

/** Clears the shortlist associated with a deleted personal profile. */
export function clearShortlist(profileId: string, storage?: Storage): void {
  if (!profileId) return;
  const target = resolveStorage(storage);
  if (!target) return;
  try {
    target.removeItem(shortlistStorageKey(profileId));
    notifyChange(profileId);
  } catch {
    /* Ignore storage access errors during cleanup. */
  }
}
