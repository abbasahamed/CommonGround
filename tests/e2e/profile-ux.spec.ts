import { expect, test } from "@playwright/test";
import { syntheticResumePdf } from "../fixtures/pdf";

const app = "http://127.0.0.1:4400";
const pdfFile = (lines: string[]) => ({
  name: "synthetic-student-resume.pdf",
  mimeType: "application/pdf",
  buffer: Buffer.from(syntheticResumePdf(lines)),
});

test.describe("Candidate Profile UX correction & second-year student flow", () => {
  test("supports multi-select roles, duplicate prevention, keyboard nav, structured editors, and clean save state", async ({
    page,
  }) => {
    await page.goto(`${app}/app/profile/`);
    await expect(
      page.getByRole("heading", { name: "Create your profile" }),
    ).toBeVisible();

    // Validation requires display name and auto-opens Preferences editor
    await page
      .getByRole("button", { name: "Save profile", exact: true })
      .click();
    await expect(
      page.getByText(/Enter your display name so your overview/),
    ).toBeVisible();
    await page.getByRole("textbox", { name: "Display name" }).waitFor();

    await page
      .getByRole("textbox", { name: "Display name" })
      .fill("Rohan Deshmukh");
    await expect(page.getByText("Unsaved changes")).toBeVisible();

    // Multi-select roles: selecting second option does not overwrite first
    const rolesBox = page.getByRole("combobox", { name: "Desired roles" });
    await rolesBox.click();
    await page.getByRole("option", { name: /Frontend Engineer/i }).click();
    await rolesBox.fill("Platform");
    await page.getByRole("option", { name: /Platform Engineer/i }).click();

    await expect(
      page.getByRole("button", { name: "Remove Frontend Engineer" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Remove Platform Engineer" }),
    ).toBeVisible();

    // Duplicate prevention + keyboard navigation + Backspace
    await rolesBox.fill("frontend engineer");
    await rolesBox.press("Enter");
    await expect(
      page.getByRole("button", { name: "Remove Frontend Engineer" }),
    ).toHaveCount(1);

    await rolesBox.fill("Security Engineer");
    await rolesBox.press("Enter");
    await expect(
      page.getByRole("button", { name: "Remove Security Engineer" }),
    ).toBeVisible();
    await rolesBox.press("Backspace");
    await expect(
      page.getByRole("button", { name: "Remove Security Engineer" }),
    ).toHaveCount(0);

    // Skills chip normalization + duplicate prevention
    await page.getByRole("button", { name: "Add skill" }).click();
    const skillsBox = page.getByRole("combobox", { name: "Confirmed skills" });
    await skillsBox.fill("typescript");
    await skillsBox.press("Enter");
    await skillsBox.fill("c++");
    await skillsBox.press("Enter");
    await skillsBox.fill("TypeScript");
    await skillsBox.press("Enter");

    await expect(
      page.getByRole("button", { name: "Remove TypeScript" }),
    ).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Remove C++" })).toHaveCount(
      1,
    );

    // Structured Experience editor + Currently working here toggle
    await page.getByRole("button", { name: "Add experience" }).click();
    await page.getByLabel("Organisation").fill("RelayOps");
    await page.getByLabel("Role / title").fill("Backend Intern");
    await page.getByLabel("Start date").fill("May 2025");
    await page.getByLabel("End date").fill("Jul 2025");
    await page.getByLabel("Currently working here").check();
    await expect(page.getByLabel("End date")).toBeDisabled();
    await expect(page.getByLabel("End date")).toHaveValue("Present");
    await page.getByRole("button", { name: "Save experience" }).click();
    await expect(
      page.getByRole("heading", { name: "Backend Intern at RelayOps" }),
    ).toBeVisible();

    // Discard edits restores last saved state cleanly
    await page.getByRole("button", { name: "Discard edits" }).click();
    await expect(page.getByText("All changes saved")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Create your profile" }),
    ).toBeVisible();

    // Switching to sample locks inputs clearly
    await page.locator("button[data-profile-switcher]:visible").first().click();
    await page.getByRole("menuitemradio", { name: /Applied ML/i }).click();
    await expect(
      page.getByText("Read-only sample", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Edit preferences" }),
    ).toHaveCount(0);
  });

  test("second-year undergraduate journey saves cleanly, persists on reload, ranks founders, and generates grounded draft", async ({
    page,
  }) => {
    await page.goto(`${app}/app/profile/`);
    await page
      .locator("#section-preferences")
      .getByRole("button", { name: "Edit preferences" })
      .click();
    await page.getByRole("textbox", { name: "Display name" }).waitFor();

    await page
      .getByRole("textbox", { name: "Display name" })
      .fill("Ananya Iyer");

    const rolesBox = page.getByRole("combobox", { name: "Desired roles" });
    await rolesBox.fill("Frontend Engineer");
    await rolesBox.press("Enter");
    await rolesBox.fill("Platform Engineer");
    await rolesBox.press("Enter");

    const industriesBox = page.getByRole("combobox", { name: "Industries" });
    await industriesBox.fill("Cloud Infrastructure");
    await industriesBox.press("Enter");
    await industriesBox.fill("Developer Tools");
    await industriesBox.press("Enter");

    const citiesBox = page.getByRole("combobox", { name: "Preferred cities" });
    await citiesBox.fill("Chennai");
    await citiesBox.press("Enter");
    await citiesBox.fill("Bengaluru");
    await citiesBox.press("Enter");

    await page
      .getByRole("combobox", { name: "Introduction goal" })
      .selectOption("internship");
    await page.getByRole("checkbox", { name: /Prefer remote work/ }).check();

    await page.getByRole("button", { name: "Add skill" }).click();
    const skillsBox = page.getByRole("combobox", { name: "Confirmed skills" });
    for (const skill of ["python", "c++", "typescript", "react", "git"]) {
      await skillsBox.fill(skill);
      await skillsBox.press("Enter");
    }
    await expect(
      page.getByRole("button", { name: "Remove Git" }),
    ).toBeVisible();

    // Add 2 projects via structured editor
    await page.getByRole("button", { name: "Add project" }).click();
    await page.getByLabel("Project name").fill("TracePulse");
    await page.getByLabel("Technologies used").fill("TypeScript, React, Git");
    await page
      .getByLabel("What you built (description)")
      .fill(
        "Built a browser latency inspector and alert triage dashboard in React and TypeScript",
      );
    await page
      .getByLabel("Your role / contribution")
      .fill("Designed trace tree components and keyboard navigation");
    await page
      .getByLabel("Outcome (optional)")
      .fill("Handles 5,000 trace spans under 16ms");
    await page
      .getByLabel("GitHub or project link (optional)")
      .fill("https://github.com/ananya/tracepulse");
    await page.getByRole("button", { name: "Save project" }).click();

    await page.getByRole("button", { name: "Add project" }).click();
    await page.getByLabel("Project name").fill("DockWatch");
    await page.getByLabel("Technologies used").fill("Python, Git");
    await page
      .getByLabel("What you built (description)")
      .fill(
        "Developed a CLI container health monitor and exit-code triage utility",
      );
    await page
      .getByLabel("Your role / contribution")
      .fill("Implemented concurrent health checks");
    await page.getByRole("button", { name: "Save project" }).click();

    // Neutral student experience state stays untouched and helpful
    await expect(
      page.getByText("No work experience listed", { exact: true }),
    ).toBeVisible();

    // Add education via structured editor
    await page.getByRole("button", { name: "Add education" }).click();
    await page.getByLabel("Institution").fill("IIT Madras");
    await page.getByLabel("Degree").fill("B.Tech");
    await page.getByLabel("Field of study").fill("Computer Science");
    await page.getByLabel("Start year").fill("2025");
    await page.getByLabel("Graduation / expected year").fill("2029");
    await page.getByRole("button", { name: "Save education" }).click();

    // Add interests
    await page.getByRole("button", { name: "Add interest" }).click();
    const interestsBox = page.getByRole("combobox", {
      name: "Confirmed interests",
    });
    await interestsBox.fill("Cloud Computing");
    await interestsBox.press("Enter");
    await interestsBox.fill("Developer Experience");
    await interestsBox.press("Enter");

    // Save & verify persistence on reload
    await page
      .getByRole("button", { name: "Save profile", exact: true })
      .click();
    await expect(page.getByText(/Saved revision 0/)).toBeVisible();
    await expect(page.getByText("All changes saved")).toBeVisible();

    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Ananya Iyer" }),
    ).toBeVisible();
    await expect(page.getByText("Platform Engineer").first()).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "TracePulse" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "IIT Madras" }),
    ).toBeVisible();

    // Navigate to Discovery -> Top founder -> Grounded Email Studio draft
    await page.getByRole("link", { name: "Open discovery" }).click();
    await expect(
      page.getByRole("heading", { name: "Founder discovery" }),
    ).toBeVisible();
    const rankedSection = page.getByRole("region", { name: "Ranked for you" });
    await expect(rankedSection).toBeVisible();
    await rankedSection.getByRole("link").first().click();

    await expect(
      page.getByRole("link", { name: /draft/i }).first(),
    ).toBeVisible();
    await page.getByRole("link", { name: /draft/i }).first().click();
    const body = page.getByRole("textbox", { name: "Body" });
    await expect(body).toHaveValue(/.{80,}/);
    const bodyValue = await body.inputValue();
    expect(bodyValue).not.toContain("2025–2029");
    expect(bodyValue).not.toContain("Link:");
    expect(bodyValue).not.toContain("Outcome:");
  });

  for (const vp of [
    { name: "desktop-1440", width: 1440, height: 900 },
    { name: "desktop-1280", width: 1280, height: 800 },
    { name: "mobile-390", width: 390, height: 844 },
    { name: "mobile-320", width: 320, height: 700 },
  ]) {
    test(`responsive layout has zero horizontal overflow and no floating save bar overlap at ${vp.name}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(`${app}/app/profile/`);
      await page
        .locator("#section-preferences")
        .getByRole("button", { name: "Edit preferences" })
        .click();
      await page.getByRole("textbox", { name: "Display name" }).waitFor();

      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);

      // Verify Save profile button does not intercept Preferences input at mid-scroll
      await page.locator("#desired-roles").scrollIntoViewIfNeeded();
      const roleBox = (await page.locator("#desired-roles").boundingBox())!;
      const saveBtn = (await page
        .getByRole("button", { name: "Save profile", exact: true })
        .boundingBox())!;
      const overlaps =
        saveBtn.y < roleBox.y + roleBox.height &&
        saveBtn.y + saveBtn.height > roleBox.y;
      expect(overlaps).toBe(false);
    });
  }

  test("autofills multi-section resume directly, stays local-only, protects existing saved facts, and grounds discovery/drafts", async ({
    page,
  }) => {
    const requests: { url: string; method: string; body: string | null }[] = [];
    page.on("request", (req) => {
      requests.push({
        url: req.url(),
        method: req.method(),
        body: req.postData(),
      });
    });

    await page.goto(`${app}/app/profile/`);
    await expect(
      page.getByRole("heading", { name: "Create your profile" }),
    ).toBeVisible();

    const marker = "SyntheticSignalResumeToken";
    await page
      .locator("input[type=file]")
      .setInputFiles(
        pdfFile([
          "Ananya Iyer",
          "Chennai, India | ananya@example.test | +91 98765 43210",
          "PROFESSIONAL SUMMARY",
          "Undergraduate CS student targeting Frontend Engineering",
          `internships in Developer Tools. (${marker})`,
          "TECHNICAL SKILLS",
          "Languages: Python, C++, TypeScript, JavaScript",
          "Frontend: React, Next.js, Tailwind CSS",
          "Backend: Node.js, REST APIs",
          "Cloud & DevOps: Docker, Git, Linux",
          "PERSONAL PROJECTS",
          "SIGNAL - Cellular Infrastructure Explorer",
          "Next.js, TypeScript, OpenFreeMap",
          "- Built an interactive cellular infrastructure exploration platform.",
          "- Implemented network comparison and diagnostic workflows.",
          "GitHub: https://github.com/example/signal",
          "EXPERIENCE",
          "No prior work experience",
          "EDUCATION",
          "SRM Institute of Science and Technology",
          "B.Tech Computer Science and Engineering",
          "Specialization: Cloud Computing",
          "2025-2029",
          "INTERESTS",
          "Cloud Computing, Blockchain buzzwords",
        ]),
      );

    // 1. Direct autofill of name, summary counts, pending skills/projects/education, neutral empty experience
    await expect(
      page.getByRole("heading", { name: "Ananya Iyer" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Resume imported" }),
    ).toBeVisible();
    await expect(page.getByText("12 skills detected")).toBeVisible();
    await expect(page.getByText("1 project detected")).toBeVisible();
    await expect(page.getByText("1 education entry detected")).toBeVisible();
    await expect(
      page.getByText("No employment entries detected"),
    ).toBeVisible();

    // Collapsed raw extracted text disclosure by default
    await expect(
      page.getByRole("textbox", { name: /Extracted text/ }),
    ).toBeHidden();

    // Confirm zero auto-confirmation (still 0 confirmed)
    await expect(page.getByText("0 confirmed", { exact: true })).toBeVisible();

    // 2. Edit a pending skill, dismiss an unwanted suggestion, edit a project, add manual skill & target preferences
    await page.getByRole("button", { name: "Edit Docker" }).click();
    await page
      .getByRole("textbox", { name: "Edit Docker" })
      .fill("Docker Compose");
    await page.getByRole("button", { name: "Save Docker" }).click();
    await page.getByRole("button", { name: "Confirm Docker Compose" }).click();
    await expect(page.getByText("Docker Compose").first()).toBeVisible();

    await page
      .getByRole("button", { name: "Dismiss Blockchain buzzwords" })
      .click();
    await expect(
      page.getByRole("button", { name: "Confirm Blockchain buzzwords" }),
    ).toHaveCount(0);

    await page
      .getByRole("button", {
        name: "Edit SIGNAL - Cellular Infrastructure Explorer",
      })
      .click();
    await page
      .getByLabel("Outcome (optional)")
      .fill("Verified offline tile rendering across test corridors");
    await page.getByRole("button", { name: "Save project" }).click();

    await page.getByRole("button", { name: "Edit skills" }).click();
    const skillsBox = page.getByRole("combobox", { name: "Confirmed skills" });
    await skillsBox.fill("Playwright");
    await skillsBox.press("Enter");

    // Apply optional suggested role/industry hints from resume summary
    await page.getByRole("button", { name: "Role: Frontend Engineer" }).click();
    await page.getByRole("button", { name: "Sector: Developer Tools" }).click();

    // Confirm all reviewed remaining imported facts via explicit checkbox + single action
    await page
      .getByRole("checkbox", { name: "I reviewed all imported facts" })
      .check();
    await page
      .getByRole("button", { name: "Confirm all reviewed facts" })
      .click();

    // 3. Save profile & verify persistence on reload
    await page
      .getByRole("button", { name: "Save profile", exact: true })
      .click();
    await expect(page.getByText(/Saved revision 0/)).toBeVisible();

    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Ananya Iyer" }),
    ).toBeVisible();
    await expect(page.getByText("C++").first()).toBeVisible();
    await expect(page.getByText("Playwright").first()).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "SIGNAL - Cellular Infrastructure Explorer",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "SRM Institute of Science and Technology",
      }),
    ).toBeVisible();

    // 4. Existing profile protection: uploading second resume asks before overwriting name & discard preserves confirmed data
    await page
      .locator("input[type=file]")
      .setInputFiles(pdfFile(["Ravi Kumar", "SKILLS", "GraphQL"]));
    await expect(
      page.getByRole("heading", { name: "Ananya Iyer" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Use Ravi Kumar" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Confirm GraphQL" }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Discard imported suggestions" })
      .click();
    await expect(
      page.getByRole("button", { name: "Confirm GraphQL" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "Ananya Iyer" }),
    ).toBeVisible();
    await expect(page.getByText("Playwright").first()).toBeVisible();

    // 5. Discovery + Founder + Draft grounding check
    await page.getByRole("link", { name: "Open discovery" }).click();
    const rankedSection = page.getByRole("region", { name: "Ranked for you" });
    await expect(rankedSection).toBeVisible();
    await rankedSection.getByRole("link").first().click();
    await page.getByRole("link", { name: /draft/i }).first().click();
    const draftBody = await page
      .getByRole("textbox", { name: "Body" })
      .inputValue();
    expect(draftBody.length).toBeGreaterThan(80);
    expect(draftBody).not.toContain("2025-2029");
    expect(draftBody).not.toContain("2025–2029");
    expect(draftBody).not.toContain("https://github.com/example/signal");
    expect(draftBody).not.toContain("Outcome:");

    // 6. Verify strictly zero external requests or candidate marker transmission
    expect(
      requests.filter(
        (r) =>
          !["GET", "HEAD"].includes(r.method) ||
          new URL(r.url).origin !== app ||
          r.url.includes(marker) ||
          r.body?.includes(marker),
      ),
    ).toEqual([]);
  });

  test("RELEVANT PROJECTS terminates Skills cleanly in real PDF upload without URL, heading, or prose leakage", async ({
    page,
  }) => {
    await page.goto(`${app}/app/profile/`);
    await expect(
      page.getByRole("heading", { name: "Create your profile" }),
    ).toBeVisible();

    await page
      .locator("input[type=file]")
      .setInputFiles(
        pdfFile([
          "Aarav Mehta",
          "Chennai | aarav@example.test",
          "TECHNICAL SKILLS",
          "Languages: Python, C++, TypeScript, JavaScript, Kotlin, SQL",
          "Web Development: React.js, Next.js, HTML, CSS, Tailwind CSS",
          "Mobile Development: Android, Jetpack Compose, Material 3, Room",
          "Backend and Data: Node.js, Express.js, REST APIs, PostgreSQL",
          "Backend and Data: Supabase (Auth, Row-Level Security)",
          "Testing and Quality: Playwright (browser verification scripts), ESLint",
          "Tools and Deployment: Git, GitHub, GitHub Actions, Vercel, VS Code",
          "RELEVANT PROJECTS",
          "Campus Dashboard - React 19, TypeScript",
          "GitHub: github.com/example/campus-dashboard",
          "Live Demo: example.vercel.app",
          "Built a dashboard covering marks, timetable, fees and events",
          "with reusable React components.",
          "Tested all 256 attendance combinations and enforced ESLint,",
          "type-checking and build before release.",
          "EDUCATION",
          "SRM Institute of Science and Technology",
          "B.Tech Computer Science and Engineering",
          "2025-2029",
        ]),
      );

    await expect(
      page.getByRole("heading", { name: "Aarav Mehta" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Resume imported" }),
    ).toBeVisible();
    await expect(page.getByText("1 project detected")).toBeVisible();
    await expect(page.getByText("1 education entry detected")).toBeVisible();
    await expect(page.getByText("0 confirmed", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: /^Show all 29/ }).click();

    // Normalized & parenthesis-aware skills are pending review
    for (const skill of [
      "React",
      "Supabase",
      "Supabase Auth",
      "Row-Level Security",
      "Playwright",
      "GitHub Actions",
      "Jetpack Compose",
      "VS Code",
    ]) {
      await expect(
        page.getByRole("button", { name: `Confirm ${skill}`, exact: true }),
      ).toBeVisible();
    }

    // Zero contamination from headings, URLs, or project prose inside Skills
    const skillsSection = page.locator("#section-skills");
    for (const noise of [
      "RELEVANT PROJECTS",
      "github.com",
      "vercel.app",
      "marks",
      "timetable",
      "fees",
      "256",
      "release",
      "browser verification scripts",
    ]) {
      await expect(skillsSection).not.toContainText(noise);
    }

    // Project card populated with normalized stack & preserved URL
    await expect(
      page
        .getByRole("heading", {
          name: "Campus Dashboard - React 19, TypeScript",
        })
        .or(page.getByRole("heading", { name: "Campus Dashboard" })),
    ).toBeVisible();
    await expect(page.locator("#section-projects")).toContainText(
      "marks, timetable, fees and events",
    );
  });

  test("sidebar and mobile identity links open Candidate Profile while in-page switcher supports Escape, protects unsaved edits, and isolates samples", async ({
    page,
  }) => {
    await page.goto(`${app}/app/`);

    // 1. Primary nav has exactly five destinations (no Profile tab) and bottom identity opens /app/profile/
    const navLinks = page
      .getByRole("navigation", { name: "Workspace" })
      .first()
      .getByRole("link");
    await expect(navLinks).toHaveCount(5);

    await page.locator("a[data-profile-identity-link]:visible").first().click();
    await expect(page).toHaveURL(/\/app\/profile\//);

    // 2. Profile switcher lives inside Candidate profile and opens dropdown cleanly
    const switcher = page
      .locator("button[data-profile-switcher]:visible")
      .first();
    await switcher.click();
    await expect(
      page.getByRole("menu", { name: "Active profile" }),
    ).toBeVisible();

    // 3. Escape closes menu and restores focus to trigger
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("menu", { name: "Active profile" }),
    ).toHaveCount(0);
    await expect(switcher).toBeFocused();

    // 4. Switching to Platform engineering sample updates active identity & ranks Discover
    await switcher.click();
    await page
      .getByRole("menuitemradio", { name: /Platform engineering/i })
      .click();
    await expect(
      page.getByRole("heading", { name: /Aarav Kulkarni/i }),
    ).toBeVisible();
    await page.goto(`${app}/app/discover/`);
    await expect(
      page.getByRole("region", { name: "Ranked for you" }),
    ).toBeVisible();

    // 5. Unsaved edits prompt explicit confirmation before switching profiles
    await page.goto(`${app}/app/profile/`);
    await page
      .getByRole("button", { name: "Switch to Personal profile" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Create your profile" }),
    ).toBeVisible();
    await page
      .locator("#section-preferences")
      .getByRole("button", { name: "Edit preferences" })
      .click();
    await page
      .getByRole("textbox", { name: "Display name" })
      .fill("Dirty Name");
    await switcher.click();
    await page.getByRole("menuitemradio", { name: /Applied ML/i }).click();
    await expect(
      page.getByRole("dialog", { name: "Discard unsaved edits?" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Keep editing" }).click();
    await expect(
      page.getByRole("textbox", { name: "Display name" }),
    ).toHaveValue("Dirty Name");

    // 6. Mobile header identity link navigates to profile & switcher works on mobile
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${app}/app/`);
    await page.locator("a[data-profile-identity-link]:visible").first().click();
    await expect(page).toHaveURL(/\/app\/profile\//);
    const mobileSwitcher = page
      .locator("button[data-profile-switcher]:visible")
      .first();
    await mobileSwitcher.click();
    await page.getByRole("menuitemradio", { name: /Applied ML/i }).click();
    await expect(
      page.getByRole("heading", { name: /Applied ML/i }),
    ).toBeVisible();
  });
});
