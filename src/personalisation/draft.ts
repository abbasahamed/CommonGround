import {
  draftSchema,
  type CandidateProfile,
  type Company,
  type Draft,
  type Evidence,
  type Founder,
  type Recommendation,
} from "../domain/contracts";

import { canonical, demonstratedProject, normalize } from "../matching/rank";

const intentQuestions = {
  internship:
    "I’m exploring internships. Is there a project or skill you’d suggest I build before approaching a team like yours?",
  networking:
    "Would you be open to a brief conversation about how your team approaches this work?",
  advice:
    "What is one early engineering decision you would approach differently today?",
  learning:
    "Is there a practical starting point you would recommend for learning about this area?",
  collaboration:
    "Is there a public project or problem where outside contributions are welcome?",
} satisfies Record<
  NonNullable<CandidateProfile["preferences"]["intent"]>,
  string
>;

function opening(company: Company, fact?: Evidence) {
  if (!fact)
    return `I’m reaching out to learn about your work at ${company.name}.`;
  const description = fact.summary.replace(/\.$/, "");
  if (
    /^(?:Develops|Provides|Combines|Builds|Turns|Designs|Makes|Offers|Helps|Runs|Creates|Operates|Sells|Connects|Enables|Uses|Supports|Works|Publishes|Delivers)\b/.test(
      description,
    )
  ) {
    return `I read how ${company.name} ${description[0].toLowerCase()}${description.slice(1)}. I’d like to understand the engineering behind it.`;
  }
  return `I was reading about ${company.name}. This part of the product caught my attention: ${description}.`;
}

export function generateDraft(
  founder: Founder,
  company: Company,
  companyFact: Evidence | undefined,
  founderFact: Evidence,
  datasetVersion: string,
  profile: CandidateProfile,
  match?: Recommendation,
) {
  const source =
    companyFact?.quality === "confirmed" &&
    companyFact.subject === "company" &&
    companyFact.subjectId === company.id
      ? companyFact
      : undefined;
  const technical =
    match?.founderId === founder.id
      ? match.factors.find(
          ({ factor, score }) => factor === "skills" && score === 1,
        )
      : undefined;
  const supported =
    source && technical?.evidenceIds.includes(source.id)
      ? technical
      : undefined;
  const candidateFacts = (ids: string[]) =>
    profile.evidence.filter(
      (fact) =>
        fact.quality === "confirmed" &&
        fact.subject === "candidate" &&
        fact.subjectId === profile.id &&
        ids.includes(fact.id) &&
        supported?.evidenceIds.includes(fact.id),
    );
  const topics = source ? (company.productTopics ?? []) : [];
  const projects = candidateFacts(profile.projects).filter(({ summary }) =>
    demonstratedProject(summary),
  );
  const skills = candidateFacts(profile.skills);
  const project = projects.find(({ summary }) =>
    topics.some((topic) =>
      ` ${normalize(summary)} `.includes(` ${normalize(topic)} `),
    ),
  );
  const skill = skills.find(({ summary }) =>
    topics.some((topic) =>
      summary.split(/[,;|]/).map(canonical).includes(canonical(topic)),
    ),
  );
  const proof = project ?? skill;
  const topic = project
    ? topics.find((label) =>
        ` ${normalize(project.summary)} `.includes(` ${normalize(label)} `),
      )
    : skill &&
      topics.find((label) =>
        skill.summary.split(/[,;|]/).map(canonical).includes(canonical(label)),
      );
  const proofText = topic
    ? project
      ? `I worked on a project involving ${topic}.`
      : `My background includes ${topic}.`
    : undefined;
  const firstName = founder.name.split(" ")[0];
  const greeting = `Hi ${firstName.endsWith(".") ? founder.name : firstName},`;
  const intro = opening(company, source);
  const ask = profile.preferences.intent
    ? intentQuestions[profile.preferences.intent]
    : project && topic
      ? `What’s one trade-off you’d suggest I pay attention to on my next ${topic} project?`
      : topic
        ? `What’s one part of ${topic} you’d suggest I practice beyond a small project?`
        : source
          ? "Is there a small project you’d suggest to someone learning about this kind of work?"
          : "Is there a public resource you’d point someone to who wants to understand what your team works on?";
  const claims = [
    { text: intro, evidenceIds: [(source ?? founderFact).id] },
    ...(proof && proofText
      ? [{ text: proofText, evidenceIds: [proof.id] }]
      : []),
  ];
  return draftSchema.parse({
    id: crypto.randomUUID(),
    founderId: founder.id,
    revision: 0,
    datasetVersion,
    profileId: profile.id,
    profileRevision: profile.revision,
    subject: `Introduction · ${profile.preferences.intent === "internship" ? "internship questions for" : "engineering at"} ${company.name}`,
    body: [greeting, intro, proofText, ask, `Thanks,\n${profile.displayName}`]
      .filter(Boolean)
      .join("\n\n"),
    origin: "template",
    updatedAt: new Date().toISOString(),
    evidence: [source ?? founderFact, ...(proof && proofText ? [proof] : [])],
    claims,
    sourceClaims: claims,
  });
}

// Preserve only whole, unchanged generated lines. Quoting a short phrase in a new
// claim is insufficient to carry over its attribution.
export function applicableClaims(draft: Draft, body: string) {
  const lines = new Set(body.split(/\r?\n/).map((line) => line.trim()));
  return (draft.sourceClaims ?? draft.claims).filter((claim) =>
    lines.has(claim.text),
  );
}
