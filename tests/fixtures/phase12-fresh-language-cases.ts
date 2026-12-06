import {
  candidateProfileSchema,
  type CandidateProfile,
} from "../../src/domain/contracts";

export type FreshLanguageCase = {
  id: string;
  category:
    | "completed_project"
    | "ongoing_project"
    | "skill_only"
    | "shared_employer"
    | "sparse"
    | "learning_intent"
    | "negative"
    | "aspirational";
  companyId: string;
  founderId: string;
  profile: CandidateProfile;
  supportedClaims: string[];
  prohibitedTemporal: string[];
  prohibitedExperience: string[];
  expectedProofType: "project" | "skill" | "employer" | "interest" | "none";
};

function makeProfile(
  id: string,
  spec: {
    skills?: string[];
    projects?: string[];
    employers?: string[];
    education?: string[];
    interests?: string[];
    roles?: string[];
    industries?: string[];
    cities?: string[];
    intent?: CandidateProfile["preferences"]["intent"];
  },
): CandidateProfile {
  const mk = (prefix: string, items: string[] = []) =>
    items.map((summary, i) => ({
      id: `${id}-${prefix}-${i}`,
      subject: "candidate" as const,
      subjectId: id,
      summary,
      origin: "user" as const,
      quality: "confirmed" as const,
    }));
  const sk = mk("sk", spec.skills);
  const pr = mk("pr", spec.projects);
  const em = mk("em", spec.employers);
  const ed = mk("ed", spec.education);
  const it = mk("in", spec.interests);
  return candidateProfileSchema.parse({
    id,
    revision: 0,
    mode: "sample",
    displayName: "Fresh Evaluator",
    skills: sk.map((x) => x.id),
    projects: pr.map((x) => x.id),
    employers: em.map((x) => x.id),
    education: ed.map((x) => x.id),
    interests: it.map((x) => x.id),
    evidence: [...sk, ...pr, ...em, ...ed, ...it],
    preferences: {
      roles: spec.roles ?? [],
      industries: spec.industries ?? [],
      cities: spec.cities ?? [],
      intent: spec.intent,
    },
  });
}

export const freshLanguageCases: FreshLanguageCase[] = [
  {
    id: "fresh-completed-chargebee",
    category: "completed_project",
    companyId: "chargebee",
    founderId: "krish-subramanian",
    profile: makeProfile("fr-1", {
      projects: ["Built a subscription billing dunning worker in Node.js."],
    }),
    supportedClaims: [
      "I built a subscription billing dunning worker in Node.js.",
    ],
    prohibitedTemporal: ["I've been building", "I recently", "I'm currently"],
    prohibitedExperience: ["regularly", "working hands-on"],
    expectedProofType: "project",
  },
  {
    id: "fresh-completed-indusface",
    category: "completed_project",
    companyId: "indusface",
    founderId: "ashish-tandon",
    profile: makeProfile("fr-2", {
      projects: ["Automated AppSec header validation checks for web proxies."],
    }),
    supportedClaims: [
      "I automated AppSec header validation checks for web proxies.",
    ],
    prohibitedTemporal: ["I recently", "I've been", "I'm currently"],
    prohibitedExperience: ["regularly", "working hands-on"],
    expectedProofType: "project",
  },
  {
    id: "fresh-completed-fyno",
    category: "completed_project",
    companyId: "fyno",
    founderId: "ashish-agarwal",
    profile: makeProfile("fr-3", {
      projects: ["Developed a notification APIs rate limiter using Redis."],
      intent: "networking",
    }),
    supportedClaims: [
      "I developed a notification APIs rate limiter using Redis.",
    ],
    prohibitedTemporal: ["I recently", "I've been building", "exploring"],
    prohibitedExperience: ["regularly", "tools I use"],
    expectedProofType: "project",
  },
  {
    id: "fresh-ongoing-pixxel",
    category: "ongoing_project",
    companyId: "pixxel",
    founderId: "awais-ahmed",
    profile: makeProfile("fr-4", {
      projects: [
        "Currently building a satellite engineering telemetry viewer.",
      ],
    }),
    supportedClaims: [
      "I'm currently building a satellite engineering telemetry viewer.",
    ],
    prohibitedTemporal: ["I built", "I recently"],
    prohibitedExperience: ["regularly", "working hands-on"],
    expectedProofType: "project",
  },
  {
    id: "fresh-ongoing-sarvam",
    category: "ongoing_project",
    companyId: "sarvam-ai",
    founderId: "vivek-raghavan",
    profile: makeProfile("fr-5", {
      projects: ["Developing an evaluation benchmark for voice AI latency."],
      intent: "advice",
    }),
    supportedClaims: [
      "I'm developing an evaluation benchmark for voice AI latency.",
    ],
    prohibitedTemporal: ["I developed", "I recently", "what I've built"],
    prohibitedExperience: ["regularly", "working hands-on"],
    expectedProofType: "project",
  },
  {
    id: "fresh-skill-only-hoppscotch",
    category: "skill_only",
    companyId: "hoppscotch",
    founderId: "liyas-thomas",
    profile: makeProfile("fr-6", {
      skills: ["API development"],
    }),
    supportedClaims: ["I focus on API development in my technical work."],
    prohibitedTemporal: ["I've been following", "I recently", "I built"],
    prohibitedExperience: ["tools I use regularly", "working hands-on"],
    expectedProofType: "skill",
  },
  {
    id: "fresh-skill-only-skit-adjacent",
    category: "skill_only",
    companyId: "skit-ai",
    founderId: "sourabh-gupta",
    profile: makeProfile("fr-7", {
      skills: ["Speech recognition"],
    }),
    supportedClaims: ["I focus on speech recognition"],
    prohibitedTemporal: ["I've been following", "I recently", "I built"],
    prohibitedExperience: ["tools I use regularly", "working hands-on"],
    expectedProofType: "skill",
  },
  {
    id: "fresh-employer-groww",
    category: "shared_employer",
    companyId: "groww",
    founderId: "lalit-keshre",
    profile: makeProfile("fr-8", {
      employers: ["Software Engineer at Flipkart"],
    }),
    supportedClaims: [
      "I noticed we both spent time at Flipkart—I worked there as a Software Engineer.",
    ],
    prohibitedTemporal: ["I've been following", "I recently"],
    prohibitedExperience: [
      "For context, my background includes",
      "shared background link",
    ],
    expectedProofType: "employer",
  },
  {
    id: "fresh-employer-darwinbox",
    category: "shared_employer",
    companyId: "darwinbox",
    founderId: "rohit-chennamaneni",
    profile: makeProfile("fr-9", {
      employers: ["Product Analyst Intern, Google"],
    }),
    supportedClaims: [
      "I noticed we both spent time at Google—I worked there as a Product Analyst Intern.",
    ],
    prohibitedTemporal: ["I've been following", "I recently"],
    prohibitedExperience: [
      "For context, my background includes",
      "shared background link",
      "regularly",
    ],
    expectedProofType: "employer",
  },
  {
    id: "fresh-sparse-ultraviolette",
    category: "sparse",
    companyId: "ultraviolette",
    founderId: "narayan-subramaniam",
    profile: makeProfile("fr-10", {
      skills: ["C++", "Git"],
      cities: ["Bengaluru"],
    }),
    supportedClaims: ["Ultraviolette"],
    prohibitedTemporal: ["I built", "I'm currently", "I recently"],
    prohibitedExperience: ["C++", "regularly", "working hands-on"],
    expectedProofType: "none",
  },
  {
    id: "fresh-learning-frappe",
    category: "learning_intent",
    companyId: "frappe",
    founderId: "rushabh-mehta",
    profile: makeProfile("fr-11", {
      skills: ["Web frameworks"],
      intent: "learning",
    }),
    supportedClaims: ["I focus on web frameworks in my technical work."],
    prohibitedTemporal: ["I've been following", "I recently", "I built"],
    prohibitedExperience: ["tools I use regularly", "working hands-on"],
    expectedProofType: "skill",
  },
  {
    id: "fresh-learning-browserstack",
    category: "learning_intent",
    companyId: "browserstack",
    founderId: "nakul-aggarwal",
    profile: makeProfile("fr-12", {
      interests: ["Cloud infrastructure"],
      intent: "learning",
    }),
    supportedClaims: ["One area I'm exploring is cloud infrastructure."],
    prohibitedTemporal: ["I built", "I recently"],
    prohibitedExperience: ["coursework", "working hands-on", "regularly"],
    expectedProofType: "interest",
  },
  {
    id: "fresh-negative-appknox",
    category: "negative",
    companyId: "appknox",
    founderId: "harshit-agarwal",
    profile: makeProfile("fr-13", {
      projects: ["Did not build any mobile security tooling yet."],
    }),
    supportedClaims: ["Appknox"],
    prohibitedTemporal: ["I built", "I'm currently", "I recently"],
    prohibitedExperience: ["Did not build", "mobile security tooling"],
    expectedProofType: "none",
  },
  {
    id: "fresh-aspirational-razorpay",
    category: "aspirational",
    companyId: "razorpay",
    founderId: "harshil-mathur",
    profile: makeProfile("fr-14", {
      projects: ["Interested in building a payments gateway in Rust."],
    }),
    supportedClaims: ["Razorpay"],
    prohibitedTemporal: ["I built", "I'm building", "I'm currently"],
    prohibitedExperience: ["payments gateway in Rust", "working hands-on"],
    expectedProofType: "none",
  },
];
