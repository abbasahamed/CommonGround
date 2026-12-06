import {
  candidateProfileSchema,
  type CandidateProfile,
} from "../domain/contracts";

function sample(
  id: string,
  displayName: string,
  preferences: CandidateProfile["preferences"],
  skill: string,
  project: string,
) {
  return candidateProfileSchema.parse({
    id,
    displayName,
    mode: "sample",
    revision: 0,
    preferences,
    education: [],
    employers: [],
    interests: [],
    skills: [`${id}-skill`],
    projects: [`${id}-project`],
    evidence: [
      {
        id: `${id}-skill`,
        summary: skill,
        subject: "candidate",
        subjectId: id,
        origin: "user",
        quality: "confirmed",
      },
      {
        id: `${id}-project`,
        summary: project,
        subject: "candidate",
        subjectId: id,
        origin: "user",
        quality: "confirmed",
      },
    ],
  });
}

export const sampleCandidates = [
  candidateProfileSchema.parse({
    id: "sample-platform",
    displayName: "Synthetic candidate · Aarav Kulkarni (Platform engineering)",
    mode: "sample",
    revision: 0,
    preferences: {
      roles: ["Software engineer", "Platform engineer"],
      industries: ["Developer tools", "Cloud infrastructure", "Fintech"],
      cities: ["Bengaluru"],
      intent: "internship",
    },
    education: ["sample-platform-ed-1"],
    employers: ["sample-platform-em-1"],
    skills: [
      "sample-platform-sk-1",
      "sample-platform-sk-2",
      "sample-platform-sk-3",
    ],
    projects: [
      "sample-platform-pr-1",
      "sample-platform-pr-2",
      "sample-platform-pr-3",
    ],
    interests: ["sample-platform-in-1"],
    evidence: [
      {
        id: "sample-platform-ed-1",
        summary: "Studying Computer Science at IIT Bombay",
        subject: "candidate",
        subjectId: "sample-platform",
        origin: "user",
        quality: "confirmed",
      },
      {
        id: "sample-platform-em-1",
        summary: "Software Engineering Intern at Flipkart",
        subject: "candidate",
        subjectId: "sample-platform",
        origin: "user",
        quality: "confirmed",
      },
      {
        id: "sample-platform-sk-1",
        summary: "TypeScript, Node.js, API testing",
        subject: "candidate",
        subjectId: "sample-platform",
        origin: "user",
        quality: "confirmed",
      },
      {
        id: "sample-platform-sk-2",
        summary: "Playwright, React",
        subject: "candidate",
        subjectId: "sample-platform",
        origin: "user",
        quality: "confirmed",
      },
      {
        id: "sample-platform-sk-3",
        summary: "OpenTelemetry",
        subject: "candidate",
        subjectId: "sample-platform",
        origin: "user",
        quality: "confirmed",
      },
      {
        id: "sample-platform-pr-1",
        summary:
          "Built an automated API contract testing CLI in TypeScript with schema assertions.",
        subject: "candidate",
        subjectId: "sample-platform",
        origin: "user",
        quality: "confirmed",
      },
      {
        id: "sample-platform-pr-2",
        summary:
          "Built a Playwright regression runner for React checkout flows.",
        subject: "candidate",
        subjectId: "sample-platform",
        origin: "user",
        quality: "confirmed",
      },
      {
        id: "sample-platform-pr-3",
        summary:
          "Built an OpenTelemetry latency collector for distributed microservice tracing.",
        subject: "candidate",
        subjectId: "sample-platform",
        origin: "user",
        quality: "confirmed",
      },
      {
        id: "sample-platform-in-1",
        summary: "Developer tooling and observability infrastructure",
        subject: "candidate",
        subjectId: "sample-platform",
        origin: "user",
        quality: "confirmed",
      },
    ],
  }),
  sample(
    "sample-ml",
    "Synthetic candidate · Applied ML",
    {
      roles: ["Applied ML engineer"],
      industries: ["AI", "Identity verification"],
      cities: [],
    },
    "Computer vision",
    "Built a synthetic image classification project.",
  ),
] as const;
