"use client";

import { useCallback, useEffect, useState } from "react";

import { createLocalAdapter } from "../src/adapters/local";
import type { WorkspaceAdapter } from "../src/adapters/workspace";
import { catalog } from "../src/catalog/catalog";
import type { AdapterState, CandidateProfile } from "../src/domain/contracts";
import { sampleCandidates } from "../src/fixtures/candidates";
import {
  ACTIVE_PROFILE,
  PROFILE_CHANGE,
  useHydrated,
  useLocal,
  writeLocal,
} from "./local-pointers";

export { ACTIVE_PROFILE, PROFILE_CHANGE, useLocal, writeLocal };

let instance: WorkspaceAdapter | undefined;
/** One local workspace adapter per browser tab. */
export function workspace() {
  instance ??= createLocalAdapter();
  return instance;
}

export { catalog, sampleCandidates };

export function companyFor(companyId: string) {
  return catalog.companies.find((item) => item.id === companyId);
}
export function founderFor(founderId: string) {
  return catalog.founders.find((item) => item.id === founderId);
}
export function evidenceFor(ids: readonly string[]) {
  return catalog.evidence.filter((item) => ids.includes(item.id));
}

/** Runs an adapter request, starting in loading per dep tuple, and exposes a reload. */
export function useAdapter<T>(
  request: () => Promise<AdapterState<T>>,
  deps: readonly unknown[],
) {
  const [tick, setTick] = useState(0);
  const depKey = JSON.stringify([...deps, tick]);
  const [settled, setSettled] = useState<{
    key: string;
    result: AdapterState<T>;
  }>();
  useEffect(() => {
    let live = true;
    request()
      .then((result) => live && setSettled({ key: depKey, result }))
      .catch(
        () =>
          live &&
          setSettled({
            key: depKey,
            result: {
              state: "error",
              error: { code: "unavailable", message: "The request failed." },
            },
          }),
      );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [depKey]);
  const state: AdapterState<T> =
    settled?.key === depKey ? settled.result : { state: "loading" };
  const reload = useCallback(() => setTick((value) => value + 1), []);
  const setState = useCallback(
    (next: AdapterState<T>) => setSettled({ key: depKey, result: next }),
    [depKey],
  );
  return [state, reload, setState] as const;
}

/** The profile used for ranking and drafting: a labeled sample or a saved personal one. */
export function useActiveProfile() {
  const hydrated = useHydrated();
  const id = useLocal(ACTIVE_PROFILE);
  const change = useLocal(PROFILE_CHANGE);
  const sample =
    hydrated && id
      ? sampleCandidates.find((item) => item.id === id)
      : undefined;
  const shouldFetch = Boolean(hydrated && id && !sample);
  const [fetched] = useAdapter<CandidateProfile>(
    () =>
      shouldFetch && id
        ? workspace().profile.get(id)
        : Promise.resolve({ state: "empty", message: "No profile selected." }),
    [hydrated, id, change, !!sample],
  );
  const state: AdapterState<CandidateProfile> = !hydrated
    ? { state: "loading" }
    : !id
      ? { state: "empty", message: "No profile selected." }
      : sample
        ? { state: "ready", data: sample }
        : fetched;
  return {
    id: hydrated ? id : null,
    hydrated,
    state,
    profile: state.state === "ready" ? state.data : undefined,
    select: (next: string | null) => writeLocal(ACTIVE_PROFILE, next),
  };
}

export function isSample(profile?: CandidateProfile) {
  return profile?.mode === "sample";
}
