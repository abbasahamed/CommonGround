"use client";

import { useSyncExternalStore } from "react";

/* Small localStorage-backed values (pointers only, never profile or draft content). */
const listeners = new Set<() => void>();

function readLocal(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeLocal(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* pointer only; storage status is shown by the shell */
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

const noop = () => () => {};

/** True only after client mount; stays false during SSR/prerender. */
export function useHydrated() {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}

export function useLocal(key: string) {
  return useSyncExternalStore(
    subscribe,
    () => readLocal(key),
    () => null,
  );
}

export const PERSONAL_ID = "personal-candidate";
export const ACTIVE_PROFILE = "cg-profile";
export const PROFILE_CHANGE = "cg-profile-change";

let profileDirty = false;
export function setProfileFormDirty(dirty: boolean) {
  profileDirty = dirty;
}
export function isProfileFormDirty() {
  return profileDirty;
}
