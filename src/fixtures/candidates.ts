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
  sample(
    "sample-platform",
    "Synthetic candidate · Platform engineering",
    {
      roles: ["Platform engineer"],
      industries: ["Developer tools", "Cloud infrastructure"],
      cities: [],
    },
    "API testing",
    "Built a synthetic API contract testing project.",
  ),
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
