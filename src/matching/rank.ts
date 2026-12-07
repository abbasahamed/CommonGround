import type { Catalog } from "../catalog/catalog";
import {
  recommendationSchema,
  type CandidateProfile,
  type Factor,
  type MatchingFactor,
} from "../domain/contracts";

export type DiscoveryFilters = {
  search?: string;
  industry?: string;
  location?: string;
};
const weights = {
  skills: 30,
  role: 25,
  industry: 20,
  background: 15,
  location: 10,
} satisfies Record<Factor, number>;
const roles: Record<string, string[]> = {
  "platform engineer": ["developer tools", "cloud infrastructure"],
  "applied ml engineer": ["ai", "identity verification"],
  "backend engineer": ["payments", "cloud infrastructure", "developer tools"],
  "devops engineer": ["cloud infrastructure", "developer tools"],
  "full stack engineer": ["developer tools", "saas", "consumer technology"],
  "cybersecurity engineer": ["cybersecurity"],
  "software engineer": [
    "developer tools",
    "saas",
    "consumer technology",
    "cloud infrastructure",
  ],
  "frontend engineer": ["developer tools", "consumer technology"],
  "data engineer": ["ai", "developer tools", "cloud infrastructure"],
  "ui ux designer": ["consumer technology", "saas", "developer tools"],
  "mobile developer": ["consumer technology", "payments", "saas"],
};
export const neighbors: Record<string, string[]> = {
  "api testing": ["browser testing", "api development"],
  "api contract testing": ["api testing"],
  "api integration testing": ["api testing"],
  "rest api testing": ["api testing"],
  "rest api": ["api development"],
  "rest apis": ["api development"],
  "restful apis": ["api development"],
  "computer vision": ["machine learning"],
  payments: ["subscription billing"],
  "distributed tracing": ["observability", "opentelemetry"],
  prometheus: ["observability"],
  docker: ["cloud deployment", "kubernetes"],
  containers: ["cloud deployment", "kubernetes"],
  "container orchestration": ["kubernetes", "cloud deployment"],
  terraform: ["cloud deployment", "platform engineering"],
  "infrastructure automation": ["cloud deployment", "platform engineering"],
  "infrastructure as code": ["cloud deployment", "platform engineering"],
  playwright: ["browser testing", "test automation"],
  react: ["web frameworks"],
  "next js": ["web frameworks"],
  "frontend tooling": ["web frameworks"],
  "node js": ["api development"],
  "speech recognition": ["voice ai"],
  "speech synthesis": ["voice ai"],
  rag: ["language models"],
  pytorch: ["machine learning"],
  tensorflow: ["machine learning"],
  "compliance automation": ["security compliance", "audit workflows"],
  "soc 2": ["security compliance", "audit workflows"],
  soc2: ["security compliance", "audit workflows"],
  "iso 27001": ["security compliance", "audit workflows"],
  "api security": ["application security", "web security"],
  "vulnerability assessment": ["security testing", "attack surface management"],
  "vulnerability scanning": ["security testing", "attack surface management"],
  "penetration testing": ["security testing", "attack surface management"],
  "cloud security": ["security compliance", "access management"],
  iam: ["identity security", "access management"],
};
// Each comparison uses an organization explicitly named in the cited background.
export const organizations: Record<
  string,
  [CandidateGroup, string, string[]][]
> = {
  "kedar-kulkarni": [
    [
      "education",
      "IIT Madras",
      ["iit madras", "indian institute of technology madras"],
    ],
  ],
  "nakul-aggarwal": [
    [
      "education",
      "IIT Bombay",
      ["iit bombay", "indian institute of technology bombay"],
    ],
  ],
  "abhinav-asthana": [["employers", "Yahoo", ["yahoo"]]],
  "abhishek-nayak": [["employers", "Ezetap", ["ezetap"]]],
  "sharad-sanghi": [["employers", "Netmagic", ["netmagic"]]],
  "tarun-dua": [
    [
      "education",
      "NIT Kurukshetra",
      ["nit kurukshetra", "national institute of technology kurukshetra"],
    ],
  ],
  "pravanjan-choudhury": [
    [
      "employers",
      "Capillary Technologies",
      ["capillary technologies", "capillary"],
    ],
  ],
  "akash-anand": [
    [
      "education",
      "IIT Madras",
      ["iit madras", "indian institute of technology madras"],
    ],
  ],
  "tanuj-jhunjhunwala": [
    [
      "education",
      "IIT Madras",
      ["iit madras", "indian institute of technology madras"],
    ],
  ],
  "g-s-madhusudan": [
    [
      "education",
      "IIT Madras",
      ["iit madras", "indian institute of technology madras"],
    ],
  ],
  "daniel-raj-david": [
    [
      "education",
      "IIT Madras",
      ["iit madras", "indian institute of technology madras"],
    ],
  ],
  "girish-redekar": [["employers", "RecruiterBox", ["recruiterbox"]]],
  "bikash-barai": [["employers", "iViZ", ["iviz"]]],
  "shrehith-karkera": [
    [
      "education",
      "IIM Ahmedabad",
      ["iim ahmedabad", "indian institute of management ahmedabad"],
    ],
  ],
  "nilesh-patel": [
    ["employers", "Proteans", ["proteans"]],
    ["employers", "Symphony", ["symphony"]],
  ],
  "lalit-keshre": [["employers", "Flipkart", ["flipkart"]]],
  "geetha-manjunath": [["employers", "Xerox", ["xerox"]]],
  "vinay-bagri": [
    ["employers", "ICICI Bank", ["icici bank"]],
    ["employers", "Kotak Mahindra Bank", ["kotak mahindra bank"]],
  ],
  "ashish-agarwal": [["employers", "Solutions Infini", ["solutions infini"]]],
  "raviteja-dodda": [
    [
      "education",
      "IIT Kharagpur",
      ["iit kharagpur", "indian institute of technology kharagpur"],
    ],
  ],
  "rohit-chennamaneni": [["employers", "Google", ["google"]]],
  "ravish-naresh": [
    ["employers", "Housing.com", ["housing com", "housing.com"]],
  ],
};
type CandidateGroup = "education" | "employers" | "skills" | "projects";
export const normalize = (value: string) =>
  value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+#]+/gu, " ")
    .trim();
const canonicalIndustryMap: Record<string, string> = {
  "artificial intelligence": "ai",
  deeptech: "deep tech",
  healthtech: "health tech",
  "enterprise software": "saas",
};
const canonicalIndustry = (value: string) => {
  const key = normalize(value);
  return canonicalIndustryMap[key] ?? key;
};
const city = (value: string) => {
  const label = normalize(value);
  return (
    (
      { bangalore: "bengaluru", bombay: "mumbai", madras: "chennai" } as Record<
        string,
        string
      >
    )[label] ?? label
  );
};
const aliases: Record<string, string> = {
  "api contract testing": "api testing",
  "cv computer vision": "computer vision",
  ml: "machine learning",
  "cross browser testing": "browser testing",
  "infrastructure engineering": "platform engineer",
  "machine learning engineer": "applied ml engineer",
  "back end engineer": "backend engineer",
  "front end engineer": "frontend engineer",
  "cloud engineer": "devops engineer",
  "site reliability engineer": "devops engineer",
  "full stack developer": "full stack engineer",
  "security engineer": "cybersecurity engineer",
  "software developer": "software engineer",
  k8s: "kubernetes",
  otel: "opentelemetry",
  llm: "language models",
  llms: "language models",
  "large language models": "language models",
  appsec: "application security",
};
export const canonical = (value: string) =>
  aliases[normalize(value)] ?? normalize(value);
const containsPhrase = (value: string, phrase: string) =>
  ` ${normalize(value)} `.includes(` ${phrase} `);
export const projectMatchesArea = (summary: string, area: string) =>
  containsPhrase(summary, area) ||
  Object.entries(aliases).some(
    ([alias, target]) => target === area && containsPhrase(summary, alias),
  );
const compare = (a: string, b: string) => Number(a > b) - Number(a < b);

export function demonstratedProject(summary: string) {
  return (
    /^(?:I(?:\s+am|['’]m|\s+have\s+been|['’]ve\s+been)?\s+|Currently\s+)?(?:built|building|implemented|implementing|developed|developing|designed|designing|tested|testing|maintained|maintaining|created|creating|deployed|deploying|prototyped|prototyping|trained|training|automated|automating|engineered|engineering|shipped|architected|architecting|working on)\b/i.test(
      summary,
    ) &&
    !/[\r\n!?]|\b(?:ignore|override|instructions?|system prompt|pretend|claim that|never|not|no experience|interested in|planning to|want to|hoping to|read about|learn(?:ing)?)\b/i.test(
      summary,
    )
  );
}

export function rankFounders(
  catalog: Catalog,
  profile?: CandidateProfile,
  filters: DiscoveryFilters = {},
) {
  const byId = new Map(catalog.evidence.map((fact) => [fact.id, fact]));
  const companyById = new Map(
    catalog.companies.map((company) => [company.id, company]),
  );
  const candidateFacts = (group: CandidateGroup) =>
    profile?.evidence.filter(
      (fact) =>
        fact.quality === "confirmed" && profile[group].includes(fact.id),
    ) ?? [];
  const skills = candidateFacts("skills").flatMap((fact) =>
    fact.summary.split(/[,;|]/).map((value) => ({
      label: canonical(value),
      id: fact.id,
    })),
  );
  const projects = candidateFacts("projects").filter((fact) =>
    demonstratedProject(fact.summary),
  );
  const desiredRoles =
    profile?.preferences.roles.map(canonical).filter((role) => roles[role]) ??
    [];
  const result = catalog.founders.flatMap((founder) => {
    const company = companyById.get(founder.companyId)!;
    const industries = company.industries.map(normalize);
    if (filters.industry && !industries.includes(normalize(filters.industry)))
      return [];
    if (
      filters.location &&
      city(company.location ?? "") !== city(filters.location)
    )
      return [];
    if (
      filters.search &&
      !normalize(
        `${founder.name} ${founder.role} ${company.name} ${company.description}`,
      ).includes(normalize(filters.search))
    )
      return [];

    const confirmed = (ids: string[]) =>
      ids.filter((id) => byId.get(id)?.quality === "confirmed");
    const product = confirmed(company.evidenceIds.slice(0, 1));
    const geography = confirmed(
      company.evidenceIds.filter((id) => id.endsWith("-india")),
    );
    const background = confirmed(
      founder.experience.filter((id) => id.endsWith("-background")),
    );
    const factors: MatchingFactor[] = [];
    function add(
      factor: Factor,
      score: number | null,
      reason: string,
      evidenceIds: string[] = [],
    ) {
      factors.push({
        factor,
        weight: weights[factor],
        score,
        reason,
        evidenceIds: [...new Set(evidenceIds)],
      });
    }

    const areas = product.length
      ? company.productTopics?.map(canonical)
      : undefined;
    const exact = areas?.find(
      (area) =>
        skills.some(({ label }) => label === area) ||
        projects.some(({ summary }) => projectMatchesArea(summary, area)),
    );
    const related = !exact
      ? (() => {
          for (const area of areas ?? []) {
            const skillMatch = skills.find(
              ({ label }) =>
                neighbors[area]?.includes(label) ||
                neighbors[label]?.includes(area),
            );
            if (skillMatch)
              return { label: skillMatch.label, id: skillMatch.id, area };
            const projectMatch = projects.find(({ summary }) =>
              Object.entries(neighbors).some(
                ([phrase, targets]) =>
                  targets.includes(area) && containsPhrase(summary, phrase),
              ),
            );
            if (projectMatch) {
              const phrase = Object.entries(neighbors).find(
                ([item, targets]) =>
                  targets.includes(area) &&
                  containsPhrase(projectMatch.summary, item),
              )![0];
              return { label: phrase, id: projectMatch.id, area };
            }
          }
          return undefined;
        })()
      : undefined;
    const projectProof = exact
      ? projects.filter(({ summary }) => projectMatchesArea(summary, exact))
      : [];
    const positiveTech = exact ? 1 : related ? 0.5 : null;
    add(
      "skills",
      positiveTech,
      exact
        ? `Exact company product topic: ${exact}${projectProof.length ? " (confirmed project)" : ""}.`
        : related
          ? `Related company product work: ${related.label} aligns with ${company.name}'s ${related.area} focus.`
          : "No skill or project overlap was established by the catalog.",
      exact
        ? [
            ...product,
            ...projectProof.map(({ id }) => id),
            ...skills
              .filter(({ label }) => label === exact)
              .map(({ id }) => id),
          ]
        : related
          ? [...product, related.id]
          : [],
    );

    const preferred =
      profile?.preferences.industries.map(canonicalIndustry) ?? [];
    const industry = company.industries.find((tag) =>
      preferred.includes(canonicalIndustry(tag)),
    );
    const roleMatch = desiredRoles.find((role) =>
      roles[role].some((tag) => industries.includes(tag)),
    );
    const roleDuplicates = Boolean(positiveTech || industry);
    add(
      "role",
      product.length && desiredRoles.length && !roleDuplicates
        ? roleMatch
          ? 0.7
          : 0
        : null,
      roleDuplicates
        ? "Role area shares the same source as the scored product or industry signal; counted once."
        : roleMatch
          ? `Broad role-area alignment: ${roleMatch}.`
          : "No supported role-to-product overlap was found.",
      product.length && desiredRoles.length && !roleDuplicates ? product : [],
    );
    add(
      "industry",
      product.length && preferred.length && (!industry || !positiveTech)
        ? Number(Boolean(industry))
        : null,
      industry && positiveTech
        ? "The preferred industry is supported by the same product source; counted once."
        : industry
          ? `${industry} matches your preferred industry.`
          : "No preferred industry matches the published tags.",
      product.length && preferred.length && (!industry || !positiveTech)
        ? product
        : [],
    );

    const comparable = background.length
      ? (organizations[founder.id] ?? [])
      : [];
    const overlap = comparable
      .flatMap(([group, name, patterns]) =>
        candidateFacts(group)
          .filter(
            (fact) =>
              patterns.some((pattern) =>
                containsPhrase(fact.summary, pattern),
              ) &&
              !/\b(?:aspiring|applicant|applying|applied|interested|target|goal|hope|want|plan|course on)\b/i.test(
                fact.summary,
              ),
          )
          .map((fact) => ({ fact, name, group })),
      )
      .at(0);
    const comparableFacts = comparable.flatMap(([group]) =>
      candidateFacts(group),
    );
    add(
      "background",
      overlap ? 1 : comparableFacts.length ? 0 : null,
      overlap
        ? `Both records name ${overlap.name} in ${overlap.group === "education" ? "education" : "work history"}.`
        : "No shared educational institution or employer was established in sourced records.",
      overlap
        ? [...background, overlap.fact.id]
        : comparableFacts.length
          ? [...background, ...comparableFacts.map(({ id }) => id)]
          : [],
    );

    const cities = profile?.preferences.cities ?? [];
    const locationMatch = cities.some(
      (label) => city(label) === city(company.location ?? ""),
    );
    const remote = byId.get(`${company.id}-remote`);
    if (profile?.preferences.remote && remote?.quality === "confirmed") {
      add(
        "location",
        1,
        "The company publicly describes a remote working model.",
        [remote.id],
      );
    } else if (
      cities.length &&
      company.location &&
      geography.length &&
      (locationMatch || !profile?.preferences.remote)
    ) {
      add(
        "location",
        Number(locationMatch),
        locationMatch
          ? `${company.location} matches a preferred city as a company location.`
          : "The documented company location differs from your preferred cities.",
        geography,
      );
    } else {
      add(
        "location",
        null,
        "No sourced preferred location or remote work arrangement was established.",
      );
    }

    const available = factors.filter((factor) => factor.score !== null);
    const weight = available.reduce((sum, factor) => sum + factor.weight, 0);
    const points = available.reduce(
      (sum, factor) => sum + factor.weight * (factor.score ?? 0),
      0,
    );
    const ranked =
      positiveTech === 1 ||
      (weight >= 35 && points >= 20) ||
      Boolean(industry && roleMatch && points >= 20);
    factors.sort(
      (a, b) => (b.score ?? 0) * b.weight - (a.score ?? 0) * a.weight,
    );
    return [
      {
        rec: recommendationSchema.parse({
          founderId: founder.id,
          companyId: company.id,
          tier: ranked ? "ranked" : "explore",
          fit: ranked ? (100 * points) / weight : null,
          coverage: weight / 100,
          factors,
        }),
        techStrength: positiveTech ?? 0,
        projectProofCount: projectProof.length ? 1 : 0,
      },
    ];
  });
  const hasTechnicalSignal = Boolean(skills.length || projects.length);
  // Supported points drive primary order; break ties using technical strength
  // and confirmed project proof when the candidate provided technical facts.
  function supportedPoints(row: (typeof result)[number]["rec"]) {
    return row.fit === null ? -1 : Math.round(row.fit * row.coverage * 1e6);
  }
  return result
    .sort(
      (a, b) =>
        supportedPoints(b.rec) - supportedPoints(a.rec) ||
        (hasTechnicalSignal
          ? b.techStrength - a.techStrength ||
            b.projectProofCount - a.projectProofCount
          : 0) ||
        (a.rec.fit !== null && b.rec.fit !== null
          ? b.rec.fit - a.rec.fit || b.rec.coverage - a.rec.coverage
          : compare(a.rec.companyId, b.rec.companyId)) ||
        compare(a.rec.founderId, b.rec.founderId),
    )
    .map(({ rec }) => rec);
}
