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
  neighbors,
  normalize,
  organizations,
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
  ["kubernetes", "Kubernetes"],
  ["otel", "OpenTelemetry"],
  ["opentelemetry", "OpenTelemetry"],
  ["playwright", "Playwright"],
  ["typescript", "TypeScript"],
  ["javascript", "JavaScript"],
  ["react", "React"],
  ["nextjs", "Next.js"],
  ["next.js", "Next.js"],
  ["postgresql", "PostgreSQL"],
  ["postgres", "PostgreSQL"],
  ["github", "GitHub"],
  ["node.js", "Node.js"],
  ["nodejs", "Node.js"],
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
  ["go", "Go"],
  ["python", "Python"],
  ["sql", "SQL"],
  ["rust", "Rust"],
  ["docker", "Docker"],
  ["terraform", "Terraform"],
]);

const technicalPhrases: [RegExp, string][] = [
  [/\bsoc\s*2\b/gi, "SOC 2"],
  [/\bnext\.?\s*js\b/gi, "Next.js"],
  [/\bnode\.?\s*js\b/gi, "Node.js"],
  [/\bgit\s*hub\b/gi, "GitHub"],
  [/\bpostgres(?:ql)?\b/gi, "PostgreSQL"],
  [/\bopen\s*telemetry\b/gi, "OpenTelemetry"],
  [/\btype\s*script\b/gi, "TypeScript"],
  [/\bjava\s*script\b/gi, "JavaScript"],
  [/\bplaywright\b/gi, "Playwright"],
  [/\bkubernetes\b/gi, "Kubernetes"],
  [/\breact\b/gi, "React"],
];

function applyTechnicalCasing(text: string): string {
  let out = text;
  for (const [pattern, proper] of technicalPhrases) {
    out = out.replace(pattern, proper);
  }
  return out;
}

function humanizeTopic(raw: string): string {
  const cased = applyTechnicalCasing(raw.trim());
  return cased
    .split(/\s+/)
    .map((word) => acronyms.get(word.toLowerCase()) ?? word.toLowerCase())
    .map((word) => {
      // Restore proper compound casing after token-level normalization
      const hit = acronyms.get(word.toLowerCase());
      return hit ?? word;
    })
    .join(" ");
}

function lowerFirst(text: string): string {
  const cased = applyTechnicalCasing(text);
  const firstWord = cased.split(/\s+/)[0] ?? "";
  if (
    /^(?:[A-Z][A-Z0-9]|[A-Z][a-z]+[A-Z]|India\b|Indian\b|Kubernetes\b|Playwright\b|TypeScript\b|JavaScript\b|React\b|Next\.js\b|OpenTelemetry\b|PostgreSQL\b|GitHub\b|Node\.js\b|Python\b|Go\b|Rust\b|Docker\b|Terraform\b|AppSec\b|SOC\b)/.test(
      firstWord,
    )
  ) {
    return cased;
  }
  return `${cased[0].toLowerCase()}${cased.slice(1)}`;
}

function upperFirst(text: string): string {
  return text ? `${text[0].toUpperCase()}${text.slice(1)}` : text;
}

function rewriteConfirmedProject(summary: string): string {
  const withoutStructuredMeta = summary
    .trim()
    .replace(/\s*\.\s*(?:Link):[^.]+\.?$/i, "")
    .replace(/\.$/, "");
  const clean = applyTechnicalCasing(withoutStructuredMeta);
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
  return `In my own work, I focused on ${lowerFirst(clean)}.`;
}

function stripStructuredMeta(value: string): string {
  return value
    .replace(/\s+—\s+.+$/, "")
    .replace(/\s+\((?:[^)]*(?:\d{4}|Present)[^)]*)\)$/i, "")
    .trim();
}

function formatAcademicSubject(raw: string): string {
  const normalized = raw.trim().replace(/\s+—\s+/, " in ");
  return applyTechnicalCasing(normalized)
    .split(/\s+/)
    .map((word) => {
      if (
        /^(?:B|M)\.(?:Tech|E|Sc|S|A|Com)|Ph\.D\.?|BE|BTech|MTech$/i.test(word)
      ) {
        return word;
      }
      return acronyms.get(word.toLowerCase()) ?? word.toLowerCase();
    })
    .join(" ");
}

function articleFor(phrase: string): string {
  return /^[aeiou]/i.test(phrase.trim()) ? "an" : "a";
}

function formatSharedBackground(
  candidateSummary: string,
  orgName: string,
  isEducation: boolean,
  hasFounderEvidence: boolean,
): string {
  const clean = applyTechnicalCasing(
    stripStructuredMeta(candidateSummary.trim().replace(/\.$/, "")),
  );
  if (isEducation) {
    const studying = clean.match(/^Studying\s+(.+?)\s+at\s+(.+)$/i);
    if (studying) {
      const subject = formatAcademicSubject(studying[1]);
      return hasFounderEvidence
        ? `I’m studying ${subject} at ${orgName} and noticed that you studied there too.`
        : `I’m studying ${subject} at ${orgName}.`;
    }
    const atComma = clean.match(/^(.+?),\s+(.+)$/);
    if (atComma && normalize(atComma[2]).includes(normalize(orgName))) {
      return hasFounderEvidence
        ? `I studied ${atComma[1]} at ${orgName} and noticed you studied there too.`
        : `I studied ${atComma[1]} at ${orgName}.`;
    }
    const atPrep = clean.match(/^(.+?)\s+at\s+(.+)$/i);
    if (atPrep && normalize(atPrep[2]).includes(normalize(orgName))) {
      return hasFounderEvidence
        ? `I studied ${atPrep[1]} at ${orgName} and noticed you studied there too.`
        : `I studied ${atPrep[1]} at ${orgName}.`;
    }
    return hasFounderEvidence
      ? `I also spent time at ${orgName} during my academic studies.`
      : `I studied at ${orgName}.`;
  }

  const atRole = clean.match(/^(.+?)\s+at\s+(.+)$/i);
  if (atRole && normalize(atRole[2]).includes(normalize(orgName))) {
    const role = atRole[1].trim();
    return hasFounderEvidence
      ? `I noticed we both spent time at ${orgName}—I worked there as ${articleFor(role)} ${role}.`
      : `I worked as ${articleFor(role)} ${role} at ${orgName}.`;
  }
  const commaRole = clean.match(/^(.+?),\s+(.+)$/);
  if (commaRole && normalize(commaRole[2]).includes(normalize(orgName))) {
    const role = commaRole[1].trim();
    return hasFounderEvidence
      ? `I noticed we both spent time at ${orgName}—I worked there as ${articleFor(role)} ${role}.`
      : `I worked at ${orgName} as ${articleFor(role)} ${role}.`;
  }
  return hasFounderEvidence
    ? `I noticed we both spent time at ${orgName}.`
    : `I worked at ${orgName}.`;
}

function formatStandaloneEmployer(candidateSummary: string): string {
  const clean = applyTechnicalCasing(
    stripStructuredMeta(candidateSummary.trim().replace(/\.$/, "")),
  );
  const atRole = clean.match(/^(.+?)\s+at\s+(.+)$/i);
  if (atRole) {
    const role = atRole[1].trim();
    return `I worked as ${articleFor(role)} ${role} at ${atRole[2].trim()}.`;
  }
  const commaRole = clean.match(/^(.+?),\s+(.+)$/);
  if (commaRole) {
    const role = commaRole[1].trim();
    return `I worked at ${commaRole[2].trim()} as ${articleFor(role)} ${role}.`;
  }
  return `I worked at ${clean}.`;
}

function formatStandaloneEducation(
  candidateSummary: string,
): string | undefined {
  const clean = applyTechnicalCasing(
    stripStructuredMeta(candidateSummary.trim().replace(/\.$/, "")),
  );
  const studying = clean.match(/^Studying\s+(.+?)\s+at\s+(.+)$/i);
  if (studying) {
    return `I’m studying ${formatAcademicSubject(studying[1])} at ${studying[2].trim()}.`;
  }
  const atComma = clean.match(/^(.+?),\s+(.+)$/);
  if (atComma) {
    return `I studied ${atComma[1].trim()} at ${atComma[2].trim()}.`;
  }
  const atPrep = clean.match(/^(.+?)\s+at\s+(.+)$/i);
  if (atPrep) {
    return `I studied ${atPrep[1].trim()} at ${atPrep[2].trim()}.`;
  }
  return undefined;
}

function rewriteFounderTechClause(summary: string): string | undefined {
  const clean = applyTechnicalCasing(summary.trim().replace(/\.$/, ""))
    .replace(/\bhis\b/g, "a")
    .replace(/\bher\b/g, "a");
  if (/^(?:Started|Led|Created|Built)\s+/i.test(clean)) {
    return `${clean[0].toLowerCase()}${clean.slice(1)}`;
  }
  if (
    /^Previously\s+(?:worked|led|served|built|founded|co-founded)\b/i.test(
      clean,
    )
  ) {
    return `${clean[0].toLowerCase()}${clean.slice(1)}`;
  }
  if (/^Has worked on\s+/i.test(clean)) {
    return `have worked on ${clean.slice(14)}`;
  }
  if (/^Holds\s+/i.test(clean)) {
    return `hold ${clean.slice(6)}`;
  }
  return undefined;
}

function signatureName(displayName: string): string {
  const stripped = displayName
    .replace(/^Synthetic candidate ·\s*/i, "")
    .replace(/\s*\([^)]*\)\s*$/, "")
    .trim();
  return stripped || displayName;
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
  founderEvidence?: readonly Evidence[],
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

  const canonicalTopics = topics.map(canonical);
  const adjAreas = isAdjacent
    ? skills
        .flatMap((sk) =>
          sk.summary
            .split(/[,;|]/)
            .map((s) => s.trim())
            .filter(Boolean),
        )
        .filter((area) =>
          neighbors[canonical(area)]?.some((target) =>
            canonicalTopics.includes(canonical(target)),
          ),
        )
    : [];

  const candidateAdjProjects =
    isAdjacent && adjAreas.length
      ? projects.filter(({ summary }) =>
          adjAreas.some((area) => projectMatchesArea(summary, canonical(area))),
        )
      : [];

  const matchedProject =
    candidateAdjProjects.find(({ summary }) =>
      adjAreas.some(
        (area) =>
          !/api testing/i.test(area) &&
          projectMatchesArea(summary, canonical(area)),
      ),
    ) ??
    (skillsFactor
      ? projects.find(({ id }) => skillsFactor.evidenceIds.includes(id))
      : undefined) ??
    projects.find(({ summary }) =>
      topics.some((topic) => projectMatchesArea(summary, canonical(topic))),
    ) ??
    candidateAdjProjects[0];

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

  const adjTopic = topics.find((t) =>
    skillsFactor?.reason.toLowerCase().includes(t.toLowerCase()),
  );
  const matchedAdjArea =
    matchedProject && isAdjacent
      ? (adjAreas.find(
          (area) =>
            projectMatchesArea(matchedProject.summary, canonical(area)) &&
            !/api testing/i.test(area),
        ) ??
        adjAreas.find((area) =>
          projectMatchesArea(matchedProject.summary, canonical(area)),
        ))
      : undefined;
  const matchedTopic =
    (matchedProject &&
      (topics.find((t) =>
        projectMatchesArea(matchedProject.summary, canonical(t)),
      ) ??
        matchedAdjArea)) ??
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
  const founderBgFacts = (founderEvidence ?? []).filter(
    (item) =>
      item.quality === "confirmed" &&
      item.subject === "founder" &&
      founder.experience.includes(item.id) &&
      !item.id.endsWith("-role"),
  );
  const bgOrgs = organizations[founder.id] ?? [];
  const matchedOrgEntry = matchedBg
    ? bgOrgs.find(([, , needles]) =>
        needles.some((needle) =>
          normalize(matchedBg.summary).includes(normalize(needle)),
        ),
      )
    : undefined;
  const matchedFounderOrgFact = matchedOrgEntry
    ? founderBgFacts.find((fact) =>
        matchedOrgEntry[2].some((needle) =>
          normalize(fact.summary).includes(normalize(needle)),
        ),
      )
    : undefined;
  const matchedFounderTechBg =
    !matchedBg && matchedProject
      ? founderBgFacts.find((fact) => {
          const normBg = normalize(fact.summary);
          const candidateTerms = [
            ...(matchedTopic ? [matchedTopic] : []),
            ...(adjTopic ? [adjTopic] : []),
            ...topics,
          ];
          return (
            candidateTerms.some(
              (term) =>
                normBg.includes(normalize(term)) &&
                (projectMatchesArea(matchedProject.summary, canonical(term)) ||
                  matchedTopic === term ||
                  adjTopic === term),
            ) ||
            (normBg.includes("testing platform") &&
              Boolean(
                matchedTopic && normalize(matchedTopic).includes("testing"),
              ))
          );
        })
      : undefined;
  const matchedFounderTechClause = matchedFounderTechBg
    ? rewriteFounderTechClause(matchedFounderTechBg.summary)
    : undefined;
  const eduSelfIntroFact = !matchedBg
    ? confirmedFacts(profile.education)[0]
    : undefined;
  const eduSelfIntroSentence = eduSelfIntroFact
    ? formatStandaloneEducation(eduSelfIntroFact.summary)
    : undefined;

  const proofFact =
    matchedProject ?? matchedBg ?? matchedSkill ?? matchedInterest;
  let proofText: string | undefined;
  const proofEvidenceIds: string[] = [];
  const extraEvidence: Evidence[] = [];

  if (matchedProject) {
    const baseSentence = rewriteConfirmedProject(matchedProject.summary);
    const adjTarget = adjTopic ? humanizeTopic(adjTopic) : undefined;
    const projectCore = isAdjacent
      ? `${baseSentence.replace(/\.$/, "")}, which relates to ${company.name}’s focus${adjTarget ? ` on ${adjTarget}` : ""}.`
      : baseSentence;
    if (matchedBg && matchedOrgEntry && matchedFounderOrgFact) {
      const sharedLine = formatSharedBackground(
        matchedBg.summary,
        matchedOrgEntry[1],
        profile.education.includes(matchedBg.id),
        true,
      );
      proofText = `${sharedLine} ${projectCore}`;
      proofEvidenceIds.push(
        matchedBg.id,
        matchedFounderOrgFact.id,
        matchedProject.id,
      );
      extraEvidence.push(matchedBg, matchedFounderOrgFact);
    } else if (eduSelfIntroSentence && eduSelfIntroFact) {
      proofText = `${eduSelfIntroSentence} ${projectCore}`;
      proofEvidenceIds.push(eduSelfIntroFact.id, matchedProject.id);
      extraEvidence.push(eduSelfIntroFact);
    } else {
      proofText = projectCore;
      proofEvidenceIds.push(matchedProject.id);
    }
  } else if (matchedBg) {
    const isEdu = profile.education.includes(matchedBg.id);
    if (matchedOrgEntry) {
      proofText = formatSharedBackground(
        matchedBg.summary,
        matchedOrgEntry[1],
        isEdu,
        Boolean(matchedFounderOrgFact),
      );
      proofEvidenceIds.push(matchedBg.id);
      if (matchedFounderOrgFact) {
        proofEvidenceIds.push(matchedFounderOrgFact.id);
        extraEvidence.push(matchedFounderOrgFact);
      }
    } else {
      proofText = isEdu
        ? (formatStandaloneEducation(matchedBg.summary) ??
          `I studied ${matchedBg.summary.replace(/\.$/, "")}.`)
        : formatStandaloneEmployer(matchedBg.summary);
      proofEvidenceIds.push(matchedBg.id);
    }
  } else if (matchedSkill && matchedTopic) {
    const rawSkill = matchedSkill.summary.split(/[,;|]/)[0].trim();
    const adjTarget = adjTopic ? humanizeTopic(adjTopic) : undefined;
    proofText = isAdjacent
      ? `I focus on ${humanizeTopic(rawSkill)}, which connects to ${company.name}’s work${adjTarget ? ` in ${adjTarget}` : ""}.`
      : `I focus on ${humanizeTopic(matchedTopic)} in my technical work.`;
    proofEvidenceIds.push(matchedSkill.id);
  } else if (matchedInterest) {
    proofText = `One area I’m exploring is ${lowerFirst(matchedInterest.summary.replace(/\.$/, ""))}.`;
    proofEvidenceIds.push(matchedInterest.id);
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
  const companyOpen = buildOpening(company, source, openingMode);
  const companyClause = source
    ? lowerFirst(source.summary.replace(/\.$/, ""))
    : "";
  const isVerbCompany = Boolean(
    source &&
    /^(Develops|Provides|Combines|Builds|Turns|Designs|Makes|Offers|Helps|Runs|Creates|Operates|Sells|Connects|Enables|Uses|Supports|Works|Publishes|Delivers)\s+/.test(
      source.summary,
    ),
  );
  const intro =
    source && matchedFounderTechBg && matchedFounderTechClause
      ? isVerbCompany
        ? `Knowing you ${matchedFounderTechClause} makes ${company.name}’s focus on ${company.industries[0]?.toLowerCase() === "developer tools" ? "developer tooling" : humanizeTopic(company.industries[0] ?? "this space")} especially relevant to my work.`
        : `Knowing you ${matchedFounderTechClause} makes ${company.name}’s ${companyClause} especially relevant to my work.`
      : companyOpen;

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
  const fallbackDomain = company.industries[0]
    ? humanizeTopic(company.industries[0])
    : "this space";

  let ask: string;
  if (intent === "internship") {
    ask =
      matchedProject || matchedSkill || matchedBg
        ? "If your team considers engineering interns, who’s the right person to share my work with?"
        : `As an early-career engineer interested in ${fallbackDomain}, if your team considers interns, who’s the right person to share my work with?`;
  } else if (intent === "networking") {
    ask = topicLabel
      ? `When scaling ${topicLabel} at ${company.name}, what engineering trade-off turned out differently than you expected?`
      : `In building ${company.name} within ${fallbackDomain}, what early engineering decision turned out to matter most?`;
  } else if (intent === "advice") {
    ask =
      matchedProject && topicLabel
        ? `Based on my work with ${topicLabel}, what early architectural pitfall would you advise an engineer starting out to avoid?`
        : `When building ${company.name}’s early architecture, what trade-off mattered most as usage grew?`;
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
      ? `Engineering internship inquiry (${topicLabel}) — ${company.name}`
      : `Engineering internship inquiry — ${company.name}`;
  } else if (matchedBg) {
    subject = matchedOrgEntry
      ? `Fellow ${matchedOrgEntry[1]} alumnus — quick question on ${company.name}`
      : topicLabel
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

  const introEvidenceIds = [
    (source ?? founderFact).id,
    ...(source && matchedFounderTechBg && matchedFounderTechClause
      ? [matchedFounderTechBg.id]
      : []),
  ];
  const projectFirst = Boolean(
    (matchedProject || (matchedBg && matchedFounderOrgFact)) &&
    proofFact &&
    proofText,
  );
  const firstPara = projectFirst ? proofText : intro;
  const secondPara = projectFirst ? intro : proofText;
  const claims = [
    { text: intro, evidenceIds: introEvidenceIds },
    ...(proofFact && proofText
      ? [{ text: proofText, evidenceIds: proofEvidenceIds }]
      : []),
  ];
  const uniqueEvidence = [
    ...new Map(
      [
        source ?? founderFact,
        ...(proofFact && proofText ? [proofFact] : []),
        ...(source && matchedFounderTechBg && matchedFounderTechClause
          ? [matchedFounderTechBg]
          : []),
        ...extraEvidence,
      ].map((item) => [item.id, item]),
    ).values(),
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
      `Thanks,\n${signatureName(profile.displayName)}`,
    ]
      .filter(Boolean)
      .join("\n\n"),
    origin: "template",
    updatedAt: new Date().toISOString(),
    evidence: uniqueEvidence,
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
