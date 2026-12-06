import type { CandidateProfile } from "../../src/domain/contracts";

export type HeldOutV3Case = {
  id: string;
  domain: string;
  kind:
    | "exact_vs_generic"
    | "alias"
    | "directional_adjacent"
    | "multi_project"
    | "conflicting_interest"
    | "sparse"
    | "negative_claim"
    | "aspirational"
    | "unconfirmed"
    | "broad_skill"
    | "shared_background";
  profile: CandidateProfile;
  /** Nominated companies that SHOULD appear in top 5 (empty for sparse/negative/unconfirmed). */
  targetCompanies: string[];
  /** Generic industry/city competitor that MUST NOT outrank targetCompanies. */
  genericContrastCompany?: string;
  /** Company that MUST NOT receive confirmed project/skill match credit. */
  forbiddenSkillCompany?: string;
  expectedMaxTier?: "ranked" | "explore";
};

function build(
  id: string,
  opts: {
    skills?: string[];
    projects?: string[];
    interests?: string[];
    education?: string[];
    employers?: string[];
    roles?: string[];
    industries?: string[];
    cities?: string[];
    remote?: boolean;
    intent?: CandidateProfile["preferences"]["intent"];
    pending?: boolean;
  },
): CandidateProfile {
  const evidence: CandidateProfile["evidence"] = [];
  const push = (
    group: string,
    items: string[] | undefined,
    quality: "confirmed" | "pending" = "confirmed",
  ) =>
    (items ?? []).map((summary, i) => {
      const fid = `${id}-${group}-${i}`;
      evidence.push({
        id: fid,
        subject: "candidate",
        subjectId: id,
        summary,
        origin: "user",
        quality,
      });
      return fid;
    });

  return {
    id,
    revision: 0,
    mode: "sample",
    displayName: `HeldOut ${id}`,
    preferences: {
      roles: opts.roles ?? [],
      industries: opts.industries ?? [],
      cities: opts.cities ?? [],
      remote: opts.remote ?? false,
      intent: opts.intent,
    },
    skills: push("sk", opts.skills, opts.pending ? "pending" : "confirmed"),
    projects: push("pr", opts.projects, opts.pending ? "pending" : "confirmed"),
    interests: push("in", opts.interests),
    education: push("ed", opts.education),
    employers: push("em", opts.employers),
    evidence,
  };
}

export const heldOutV3Cases: HeldOutV3Case[] = [
  // 1-4: Exact technical overlap vs generic city+industry (equal 30 supported pts on baseline!)
  {
    id: "v3-exact-k8s-vs-generic",
    domain: "cloud",
    kind: "exact_vs_generic",
    profile: build("v3-exact-k8s", {
      skills: ["Kubernetes"],
      projects: ["Built a Kubernetes workload autoscaler operator."],
      industries: ["Cloud infrastructure", "Developer tools"],
      cities: ["Bengaluru"],
      roles: ["DevOps engineer"],
    }),
    targetCompanies: ["devtron"],
    genericContrastCompany: "postman",
  },
  {
    id: "v3-exact-otel-vs-generic",
    domain: "observability",
    kind: "exact_vs_generic",
    profile: build("v3-exact-otel", {
      skills: ["OpenTelemetry"],
      projects: ["Built an OpenTelemetry metrics ingestion daemon."],
      industries: ["Cloud infrastructure", "SaaS"],
      cities: ["Bengaluru"],
    }),
    targetCompanies: ["middleware"],
    genericContrastCompany: "fyno",
  },
  {
    id: "v3-exact-api-dev-vs-generic",
    domain: "fullstack",
    kind: "exact_vs_generic",
    profile: build("v3-exact-api", {
      skills: ["REST APIs"],
      projects: ["Built a multi-tenant REST API gateway with rate limiting."],
      industries: ["SaaS"],
      cities: ["Chennai"],
    }),
    targetCompanies: ["postman", "hoppscotch"],
    genericContrastCompany: "satorixr",
  },
  {
    id: "v3-exact-browser-test-vs-generic",
    domain: "frontend",
    kind: "exact_vs_generic",
    profile: build("v3-exact-browser", {
      skills: ["Playwright"],
      projects: ["Built a cross-browser Playwright visual regression suite."],
      industries: ["Developer tools"],
      cities: ["Bengaluru"],
      roles: ["Frontend engineer"],
    }),
    targetCompanies: ["browserstack", "testmu-ai"],
    genericContrastCompany: "fyno",
  },

  // 5-7: Alias equivalence in skills and project prose
  {
    id: "v3-alias-k8s-project",
    domain: "cloud",
    kind: "alias",
    profile: build("v3-alias-k8s", {
      projects: ["Deployed a stateless K8s ingress router for microservices."],
      roles: ["Platform engineer"],
    }),
    targetCompanies: ["devtron"],
  },
  {
    id: "v3-alias-appsec-project",
    domain: "security",
    kind: "alias",
    profile: build("v3-alias-appsec", {
      projects: ["Implemented an AppSec static scanner hook for CI pipelines."],
      roles: ["Cybersecurity engineer"],
    }),
    targetCompanies: ["appknox", "indusface"],
  },
  {
    id: "v3-alias-contract-testing-project",
    domain: "api",
    kind: "alias",
    profile: build("v3-alias-contract", {
      projects: [
        "Built an automated API contract testing CLI for OpenAPI specs.",
      ],
      roles: ["Backend engineer"],
    }),
    targetCompanies: ["postman", "keploy", "hoppscotch"],
  },

  // 8-10: Directional adjacent relevance & false-positive prevention
  {
    id: "v3-adj-tracing-to-observability",
    domain: "observability",
    kind: "directional_adjacent",
    profile: build("v3-adj-tracing", {
      skills: ["Distributed tracing"],
      projects: [
        "Built a distributed tracing pipeline exporting spans to Jaeger.",
      ],
      roles: ["Platform engineer"],
    }),
    targetCompanies: ["last9", "middleware"],
  },
  {
    id: "v3-adj-speech-to-voice-ai",
    domain: "ai",
    kind: "directional_adjacent",
    profile: build("v3-adj-speech", {
      skills: ["Speech recognition"],
      projects: ["Trained a multilingual speech recognition service in Hindi."],
      roles: ["Applied ML engineer"],
    }),
    targetCompanies: ["sarvam-ai", "bolna", "skit-ai"],
  },
  {
    id: "v3-no-react-to-browsertesting-fp",
    domain: "frontend",
    kind: "directional_adjacent",
    profile: build("v3-react-nofp", {
      skills: ["React", "CSS"],
      projects: ["Built a static React marketing showcase in Tailwind CSS."],
    }),
    targetCompanies: [],
    forbiddenSkillCompany: "browserstack",
  },

  // 11-12: Multiple competing projects
  {
    id: "v3-multi-otel-and-sec",
    domain: "multi",
    kind: "multi_project",
    profile: build("v3-multi-1", {
      skills: ["Observability", "SOC 2"],
      projects: [
        "Built a metrics telemetry agent for Linux containers.",
        "Built a SOC 2 compliance audit evidence exporter.",
      ],
    }),
    targetCompanies: ["last9", "middleware", "sprinto", "scrut-automation"],
  },
  {
    id: "v3-multi-payments-and-llm",
    domain: "multi",
    kind: "multi_project",
    profile: build("v3-multi-2", {
      skills: ["Payments", "LLM"],
      projects: [
        "Built a UPI payment settlement reconciliation worker.",
        "Built a local LLM evaluation harness with quantized models.",
      ],
    }),
    targetCompanies: ["razorpay", "juspay", "sarvam-ai", "corover"],
  },

  // 13-14: Conflicting candidate interests vs confirmed skill/project work
  {
    id: "v3-conflict-interest-vs-project",
    domain: "ai",
    kind: "conflicting_interest",
    profile: build("v3-conflict-1", {
      projects: ["Trained a PyTorch computer vision defect classifier."],
      interests: ["Aerospace rocketry"],
      roles: ["Applied ML engineer"],
    }),
    targetCompanies: ["hyperverge", "qure-ai", "niramai"],
  },
  {
    id: "v3-conflict-location-vs-exact-skill",
    domain: "security",
    kind: "conflicting_interest",
    profile: build("v3-conflict-2", {
      skills: ["Vulnerability scanning"],
      projects: [
        "Built an automated vulnerability assessment scanner for cloud VMs.",
      ],
      industries: ["Cybersecurity"],
      cities: ["Chennai"],
    }),
    targetCompanies: ["firecompass"],
  },

  // 15-16: Sparse early-career evidence (stays Explore honestly)
  {
    id: "v3-sparse-pune-python",
    domain: "early",
    kind: "sparse",
    profile: build("v3-sparse-1", {
      skills: ["Python", "Git"],
      cities: ["Pune"],
    }),
    targetCompanies: [],
    expectedMaxTier: "explore",
  },
  {
    id: "v3-sparse-only-education",
    domain: "early",
    kind: "sparse",
    profile: build("v3-sparse-2", {
      education: ["B.E. Computer Science"],
      intent: "internship",
    }),
    targetCompanies: [],
    expectedMaxTier: "explore",
  },

  // 17-19: Negative project claims
  {
    id: "v3-neg-k8s",
    domain: "negative",
    kind: "negative_claim",
    profile: build("v3-neg-1", {
      projects: ["Did not build a Kubernetes project."],
    }),
    targetCompanies: [],
    forbiddenSkillCompany: "devtron",
    expectedMaxTier: "explore",
  },
  {
    id: "v3-neg-react",
    domain: "negative",
    kind: "negative_claim",
    profile: build("v3-neg-2", {
      projects: ["No experience with React or browser testing tools."],
    }),
    targetCompanies: [],
    forbiddenSkillCompany: "browserstack",
    expectedMaxTier: "explore",
  },
  {
    id: "v3-neg-soc2",
    domain: "negative",
    kind: "negative_claim",
    profile: build("v3-neg-3", {
      projects: ["Never worked on security compliance or audit workflows."],
    }),
    targetCompanies: [],
    forbiddenSkillCompany: "sprinto",
    expectedMaxTier: "explore",
  },

  // 20-22: Aspirational / reading claims (never confirmed accomplishments)
  {
    id: "v3-asp-k8s",
    domain: "aspirational",
    kind: "aspirational",
    profile: build("v3-asp-1", {
      projects: ["Interested in learning Kubernetes and Docker next semester."],
    }),
    targetCompanies: [],
    forbiddenSkillCompany: "devtron",
    expectedMaxTier: "explore",
  },
  {
    id: "v3-asp-ai",
    domain: "aspirational",
    kind: "aspirational",
    profile: build("v3-asp-2", {
      projects: ["Planning to build an AI application with language models."],
    }),
    targetCompanies: [],
    forbiddenSkillCompany: "sarvam-ai",
    expectedMaxTier: "explore",
  },
  {
    id: "v3-asp-api",
    domain: "aspirational",
    kind: "aspirational",
    profile: build("v3-asp-3", {
      projects: ["Read about API testing frameworks online."],
    }),
    targetCompanies: [],
    forbiddenSkillCompany: "postman",
    expectedMaxTier: "explore",
  },

  // 23: Unconfirmed pending skills/projects excluded
  {
    id: "v3-unconfirmed-pending",
    domain: "unconfirmed",
    kind: "unconfirmed",
    profile: build("v3-unconf", {
      skills: ["Kubernetes", "Observability"],
      projects: ["Built an observability pipeline."],
      pending: true,
    }),
    targetCompanies: [],
    forbiddenSkillCompany: "last9",
    expectedMaxTier: "explore",
  },

  // 24: Broad Python/SQL skill must NOT claim ML without ML skill/project
  {
    id: "v3-broad-python-no-ml",
    domain: "broad",
    kind: "broad_skill",
    profile: build("v3-broad-py", {
      skills: ["Python", "SQL", "Linux"],
      roles: ["Software engineer"],
    }),
    targetCompanies: [],
    forbiddenSkillCompany: "hyperverge",
  },

  // 25-26: Shared verified employer / education from catalog *-background
  {
    id: "v3-bg-capillary-employer",
    domain: "background",
    kind: "shared_background",
    profile: build("v3-bg-emp", {
      skills: ["Cloud deployment"],
      employers: ["Senior Software Engineer, Capillary Technologies"],
      roles: ["DevOps engineer"],
    }),
    targetCompanies: ["facets-cloud"],
  },
  {
    id: "v3-bg-flipkart-employer",
    domain: "background",
    kind: "shared_background",
    profile: build("v3-bg-flip", {
      skills: ["Consumer apps"],
      employers: ["Product Engineer at Flipkart"],
    }),
    targetCompanies: ["groww"],
  },
];
