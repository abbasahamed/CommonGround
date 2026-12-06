import { expect, test } from "vitest";
import { suggestResume } from "../src/resume/suggest";

test("extracts name and all sections while discarding contact lines", () => {
  const result = suggestResume([
    "Asha Fixture\nEngineering student\nprivate@example.test\nEducation\nB.Tech at IIT Madras\nExperience\nIntern at Ezetap\nSkills: TS, JS, Node.js\nProjects\nBuilt a mock API\nAchievements\nWon a practice challenge\nInterests\nOpen-source tooling",
  ]);
  expect(result.displayName).toEqual({
    summary: "Asha Fixture",
    locator: "Page 1, text line 1",
  });
  expect(result.facts.map(({ group, summary }) => [group, summary])).toEqual([
    ["education", "B.Tech at IIT Madras"],
    ["employers", "Intern at Ezetap"],
    ["skills", "TypeScript"],
    ["skills", "JavaScript"],
    ["skills", "Node.js"],
    ["projects", "Built a mock API"],
    ["projects", "Won a practice challenge"],
    ["interests", "Open-source tooling"],
  ]);
  expect(result.facts[2].sourceLine).toBe("Skills: TS, JS, Node.js");
});

test("maintains page provenance and deduplicates equivalent skills", () => {
  const result = suggestResume([
    "ACADEMIC BACKGROUND\n• BSc Computer Science\nTECH STACK\nNodeJS | JavaScript",
    "JS; React.js\nWORK HISTORY: Analyst at Fictional Lab\nInterests: Testing",
  ]);
  expect(result.displayName).toBeUndefined();
  expect(result.facts).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        summary: "JavaScript",
        locator: "Page 1, text line 4",
      }),
      expect.objectContaining({
        summary: "React",
        locator: "Page 2, text line 1",
      }),
    ]),
  );
  expect(
    result.facts.filter(({ summary }) => summary === "JavaScript"),
  ).toHaveLength(1);
});

test("leaves unsectioned ambiguity and unsupported assertions for manual entry", () => {
  const result = suggestResume([
    "Backend Engineer\n2026\nMarkets and billing\nObjective: IIT Madras\nSummary\nWorked alongside Yahoo tools",
  ]);
  expect(result).toEqual({ displayName: undefined, facts: [] });
});

test("strips URLs and link-wrapper artifacts cleanly while preserving valid project text and sourceLine", () => {
  const result = suggestResume([
    [
      "Projects",
      "Built a Kubernetes collector https://github.com/example/project",
      "[API contract tool](https://example.com) for local testing",
      "Deployed Kubernetes webhook checker (live at https://demo.example.com/hook).",
      "Built URL shortener (available at https://short.example.com).",
      "Created CLI linter (repo: https://github.com/example/linter).",
      "Implemented telemetry demo (demo: https://telemetry.example.com) in Go.",
      "Project: API testing tool — live demo: https://example.com",
      "https://github.com/example",
      "founder@gmail.com",
      "Did not build a Kubernetes collector https://example.com",
    ].join("\n"),
  ]);
  expect(result.facts.map((f) => [f.group, f.summary])).toEqual([
    ["projects", "Built a Kubernetes collector"],
    ["projects", "API contract tool for local testing"],
    ["projects", "Deployed Kubernetes webhook checker."],
    ["projects", "Built URL shortener."],
    ["projects", "Created CLI linter."],
    ["projects", "Implemented telemetry demo in Go."],
    ["projects", "Project: API testing tool"],
    ["projects", "Did not build a Kubernetes collector"],
  ]);
  expect(result.facts[2].sourceLine).toBe(
    "Deployed Kubernetes webhook checker (live at https://demo.example.com/hook).",
  );
});
