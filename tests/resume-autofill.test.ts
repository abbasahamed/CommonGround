import { describe, expect, test } from "vitest";
import {
  parseProjectSummary,
  parseEducationSummary,
  parseExperienceSummary,
} from "../src/profile/structured";
import { parseResumeDocument, suggestResume } from "../src/resume/suggest";

describe("Intelligent Resume Extraction — Section 18 Synthetic Benchmark Fixtures A–E", () => {
  test("Fixture A: second-year student with summary, 12 skills, 4 named projects, grouped SRM education, and no employment", () => {
    const resumeA = [
      "Ananya Iyer",
      "Chennai, India | ananya@example.test | +91 98765 43210",
      "github.com/ananya-iyer",
      "",
      "PROFESSIONAL SUMMARY",
      "Second-year Computer Science undergraduate targeting Frontend Engineering and Platform Engineering internships in Developer Tools and Cloud Infrastructure.",
      "",
      "TECHNICAL SKILLS",
      "Languages: Python, C++, TypeScript, JavaScript",
      "Frontend: React, Next.js, Tailwind CSS",
      "Backend: Node.js, REST APIs",
      "Cloud & DevOps: Docker, Git, Linux",
      "",
      "PERSONAL PROJECTS",
      "SIGNAL — Cellular Infrastructure Explorer",
      "Next.js, TypeScript, OpenFreeMap",
      "- Built an interactive cellular infrastructure exploration platform.",
      "- Implemented network comparison and diagnostic workflows.",
      "- Deployed the application using Vercel.",
      "GitHub: https://github.com/example/signal",
      "",
      "TracePulse — Latency Inspector",
      "React, TypeScript",
      "- Built a browser latency inspector for distributed traces.",
      "Outcome: Sub-second tree rendering across 5,000 spans.",
      "",
      "DockWatch — Container Health CLI",
      "Python, Linux, Docker",
      "- Developed a concurrent container health monitor and exit-code triage utility.",
      "",
      "SpecGuard — API Contract Linter",
      "Node.js, Git",
      "- Created a lightweight schema validator for pull request workflows.",
      "",
      "EXPERIENCE",
      "No prior work experience — seeking first engineering internship.",
      "",
      "EDUCATION",
      "SRM Institute of Science and Technology",
      "B.Tech Computer Science and Engineering",
      "Specialization: Cloud Computing",
      "2025–2029",
      "",
      "INTERESTS",
      "Cloud Computing, Developer Experience",
    ].join("\n");

    const doc = parseResumeDocument([resumeA]);

    expect(doc.displayName?.summary).toBe("Ananya Iyer");
    expect(doc.counts.skills).toBe(12);
    expect(doc.counts.projects).toBe(4);
    expect(doc.counts.education).toBe(1);
    expect(doc.counts.employers).toBe(0);
    expect(doc.counts.interests).toBe(2);

    const skillNames = doc.facts
      .filter((f) => f.group === "skills")
      .map((f) => f.summary);
    expect(skillNames).toEqual([
      "Python",
      "C++",
      "TypeScript",
      "JavaScript",
      "React",
      "Next.js",
      "Tailwind CSS",
      "Node.js",
      "REST APIs",
      "Docker",
      "Git",
      "Linux",
    ]);

    const firstProject = parseProjectSummary(
      doc.facts.find((f) => f.group === "projects")!.summary,
    );
    expect(firstProject.name).toBe("SIGNAL — Cellular Infrastructure Explorer");
    expect(firstProject.technologies).toBe("Next.js, TypeScript, OpenFreeMap");
    expect(firstProject.description).toContain(
      "Built an interactive cellular infrastructure exploration platform",
    );
    expect(firstProject.link).toBe("https://github.com/example/signal");

    const edu = parseEducationSummary(
      doc.facts.find((f) => f.group === "education")!.summary,
    );
    expect(edu.institution).toBe("SRM Institute of Science and Technology");
    expect(edu.degree).toBe("B.Tech");
    expect(edu.field).toBe(
      "Computer Science and Engineering (Cloud Computing)",
    );
    expect(edu.startYear).toBe("2025");
    expect(edu.endYear).toBe("2029");

    // Conservative preference hints extracted ONLY from explicit summary statement
    expect(doc.suggestedRoles).toEqual(
      expect.arrayContaining(["Frontend Engineer", "Platform Engineer"]),
    );
    expect(doc.suggestedIndustries).toEqual(
      expect.arrayContaining(["Developer Tools", "Cloud Infrastructure"]),
    );
  });

  test("Fixture B: experienced candidate groups multiple employers with dates cleanly without polluting projects", () => {
    const resumeB = [
      "Rohan Deshmukh",
      "Bengaluru | rohan@example.test",
      "",
      "WORK EXPERIENCE",
      "RelayOps — Backend Engineering Intern",
      "May 2025 – Present",
      "- Built idempotent webhook retry queues in TypeScript and PostgreSQL.",
      "",
      "NovaPay | Software Engineer",
      "Jan 2023 – Mar 2025",
      "- Maintained low-latency payment ledger microservices.",
      "",
      "SKILLS & TOOLS",
      "TypeScript | PostgreSQL | Go | Docker",
      "",
      "SELECTED PROJECTS",
      "MetricLens — Telemetry Collector",
      "- Building a streaming OpenTelemetry collector for edge workers.",
      "",
      "ACADEMIC BACKGROUND",
      "B.E. Computer Engineering at NIT Surathkal",
      "2019–2023",
    ].join("\n");

    const doc = parseResumeDocument([resumeB]);
    expect(doc.displayName?.summary).toBe("Rohan Deshmukh");
    expect(doc.counts.employers).toBe(2);
    expect(doc.counts.skills).toBe(4);
    expect(doc.counts.projects).toBe(1);
    expect(doc.counts.education).toBe(1);

    const employers = doc.facts
      .filter((f) => f.group === "employers")
      .map((f) => parseExperienceSummary(f.summary));
    expect(employers[0].organisation).toBe("RelayOps");
    expect(employers[0].role).toBe("Backend Engineering Intern");
    expect(employers[0].current).toBe(true);
    expect(employers[1].organisation).toBe("NovaPay");
    expect(employers[1].role).toBe("Software Engineer");
    expect(employers[1].startDate).toBe("Jan 2023");
    expect(employers[1].endDate).toBe("Mar 2025");

    // Preserves ongoing language on projects
    const proj = doc.facts.find((f) => f.group === "projects")!.summary;
    expect(proj).toContain("Building a streaming OpenTelemetry collector");
  });

  test("Fixture C: uppercase headings, inline category pipes, wrapped multi-line bullets, GitHub URLs, and technical acronyms", () => {
    const resumeC = [
      "MEERA NAIR",
      "PROGRAMMING LANGUAGES",
      "C++ | C# | TS | JS | Go",
      "FRAMEWORKS & LIBRARIES",
      "Next.js, NodeJS, React.js",
      "TOOLS",
      "VS Code, Playwright, PostgreSQL, OpenTelemetry, REST APIs",
      "PERSONAL PROJECTS",
      "PulseTrace — Span Visualizer",
      "- Built an end-to-end tracing dashboard for asynchronous HTTP requests across",
      "distributed edge nodes using TypeScript and React.",
      "GitHub: https://github.com/example/pulsetrace",
      "EDUCATIONAL BACKGROUND",
      "IIT Madras | B.Tech CSE | 2024–2028",
    ].join("\n");

    const doc = parseResumeDocument([resumeC]);
    expect(doc.displayName?.summary).toBe("Meera Nair");

    const skills = doc.facts
      .filter((f) => f.group === "skills")
      .map((f) => f.summary);
    expect(skills).toEqual([
      "C++",
      "C#",
      "TypeScript",
      "JavaScript",
      "Go",
      "Next.js",
      "Node.js",
      "React",
      "VS Code",
      "Playwright",
      "PostgreSQL",
      "OpenTelemetry",
      "REST APIs",
    ]);

    const proj = parseProjectSummary(
      doc.facts.find((f) => f.group === "projects")!.summary,
    );
    expect(proj.name).toBe("PulseTrace — Span Visualizer");
    expect(proj.description).toContain(
      "Built an end-to-end tracing dashboard for asynchronous HTTP requests across distributed edge nodes using TypeScript and React",
    );
    expect(proj.link).toBe("https://github.com/example/pulsetrace");
    expect(doc.counts.education).toBe(1);
  });

  test("Fixture D: rejects negative claims, aspirational objectives, negative interests, and contact/address info", () => {
    const resumeD = [
      "Vikram Sethi | Software Engineer",
      "42 MG Road, Bengaluru 560001",
      "vikram@example.test | +91 99887 76655 | linkedin.com/in/vikram",
      "",
      "OBJECTIVE",
      "Seeking mentorship from MIT alumni while learning Kubernetes.",
      "",
      "EXPERIENCE",
      "No prior work experience",
      "Coursera Deep Learning Certificate",
      "",
      "INTERESTS",
      "Not interested in cryptocurrency",
      "Systems programming",
    ].join("\n");

    const res = suggestResume([resumeD]);
    expect(res.displayName?.summary).toBe("Vikram Sethi");
    expect(res.facts.map((f) => [f.group, f.summary])).toEqual([
      ["interests", "Systems programming"],
    ]);
    // No street addresses, phones, emails, LinkedIn usernames, or false education/employers
    const serialized = JSON.stringify(res);
    expect(serialized).not.toContain("560001");
    expect(serialized).not.toContain("vikram@example.test");
    expect(serialized).not.toContain("99887");
    expect(serialized).not.toContain("MIT");
    expect(serialized).not.toContain("Kubernetes");
  });

  test("Fixture E: handles imperfect formatting, missing sections, and duplicate case variants gracefully", () => {
    const resumeE = [
      "---",
      "KAVYA SHARMA | B.Tech Student",
      "Technical Skills:",
      "python, PYTHON, typescript, git, react",
      "Projects:",
      "Built a campus bus tracker",
    ].join("\n");

    const doc = parseResumeDocument([resumeE]);
    expect(doc.displayName?.summary).toBe("Kavya Sharma");
    expect(doc.counts.skills).toBe(4);
    expect(doc.counts.projects).toBe(1);
    expect(doc.counts.education).toBe(0);
    expect(doc.counts.employers).toBe(0);
  });
});
