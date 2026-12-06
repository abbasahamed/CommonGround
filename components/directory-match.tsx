import type { Recommendation } from "../src/domain/contracts";
import { factorLabel } from "./ui";

export function DirectoryReason({ row }: { row: Recommendation }) {
  const factor = row.factors.find(({ score }) => (score ?? 0) > 0);
  if (!factor) return <span className="text-ink-3">No scored match</span>;

  const matchSummary = factor.reason.match(
    /^(Exact company product topic|Related company product work|Broad role-area alignment): (.+)\.$/,
  );
  const phrase = matchSummary?.[2] ?? factor.reason;
  const summary = (phrase.charAt(0).toUpperCase() + phrase.slice(1)).replace(
    /\b(api|ml|ai)\b/gi,
    (acronym) => acronym.toUpperCase(),
  );
  return (
    <>
      <span className="block text-xs font-medium text-ink-3">
        {matchSummary?.[1] ?? factorLabel[factor.factor]}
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
  const coverage = Math.round(row.coverage * 100);
  return (
    <div className="directory-score">
      <p className="flex items-baseline gap-1.5 leading-none">
        <strong className="text-[17px] font-semibold">
          {Math.round(row.fit)}
        </strong>
        <span className="text-xs text-ink-3">fit</span>
      </p>
      <p className="mt-1 text-xs text-ink-2">{coverage}% coverage</p>
      <span aria-hidden className="directory-score-track">
        <span style={{ width: `${coverage}%` }} />
      </span>
    </div>
  );
}
