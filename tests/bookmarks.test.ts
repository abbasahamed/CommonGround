import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { catalog } from "../src/catalog/catalog";
import {
  clearShortlist,
  readShortlist,
  sanitizeShortlistIds,
  SHORTLIST_CHANGE,
  shortlistStorageKey,
  toggleShortlist,
  writeShortlist,
} from "../src/persistence/bookmarks";

function memoryStorage(initial: Record<string, string> = {}): Storage {
  const store = new Map(Object.entries(initial));
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key) => store.get(key) ?? null,
    key: (index) => [...store.keys()][index] ?? null,
    removeItem: (key) => {
      store.delete(key);
    },
    setItem: (key, value) => {
      store.set(key, value);
    },
  };
}

describe("profile-scoped shortlist bookmarks", () => {
  const founderA = catalog.founders[0]!.id;
  const founderB = catalog.founders[1]!.id;

  let prevWindow: unknown;

  beforeEach(() => {
    prevWindow = globalThis.window;
  });

  afterEach(() => {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  });

  it("filters unknown IDs, non-strings, and duplicates while preserving order", () => {
    const clean = sanitizeShortlistIds([
      founderA,
      "not-a-real-founder",
      123,
      founderB,
      founderA,
      null,
    ]);
    expect(clean).toEqual([founderA, founderB]);
  });

  it("recovers safely from corrupt JSON or non-array payloads", () => {
    const storage = memoryStorage({
      [shortlistStorageKey("personal-candidate")]: "{bad json",
      [shortlistStorageKey("sample-platform")]: JSON.stringify({
        wrong: "shape",
      }),
    });
    expect(readShortlist("personal-candidate", storage)).toEqual([]);
    expect(readShortlist("sample-platform", storage)).toEqual([]);
  });

  it("isolates bookmarks per profile key and removes keys when emptied or cleared", () => {
    const storage = memoryStorage();
    writeShortlist("sample-platform", [founderA], storage);
    writeShortlist("sample-ml", [founderB], storage);

    expect(readShortlist("sample-platform", storage)).toEqual([founderA]);
    expect(readShortlist("sample-ml", storage)).toEqual([founderB]);
    expect(readShortlist("personal-candidate", storage)).toEqual([]);

    const toggledOff = toggleShortlist("sample-platform", founderA, storage);
    expect(toggledOff).toEqual({ ids: [], saved: false });
    expect(storage.getItem(shortlistStorageKey("sample-platform"))).toBeNull();

    clearShortlist("sample-ml", storage);
    expect(readShortlist("sample-ml", storage)).toEqual([]);
  });

  it("ignores unknown founder IDs when toggling", () => {
    const storage = memoryStorage();
    const res = toggleShortlist("sample-platform", "nonexistent-id", storage);
    expect(res).toEqual({ ids: [], saved: false });
    expect(storage.getItem(shortlistStorageKey("sample-platform"))).toBeNull();
  });

  it("clears only the targeted profile shortlist and notifies listeners", () => {
    const storage = memoryStorage();
    const events: string[] = [];
    (globalThis as { window?: unknown }).window = {
      localStorage: storage,
      dispatchEvent: (evt: Event) => {
        events.push(evt.type);
        return true;
      },
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    writeShortlist("personal-candidate", [founderA]);
    writeShortlist("sample-platform", [founderB]);
    expect(readShortlist("personal-candidate")).toEqual([founderA]);

    clearShortlist("personal-candidate");

    expect(readShortlist("personal-candidate")).toEqual([]);
    expect(readShortlist("sample-platform")).toEqual([founderB]);
    expect(events).toContain(SHORTLIST_CHANGE);
  });
});
