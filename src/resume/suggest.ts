export const resumeGroups = [
  "education",
  "employers",
  "skills",
  "interests",
  "projects",
] as const;
export type ResumeGroup = (typeof resumeGroups)[number];
export type ResumeFact = {
  group: ResumeGroup;
  summary: string;
  sourceLine: string;
  locator: string;
};
const headings: Record<ResumeGroup, RegExp> = {
  education: /^(education|academics|qualifications|academic background)$/i,
  employers:
    /^(experience|work experience|professional experience|employment|internships|work history)$/i,
  skills: /^(skills|technical skills|technologies|tech stack|tools)$/i,
  interests: /^(interests|activities|hobbies|interests and activities)$/i,
  projects:
    /^(projects|personal projects|selected projects|achievements|awards|accomplishments)$/i,
};
const skillAliases: Record<string, string> = {
  js: "JavaScript",
  javascript: "JavaScript",
  ts: "TypeScript",
  typescript: "TypeScript",
  "node.js": "Node.js",
  nodejs: "Node.js",
  reactjs: "React",
  "react.js": "React",
  "scikit-learn": "scikit-learn",
};
const ignored =
  /^(?:summary|profile|about me|objective|certifications|languages|references|contact|publications)(?:\s*:.*)?$/i;
const contact = /@|(?:\+?\d[\d ()-]{8,}\d)/i;

function stripUrls(value: string): string {
  return value
    .replace(/\[([^\]]+)\]\((?:https?:\/\/|www\.)[^)\s]+\)/gi, "$1")
    .replace(
      /\(\s*(?:(?:live(?:\s+demo)?|available|repo(?:sitory)?|demo|source|code|link|url|site|website|hosted|deployed|see)\s*(?::|\bat\b|\bon\b)?\s*)*(?:https?:\/\/|www\.)[^)\s]*\s*\)/gi,
      "",
    )
    .replace(/https?:\/\/[^\s)>]+/gi, "")
    .replace(/\bwww\.[^\s)>]+/gi, "")
    .replace(
      /(?:[—–|,-]\s*|\b)(?:live(?:\s+demo)?|available\s+at|repo(?:sitory)?|demo|url)\s*(?::|\bat\b)?\s*$/gi,
      "",
    )
    .replace(/\(\s*\)/g, "")
    .replace(/\s*[—–|,-]+\s*(?=[.!?]?$)/g, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([,.;:])/g, "$1")
    .trim();
}
const name =
  /^(?:[\p{Lu}][\p{L}.'’-]{1,30})(?:\s+[\p{Lu}][\p{L}.'’-]{1,30}){1,3}$/u;
const position =
  /\b(engineer|developer|manager|designer|student|resume|curriculum|vitae|candidate|profile|testing|scientist|architect|analyst)\b/i;

export function suggestResume(pages: readonly string[]) {
  const facts: ResumeFact[] = [];
  const seen = new Set<string>();
  let displayName: { summary: string; locator: string } | undefined;
  let group: ResumeGroup | undefined;
  pages.forEach((page, index) => {
    page.split(/\r?\n/).forEach((raw, line) => {
      const sourceLine = raw.trim().replace(/\s+/g, " ").slice(0, 300);
      const unwrapped = sourceLine
        .replace(/^(?:[•●▪*-]|\d+[.)])\s+/, "")
        .trim();
      const cleaned = stripUrls(unwrapped);
      if (!cleaned || contact.test(cleaned) || /[<>]/.test(cleaned)) return;
      const [heading, ...rest] = cleaned.split(":");
      const section = resumeGroups.find((key) =>
        headings[key].test(heading.trim()),
      );
      if (section) {
        group = section;
        if (!rest.length) return;
      } else if (ignored.test(cleaned)) {
        group = undefined;
        return;
      }
      const locator = `Page ${index + 1}, text line ${line + 1}`;
      if (!group) {
        if (
          !displayName &&
          index === 0 &&
          line < 4 &&
          name.test(cleaned) &&
          !position.test(cleaned)
        )
          displayName = { summary: cleaned, locator };
        return;
      }
      const value = section ? rest.join(":").trim() : cleaned;
      if (
        !value ||
        stripUrls(value) === "" ||
        !/[\p{L}]{2,}/u.test(value) ||
        /^(?:present|current|ongoing)$/i.test(value)
      )
        return;
      const labels =
        group === "skills"
          ? value
              .replace(/^(?:languages|frameworks|tools|databases)\s*:\s*/i, "")
              .split(/[,;|]/)
          : [value];
      for (const label of labels) {
        const item = label.trim();
        const summary =
          group === "skills"
            ? (skillAliases[item.toLowerCase()] ?? item)
            : item;
        const key = `${group}:${summary.toLowerCase()}`;
        if (!summary || seen.has(key) || facts.length >= 60) continue;
        seen.add(key);
        facts.push({ group, summary, locator, sourceLine });
      }
    });
  });
  return { displayName, facts };
}
