import {
  formatEducationSummary,
  formatExperienceSummary,
  formatProjectSummary,
  formatSkillLabel,
  INDUSTRY_OPTIONS,
  ROLE_OPTIONS,
} from "../profile/structured";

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

export type ResumeDocumentResult = {
  displayName?: { summary: string; locator: string };
  facts: ResumeFact[];
  counts: Record<ResumeGroup, number>;
  suggestedRoles: string[];
  suggestedIndustries: string[];
  summaryContext?: string;
  sectionsSeen: string[];
};

type InternalSection = ResumeGroup | "achievements" | "summary" | "ignored";

const sectionPatterns: Record<InternalSection, RegExp> = {
  education:
    /^(?:education|academics|academic\s+background|educational\s+background|qualifications|academic\s+qualifications|coursework(?:\s+&\s+education)?)$/i,
  employers:
    /^(?:experience|work\s+experience|professional\s+experience|employment|employment\s+history|internships?|internship\s+experience|work\s+history|relevant\s+experience|industry\s+experience|career\s+history)$/i,
  skills:
    /^(?:skills|technical\s+skills|core\s+skills|key\s+skills|skills\s*(?:&|and)\s*tools|technical\s+skills\s*(?:&|and)\s*tools|skills\s+and\s+technologies|technologies|core\s+technologies|tech\s+stack|technical\s+stack|stack|programming\s+languages|languages\s*(?:&|and)\s*frameworks|frameworks(?:\s*(?:&|and)\s*libraries)?|tools(?:\s*(?:&|and)\s*(?:platforms|deployment))?|cloud\s*(?:&|and)\s*devops|developer\s+tools|technical\s+proficiencies|core\s+competencies)$/i,
  interests:
    /^(?:interests|areas\s+of\s+interest|technical\s+interests|activities|hobbies|interests\s+and\s+activities|extracurriculars|extracurricular\s+activities)$/i,
  projects:
    /^(?:projects|relevant\s+projects|personal\s+projects|selected\s+projects|key\s+projects|notable\s+projects|academic\s+projects|technical\s+projects|side\s+projects|open[- ]source(?:\s+projects)?|featured\s+projects|project\s+experience|software\s+projects|engineering\s+projects|capstone\s+projects)$/i,
  achievements:
    /^(?:achievements|awards|accomplishments|honors(?:\s*(?:&|and)\s*awards)?)$/i,
  summary:
    /^(?:summary|professional\s+summary|career\s+summary|executive\s+summary|profile|candidate\s+profile|about|about\s+me|bio|overview|objective|career\s+objective)$/i,
  ignored:
    /^(?:certifications?|certificates?|licenses?|references|contact(?:\s+details|\s+information)?|publications?|talks|volunteering|spoken\s+languages|human\s+languages|declaration|relevant\s+coursework|coursework|extracurricular|leadership|hackathons|competitions|additional\s+information)$/i,
};

const skillSubLabels =
  /^(?:programming\s+languages|languages|web\s+development|mobile\s+development|frontend(?:\s*(?:&|and)\s*ui)?|backend(?:\s*(?:&|and)\s*data)?|cloud(?:\s*(?:&|and)\s*devops)?|devops|databases?|data\s+stores?|testing(?:\s*(?:&|and)\s*quality)?|tools(?:\s*(?:&|and)\s*deployment)?|ai\s+(?:development\s+|coding\s+)?(?:tools|assistants|agents)|developer\s+tools|development\s+tools|frameworks(?:\s*(?:&|and)\s*libraries)?|libraries|infrastructure|observability|cs\s+fundamentals|core\s+cs|concepts|platforms|other)\s*:\s*/i;

const contactRegex = /@|(?:\+?\d[\d ()-]{8,}\d)/i;
const nameRegex =
  /^(?:[\p{L}][\p{L}.'’-]{1,30})(?:\s+[\p{L}][\p{L}.'’-]{1,30}){1,3}$/u;
const nonNameWords =
  /\b(engineer|developer|manager|designer|student|undergraduate|freshman|sophomore|junior|senior|resume|curriculum|vitae|candidate|profile|testing|scientist|architect|analyst|intern|internship|backend|frontend|full[- ]?stack|platform|devops|software|cloud|data|chennai|bengaluru|bangalore|hyderabad|mumbai|delhi|pune|india|college|university|institute|school)\b/i;

const ACTION_VERB_LEAD =
  /^(?:I(?:\s+am|['’]m)?\s+)?(?:built|building|implemented|implementing|developed|developing|designed|designing|tested|testing|maintained|maintaining|created|creating|deployed|deploying|prototyped|prototyping|trained|training|automated|automating|engineered|engineering|shipped|architected|architecting|led|leading|owned|owning|optimized|optimising|reduced|improved|working\s+on)\b/i;

const DEGREE_PATTERN =
  /\b(B\.?\s?Tech|B\.?\s?E\.?|B\.?\s?Sc?\.?|B\.?\s?A\.?|B\.?\s?C\.?\s?A\.?|M\.?\s?Tech|M\.?\s?E\.?|M\.?\s?Sc?\.?|M\.?\s?S\.?|M\.?\s?B\.?\s?A\.?|M\.?\s?C\.?\s?A\.?|Ph\.?\s?D\.?|Bachelor(?:'s)?|Master(?:'s)?|Diploma|High\s+School|Higher\s+Secondary)\b/i;

const INSTITUTION_HINT =
  /\b(University|Institute|College|School|Academy|IIT|NIT|IIIT|BITS|VIT|SRM|MIT|Stanford|Polytechnic)\b/i;

const DATE_RANGE_REGEX =
  /\b((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|(?:19|20)\d{2})\s*[–-]\s*((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|(?:19|20)\d{2}|Present|Current|Ongoing|Expected(?:\s+\d{4})?)\b/i;

const SINGLE_YEAR_RANGE_END = /\b((?:19|20)\d{2})\b/g;

const NEGATIVE_EXPERIENCE =
  /\b(?:no\s+(?:prior\s+|formal\s+)?(?:work\s+|industry\s+|employment\s+)?experience|no\s+employment|none|n\/a|seeking\s+(?:my\s+)?first\s+(?:internship|role)|fresher)\b/i;

const KNOWN_TECH_TERMS = new Set([
  "python",
  "c++",
  "c#",
  "c",
  "java",
  "javascript",
  "js",
  "typescript",
  "ts",
  "go",
  "golang",
  "rust",
  "ruby",
  "php",
  "kotlin",
  "swift",
  "sql",
  "html",
  "css",
  "react",
  "next.js",
  "node.js",
  "docker",
  "kubernetes",
  "git",
  "linux",
  "aws",
  "gcp",
  "azure",
  "supabase",
  "sqlite",
  "postgresql",
  "postgres",
  "jetpack compose",
  "material 3",
  "room",
  "tailwind css",
]);

type IndexedLine = {
  raw: string;
  cleaned: string;
  page: number;
  line: number;
  locator: string;
  isBullet: boolean;
  isBlank: boolean;
  url?: string;
};

const BARE_HOST_URL =
  /\b(?:github\.com|gitlab\.com|bitbucket\.org|linkedin\.com|drive\.google\.com|expo\.dev)\/[^\s)>\]"']+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:vercel\.app|netlify\.app|github\.io|pages\.dev|render\.com|fly\.dev|herokuapp\.com|web\.app|firebaseapp\.com)(?:\/[^\s)>\]"']*)?/gi;

const LINK_LABEL_PATTERN =
  "(?:preview\\s+apk|apk|live(?:\\s+demo)?|available\\s+at|repo(?:sitory)?|demo|url|github|source|website|link)";

function stripUrls(value: string): string {
  return value
    .replace(/\[([^\]]+)\]\((?:https?:\/\/|www\.)[^)\s]+\)/gi, "$1")
    .replace(
      /\(\s*(?:(?:preview\s+apk|apk|live(?:\s+demo)?|available|repo(?:sitory)?|demo|source|code|link|url|site|website|hosted|deployed|see)\s*(?::|\bat\b|\bon\b)?\s*)*(?:https?:\/\/|www\.)[^)\s]*\s*\)/gi,
      "",
    )
    .replace(/https?:\/\/[^\s)>]+/gi, "")
    .replace(/\bwww\.[^\s)>]+/gi, "")
    .replace(BARE_HOST_URL, "")
    .replace(
      new RegExp(
        `(?:^|\\s*[|•·]\\s*)${LINK_LABEL_PATTERN}\\s*:\\s*(?=$|\\s*[|•·])`,
        "gi",
      ),
      "",
    )
    .replace(new RegExp(`^${LINK_LABEL_PATTERN}\\s*:\\s*$`, "gi"), "")
    .replace(
      /(?:[—–|,-]\s*|\b)(?:preview\s+apk|apk|live(?:\s+demo)?|available\s+at|repo(?:sitory)?|demo|url|github|source)\s*(?::|\bat\b)?\s*$/gi,
      "",
    )
    .replace(/\(\s*\)/g, "")
    .replace(/\s*[—–|,-]+\s*(?=[.!?]?$)/g, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([,.;:])/g, "$1")
    .trim();
}

function extractFirstUrl(value: string): string | undefined {
  const full = value.match(/https?:\/\/[^\s)>\]"']+/i);
  if (full) return full[0].replace(/[.,;]+$/, "");
  const bare = value.match(BARE_HOST_URL);
  if (bare && bare[0]) {
    return `https://${bare[0].replace(/[.,;]+$/, "")}`;
  }
  return undefined;
}

function normalizeHeadingCandidate(value: string): string {
  return value
    .replace(/^[\s•●▪▸▹◆◇■□*=_~|-]+/, "")
    .replace(/[\s=_~|-]+$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function detectSection(
  cleanedLine: string,
  activeSection?: InternalSection,
): { section?: InternalSection; inlineRest?: string } {
  // Strip wrapping markdown/divider chars before checking
  const normalized = normalizeHeadingCandidate(cleanedLine);
  if (!normalized) return {};

  // Check whole-line heading first (always terminates prior section cleanly)
  for (const key of Object.keys(sectionPatterns) as InternalSection[]) {
    if (sectionPatterns[key].test(normalized)) {
      return { section: key };
    }
  }

  // Do not confuse skill category labels inside Skills as leaving the section
  if (activeSection === "skills" && skillSubLabels.test(normalized)) {
    return {};
  }

  // Unknown multi-word ALL-CAPS heading inside an active section terminates extraction conservatively
  if (
    activeSection &&
    /^[A-Z][A-Z0-9\s&/+-]{3,48}$/.test(normalized) &&
    !/[,;()]/.test(normalized) &&
    normalized.split(/\s+/).length >= 2 &&
    !KNOWN_TECH_TERMS.has(normalized.toLowerCase())
  ) {
    return { section: "ignored" };
  }

  // Check Heading: inline rest (only if before ':' is short & matches a known section)
  const colonIdx = normalized.indexOf(":");
  if (colonIdx > 0 && colonIdx <= 40) {
    const left = normalizeHeadingCandidate(normalized.slice(0, colonIdx));
    const right = normalized.slice(colonIdx + 1).trim();

    if (/^languages$/i.test(left)) {
      // Distinguish "Languages: Python, C++" vs "Languages: English, Hindi"
      const tokens = right
        .toLowerCase()
        .split(/[,;|]/)
        .map((t) => t.trim())
        .filter(Boolean);
      const techCount = tokens.filter((t) => KNOWN_TECH_TERMS.has(t)).length;
      if (techCount >= 1) {
        return { section: "skills", inlineRest: right };
      }
      return { section: "ignored", inlineRest: right };
    }

    for (const key of Object.keys(sectionPatterns) as InternalSection[]) {
      if (sectionPatterns[key].test(left)) {
        return { section: key, inlineRest: right };
      }
    }
  }

  return {};
}

function looksLikeAddressOrContact(cleaned: string): boolean {
  if (/^\s*(?:19|20)\d{2}\s*[–-]\s*(?:19|20)\d{2}\s*$/.test(cleaned)) {
    return false;
  }
  if (contactRegex.test(cleaned)) return true;
  if (/\b\d{5,6}\b/.test(cleaned) && cleaned.includes(",")) return true; // street / pin code
  return false;
}

function normalizeCandidateName(raw: string): string | undefined {
  const firstSegment = raw.split(/\s*[|•·]\s*/)[0]?.trim() ?? "";
  const candidate = normalizeHeadingCandidate(firstSegment);
  if (!candidate || candidate.length > 60) return undefined;
  if (/\d/.test(candidate) || looksLikeAddressOrContact(candidate)) {
    return undefined;
  }
  if (nonNameWords.test(candidate) || DEGREE_PATTERN.test(candidate)) {
    return undefined;
  }
  if (detectSection(candidate).section) return undefined;
  if (!nameRegex.test(candidate)) return undefined;

  // Must not start lowercase across all words
  const words = candidate.split(/\s+/);
  if (words.some((w) => /^[a-z]{3,}$/.test(w))) return undefined;

  // Convert ALL CAPS name -> Title Case
  if (candidate === candidate.toUpperCase()) {
    return words
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(" ");
  }
  return candidate;
}

const PROSE_CONNECTOR_WORDS =
  /\b(?:with|including|covering|before|after|using|enforced|built|tested|deployed|implemented|released|reusable|combinations|attendance|verification|scripts)\b/i;

const GENERIC_UMBRELLA_NOUNS =
  /^(?:ai\s+(?:development\s+|coding\s+)?(?:tools|assistants|agents)|coding\s+agents|agents|tools|developer\s+tools|development\s+tools|databases|frameworks|libraries|platforms|services|languages|technologies|cloud)$/i;

const LOWERCASE_KNOWN_SKILLS = new Set([
  "git",
  "npm",
  "pnpm",
  "yarn",
  "python",
  "typescript",
  "javascript",
  "kotlin",
  "rust",
  "go",
  "golang",
  "sql",
  "sqlite",
  "linux",
  "docker",
  "kubernetes",
  "react",
  "next.js",
  "node.js",
  "express",
  "express.js",
  "prisma",
  "postgresql",
  "postgres",
  "mongodb",
  "redis",
  "graphql",
  "playwright",
  "vitest",
  "vite",
  "eslint",
  "gradle",
  "vercel",
  "figma",
  "supabase",
  "tailwind css",
]);

function stripSkillCategoryPrefix(value: string): string {
  const knownStripped = value.replace(skillSubLabels, "");
  if (knownStripped !== value) return knownStripped.trim();

  const genericCat = value.match(/^([A-Za-z][A-Za-z0-9 &/+-]{1,34}):\s*(.+)$/);
  if (!genericCat) return value.trim();
  const label = genericCat[1].trim();
  const rest = genericCat[2].trim();
  if (
    label.split(/\s+/).length <= 4 &&
    !/^(?:http|https|github|live|demo|repo|website|link|project|outcome|result)$/i.test(
      label,
    ) &&
    rest.length > 0
  ) {
    return rest;
  }
  return value.trim();
}

function hasBalancedParens(value: string): boolean {
  let depth = 0;
  for (const ch of value) {
    if (ch === "(") depth++;
    else if (ch === ")") {
      depth--;
      if (depth < 0) return false;
    }
  }
  return depth === 0;
}

function splitTopLevelSkillList(value: string): string[] {
  const parts: string[] = [];
  let current = "";
  let depth = 0;
  for (const ch of value) {
    if (ch === "(") {
      depth++;
      current += ch;
    } else if (ch === ")") {
      depth = Math.max(0, depth - 1);
      current += ch;
    } else if (depth === 0 && /[,;|•●▪·]/.test(ch)) {
      if (current.trim()) parts.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function isValidSkillCandidate(tok: string): boolean {
  if (!tok || !hasBalancedParens(tok)) return false;
  if (contactRegex.test(tok) || /\d{4}/.test(tok)) return false;
  if (
    new RegExp(BARE_HOST_URL.source, "i").test(tok) ||
    /\b(?:github\s*:|live\s+demo\s*:|https?:|www\.)/i.test(tok)
  ) {
    return false;
  }
  if (!/[\p{L}+#]/u.test(tok)) return false;
  if (/^(?:present|current|ongoing|etc|other|others|none|n\/a)$/i.test(tok)) {
    return false;
  }
  if (ACTION_VERB_LEAD.test(tok) || PROSE_CONNECTOR_WORDS.test(tok)) {
    return false;
  }
  const words = tok.split(/\s+/);
  if (words.length > 4) return false;
  if (/[.!?]$/.test(tok) && words.length > 2) return false;

  // Reject single isolated lowercase prose words (marks, timetable, fees, release) unless known lowercase tech (npm, git, etc.)
  const lower = tok.toLowerCase();
  if (
    words.length === 1 &&
    /^[a-z-]+$/.test(tok) &&
    !LOWERCASE_KNOWN_SKILLS.has(lower) &&
    !KNOWN_TECH_TERMS.has(lower)
  ) {
    return false;
  }
  return true;
}

function expandParentheticalSkill(rawTok: string): string[] {
  const tok = rawTok
    .trim()
    .replace(/^and\s+/i, "")
    .replace(/\.$/, "")
    .trim();
  if (!tok || !hasBalancedParens(tok)) return [];

  const parenMatch = tok.match(/^(.+?)\s*\(([^()]+)\)\s*$/);
  if (!parenMatch) {
    return isValidSkillCandidate(tok) ? [formatSkillLabel(tok)] : [];
  }

  const main = parenMatch[1].trim();
  const inner = parenMatch[2].trim();

  // Strip pure proficiency qualifiers
  if (
    /^(?:proficient|intermediate|beginner|basic|fluent|native|working knowledge|familiar)$/i.test(
      inner,
    )
  ) {
    return isValidSkillCandidate(main) ? [formatSkillLabel(main)] : [];
  }

  // Generic umbrella phrase + explicit tool list: "AI coding agents (Claude Code, OpenAI Codex, ...)"
  if (GENERIC_UMBRELLA_NOUNS.test(main)) {
    return inner
      .split(",")
      .map((p) => p.trim())
      .filter((p) => isValidSkillCandidate(p))
      .map((p) => formatSkillLabel(p));
  }

  // Prose explanation inside parens: "Playwright (browser verification scripts)" -> "Playwright"
  if (
    !inner.includes(",") &&
    (PROSE_CONNECTOR_WORDS.test(inner) ||
      /^(?:for|used|version|v\d)/i.test(inner) ||
      inner.split(/\s+/).every((w) => /^[a-z]+$/.test(w)))
  ) {
    return isValidSkillCandidate(main) ? [formatSkillLabel(main)] : [];
  }

  // Specific tech + sub-capabilities: "Supabase (Auth, Row-Level Security)"
  const out: string[] = [];
  if (isValidSkillCandidate(main)) {
    out.push(formatSkillLabel(main));
  }
  const innerParts = inner
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  for (const part of innerParts) {
    if (!isValidSkillCandidate(part)) continue;
    const isStandaloneCompound =
      part.includes("-") ||
      part.split(/\s+/).length >= 2 ||
      KNOWN_TECH_TERMS.has(part.toLowerCase()) ||
      LOWERCASE_KNOWN_SKILLS.has(part.toLowerCase());
    if (isStandaloneCompound) {
      out.push(formatSkillLabel(part));
    } else if (main.split(/\s+/).length <= 2) {
      out.push(formatSkillLabel(`${main} ${part}`));
    } else {
      out.push(formatSkillLabel(part));
    }
  }
  return out;
}

function parseSkillsChunk(value: string): string[] {
  const stripped = stripSkillCategoryPrefix(value)
    .replace(
      /\((?:proficient|intermediate|beginner|basic|fluent|native|working knowledge|familiar)\)/gi,
      "",
    )
    .trim();
  if (!stripped || NEGATIVE_EXPERIENCE.test(stripped)) return [];

  // Reject prose sentences / feature bullets before tokenizing
  const hadCategoryPrefix = stripped !== value.trim();
  if (ACTION_VERB_LEAD.test(stripped)) return [];
  if (
    !hadCategoryPrefix &&
    stripped.endsWith(".") &&
    (PROSE_CONNECTOR_WORDS.test(stripped) || stripped.split(/\s+/).length >= 8)
  ) {
    return [];
  }

  const rawTokens = splitTopLevelSkillList(stripped);
  const out: string[] = [];
  for (const rawTok of rawTokens) {
    const cleanTok = stripSkillCategoryPrefix(rawTok);
    out.push(...expandParentheticalSkill(cleanTok));
  }
  return out;
}

function isSkillListLine(line: string): boolean {
  if (/^.{2,50}\s+[—–]\s+/.test(line)) return false;
  if (skillSubLabels.test(line)) return true;
  if (ACTION_VERB_LEAD.test(line)) return false;
  if (line.endsWith(".") && line.split(/\s+/).length > 8) return false;
  const parts = splitTopLevelSkillList(line)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length < 2) return false;
  return parts.every((p) => p.split(/\s+/).length <= 4 && !/[.!?]$/.test(p));
}

const SLASH_COMPOUND_KEEP = /^(?:ci\/cd|ui\/ux|tcp\/ip|a\/b|i\/o)$/i;

function expandTechTokens(tokens: string[]): string[] {
  const out: string[] = [];
  for (const tok of tokens) {
    if (
      tok.includes("/") &&
      !SLASH_COMPOUND_KEEP.test(tok) &&
      !tok.includes(" ")
    ) {
      const subs = tok
        .split("/")
        .map((s) => s.trim())
        .filter((s) => s && isValidSkillCandidate(s));
      if (subs.length >= 2) {
        out.push(...subs.map(formatSkillLabel));
        continue;
      }
    }
    out.push(tok);
  }
  return out;
}

function isProjectHeadingLine(line: string): boolean {
  if (!line || ACTION_VERB_LEAD.test(line) || /[.!?]$/.test(line)) return false;
  if (
    /^(?:tech(?:nologies)?|stack|tech\s*stack|tools|github|live(?:\s+demo)?|demo|preview\s+apk|apk|link|repo(?:sitory)?|outcome|impact|result|contribution|role)\s*:/i.test(
      line,
    )
  ) {
    return false;
  }
  if (/^[^|—–-]{2,60}\s+[—–-]\s+[^|]{3,140}(?:\s+\|\s+.*)?$/.test(line)) {
    return true;
  }
  const pipeIdx = line.indexOf("|");
  if (pipeIdx > 0) {
    const left = line.slice(0, pipeIdx).trim();
    const right = line.slice(pipeIdx + 1).trim();
    if (
      left.length >= 2 &&
      left.length <= 60 &&
      left.split(/\s+/).length <= 7 &&
      right.length > 0 &&
      !isSkillListLine(left)
    ) {
      return true;
    }
  }
  return false;
}

function isProjectTechContinuation(
  line: string,
  prevItem?: IndexedLine,
): boolean {
  if (!line || ACTION_VERB_LEAD.test(line) || /[.!?]$/.test(line)) return false;
  if (isProjectHeadingLine(line)) return false;
  if (
    /^(?:github|live(?:\s+demo)?|demo|preview\s+apk|apk|link|repo(?:sitory)?|outcome|impact|result|contribution|role)\s*:/i.test(
      line,
    )
  ) {
    return false;
  }
  if (isSkillListLine(line)) return true;

  const parts = line
    .split(/[,/|]/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length === 0 || parts.length > 6) return false;
  if (!parts.every((p) => p.split(/\s+/).length <= 4 && !/[.!?]$/.test(p))) {
    return false;
  }

  const prevEndedOpen =
    Boolean(prevItem?.cleaned) &&
    (/[,/]$/.test(prevItem!.cleaned) || prevItem!.cleaned.includes("|"));
  const hasKnownTech = parts.some(
    (p) =>
      KNOWN_TECH_TERMS.has(p.toLowerCase()) ||
      LOWERCASE_KNOWN_SKILLS.has(p.toLowerCase()),
  );
  return (
    hasKnownTech && (prevEndedOpen || line.includes("/") || parts.length >= 2)
  );
}

function parseProjectEntries(
  items: IndexedLine[],
): { summary: string; locator: string; sourceLine: string }[] {
  if (items.length === 0) return [];

  // Determine whether block uses explicit structured grouping (bullets, blank boundaries, tech/link lines, title headers)
  // vs flat 1-line statements (such as tests/resume.test.ts URL fixture).
  const hasAnyStructuredCue = items.some(
    (it) =>
      it.isBlank ||
      it.isBullet ||
      Boolean(
        it.url &&
        /^(?:github|live(?:\s+demo)?|demo|preview\s+apk|apk|repo|website|link)\s*:/i.test(
          it.raw,
        ),
      ) ||
      isProjectHeadingLine(it.cleaned) ||
      (!ACTION_VERB_LEAD.test(it.cleaned) &&
        /\s+[—–-]\s+/.test(it.cleaned) &&
        items.some((other) => ACTION_VERB_LEAD.test(other.cleaned))) ||
      /^(?:tech(?:nologies)?|stack|tech\s*stack|tools|github|live(?:\s+demo)?|demo|preview\s+apk|apk|link|repo|outcome|impact|result)\s*:/i.test(
        it.cleaned,
      ) ||
      isSkillListLine(it.cleaned),
  );

  if (!hasAnyStructuredCue) {
    return items
      .filter((it) => it.cleaned && /[\p{L}]{2,}/u.test(it.cleaned))
      .map((it) => ({
        summary: it.cleaned,
        locator: it.locator,
        sourceLine: it.raw,
      }));
  }

  // Group into project blocks with lookahead across blank lines
  const blocks: IndexedLine[][] = [];
  let current: IndexedLine[] = [];

  const flush = () => {
    if (current.length > 0) {
      blocks.push(current);
      current = [];
    }
  };

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item.isBlank) {
      const nextNonBlank = items.slice(i + 1).find((cand) => !cand.isBlank);
      if (!nextNonBlank) {
        flush();
        continue;
      }
      const nextIsHeading = isProjectHeadingLine(nextNonBlank.cleaned);
      const nextIsProjectMetaOrBody =
        !nextIsHeading &&
        (nextNonBlank.isBullet ||
          Boolean(nextNonBlank.url && !nextNonBlank.cleaned) ||
          ACTION_VERB_LEAD.test(nextNonBlank.cleaned) ||
          /^(?:tech(?:nologies)?|stack|tech\s*stack|tools|github|live(?:\s+demo)?|demo|preview\s+apk|apk|link|repo|outcome|impact|result|contribution|role)\s*:/i.test(
            nextNonBlank.cleaned,
          ) ||
          isProjectTechContinuation(
            nextNonBlank.cleaned,
            current[current.length - 1],
          ));

      const currentHasBodyOrLinks = current.some(
        (c) =>
          c.isBullet ||
          ACTION_VERB_LEAD.test(c.cleaned) ||
          Boolean(c.url && !c.cleaned) ||
          isSkillListLine(c.cleaned),
      );

      if (
        (nextIsHeading || !nextIsProjectMetaOrBody) &&
        currentHasBodyOrLinks
      ) {
        flush();
      }
      continue;
    }

    const lastItem = current[current.length - 1];
    const isHeading = isProjectHeadingLine(item.cleaned);
    const isTechCont =
      !isHeading && isProjectTechContinuation(item.cleaned, lastItem);

    const isExplicitMeta =
      !isHeading &&
      (item.isBullet ||
        Boolean(item.url && !item.cleaned) ||
        /^(?:tech(?:nologies)?|stack|tech\s*stack|tools|github|live(?:\s+demo)?|demo|preview\s+apk|apk|link|repo|outcome|impact|result|contribution|role)\s*:/i.test(
          item.cleaned,
        ) ||
        isTechCont);

    const hasTitleDash = /\s+[-—–]\s+|[—–|:]/.test(item.cleaned);
    const isContinuation =
      !isHeading &&
      !item.isBullet &&
      !isExplicitMeta &&
      current.length > 0 &&
      Boolean(lastItem.cleaned) &&
      (lastItem.isBullet || ACTION_VERB_LEAD.test(lastItem.cleaned)) &&
      !/[.!?]$/.test(lastItem.cleaned) &&
      (/^[a-z(]/.test(item.cleaned) || !hasTitleDash);

    if (isContinuation) {
      lastItem.cleaned = `${lastItem.cleaned} ${item.cleaned}`.trim();
      lastItem.raw = `${lastItem.raw} ${item.raw}`.slice(0, 300);
      if (!lastItem.url && item.url) lastItem.url = item.url;
      continue;
    }

    const looksLikeNewHeader =
      !isExplicitMeta &&
      !isTechCont &&
      !isContinuation &&
      current.length > 0 &&
      (isHeading ||
        (/^[A-Z0-9]/.test(item.cleaned) &&
          !/\.$/.test(item.cleaned) &&
          current.some(
            (c) =>
              c.isBullet ||
              ACTION_VERB_LEAD.test(c.cleaned) ||
              isSkillListLine(c.cleaned) ||
              Boolean(c.url && !c.cleaned) ||
              /^(?:tech|stack|github|live\s+demo|preview\s+apk|link|outcome)/i.test(
                c.cleaned,
              ),
          ) &&
          (!ACTION_VERB_LEAD.test(item.cleaned) ||
            hasTitleDash ||
            Boolean(item.url)) &&
          item.cleaned.split(/\s+/).length <= 12));

    if (looksLikeNewHeader) {
      flush();
    }

    current.push(item);
  }
  flush();

  const results: { summary: string; locator: string; sourceLine: string }[] =
    [];

  for (const block of blocks) {
    const nonEmpty = block.filter((b) => b.cleaned || b.url);
    if (nonEmpty.length === 0) continue;

    // Single standalone line inside a blank-separated resume
    if (nonEmpty.length === 1 && !nonEmpty[0].isBullet) {
      const only = nonEmpty[0];
      if (only.cleaned && /[\p{L}]{2,}/u.test(only.cleaned)) {
        results.push({
          summary: only.cleaned,
          locator: only.locator,
          sourceLine: only.raw,
        });
      }
      continue;
    }

    let name = "";
    let subtitle = "";
    const technologies: string[] = [];
    const bullets: string[] = [];
    let contribution = "";
    let outcome = "";
    let link = nonEmpty.find((b) => b.url)?.url ?? "";

    const first = nonEmpty[0];
    let bodyStart = 0;

    if (!first.isBullet && !ACTION_VERB_LEAD.test(first.cleaned)) {
      bodyStart = 1;
      const titleClean = first.cleaned
        .replace(
          /\s*\(?\s*(?:19|20)\d{2}\s*[–-]\s*(?:(?:19|20)\d{2}|Present)\)?$/i,
          "",
        )
        .replace(/^project\s*:\s*/i, "")
        .trim();

      const pipeParts = titleClean.split(/\s*\|\s*/);
      const headerMain = pipeParts[0] ?? titleClean;
      if (pipeParts.length > 1) {
        const rightSkills = expandTechTokens(
          parseSkillsChunk(pipeParts.slice(1).join(", ")),
        );
        technologies.push(...rightSkills);
      }

      const dashTech = headerMain.match(/^(.{2,60}?)\s+[—–-]\s+(.+)$/);
      if (dashTech && isSkillListLine(dashTech[2].trim())) {
        name = dashTech[1].trim();
        technologies.push(...parseSkillsChunk(dashTech[2].trim()));
      } else if (dashTech && pipeParts.length > 1) {
        name = dashTech[1].trim();
        subtitle = dashTech[2].trim();
      } else {
        name = headerMain.trim();
        if (dashTech) subtitle = dashTech[2].trim();
      }
    }

    for (const line of nonEmpty.slice(bodyStart)) {
      if (!line.cleaned) continue;

      const techPrefix = line.cleaned.match(
        /^(?:tech(?:nologies)?|stack|tech\s*stack|tools)\s*:\s*(.+)$/i,
      );
      if (techPrefix) {
        technologies.push(...parseSkillsChunk(techPrefix[1]));
        continue;
      }

      const outcomePrefix = line.cleaned.match(
        /^(?:outcome|impact|result)\s*:\s*(.+)$/i,
      );
      if (outcomePrefix) {
        outcome = outcomePrefix[1].trim();
        continue;
      }

      const contribPrefix = line.cleaned.match(
        /^(?:contribution|role)\s*:\s*(.+)$/i,
      );
      if (contribPrefix) {
        contribution = contribPrefix[1].trim();
        continue;
      }

      if (!line.isBullet && isProjectTechContinuation(line.cleaned)) {
        technologies.push(...expandTechTokens(parseSkillsChunk(line.cleaned)));
        continue;
      }

      if (
        /^(?:github|live(?:\s+demo)?|demo|preview\s+apk|apk|link|repo(?:sitory)?|url|website|source)(?:\s*:)?$/i.test(
          line.cleaned,
        )
      ) {
        if (!link && line.url) link = line.url;
        continue;
      }

      bullets.push(line.cleaned);
    }

    const dedupedTech = [...new Set(technologies.map(formatSkillLabel))].join(
      ", ",
    );
    const description =
      subtitle && bullets[0]
        ? `${subtitle} — ${bullets[0]}`
        : (bullets[0] ??
          subtitle ??
          (name && ACTION_VERB_LEAD.test(name) ? name : ""));
    const extraBullets = bullets.slice(1).join("; ");
    const finalContribution = contribution || extraBullets;

    if (!name && !description) continue;

    // Strip redundant leading action verb name reuse if name itself is missing
    const summary = formatProjectSummary({
      name: name || "Project",
      description: description || subtitle || name,
      technologies: dedupedTech,
      contribution: finalContribution,
      ...(outcome ? { outcome } : {}),
      ...(link ? { link } : {}),
    });

    results.push({
      summary,
      locator: first.locator,
      sourceLine: nonEmpty
        .map((b) => b.raw)
        .join(" | ")
        .slice(0, 300),
    });
  }

  return results;
}

function parseEducationEntries(
  items: IndexedLine[],
): { summary: string; locator: string; sourceLine: string }[] {
  const cleanItems = items.filter(
    (it) => !/^(?:gpa|cgpa|grade|percentage|score)\s*:/i.test(it.cleaned),
  );
  if (cleanItems.length === 0) return [];

  const blocks: IndexedLine[][] = [];
  let current: IndexedLine[] = [];

  const flush = () => {
    if (current.length > 0) {
      blocks.push(current);
      current = [];
    }
  };

  for (let i = 0; i < cleanItems.length; i++) {
    const item = cleanItems[i];
    if (item.isBlank) {
      flush();
      continue;
    }

    const hasInstAlready = current.some((c) =>
      INSTITUTION_HINT.test(c.cleaned),
    );
    const hasDegreeAlready = current.some((c) =>
      DEGREE_PATTERN.test(c.cleaned),
    );
    const startsNewInst = INSTITUTION_HINT.test(item.cleaned) && hasInstAlready;
    const startsNewDegree =
      DEGREE_PATTERN.test(item.cleaned) && hasDegreeAlready;

    if ((startsNewInst || startsNewDegree) && current.length > 0) {
      flush();
    }

    current.push(item);

    // If a standalone date range closed this block cleanly, allow next line to start fresh unless it's specialization/honors
    const nextItem = cleanItems.slice(i + 1).find((c) => !c.isBlank);
    const nextIsSpec =
      Boolean(nextItem) &&
      /^(?:specialization|specialisation|minor|major|focus|honors|track|concentration)\s*:/i.test(
        nextItem!.cleaned,
      );
    if (
      !nextIsSpec &&
      hasInstAlready &&
      hasDegreeAlready &&
      (DATE_RANGE_REGEX.test(item.cleaned) ||
        /\b(?:19|20)\d{2}\s*[–-]\s*(?:19|20)\d{2}\b/.test(item.cleaned))
    ) {
      flush();
    }
  }
  flush();

  const results: { summary: string; locator: string; sourceLine: string }[] =
    [];

  for (const block of blocks) {
    const nonEmpty = block.filter((b) => b.cleaned);
    if (nonEmpty.length === 0) continue;

    // Preserve concise single-line education entries accurately (e.g. "B.Tech at IIT Madras", "BSc Computer Science")
    if (nonEmpty.length === 1) {
      const text = nonEmpty[0].cleaned;
      if (
        !/[\p{L}]{2,}/u.test(text) ||
        /^(?:present|current|ongoing)$/i.test(text)
      ) {
        continue;
      }
      results.push({
        summary: text,
        locator: nonEmpty[0].locator,
        sourceLine: nonEmpty[0].raw,
      });
      continue;
    }

    let institution = "";
    let degree = "";
    let field = "";
    let specialization = "";
    let startYear = "";
    let endYear = "";
    let currentStudy = false;

    for (const line of nonEmpty) {
      let text = line.cleaned;

      if (
        /\b(?:pursuing|currently\s+studying|present|ongoing|expected)\b/i.test(
          text,
        )
      ) {
        currentStudy = true;
      }

      const rangeMatch = text.match(
        /\b((?:19|20)\d{2})\s*[–-]\s*((?:19|20)\d{2}|Present|Current|Expected)\b/i,
      );
      if (rangeMatch) {
        startYear = rangeMatch[1];
        if (/^(?:Present|Current|Expected)$/i.test(rangeMatch[2])) {
          currentStudy = true;
        } else {
          endYear = rangeMatch[2];
        }
        text = text
          .replace(rangeMatch[0], "")
          .replace(/\(\s*\)/g, "")
          .trim();
      } else if (/^\s*(?:Expected\s+)?(?:19|20)\d{2}\s*$/i.test(text)) {
        const y = text.match(/(?:19|20)\d{2}/)?.[0] ?? "";
        if (y) endYear = y;
        continue;
      }

      if (!text) continue;

      const specMatch = text.match(
        /^(?:specialization|specialisation|minor|major|focus|honors|track|concentration)\s*:\s*(.+)$/i,
      );
      if (specMatch) {
        specialization = specMatch[1].trim();
        continue;
      }

      const atMatch = text.match(/^(.+?)\s+at\s+(.+)$/i);
      if (
        atMatch &&
        (DEGREE_PATTERN.test(atMatch[1]) || INSTITUTION_HINT.test(atMatch[2]))
      ) {
        const degMatch = atMatch[1].match(DEGREE_PATTERN);
        if (degMatch) {
          degree = degMatch[0].trim();
          field = atMatch[1]
            .replace(degMatch[0], "")
            .replace(/^\s*(?:in|of)\s+/i, "")
            .trim();
        } else {
          field = atMatch[1].trim();
        }
        institution = atMatch[2].trim();
        continue;
      }

      if (DEGREE_PATTERN.test(text) && !INSTITUTION_HINT.test(text)) {
        const degMatch = text.match(DEGREE_PATTERN)!;
        degree = degMatch[0].trim();
        const rest = text
          .replace(degMatch[0], "")
          .replace(/^\s*(?:in|of|—|–|-|,|:)+\s*/i, "")
          .trim();
        if (rest && !field) field = rest;
        continue;
      }

      if (INSTITUTION_HINT.test(text) && !institution) {
        // Split inline "SRM Institute — B.Tech CSE" if combined
        const splitDeg = text.match(DEGREE_PATTERN);
        if (splitDeg) {
          const idx = text.indexOf(splitDeg[0]);
          institution = text
            .slice(0, idx)
            .replace(/[—–|,-]+\s*$/, "")
            .trim();
          degree = splitDeg[0].trim();
          field = text
            .slice(idx + splitDeg[0].length)
            .replace(/^\s*(?:in|of|—|–|-|,|:)+\s*/i, "")
            .trim();
        } else {
          institution = text.split(/\s*[|]\s*/)[0].trim();
        }
        continue;
      }

      if (!institution && !DEGREE_PATTERN.test(text)) {
        institution = text;
      } else if (!field) {
        field = text;
      }
    }

    const fullField =
      field && specialization
        ? `${field} (${specialization})`
        : field || specialization;

    if (!institution && !degree && !fullField) continue;

    const summary = formatEducationSummary({
      institution: institution || nonEmpty[0].cleaned,
      degree,
      field: fullField,
      ...(startYear ? { startYear } : {}),
      ...(endYear ? { endYear } : {}),
      ...(currentStudy ? { current: true } : {}),
    });

    results.push({
      summary,
      locator: nonEmpty[0].locator,
      sourceLine: nonEmpty
        .map((b) => b.raw)
        .join(" | ")
        .slice(0, 300),
    });
  }

  return results;
}

function parseExperienceEntries(
  items: IndexedLine[],
): { summary: string; locator: string; sourceLine: string }[] {
  const nonNegative = items.filter(
    (it) => !it.cleaned || !NEGATIVE_EXPERIENCE.test(it.cleaned),
  );
  if (nonNegative.length === 0) return [];

  const blocks: IndexedLine[][] = [];
  let current: IndexedLine[] = [];

  const flush = () => {
    if (current.length > 0) {
      blocks.push(current);
      current = [];
    }
  };

  for (const item of nonNegative) {
    if (item.isBlank) {
      flush();
      continue;
    }
    const startsNewRole =
      !item.isBullet &&
      current.some((c) => c.isBullet) &&
      (DATE_RANGE_REGEX.test(item.cleaned) ||
        /\s+at\s+/i.test(item.cleaned) ||
        /[—–|]/.test(item.cleaned));

    if (startsNewRole) flush();
    current.push(item);
  }
  flush();

  const results: { summary: string; locator: string; sourceLine: string }[] =
    [];

  for (const block of blocks) {
    const nonEmpty = block.filter((b) => b.cleaned);
    if (nonEmpty.length === 0) continue;

    if (nonEmpty.length === 1 && !nonEmpty[0].isBullet) {
      const only = nonEmpty[0];
      if (!/[\p{L}]{2,}/u.test(only.cleaned)) continue;
      if (/^(?:present|current|ongoing)$/i.test(only.cleaned)) continue;
      if (
        /\b(?:hackathon|coursera|udemy|certified|certificate)\b/i.test(
          only.cleaned,
        ) &&
        !/\b(?:intern|engineer|developer|analyst|researcher|fellow|lead)\b/i.test(
          only.cleaned,
        )
      ) {
        continue;
      }
      results.push({
        summary: only.cleaned,
        locator: only.locator,
        sourceLine: only.raw,
      });
      continue;
    }

    let role = "";
    let organisation = "";
    let startDate = "";
    let endDate = "";
    let currentRole = false;
    const descLines: string[] = [];

    for (const line of nonEmpty) {
      let text = line.cleaned;
      const dateMatch = text.match(DATE_RANGE_REGEX);
      if (dateMatch) {
        startDate = dateMatch[1].trim();
        const rightDate = dateMatch[2].trim();
        if (/^(?:Present|Current|Ongoing)$/i.test(rightDate)) {
          currentRole = true;
        } else {
          endDate = rightDate;
        }
        text = text
          .replace(dateMatch[0], "")
          .replace(/\(\s*\)|[|—–-]\s*$/g, "")
          .trim();
      }
      if (!text) continue;

      if (line.isBullet || (role && organisation)) {
        descLines.push(text);
        continue;
      }

      const atMatch = text.match(/^(.+?)\s+at\s+(.+)$/i);
      if (atMatch && !role && !organisation) {
        role = atMatch[1].trim();
        organisation = atMatch[2].trim();
        continue;
      }

      const sepMatch = text.match(/^(.+?)\s*[—–|]\s*(.+)$/);
      if (sepMatch && !role && !organisation) {
        const left = sepMatch[1].trim();
        const right = sepMatch[2].trim();
        if (
          /\b(?:intern|engineer|developer|analyst|researcher|fellow|lead|manager|designer|consultant|associate)\b/i.test(
            right,
          )
        ) {
          organisation = left;
          role = right;
        } else {
          role = left;
          organisation = right;
        }
        continue;
      }

      if (!organisation) organisation = text;
      else if (!role) role = text;
      else descLines.push(text);
    }

    if (!organisation && !role) continue;
    // Do not treat standalone hackathons/certificates as employers
    const combinedHeader = `${role} ${organisation}`;
    if (
      /\b(?:hackathon|certification|coursework|udemy|coursera)\b/i.test(
        combinedHeader,
      ) &&
      !/\b(?:intern|engineer|developer|analyst|researcher|fellow|lead|manager|associate)\b/i.test(
        role,
      )
    ) {
      continue;
    }

    const summary = formatExperienceSummary({
      organisation: organisation || role,
      role: organisation ? role : "",
      ...(startDate ? { startDate } : {}),
      ...(endDate ? { endDate } : {}),
      ...(currentRole ? { current: true } : {}),
      ...(descLines.length > 0 ? { description: descLines.join("; ") } : {}),
    });

    results.push({
      summary,
      locator: nonEmpty[0].locator,
      sourceLine: nonEmpty
        .map((b) => b.raw)
        .join(" | ")
        .slice(0, 300),
    });
  }

  return results;
}

function extractPreferenceSuggestions(
  summaryLines: string[],
  interestFacts: ResumeFact[],
): { suggestedRoles: string[]; suggestedIndustries: string[] } {
  const explicitCue =
    /\b(?:seeking|looking\s+for|targeting|applying\s+for|aspiring|interested\s+in|focused\s+on|exploring)\b/i;

  const suggestedRoles = new Map<string, string>();
  const suggestedIndustries = new Map<string, string>();

  const combinedLines =
    summaryLines.length > 1
      ? [...summaryLines, summaryLines.join(" ")]
      : summaryLines;

  for (const line of combinedLines) {
    if (/\b(?:not\s+interested|never|without)\b/i.test(line)) continue;
    if (!explicitCue.test(line)) continue;

    const lower = line.toLowerCase();
    for (const role of ROLE_OPTIONS) {
      const rLow = role.toLowerCase();
      const base = rLow.replace(/\s+engineer$|\s+developer$/, "");
      if (
        lower.includes(rLow) ||
        (base.length >= 4 && lower.includes(`${base} engineering`))
      ) {
        if (!suggestedRoles.has(rLow)) suggestedRoles.set(rLow, role);
      }
    }
    for (const ind of INDUSTRY_OPTIONS) {
      const iLow = ind.toLowerCase();
      if (lower.includes(iLow) && !suggestedIndustries.has(iLow)) {
        suggestedIndustries.set(iLow, ind);
      }
    }
  }

  for (const fact of interestFacts) {
    const low = fact.summary.toLowerCase();
    for (const ind of INDUSTRY_OPTIONS) {
      const iLow = ind.toLowerCase();
      if (low.includes(iLow) && !suggestedIndustries.has(iLow)) {
        suggestedIndustries.set(iLow, ind);
      }
    }
  }

  return {
    suggestedRoles: [...suggestedRoles.values()].slice(0, 4),
    suggestedIndustries: [...suggestedIndustries.values()].slice(0, 4),
  };
}

export function parseResumeDocument(
  pages: readonly string[],
): ResumeDocumentResult {
  const sections: Record<ResumeGroup, IndexedLine[]> = {
    education: [],
    employers: [],
    skills: [],
    interests: [],
    projects: [],
  };
  const achievementLines: IndexedLine[] = [];
  const summaryLines: string[] = [];
  const sectionsSeen = new Set<string>();

  let displayName: { summary: string; locator: string } | undefined;
  let activeSection: InternalSection | undefined;

  pages.forEach((page, pageIndex) => {
    const rawLines = page.split(/\r?\n/);

    rawLines.forEach((rawLine, lineIndex) => {
      const sourceLine = rawLine.trim().replace(/\s+/g, " ").slice(0, 300);
      const isBlank = sourceLine.length === 0;
      const locator = `Page ${pageIndex + 1}, text line ${lineIndex + 1}`;

      if (isBlank) {
        if (
          activeSection &&
          activeSection !== "summary" &&
          activeSection !== "ignored"
        ) {
          const target =
            activeSection === "achievements"
              ? achievementLines
              : sections[activeSection];
          target.push({
            raw: "",
            cleaned: "",
            page: pageIndex,
            line: lineIndex,
            locator,
            isBullet: false,
            isBlank: true,
          });
        }
        return;
      }

      if (/[<>]/.test(sourceLine)) return;

      const isBullet = /^(?:[•●▪▸▹*-]|\d+[.)])\s+/.test(sourceLine);
      const unwrapped = sourceLine
        .replace(/^(?:[•●▪▸▹*-]|\d+[.)])\s+/, "")
        .trim();
      const url = extractFirstUrl(unwrapped);
      const cleaned = stripUrls(unwrapped);

      // Skip contact/email lines from header & sections after URL stripping
      if (looksLikeAddressOrContact(cleaned)) return;

      const detected = detectSection(cleaned, activeSection);
      if (detected.section) {
        activeSection = detected.section;
        sectionsSeen.add(detected.section);

        if (!detected.inlineRest) return;

        const inlineCleaned = stripUrls(detected.inlineRest);
        if (!inlineCleaned) return;

        if (activeSection === "summary") {
          summaryLines.push(inlineCleaned);
          return;
        }
        if (activeSection === "ignored") return;

        const inlineEntry: IndexedLine = {
          raw: sourceLine,
          cleaned: inlineCleaned,
          page: pageIndex,
          line: lineIndex,
          locator,
          isBullet: false,
          isBlank: false,
          url: extractFirstUrl(detected.inlineRest),
        };
        if (activeSection === "achievements") {
          achievementLines.push(inlineEntry);
        } else {
          sections[activeSection].push(inlineEntry);
        }
        return;
      }

      if (!activeSection) {
        if (!displayName && pageIndex === 0 && lineIndex < 12 && cleaned) {
          const candidateName = normalizeCandidateName(cleaned);
          if (candidateName) {
            displayName = { summary: candidateName, locator };
          }
        }
        return;
      }

      if (activeSection === "ignored") return;
      if (activeSection === "summary") {
        if (cleaned) summaryLines.push(cleaned);
        return;
      }

      const entry: IndexedLine = {
        raw: sourceLine,
        cleaned,
        page: pageIndex,
        line: lineIndex,
        locator,
        isBullet,
        isBlank: false,
        url,
      };
      if (activeSection === "achievements") {
        achievementLines.push(entry);
      } else {
        sections[activeSection].push(entry);
      }
    });
  });

  const facts: ResumeFact[] = [];
  const seen = new Set<string>();

  const pushFact = (
    group: ResumeGroup,
    summary: string,
    locator: string,
    sourceLine: string,
  ) => {
    const trimmed = summary.trim();
    if (
      !trimmed ||
      (SINGLE_YEAR_RANGE_END.test(trimmed) && !/[\p{L}]{2,}/u.test(trimmed))
    ) {
      return;
    }
    const validSkillToken =
      group === "skills" &&
      (/^[\p{L}][+#]{1,2}$/u.test(trimmed) ||
        KNOWN_TECH_TERMS.has(trimmed.toLowerCase()));
    if (!validSkillToken && !/[\p{L}]{2,}/u.test(trimmed)) return;
    if (/^(?:present|current|ongoing)$/i.test(trimmed)) return;
    const key = `${group}:${trimmed.toLowerCase()}`;
    if (seen.has(key) || facts.length >= 60) return;
    seen.add(key);
    facts.push({ group, summary: trimmed, locator, sourceLine });
  };

  // Preserve page order across sections by processing collected items in chronological order of first appearance,
  // or cleanly emitting per-group structured results sorted by (page, line).
  const candidateFacts: {
    page: number;
    line: number;
    fact: Omit<ResumeFact, never>;
  }[] = [];

  // Education
  for (const ed of parseEducationEntries(sections.education)) {
    const first = sections.education.find((i) => i.locator === ed.locator);
    candidateFacts.push({
      page: first?.page ?? 0,
      line: first?.line ?? 0,
      fact: {
        group: "education",
        summary: ed.summary,
        locator: ed.locator,
        sourceLine: ed.sourceLine,
      },
    });
  }

  // Experience
  for (const exp of parseExperienceEntries(sections.employers)) {
    const first = sections.employers.find((i) => i.locator === exp.locator);
    candidateFacts.push({
      page: first?.page ?? 0,
      line: first?.line ?? 0,
      fact: {
        group: "employers",
        summary: exp.summary,
        locator: exp.locator,
        sourceLine: exp.sourceLine,
      },
    });
  }

  // Skills (join PDF line-wrapped parenthetical lists before tokenizing)
  const mergedSkillLines: IndexedLine[] = [];
  for (const skLine of sections.skills) {
    if (skLine.isBlank || !skLine.cleaned) continue;
    const prev = mergedSkillLines[mergedSkillLines.length - 1];
    if (prev && !hasBalancedParens(prev.cleaned)) {
      const sep =
        prev.cleaned.endsWith("(") ||
        prev.cleaned.endsWith(",") ||
        skLine.cleaned.startsWith(")")
          ? " "
          : ", ";
      prev.cleaned = `${prev.cleaned}${sep}${skLine.cleaned}`.trim();
      prev.raw = `${prev.raw} ${skLine.raw}`.slice(0, 300);
    } else {
      mergedSkillLines.push({ ...skLine });
    }
  }
  for (const skLine of mergedSkillLines) {
    for (const sk of expandTechTokens(parseSkillsChunk(skLine.cleaned))) {
      candidateFacts.push({
        page: skLine.page,
        line: skLine.line,
        fact: {
          group: "skills",
          summary: sk,
          locator: skLine.locator,
          sourceLine: skLine.raw,
        },
      });
    }
  }

  // Projects + Achievements
  for (const pr of parseProjectEntries(sections.projects)) {
    const first = sections.projects.find((i) => i.locator === pr.locator);
    candidateFacts.push({
      page: first?.page ?? 0,
      line: first?.line ?? 0,
      fact: {
        group: "projects",
        summary: pr.summary,
        locator: pr.locator,
        sourceLine: pr.sourceLine,
      },
    });
  }
  for (const ach of achievementLines) {
    if (!ach.cleaned || NEGATIVE_EXPERIENCE.test(ach.cleaned)) continue;
    candidateFacts.push({
      page: ach.page,
      line: ach.line,
      fact: {
        group: "projects",
        summary: ach.cleaned,
        locator: ach.locator,
        sourceLine: ach.raw,
      },
    });
  }

  // Interests
  for (const intLine of sections.interests) {
    if (!intLine.cleaned) continue;
    const rawItems = /[,;|•]/.test(intLine.cleaned)
      ? intLine.cleaned.split(/[,;|•]/)
      : [intLine.cleaned];
    for (const rawItem of rawItems) {
      const cleanInt = rawItem.trim().replace(/\.$/, "");
      if (
        !cleanInt ||
        /\b(?:not\s+interested|never|none|n\/a)\b/i.test(cleanInt)
      ) {
        continue;
      }
      candidateFacts.push({
        page: intLine.page,
        line: intLine.line,
        fact: {
          group: "interests",
          summary: cleanInt,
          locator: intLine.locator,
          sourceLine: intLine.raw,
        },
      });
    }
  }

  candidateFacts
    .sort((a, b) => (a.page !== b.page ? a.page - b.page : a.line - b.line))
    .forEach((entry) => {
      pushFact(
        entry.fact.group,
        entry.fact.summary,
        entry.fact.locator,
        entry.fact.sourceLine,
      );
    });

  const counts: Record<ResumeGroup, number> = {
    education: facts.filter((f) => f.group === "education").length,
    employers: facts.filter((f) => f.group === "employers").length,
    skills: facts.filter((f) => f.group === "skills").length,
    interests: facts.filter((f) => f.group === "interests").length,
    projects: facts.filter((f) => f.group === "projects").length,
  };

  const interestFacts = facts.filter((f) => f.group === "interests");
  const { suggestedRoles, suggestedIndustries } = extractPreferenceSuggestions(
    summaryLines,
    interestFacts,
  );
  const summaryContext =
    summaryLines.length > 0 ? summaryLines.join(" ").slice(0, 500) : undefined;

  return {
    ...(displayName ? { displayName } : {}),
    facts,
    counts,
    suggestedRoles,
    suggestedIndustries,
    ...(summaryContext ? { summaryContext } : {}),
    sectionsSeen: [...sectionsSeen],
  };
}

export function suggestResume(pages: readonly string[]) {
  const parsed = parseResumeDocument(pages);
  return {
    displayName: parsed.displayName,
    facts: parsed.facts,
  };
}
