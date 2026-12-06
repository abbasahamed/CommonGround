import type { ReactNode } from "react";

export const metadata = { robots: { index: false, follow: false } };

export function generateStaticParams() {
  return ["porcelain", "obsidian", "vermilion"].flatMap((direction) =>
    ["light", "dark"].map((mode) => ({ direction, mode })),
  );
}

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
