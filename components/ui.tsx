import { ArrowUpRight, CircleAlert, Loader2 } from "lucide-react";
import type { ReactNode } from "react";

import type {
  AdapterError,
  Evidence,
  MatchingFactor,
} from "../src/domain/contracts";

/** Shared title and optional context for workspace routes. */
export function PageHeader({
  eyebrow,
  title,
  lede,
  actions,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  lede?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="workspace-heading flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div className="max-w-3xl">
        {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
        <h1 className="display text-ink">{title}</h1>
        {lede && (
          <p className="mt-1.5 max-w-[60ch] text-[15px] leading-snug text-ink-2">
            {lede}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      )}
    </header>
  );
}

export function Loading({ label = "Loading" }: { label?: string }) {
  return (
    <p
      role="status"
      className="flex items-center gap-2 py-10 text-sm text-ink-3"
    >
      <Loader2 aria-hidden className="size-4 animate-spin" /> {label}…
    </p>
  );
}

/** Empty or blocked state: a sentence, not an illustration. */
export function Notice({
  title,
  children,
  action,
  tone = "neutral",
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  tone?: "neutral" | "danger";
}) {
  return (
    <div
      role={tone === "danger" ? "alert" : undefined}
      className={`border-l-2 py-4 pl-5 ${tone === "danger" ? "border-danger" : "border-line-strong"}`}
    >
      <p className="headline flex items-center gap-2 text-lg">
        {tone === "danger" && (
          <CircleAlert aria-hidden className="size-4 text-danger" />
        )}
        {title}
      </p>
      {children && (
        <div className="mt-1 max-w-xl text-sm text-ink-2">{children}</div>
      )}
      {action && <div className="mt-4 flex flex-wrap gap-2">{action}</div>}
    </div>
  );
}

export function ErrorNotice({
  error,
  action,
}: {
  error: AdapterError;
  action?: ReactNode;
}) {
  return (
    <Notice tone="danger" title={error.message} action={action}>
      <span className="num text-xs">Code: {error.code}</span>
    </Notice>
  );
}

/** Polite live status line placed next to the action that caused it. */
export function Status({
  children,
  tone = "neutral",
}: {
  children?: ReactNode;
  tone?: "neutral" | "good" | "danger";
}) {
  const color =
    tone === "danger"
      ? "text-danger"
      : tone === "good"
        ? "text-accent"
        : "text-ink-3";
  return (
    <p role="status" aria-live="polite" className={`min-h-5 text-sm ${color}`}>
      {children}
    </p>
  );
}

const factorLabel: Record<MatchingFactor["factor"], string> = {
  skills: "Skills",
  role: "Role",
  industry: "Industry",
  background: "Background",
  location: "Location",
};
export { factorLabel };

/** Fit as a number plus a coverage bar. Explore rows show coverage only. */
export function FitMeter({
  fit,
  coverage,
  size = "md",
}: {
  fit: number | null;
  coverage: number;
  size?: "md" | "lg";
}) {
  const pct = Math.round(coverage * 100);
  const qualifier =
    fit !== null && pct < 50
      ? pct < 35
        ? "Possible match · Limited evidence"
        : "Limited evidence"
      : undefined;
  return (
    <div className={size === "lg" ? "w-32 shrink-0 sm:w-40" : "w-24"}>
      {qualifier && (
        <p className="mb-1 text-xs font-medium text-mark">{qualifier}</p>
      )}
      <p
        className={`tabular-nums leading-none ${
          fit === null
            ? size === "lg"
              ? "text-xl sm:text-2xl font-semibold text-ink-3"
              : "text-base font-semibold text-ink-3"
            : size === "lg"
              ? "text-3xl sm:text-4xl font-semibold text-ink"
              : "text-2xl font-semibold text-ink"
        }`}
      >
        {fit === null ? (
          "Unranked"
        ) : (
          <>
            {Math.round(fit)}{" "}
            <span className="font-sans text-xs font-medium text-ink-2">
              fit
            </span>
          </>
        )}
      </p>
      <div
        className="mt-2 h-[3px] w-full bg-line"
        role="img"
        aria-label={`Evidence coverage ${pct} percent`}
      >
        <div className="h-full bg-accent" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1 text-xs tabular-nums text-ink-3">
        {pct}% evidence coverage
      </p>
    </div>
  );
}

function factorBadge(factor: MatchingFactor) {
  const w = `${factor.weight}% weight`;
  if (factor.score === null) return `Not established · ${w}`;
  if (factor.score === 1) {
    return factor.factor === "skills"
      ? `Exact match · ${w}`
      : `Direct match · ${w}`;
  }
  if (factor.score === 0) return `No match · ${w}`;
  if (factor.factor === "skills") return `Related work · ${w}`;
  if (factor.factor === "role") return `Broad match · ${w}`;
  return `Partial match · ${w}`;
}

/** Five-factor breakdown: scored, unmatched and unknown are distinct. */
export function FactorTable({
  factors,
  evidence = [],
}: {
  factors: MatchingFactor[];
  evidence?: Evidence[];
}) {
  return (
    <dl className="rule-list border-y border-line">
      {factors.map((factor) => (
        <div
          key={factor.factor}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1 py-3 sm:grid-cols-[6.5rem_minmax(0,1fr)_auto]"
        >
          <dt className="text-sm font-semibold">
            {factorLabel[factor.factor]}
          </dt>
          <dd className="col-span-2 row-start-2 min-w-0 text-sm text-ink-2 sm:col-span-1 sm:row-start-auto">
            {factor.reason}
            {!!factor.evidenceIds.length && (
              <details className="mt-1">
                <summary className="inline-flex min-h-11 cursor-pointer items-center text-xs font-medium text-accent sm:min-h-9">
                  Match evidence
                </summary>
                <ul className="rule-list">
                  {factor.evidenceIds
                    .flatMap((id) => evidence.filter((fact) => fact.id === id))
                    .map((fact) => (
                      <EvidenceItem key={fact.id} fact={fact} />
                    ))}
                </ul>
              </details>
            )}
          </dd>
          <dd className="text-xs font-medium tabular-nums text-ink-3">
            {factorBadge(factor)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

const qualityLabel: Record<Evidence["quality"], string> = {
  confirmed: "Confirmed",
  pending: "Pending review",
  stale: "Stale",
  disputed: "Disputed",
};

/** One evidence fact with origin, date and source link. */
export function EvidenceItem({
  fact,
  marked,
}: {
  fact: Evidence;
  marked?: boolean;
}) {
  return (
    <li className="py-3">
      <p className={`editorial text-[15px] ${marked ? "" : "text-ink"}`}>
        <span className={marked ? "evidence-mark" : undefined}>
          {fact.summary}
        </span>
      </p>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-3">
        <span className="num">{fact.id}</span>
        <span>
          {fact.origin === "public"
            ? "Public source"
            : fact.origin === "cv"
              ? "From your CV"
              : "Entered by you"}
        </span>
        <span
          className={fact.quality === "confirmed" ? "text-accent" : "text-mark"}
        >
          {qualityLabel[fact.quality]}
        </span>
        {fact.checkedAt && (
          <span className="num">checked {fact.checkedAt}</span>
        )}
        {fact.url && (
          <SourceLink href={fact.url}>{fact.locator ?? "Source"}</SourceLink>
        )}
      </p>
    </li>
  );
}

export function SourceLink({
  href,
  children,
  standalone = false,
}: {
  href: string;
  children: ReactNode;
  standalone?: boolean;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-0.5 font-medium text-ink-2 underline decoration-line-strong underline-offset-2 hover:text-accent hover:decoration-accent ${standalone ? "min-h-11 py-1 sm:min-h-9" : ""}`}
    >
      {children}
      <ArrowUpRight aria-hidden className="size-3" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

/** Intersecting circles motif derived from the CommonGround mark. */
export function OverlapMotif({
  size = 22,
  tone = "default",
  className = "",
}: {
  size?: number;
  tone?: "default" | "inverse" | "muted";
  className?: string;
}) {
  const leftStroke =
    tone === "inverse"
      ? "rgba(255,255,255,0.68)"
      : tone === "muted"
        ? "var(--ink-3)"
        : "var(--ink-2)";
  const rightStroke =
    tone === "inverse"
      ? "#ffffff"
      : tone === "muted"
        ? "var(--ink-2)"
        : "var(--accent)";
  const overlapFill =
    tone === "inverse"
      ? "rgba(255,255,255,0.22)"
      : tone === "muted"
        ? "rgba(26,34,51,0.06)"
        : "rgba(38,99,235,0.12)";

  return (
    <svg
      aria-hidden
      width={Math.round(size * 1.45)}
      height={size}
      viewBox="0 0 32 22"
      className={`shrink-0 ${className}`}
    >
      <circle
        cx="11.5"
        cy="11"
        r="7.5"
        fill={overlapFill}
        stroke={leftStroke}
        strokeWidth="1.6"
      />
      <circle
        cx="20.5"
        cy="11"
        r="7.5"
        fill={overlapFill}
        stroke={rightStroke}
        strokeWidth="1.6"
      />
    </svg>
  );
}

const MONOGRAM_TONES = [
  "bg-[#eef2f9] text-[#283c63] ring-[#d7e0ef]",
  "bg-[#eaf3ff] text-[#1d4887] ring-[#cddff8]",
  "bg-[#edf5f2] text-[#244e43] ring-[#cfe3dc]",
  "bg-[#f3f1eb] text-[#4c422c] ring-[#e3decb]",
  "bg-[#f1eff9] text-[#3f346b] ring-[#ded8f0]",
  "bg-[#eef4f6] text-[#254957] ring-[#d2e1e6]",
] as const;

function hashName(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function Monogram({
  name,
  size = 40,
  tone = "default",
}: {
  name: string;
  size?: number;
  tone?: "default" | "inverse";
}) {
  const initials = name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const paletteClass =
    tone === "inverse"
      ? "bg-white/15 text-white ring-white/25"
      : MONOGRAM_TONES[hashName(name) % MONOGRAM_TONES.length];

  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold tracking-[-0.02em] ring-1 select-none ${paletteClass}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}
    >
      {initials || "CG"}
    </span>
  );
}
