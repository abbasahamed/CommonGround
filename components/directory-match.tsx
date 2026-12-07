import type { MatchingFactor, Recommendation } from "../src/domain/contracts";
import { factorLabel } from "./ui";

function normalizeTechCasing(value: string): string {
  return value
    .replace(/\b(api|ml|ai|soc)\b/gi, (acronym) => acronym.toUpperCase())
    .replace(
      /\b(playwright|typescript|javascript|react|kubernetes|opentelemetry|postgresql|github)\b/gi,
      (word) =>
        ({
          playwright: "Playwright",
          typescript: "TypeScript",
          javascript: "JavaScript",
          react: "React",
          kubernetes: "Kubernetes",
          opentelemetry: "OpenTelemetry",
          postgresql: "PostgreSQL",
          github: "GitHub",
        })[word.toLowerCase()] ?? word,
    )
    .replace(/\bnext\.?\s*js\b/gi, "Next.js")
    .replace(/\bnode\.?\s*js\b/gi, "Node.js");
}

function pickPrimaryFactor(row: Recommendation): MatchingFactor | undefined {
  const positive = row.factors.filter(({ score }) => (score ?? 0) > 0);
  if (!positive.length) return undefined;
  return (
    positive.find((f) => f.factor === "background" && (f.score ?? 0) >= 0.5) ??
    positive.find((f) => f.factor === "skills") ??
    positive.find((f) => f.factor === "role") ??
    positive[0]
  );
}

export function humanMatchReason(row: Recommendation): string {
  const factor = pickPrimaryFactor(row);
  if (!factor)
    return "No supported overlap established in current catalog records.";
  return normalizeTechCasing(factor.reason);
}

export function DirectoryReason({ row }: { row: Recommendation }) {
  const factor = pickPrimaryFactor(row);
  if (!factor) return <span className="text-ink-3">No scored match</span>;

  const matchSummary = factor.reason.match(
    /^(Exact company product topic|Related company product work|Broad role-area alignment): (.+)\.$/,
  );
  const phrase = matchSummary?.[2] ?? factor.reason;
  const summary = normalizeTechCasing(
    phrase.charAt(0).toUpperCase() + phrase.slice(1),
  );
  const qualifierLabel =
    factor.factor === "background"
      ? "Shared background"
      : (matchSummary?.[1] ??
        (factor.factor === "skills" && (factor.score ?? 0) >= 1
          ? "Strong supported overlap"
          : (factor.score ?? 0) >= 0.5
            ? "Related work"
            : factorLabel[factor.factor]));

  return (
    <>
      <span className="block text-xs font-medium text-ink-3">
        {qualifierLabel}
      </span>
      <span className="block text-[13px] leading-snug font-medium text-ink-2">
        {summary}
      </span>
    </>
  );
}

export function DirectoryScore({ row }: { row: Recommendation }) {
  if (row.fit === null)
    return <span className="text-xs text-ink-3">Unranked</span>;
  const fit = Math.round(row.fit);
  const coverage = Math.round(row.coverage * 100);
  const qualifier =
    coverage < 35
      ? "Possible match"
      : coverage < 50
        ? "Limited evidence"
        : undefined;
  return (
    <div className="directory-score">
      {qualifier && (
        <p className="mb-1 text-[11px] font-medium leading-none text-mark">
          {qualifier}
        </p>
      )}
      <p className="flex items-baseline gap-1.5 leading-none">
        <strong className="text-[17px] font-semibold">{fit}</strong>
        <span className="text-xs text-ink-3">fit</span>
      </p>
      <p className="mt-1 text-xs text-ink-2">{coverage}% coverage</p>
      <span aria-hidden className="directory-score-track">
        <span style={{ width: `${coverage}%` }} />
      </span>
    </div>
  );
}
