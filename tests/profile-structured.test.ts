import { describe, expect, test } from "vitest";
import { createLocalAdapter } from "../src/adapters/local";
import { catalog } from "../src/catalog/catalog";
import { candidateProfileSchema } from "../src/domain/contracts";
import { demonstratedProject, rankFounders } from "../src/matching/rank";
import {
  addUniqueChip,
  formatEducationSummary,
  formatExperienceSummary,
  formatProjectSummary,
  formatSkillLabel,
  parseEducationSummary,
  parseExperienceSummary,
  parseProjectSummary,
} from "../src/profile/structured";

describe("structured profile helpers", () => {
  test("addUniqueChip prevents case-insensitive duplicates and preserves casing", () => {
    const first = addUniqueChip(["Python"], "typescript", formatSkillLabel);
    expect(first.status).toBe("added");
    expect(first.items).toEqual(["Python", "TypeScript"]);

    const dup = addUniqueChip(first.items, "TYPESCRIPT", formatSkillLabel);
    expect(dup.status).toBe("duplicate");
    expect(dup.items).toEqual(["Python", "TypeScript"]);

    const cpp = addUniqueChip(dup.items, "c++", formatSkillLabel);
    expect(cpp.items).toEqual(["Python", "TypeScript", "C++"]);
  });

  test("project summary serializes cleanly, satisfies demonstratedProject, and round-trips", () => {
    const summary = formatProjectSummary({
      name: "TracePulse",
      description:
        "Built a browser-first latency dashboard and webhook triage view",
      technologies: "TypeScript, React, OpenTelemetry",
      contribution: "Owned frontend state & OpenTelemetry span parser",
      outcome: "Cut alert inspection steps from 6 clicks to 2",
      link: "https://github.com/student/tracepulse",
    });

    expect(demonstratedProject(summary)).toBe(true);
    const parsed = parseProjectSummary(summary);
    expect(parsed.name).toBe("TracePulse");
    expect(parsed.technologies).toBe("TypeScript, React, OpenTelemetry");
    expect(parsed.contribution).toBe(
      "Owned frontend state & OpenTelemetry span parser",
    );
    expect(parsed.outcome).toBe(
      "Cut alert inspection steps from 6 clicks to 2",
    );
    expect(parsed.link).toBe("https://github.com/student/tracepulse");
  });

  test("experience summary formats dates cleanly and parses both structured and legacy formats", () => {
    const summary = formatExperienceSummary({
      organisation: "CloudRelay",
      role: "Frontend Engineering Intern",
      startDate: "May 2025",
      current: true,
      description: "Built streaming log filters for worker queues",
    });
    expect(summary).toBe(
      "Frontend Engineering Intern at CloudRelay (May 2025–Present) — Built streaming log filters for worker queues",
    );

    const parsed = parseExperienceSummary(summary);
    expect(parsed.organisation).toBe("CloudRelay");
    expect(parsed.role).toBe("Frontend Engineering Intern");
    expect(parsed.startDate).toBe("May 2025");
    expect(parsed.current).toBe(true);
    expect(parsed.description).toBe(
      "Built streaming log filters for worker queues",
    );

    const legacy = parseExperienceSummary(
      "Software Engineering Intern at Flipkart",
    );
    expect(legacy.organisation).toBe("Flipkart");
    expect(legacy.role).toBe("Software Engineering Intern");
  });

  test("education summary formats and parses both structured and legacy strings", () => {
    const summary = formatEducationSummary({
      institution: "IIT Madras",
      degree: "B.Tech",
      field: "Computer Science",
      startYear: "2025",
      endYear: "2029",
      current: true,
    });
    expect(summary).toBe(
      "Studying B.Tech — Computer Science at IIT Madras (2025–2029)",
    );

    const parsed = parseEducationSummary(summary);
    expect(parsed.institution).toBe("IIT Madras");
    expect(parsed.degree).toBe("B.Tech");
    expect(parsed.field).toBe("Computer Science");
    expect(parsed.startYear).toBe("2025");
    expect(parsed.endYear).toBe("2029");
    expect(parsed.current).toBe(true);

    const legacy = parseEducationSummary(
      "Studying Computer Science at IIT Bombay",
    );
    expect(legacy.institution).toBe("IIT Bombay");
    expect(legacy.field).toBe("Computer Science");
    expect(legacy.current).toBe(true);
  });
});

describe("realistic second-year student profile matching & grounded drafting", () => {
  const studentProfile = candidateProfileSchema.parse({
    id: "personal-candidate",
    revision: 0,
    mode: "personal",
    displayName: "Ananya Iyer",
    education: ["ev-edu-1"],
    employers: [],
    skills: ["ev-sk-1", "ev-sk-2", "ev-sk-3", "ev-sk-4", "ev-sk-5"],
    interests: ["ev-int-1", "ev-int-2"],
    projects: ["ev-pr-1", "ev-pr-2"],
    preferences: {
      roles: ["Frontend Engineer", "Platform Engineer"],
      industries: ["Cloud Infrastructure", "Developer Tools"],
      cities: ["Chennai", "Bengaluru"],
      remote: true,
      intent: "internship",
    },
    evidence: [
      {
        id: "ev-sk-1",
        subject: "candidate",
        subjectId: "personal-candidate",
        summary: "Python",
        origin: "user",
        quality: "confirmed",
      },
      {
        id: "ev-sk-2",
        subject: "candidate",
        subjectId: "personal-candidate",
        summary: "C++",
        origin: "user",
        quality: "confirmed",
      },
      {
        id: "ev-sk-3",
        subject: "candidate",
        subjectId: "personal-candidate",
        summary: "TypeScript",
        origin: "user",
        quality: "confirmed",
      },
      {
        id: "ev-sk-4",
        subject: "candidate",
        subjectId: "personal-candidate",
        summary: "React",
        origin: "user",
        quality: "confirmed",
      },
      {
        id: "ev-sk-5",
        subject: "candidate",
        subjectId: "personal-candidate",
        summary: "Git",
        origin: "user",
        quality: "confirmed",
      },
      {
        id: "ev-edu-1",
        subject: "candidate",
        subjectId: "personal-candidate",
        summary: formatEducationSummary({
          institution: "IIT Madras",
          degree: "B.Tech",
          field: "Computer Science",
          startYear: "2025",
          endYear: "2029",
          current: true,
        }),
        origin: "user",
        quality: "confirmed",
      },
      {
        id: "ev-pr-1",
        subject: "candidate",
        subjectId: "personal-candidate",
        summary: formatProjectSummary({
          name: "TracePulse",
          description:
            "Built a browser latency inspector and alert triage dashboard in React and TypeScript",
          technologies: "TypeScript, React, Playwright",
          contribution: "Designed component state and live trace timeline",
          outcome: "Sub-second rendering on 5,000 span trees",
          link: "https://github.com/ananya/tracepulse",
        }),
        origin: "user",
        quality: "confirmed",
      },
      {
        id: "ev-pr-2",
        subject: "candidate",
        subjectId: "personal-candidate",
        summary: formatProjectSummary({
          name: "DockWatch",
          description:
            "Developed a CLI log collector in Python for local container health checks",
          technologies: "Python, Git",
          contribution: "Implemented parallel health checks and exit codes",
        }),
        origin: "user",
        quality: "confirmed",
      },
      {
        id: "ev-int-1",
        subject: "candidate",
        subjectId: "personal-candidate",
        summary: "Cloud Computing",
        origin: "user",
        quality: "confirmed",
      },
      {
        id: "ev-int-2",
        subject: "candidate",
        subjectId: "personal-candidate",
        summary: "Developer Experience",
        origin: "user",
        quality: "confirmed",
      },
    ],
  });

  test("ranks founders cleanly even with empty experience and strips structured metadata in drafts", async () => {
    const ranked = rankFounders(catalog, studentProfile);
    expect(ranked.length).toBeGreaterThan(0);

    const top = ranked[0];
    expect(top.tier).toBe("ranked");
    expect(top.fit).not.toBeNull();
    expect(top.fit!).toBeGreaterThan(0);

    const generated = await createLocalAdapter().drafts.generate(
      top.founderId,
      studentProfile,
    );
    expect(generated.state).toBe("ready");
    if (generated.state !== "ready") return;
    const draft = generated.data;

    expect(draft.body).not.toContain("2025–2029");
    expect(draft.body).not.toContain("Link:");
    expect(draft.body).not.toContain("https://github.com/ananya/tracepulse");
    expect(draft.body).not.toContain("Outcome:");
    expect(draft.body.length).toBeGreaterThan(80);
  });
});
