"use client";

import { useRouter } from "next/navigation";

import { ACTIVE_PROFILE, writeLocal } from "./local-pointers";

/** Opens discovery ranked against the labelled synthetic platform sample. */
export function SampleEntry() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="btn btn-primary h-12 px-5 text-[15px]"
      onClick={() => {
        writeLocal(ACTIVE_PROFILE, "sample-platform");
        router.push("/app/discover/");
      }}
    >
      Try a synthetic sample
    </button>
  );
}
