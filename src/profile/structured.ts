import { catalog } from "../catalog/catalog";

export const ROLE_OPTIONS = [
  "Frontend Engineer",
  "Backend Engineer",
  "Full-Stack Engineer",
  "Platform Engineer",
  "Cloud Engineer",
  "DevOps Engineer",
  "Site Reliability Engineer",
  "Software Engineer",
  "Security Engineer",
  "Data Engineer",
  "Machine Learning Engineer",
  "UI/UX Designer",
  "Mobile Developer",
] as const;

const baseIndustries = [
  "Cloud Infrastructure",
  "Developer Tools",
  "SaaS",
  "Artificial Intelligence",
  "Cybersecurity",
  "Fintech",
  "HealthTech",
  "Consumer Technology",
  "DeepTech",
  "Enterprise Software",
];

const industryMap = new Map<string, string>();
for (const item of [
  ...baseIndustries,
  ...catalog.companies.flatMap((company) => company.industries),
]) {
  const key = item.trim().toLowerCase();
  if (key && !industryMap.has(key)) industryMap.set(key, item.trim());
}

export const INDUSTRY_OPTIONS = [...industryMap.values()].sort((a, b) =>
  a.localeCompare(b),
);

const baseCities = [
  "Chennai",
  "Bengaluru",
  "Hyderabad",
  "Mumbai",
  "Pune",
  "Delhi NCR",
  "Kochi",
  "Ahmedabad",
];

export const CITY_OPTIONS = [
  ...new Set([
    ...baseCities,
    ...catalog.companies.flatMap((company) =>
      company.location ? [company.location] : [],
    ),
  ]),
].sort((a, b) => a.localeCompare(b));

const curatedSkillCasing = new Map<string, string>([
  ["python", "Python"],
  ["c++", "C++"],
  ["c#", "C#"],
  ["f#", "F#"],
  ["typescript", "TypeScript"],
  ["ts", "TypeScript"],
  ["javascript", "JavaScript"],
  ["js", "JavaScript"],
  ["html", "HTML"],
  ["html5", "HTML"],
  ["css", "CSS"],
  ["css3", "CSS"],
  ["kotlin", "Kotlin"],
  ["sqlite", "SQLite"],
  ["react", "React"],
  ["reactjs", "React"],
  ["react.js", "React"],
  ["react router", "React Router"],
  ["next.js", "Next.js"],
  ["nextjs", "Next.js"],
  ["node.js", "Node.js"],
  ["nodejs", "Node.js"],
  ["express", "Express.js"],
  ["express.js", "Express.js"],
  ["expressjs", "Express.js"],
  ["fastapi", "FastAPI"],
  ["socket.io", "Socket.IO"],
  ["socketio", "Socket.IO"],
  ["prisma", "Prisma"],
  ["supabase", "Supabase"],
  ["supabase auth", "Supabase Auth"],
  ["row-level security", "Row-Level Security"],
  ["rls", "Row-Level Security"],
  ["android", "Android"],
  ["jetpack compose", "Jetpack Compose"],
  ["material 3", "Material 3"],
  ["material design 3", "Material 3"],
  ["room", "Room"],
  ["workmanager", "WorkManager"],
  ["health connect", "Health Connect"],
  ["junit", "JUnit"],
  ["compose ui tests", "Compose UI tests"],
  ["eslint", "ESLint"],
  ["docker", "Docker"],
  ["kubernetes", "Kubernetes"],
  ["k8s", "Kubernetes"],
  ["aws", "AWS"],
  ["gcp", "GCP"],
  ["azure", "Azure"],
  ["vercel", "Vercel"],
  ["git", "Git"],
  ["github", "GitHub"],
  ["github actions", "GitHub Actions"],
  ["gradle", "Gradle"],
  ["npm", "npm"],
  ["playwright", "Playwright"],
  ["vitest", "Vitest"],
  ["vite", "Vite"],
  ["figma", "Figma"],
  ["vs code", "VS Code"],
  ["vscode", "VS Code"],
  ["claude code", "Claude Code"],
  ["openai codex", "OpenAI Codex"],
  ["google antigravity", "Google Antigravity"],
  ["chatgpt", "ChatGPT"],
  ["gemini", "Gemini"],
  ["opentelemetry", "OpenTelemetry"],
  ["otel", "OpenTelemetry"],
  ["postgresql", "PostgreSQL"],
  ["postgres", "PostgreSQL"],
  ["mongodb", "MongoDB"],
  ["redis", "Redis"],
  ["sql", "SQL"],
  ["java", "Java"],
  ["go", "Go"],
  ["golang", "Go"],
  ["rust", "Rust"],
  ["terraform", "Terraform"],
  ["pytorch", "PyTorch"],
  ["tensorflow", "TensorFlow"],
  ["scikit-learn", "scikit-learn"],
  ["sklearn", "scikit-learn"],
  ["rag", "RAG"],
  ["llm", "LLMs"],
  ["llms", "LLMs"],
  ["ai", "AI"],
  ["ml", "ML"],
  ["linux", "Linux"],
  ["soc 2", "SOC 2"],
  ["soc2", "SOC 2"],
  ["api testing", "API testing"],
  ["api development", "API development"],
  ["rest api", "REST API"],
  ["rest apis", "REST APIs"],
  ["application security", "Application security"],
  ["appsec", "AppSec"],
  ["cloud deployment", "Cloud deployment"],
  ["browser testing", "Browser testing"],
  ["test automation", "Test automation"],
  ["web frameworks", "Web frameworks"],
  ["computer vision", "Computer vision"],
  ["voice ai", "Voice AI"],
  ["machine learning", "Machine learning"],
  ["observability", "Observability"],
  ["distributed tracing", "Distributed tracing"],
  ["security compliance", "Security compliance"],
  ["tailwindcss", "Tailwind CSS"],
  ["tailwind css", "Tailwind CSS"],
  ["graphql", "GraphQL"],
  ["openfreemap", "OpenFreeMap"],
]);

const baseSkills = [
  "Python",
  "C++",
  "TypeScript",
  "JavaScript",
  "React",
  "Next.js",
  "Node.js",
  "Docker",
  "Kubernetes",
  "Git",
  "Playwright",
  "OpenTelemetry",
  "PostgreSQL",
  "Go",
  "Linux",
  "Terraform",
  "PyTorch",
  "RAG",
  "API testing",
  "API development",
  "REST API",
  "Observability",
  "Browser testing",
  "Web frameworks",
  "Machine learning",
  "Computer vision",
  "Voice AI",
  "Application security",
  "SOC 2",
  "Cloud deployment",
];

export function formatSkillLabel(raw: string): string {
  const trimmed = raw.trim().replace(/\.+$/, "").replace(/\s+/g, " ");
  if (!trimmed) return "";
  const reactVersion = trimmed.match(/^react\s+(?:1[6-9]|2\d)$/i);
  if (reactVersion) return "React";
  return curatedSkillCasing.get(trimmed.toLowerCase()) ?? trimmed;
}

export const SKILL_OPTIONS = [
  ...new Set([
    ...baseSkills,
    ...catalog.companies.flatMap((company) =>
      (company.productTopics ?? []).map((topic) => {
        const hit = curatedSkillCasing.get(topic.toLowerCase());
        return hit ?? topic.charAt(0).toUpperCase() + topic.slice(1);
      }),
    ),
  ]),
].sort((a, b) => a.localeCompare(b));

export const INTEREST_OPTIONS = [
  "Cloud Computing",
  "Platform Engineering",
  "Developer Experience",
  "Distributed Systems",
  "Frontend Development",
  "UI/UX",
  "Artificial Intelligence",
  "Cybersecurity",
  "Open Source",
  "Developer Tooling",
  "Observability Infrastructure",
  "Fintech Infrastructure",
] as const;

export function addUniqueChip(
  current: readonly string[],
  rawValue: string,
  format: (value: string) => string = (value) => value.trim(),
): {
  items: string[];
  status: "added" | "duplicate" | "empty";
  value?: string;
} {
  const formatted = format(rawValue.replace(/[<>]/g, "").trim());
  if (!formatted) return { items: [...current], status: "empty" };
  const lower = formatted.toLowerCase();
  if (current.some((item) => item.trim().toLowerCase() === lower)) {
    return { items: [...current], status: "duplicate", value: formatted };
  }
  return { items: [...current, formatted], status: "added", value: formatted };
}

export type ProjectDraft = {
  name: string;
  description: string;
  technologies: string;
  contribution: string;
  outcome?: string;
  link?: string;
};

const ACTION_VERBS =
  /^(?:I(?:\s+am|['’]m|\s+have\s+been|['’]ve\s+been)?\s+|Currently\s+)?(?:built|building|implemented|implementing|developed|developing|designed|designing|tested|testing|maintained|maintaining|created|creating|deployed|deploying|prototyped|prototyping|trained|training|automated|automating|engineered|engineering|shipped|architected|architecting|working on)\b/i;

function sanitizeSentenceText(value: string): string {
  return value
    .replace(/[\r\n<>]+/g, " ")
    .replace(/[!?]+/g, ".")
    .replace(/\s+/g, " ")
    .trim();
}

export function formatProjectSummary(project: ProjectDraft): string {
  const name = sanitizeSentenceText(project.name);
  const rawDesc = sanitizeSentenceText(project.description).replace(/\.+$/, "");
  const tech = sanitizeSentenceText(project.technologies).replace(/\.+$/, "");
  const contrib = sanitizeSentenceText(project.contribution).replace(
    /\.+$/,
    "",
  );
  const outcome = sanitizeSentenceText(project.outcome ?? "").replace(
    /\.+$/,
    "",
  );
  const link = sanitizeSentenceText(project.link ?? "");

  let lead = "";
  if (rawDesc && ACTION_VERBS.test(rawDesc)) {
    lead = name ? `${rawDesc} (${name})` : rawDesc;
  } else if (name && rawDesc) {
    lead = `Built ${name}: ${rawDesc}`;
  } else if (name) {
    lead = `Built ${name}`;
  } else {
    lead = rawDesc;
  }

  const parts = [lead];
  if (tech) parts.push(`Stack: ${tech}`);
  if (contrib) parts.push(`Contribution: ${contrib}`);
  if (outcome) parts.push(`Outcome: ${outcome}`);
  if (link) parts.push(`Link: ${link}`);
  return `${parts.filter(Boolean).join(". ")}.`.slice(0, 2000);
}

export function parseProjectSummary(summary: string): ProjectDraft {
  const trimmed = summary.trim().replace(/\.$/, "");
  const segments = trimmed.split(
    /\.\s+(?=(?:Stack|Contribution|Outcome|Link):)/,
  );
  const head = segments[0] ?? "";
  let technologies = "";
  let contribution = "";
  let outcome = "";
  let link = "";

  for (const seg of segments.slice(1)) {
    if (seg.startsWith("Stack:")) technologies = seg.slice(6).trim();
    else if (seg.startsWith("Contribution:"))
      contribution = seg.slice(13).trim();
    else if (seg.startsWith("Outcome:")) outcome = seg.slice(8).trim();
    else if (seg.startsWith("Link:")) link = seg.slice(5).trim();
  }

  let name = "";
  let description = head;
  const builtNamed = head.match(/^Built\s+([^:]{2,80}):\s+(.+)$/);
  if (builtNamed) {
    name = builtNamed[1].trim();
    description = builtNamed[2].trim();
  } else {
    const parenNamed = head.match(/^(.+?)\s+\(([^()]{2,80})\)$/);
    if (parenNamed) {
      description = parenNamed[1].trim();
      name = parenNamed[2].trim();
    }
  }

  return {
    name,
    description,
    technologies,
    contribution,
    ...(outcome ? { outcome } : {}),
    ...(link ? { link } : {}),
  };
}

export type ExperienceDraft = {
  organisation: string;
  role: string;
  startDate?: string;
  endDate?: string;
  current?: boolean;
  description?: string;
};

export function formatExperienceSummary(exp: ExperienceDraft): string {
  const role = sanitizeSentenceText(exp.role);
  const org = sanitizeSentenceText(exp.organisation);
  const start = sanitizeSentenceText(exp.startDate ?? "");
  const end = exp.current ? "Present" : sanitizeSentenceText(exp.endDate ?? "");
  const dates =
    start && end ? `${start}–${end}` : start || (exp.current ? "Present" : "");
  const desc = sanitizeSentenceText(exp.description ?? "").replace(/\.+$/, "");

  const base = role && org ? `${role} at ${org}` : role || org;
  const dated = dates ? `${base} (${dates})` : base;
  return (desc ? `${dated} — ${desc}` : dated).slice(0, 2000);
}

export function parseExperienceSummary(summary: string): ExperienceDraft {
  const trimmed = summary.trim().replace(/\.$/, "");
  const [left, ...descParts] = trimmed.split(/\s+—\s+/);
  const description = descParts.join(" — ").trim();
  const dateMatch = left.match(/^(.+?)\s+\(([^)]+)\)$/);
  const main = dateMatch ? dateMatch[1].trim() : left.trim();
  const dateRaw = dateMatch ? dateMatch[2].trim() : "";

  let startDate = "";
  let endDate = "";
  let current = false;
  if (dateRaw) {
    if (dateRaw === "Present") {
      current = true;
    } else if (/[–-]/.test(dateRaw)) {
      const [s, e] = dateRaw.split(/[–-]/).map((v) => v.trim());
      startDate = s ?? "";
      if (e === "Present") current = true;
      else endDate = e ?? "";
    } else {
      startDate = dateRaw;
    }
  }

  const atMatch = main.match(/^(.+?)\s+at\s+(.+)$/i);
  if (atMatch) {
    return {
      role: atMatch[1].trim(),
      organisation: atMatch[2].trim(),
      ...(startDate ? { startDate } : {}),
      ...(endDate ? { endDate } : {}),
      ...(current ? { current } : {}),
      ...(description ? { description } : {}),
    };
  }
  const commaMatch = main.match(/^(.+?),\s+(.+)$/);
  if (commaMatch) {
    return {
      role: commaMatch[1].trim(),
      organisation: commaMatch[2].trim(),
      ...(startDate ? { startDate } : {}),
      ...(endDate ? { endDate } : {}),
      ...(current ? { current } : {}),
      ...(description ? { description } : {}),
    };
  }
  return {
    organisation: main,
    role: "",
    ...(startDate ? { startDate } : {}),
    ...(endDate ? { endDate } : {}),
    ...(current ? { current } : {}),
    ...(description ? { description } : {}),
  };
}

export type EducationDraft = {
  institution: string;
  degree: string;
  field: string;
  startYear?: string;
  endYear?: string;
  current?: boolean;
};

export function formatEducationSummary(edu: EducationDraft): string {
  const inst = sanitizeSentenceText(edu.institution);
  const degree = sanitizeSentenceText(edu.degree);
  const field = sanitizeSentenceText(edu.field);
  const start = sanitizeSentenceText(edu.startYear ?? "");
  const end = sanitizeSentenceText(edu.endYear ?? "");
  const years = start && end ? `${start}–${end}` : start || end;
  const program =
    degree && field ? `${degree} — ${field}` : degree || field || "";
  const prefix = edu.current
    ? program
      ? `Studying ${program} at ${inst}`
      : `Studying at ${inst}`
    : program
      ? `${program} at ${inst}`
      : inst;
  return (years ? `${prefix} (${years})` : prefix).slice(0, 2000);
}

export function parseEducationSummary(summary: string): EducationDraft {
  let clean = summary.trim().replace(/\.$/, "");
  let current = false;
  if (/^Studying\s+/i.test(clean)) {
    current = true;
    clean = clean.replace(/^Studying\s+/i, "").trim();
  }
  const yrMatch = clean.match(/^(.+?)\s+\(([^)]+)\)$/);
  const main = yrMatch ? yrMatch[1].trim() : clean;
  const yrRaw = yrMatch ? yrMatch[2].trim() : "";

  let startYear = "";
  let endYear = "";
  if (yrRaw) {
    if (/[–-]/.test(yrRaw)) {
      const [s, e] = yrRaw.split(/[–-]/).map((v) => v.trim());
      startYear = s ?? "";
      endYear = e ?? "";
    } else {
      endYear = yrRaw;
    }
  }

  const atMatch = main.match(/^(.+?)\s+at\s+(.+)$/i);
  if (atMatch) {
    const prog = atMatch[1].trim();
    const inst = atMatch[2].trim();
    const splitProg = prog.split(/\s+—\s+/);
    return {
      institution: inst,
      degree: splitProg.length > 1 ? splitProg[0].trim() : "",
      field:
        splitProg.length > 1 ? splitProg.slice(1).join(" — ").trim() : prog,
      ...(startYear ? { startYear } : {}),
      ...(endYear ? { endYear } : {}),
      ...(current ? { current } : {}),
    };
  }
  const commaParts = main.split(/,\s*/);
  if (commaParts.length >= 2) {
    return {
      institution: commaParts.slice(1).join(", ").trim(),
      degree: "",
      field: commaParts[0].trim(),
      ...(startYear ? { startYear } : {}),
      ...(endYear ? { endYear } : {}),
      ...(current ? { current } : {}),
    };
  }
  return {
    institution: main,
    degree: "",
    field: "",
    ...(startYear ? { startYear } : {}),
    ...(endYear ? { endYear } : {}),
    ...(current ? { current } : {}),
  };
}
