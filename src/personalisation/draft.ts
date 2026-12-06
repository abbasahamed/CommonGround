import {
  draftSchema,
  type CandidateProfile,
  type Company,
  type Contact,
  type Draft,
  type Evidence,
  type Founder,
  type Recommendation,
} from "../domain/contracts";

import {
  canonical,
  demonstratedProject,
  normalize,
  projectMatchesArea,
} from "../matching/rank";

const acronyms = new Map([
  ["api", "API"],
  ["apis", "APIs"],
  ["ai", "AI"],
  ["ml", "ML"],
  ["llm", "LLM"],
  ["llms", "LLMs"],
  ["k8s", "Kubernetes"],
  ["otel", "OpenTelemetry"],
  ["opentelemetry", "OpenTelemetry"],
  ["soc", "SOC"],
  ["appsec", "AppSec"],
  ["ui", "UI"],
  ["ux", "UX"],
  ["ci", "CI"],
  ["erp", "ERP"],
  ["crm", "CRM"],
  ["3d", "3D"],
  ["gpu", "GPU"],
  ["devops", "DevOps"],
  ["saas", "SaaS"],
  ["ts", "TypeScript"],
  ["js", "JavaScript"],
  ["nextjs", "Next.js"],
  ["next.js", "Next.js"],
]);

function humanizeTopic(raw: string): string {
  return raw
    .trim()
    .split(/\s+/)
    .map((word) => acronyms.get(word.toLowerCase()) ?? word.toLowerCase())
    .join(" ");
}

function lowerFirst(text: string): string {
  const firstWord = text.split(/\s+/)[0] ?? "";
  if (
    /^(?:[A-Z][A-Z0-9]|[A-Z][a-z]+[A-Z]|India\b|Indian\b|Kubernetes\b)/.test(
      firstWord,
    )
  ) {
    return text;
  }
  return `${text[0].toLowerCase()}${text.slice(1)}`;
}

function upperFirst(text: string): string {
  return text ? `${text[0].toUpperCase()}${text.slice(1)}` : text;
}

function rewriteConfirmedProject(summary: string): string {
  const clean = summary.trim().replace(/\.$/, "");
  const currently = clean.match(
    /^Currently\s+(building|developing|implementing|designing|creating|maintaining|testing|training|automating|engineering|deploying|prototyping|architecting|working on)\b\s+(.+)$/i,
  );
  if (currently) {
    return `I’m currently ${currently[1].toLowerCase()} ${currently[2]}.`;
  }
  const perfectProg = clean.match(
    /^I(?:\s+have|['’]ve)\s+been\s+(building|developing|implementing|designing|creating|maintaining|testing|training|automating|engineering|deploying|prototyping|architecting|working on)\b\s+(.+)$/i,
  );
  if (perfectProg) {
    return `I’ve been ${perfectProg[1].toLowerCase()} ${perfectProg[2]}.`;
  }
  const prog = clean.match(
    /^(?:I(?:\s+am|['’]m)\s+)?(building|developing|implementing|designing|creating|maintaining|testing|training|automating|engineering|deploying|prototyping|architecting|working on)\b\s+(.+)$/i,
  );
  if (prog) {
    return `I’m ${prog[1].toLowerCase()} ${prog[2]}.`;
  }
  const past = clean.match(
    /^(?:I\s+)?(built|implemented|developed|designed|tested|maintained|created|deployed|prototyped|trained|automated|engineered|shipped|architected)\b\s+(.+)$/i,
  );
  if (past) {
    return `I ${past[1].toLowerCase()} ${past[2]}.`;
  }
  return `My confirmed work includes ${lowerFirst(clean)}.`;
}

function buildOpening(
  company: Company,
  source: Evidence | undefined,
  mode: "project" | "background" | "skill" | "sparse",
): string {
  if (!source) {
    return `I’m reaching out after reading about your team’s work at ${company.name}.`;
  }
  const desc = source.summary.replace(/\.$/, "");
  const verbLead = desc.match(
    /^(Develops|Provides|Combines|Builds|Turns|Designs|Makes|Offers|Helps|Runs|Creates|Operates|Sells|Connects|Enables|Uses|Supports|Works|Publishes|Delivers)\s+(.+)$/,
  );
  if (verbLead) {
    const clause = `${verbLead[1][0].toLowerCase()}${verbLead[1].slice(1)} ${verbLead[2]}`;
    if (mode === "project") {
      return `Seeing how ${company.name} ${clause} caught my attention.`;
    }
    if (mode === "background") {
      return `I read about ${company.name} and how it ${clause}.`;
    }
    if (mode === "skill") {
      return `I read about how ${company.name} ${clause}.`;
    }
    return `I came across ${company.name} and saw that it ${clause}.`;
  }
  const lower = lowerFirst(desc);
  if (mode === "project") {
    return `${company.name} caught my eye for its ${lower}.`;
  }
  if (mode === "background") {
    return `I read about ${company.name} and its ${lower}.`;
  }
  return `I came across ${company.name} and its ${lower}.`;
}

export function generateDraft(
  founder: Founder,
  company: Company,
  companyFact: Evidence | undefined,
  founderFact: Evidence,
  datasetVersion: string,
  profile: CandidateProfile,
  match?: Recommendation,
  contacts?: readonly Contact[],
) {
  const source =
    companyFact?.quality === "confirmed" &&
    companyFact.subject === "company" &&
    companyFact.subjectId === company.id
      ? companyFact
      : undefined;
  const topics = source ? (company.productTopics ?? []) : [];
  const skillsFactor =
    match?.founderId === founder.id
      ? match.factors.find(
          ({ factor, score }) => factor === "skills" && (score ?? 0) >= 0.5,
        )
      : undefined;
  const bgFactor =
    match?.founderId === founder.id
      ? match.factors.find(
          ({ factor, score }) => factor === "background" && score === 1,
        )
      : undefined;
  const isAdjacent = skillsFactor?.score === 0.5;

  const confirmedFacts = (ids: string[]) =>
    profile.evidence.filter(
      (fact) =>
        fact.quality === "confirmed" &&
        fact.subject === "candidate" &&
        fact.subjectId === profile.id &&
        ids.includes(fact.id),
    );

  // Proof priority: 1) demonstrated project matching topic/skill factor,
  // 2) confirmed shared employer/education from background match,
  // 3) confirmed skill matching topic/skill factor,
  // 4) confirmed interest matching company topic or industry.
  const projects = confirmedFacts(profile.projects).filter(({ summary }) =>
    demonstratedProject(summary),
  );
  const skills = confirmedFacts(profile.skills);

  const adjSkill = isAdjacent
    ? skills.find(({ id }) => skillsFactor?.evidenceIds.includes(id))
    : undefined;
  const adjAreas = adjSkill
    ? adjSkill.summary
        .split(/[,;|]/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const matchedProject =
    (skillsFactor
      ? projects.find(({ id }) => skillsFactor.evidenceIds.includes(id))
      : undefined) ??
    projects.find(({ summary }) =>
      topics.some((topic) => projectMatchesArea(summary, canonical(topic))),
    ) ??
    (adjAreas.length
      ? projects.find(({ summary }) =>
          adjAreas.some((area) => projectMatchesArea(summary, canonical(area))),
        )
      : undefined);

  const matchedBg = bgFactor
    ? confirmedFacts([...profile.employers, ...profile.education]).find(
        ({ id }) => bgFactor.evidenceIds.includes(id),
      )
    : undefined;

  const matchedSkill = !matchedProject
    ? ((skillsFactor
        ? skills.find(({ id }) => skillsFactor.evidenceIds.includes(id))
        : undefined) ??
      skills.find(({ summary }) =>
        topics.some((topic) =>
          summary.split(/[,;|]/).map(canonical).includes(canonical(topic)),
        ),
      ))
    : undefined;

  const matchedInterest =
    !matchedProject && !matchedBg && !matchedSkill
      ? confirmedFacts(profile.interests).find(
          ({ summary }) =>
            topics.some((t) => normalize(summary).includes(normalize(t))) ||
            company.industries.some((ind) =>
              normalize(summary).includes(normalize(ind)),
            ),
        )
      : undefined;

  const matchedTopic =
    (matchedProject &&
      (topics.find((t) =>
        projectMatchesArea(matchedProject.summary, canonical(t)),
      ) ??
        adjAreas.find((area) =>
          projectMatchesArea(matchedProject.summary, canonical(area)),
        ))) ??
    (matchedSkill &&
      topics.find((t) =>
        matchedSkill.summary
          .split(/[,;|]/)
          .map(canonical)
          .includes(canonical(t)),
      )) ??
    (isAdjacent && matchedSkill
      ? matchedSkill.summary.split(/[,;|]/)[0].trim()
      : undefined) ??
    (matchedInterest
      ? topics.find((t) =>
          normalize(matchedInterest.summary).includes(normalize(t)),
        )
      : undefined);

  const adjTopic = topics.find((t) =>
    skillsFactor?.reason.toLowerCase().includes(t.toLowerCase()),
  );
  const proofFact =
    matchedProject ?? matchedBg ?? matchedSkill ?? matchedInterest;
  let proofText: string | undefined;
  if (matchedProject) {
    const baseSentence = rewriteConfirmedProject(matchedProject.summary);
    const adjTarget = adjTopic ? humanizeTopic(adjTopic) : undefined;
    proofText = isAdjacent
      ? `${baseSentence.replace(/\.$/, "")}, which relates to ${company.name}’s focus${adjTarget ? ` on ${adjTarget}` : ""}.`
      : baseSentence;
  } else if (matchedBg) {
    const cleanBg = matchedBg.summary.replace(/\.$/, "");
    proofText = profile.education.includes(matchedBg.id)
      ? `My academic background includes ${cleanBg}.`
      : `My work experience includes ${cleanBg}.`;
  } else if (matchedSkill && matchedTopic) {
    const rawSkill = matchedSkill.summary.split(/[,;|]/)[0].trim();
    const adjTarget = adjTopic ? humanizeTopic(adjTopic) : undefined;
    proofText = isAdjacent
      ? `My confirmed skills include ${humanizeTopic(rawSkill)}, which relates to ${company.name}’s work${adjTarget ? ` in ${adjTarget}` : ""}.`
      : `My confirmed skills include ${humanizeTopic(matchedTopic)}.`;
  } else if (matchedInterest) {
    proofText = `One technical area I’m exploring is ${lowerFirst(matchedInterest.summary.replace(/\.$/, ""))}.`;
  }

  const openingMode = matchedProject
    ? "project"
    : matchedBg
      ? "background"
      : matchedSkill
        ? "skill"
        : "sparse";

  const firstName = founder.name.split(" ")[0];
  const greeting = `Hi ${firstName.endsWith(".") ? founder.name : firstName},`;
  const intro = buildOpening(company, source, openingMode);

  const intent = profile.preferences.intent;
  const hasOss = Boolean(
    contacts?.some(
      (c) =>
        c.scope === "company" &&
        c.channel === "profile" &&
        c.sourceUrl?.includes("github.com/"),
    ),
  );
  const topicLabel = matchedTopic ? humanizeTopic(matchedTopic) : undefined;
  const fallbackDomain = company.industries[0]?.toLowerCase() ?? "this space";

  let ask: string;
  if (intent === "internship") {
    ask = topicLabel
      ? `As I prepare for early-career internships in ${topicLabel}, what technical skill or problem would you suggest strengthening before applying through a team’s official channels?`
      : `As an early-career engineer preparing for internships in ${fallbackDomain}, what foundational project or skill would you recommend focusing on before applying?`;
  } else if (intent === "networking") {
    ask = topicLabel
      ? `When scaling ${topicLabel} at ${company.name}, what engineering trade-off turned out differently than you expected?`
      : `In building ${company.name} within ${fallbackDomain}, what early engineering decision turned out to matter most?`;
  } else if (intent === "advice") {
    ask =
      matchedProject && topicLabel
        ? `Based on my work with ${topicLabel}, what early architectural pitfall would you advise an engineer starting out to avoid?`
        : `Looking back at the early technical build for ${company.name}, what judgment call would you approach differently today?`;
  } else if (intent === "learning") {
    ask = topicLabel
      ? `Is there a technical write-up or architecture note around ${topicLabel} that you’d recommend reading to learn this space well?`
      : `Is there a public engineering post or technical reference from ${company.name} you’d point a learner to?`;
  } else if (intent === "collaboration") {
    ask = hasOss
      ? `I noticed ${company.name} maintains public repositories on GitHub—are there particular technical areas or engineering notes worth studying first?`
      : topicLabel
        ? `Are there any public benchmarks or technical discussions around ${topicLabel} where community feedback is welcome?`
        : `Are there any public engineering discussions or community channels around ${company.name}’s work worth following closely?`;
  } else if (matchedProject && topicLabel) {
    ask = `What’s one real-world engineering constraint in ${topicLabel} that smaller projects usually miss?`;
  } else if (topicLabel) {
    ask = `What part of ${topicLabel} would you suggest practicing thoroughly before tackling production problems?`;
  } else if (source) {
    ask = `From an engineering standpoint, what part of ${company.name}’s product has been the most interesting technical challenge so far?`;
  } else {
    ask =
      "Is there a public engineering resource you’d point someone to who wants to understand your team’s work?";
  }

  let subject: string;
  if (intent === "internship") {
    subject = topicLabel
      ? `Early-career question on ${topicLabel} — ${company.name}`
      : `Internship prep question — ${company.name}`;
  } else if (matchedBg) {
    subject = topicLabel
      ? `Quick question on ${topicLabel} at ${company.name}`
      : `Question on engineering at ${company.name}`;
  } else if (intent === "collaboration" && hasOss) {
    subject = `Question on ${company.name}’s public GitHub repositories`;
  } else if (matchedProject && topicLabel) {
    subject = `${upperFirst(topicLabel)} project & a quick question — ${company.name}`;
  } else if (topicLabel) {
    subject = `A quick question on ${topicLabel} at ${company.name}`;
  } else {
    subject = `A technical question for ${company.name}`;
  }

  const projectFirst = Boolean(matchedProject && proofFact && proofText);
  const firstPara = projectFirst ? proofText : intro;
  const secondPara = projectFirst ? intro : proofText;
  const claims = [
    { text: intro, evidenceIds: [(source ?? founderFact).id] },
    ...(proofFact && proofText
      ? [{ text: proofText, evidenceIds: [proofFact.id] }]
      : []),
  ];
  return draftSchema.parse({
    id: crypto.randomUUID(),
    founderId: founder.id,
    revision: 0,
    datasetVersion,
    profileId: profile.id,
    profileRevision: profile.revision,
    subject,
    body: [
      greeting,
      firstPara,
      secondPara,
      ask,
      `Thanks,\n${profile.displayName}`,
    ]
      .filter(Boolean)
      .join("\n\n"),
    origin: "template",
    updatedAt: new Date().toISOString(),
    evidence: [
      source ?? founderFact,
      ...(proofFact && proofText ? [proofFact] : []),
    ],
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
