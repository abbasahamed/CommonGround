"use client";

import { useEffect } from "react";

export function PreviousPreview({ href }: { href: "/" | "/app/discover/" }) {
  useEffect(() => {
    window.location.replace(
      href + window.location.search + window.location.hash,
    );
  }, [href]);

  return (
    <main className="p-6">
      <a className="btn btn-primary" href={href}>
        Open {href === "/" ? "CommonGround" : "Founder discovery"}
      </a>
    </main>
  );
}
