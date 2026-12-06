import type { CandidateProfile, Evidence } from "../../src/domain/contracts";

// Product areas and preference judgments were written against catalog facts
// before comparing either implementation's output.
const domains = [
  [
    "opentelemetry",
    "DevOps engineer",
    "Cloud infrastructure",
    "middleware",
    "devtron",
  ],
  [
    "gpu computing",
    "Platform engineer",
    "Cloud infrastructure",
    "neysa",
    "middleware",
  ],
  ["low code", "Full stack engineer", "Developer tools", "appsmith", "postman"],
  [
    "web frameworks",
    "Frontend engineer",
    "Developer tools",
    "frappe",
    "browserstack",
  ],
  ["telephony", "Applied ML engineer", "AI", "bolna", "qure-ai"],
  ["medical imaging", "Applied ML engineer", "AI", "niramai", "sarvam-ai"],
  [
    "web security",
    "Cybersecurity engineer",
    "Cybersecurity",
    "indusface",
    "appknox",
  ],
  [
    "access management",
    "Cybersecurity engineer",
    "Cybersecurity",
    "securden",
    "cloudsek",
  ],
  ["notification apis", "Software engineer", "SaaS", "fyno", "spotdraft"],
  [
    "payment orchestration",
    "Backend engineer",
    "Payments",
    "juspay",
    "razorpay",
  ],
] as const;

export const cases = domains.flatMap(
  ([topic, role, industry, target, generic], index) =>
    (["skill", "project", "intent", "sparse"] as const).map((mode) => {
      const id = `phase08-${index}-${mode}`;
      const fact = (
        suffix: string,
        summary: string,
        quality: Evidence["quality"] = "confirmed",
      ): Evidence => ({
        id: `${id}-${suffix}`,
        subject: "candidate",
        subjectId: id,
        origin: "user",
        summary,
        quality,
      });
      const evidence =
        mode === "project"
          ? [
              fact("irrelevant", "Built a botanical index."),
              fact("project", `Built a prototype for ${topic}.`),
            ]
          : [fact("skill", topic, mode === "sparse" ? "pending" : "confirmed")];
      const profile: CandidateProfile = {
        id,
        revision: 0,
        displayName: "Synthetic Reviewer",
        mode: "sample",
        education: [],
        employers: [],
        interests: [],
        skills: mode === "project" ? [] : [evidence[0].id],
        projects: mode === "project" ? evidence.map((f) => f.id) : [],
        evidence,
        preferences: {
          roles: mode === "sparse" ? [] : [role],
          industries:
            mode === "sparse"
              ? []
              : mode === "intent" && index % 2 === 0
                ? ["Space technology"]
                : [industry],
          cities: mode === "sparse" ? ["Bengaluru"] : [],
          remote: mode === "intent" && index % 2 === 0,
          intent:
            mode === "intent"
              ? (
                  [
                    "internship",
                    "networking",
                    "advice",
                    "learning",
                    "collaboration",
                  ] as const
                )[index % 5]
              : undefined,
        },
      };
      return { id, mode, profile, target, generic, topic, index };
    }),
);
