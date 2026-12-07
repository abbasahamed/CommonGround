import { expect, test } from "@playwright/test";

const app = "http://127.0.0.1:4400";

test.describe("Candidate Profile UX correction & second-year student flow", () => {
  test("supports multi-select roles, duplicate prevention, keyboard nav, structured editors, and clean save state", async ({
    page,
  }) => {
    await page.goto(`${app}/app/profile/`);
    await page.getByRole("textbox", { name: "Display name" }).waitFor();

    // Validation requires display name
    await page
      .getByRole("button", { name: "Save profile", exact: true })
      .click();
    await expect(
      page.getByText(/Enter your display name so your overview/),
    ).toBeVisible();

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
      page.getByRole("textbox", { name: "Display name" }),
    ).toHaveValue("");

    // Switching to sample locks inputs clearly
    await page.getByRole("radio", { name: "Sample: Applied ML" }).click();
    await expect(
      page.getByRole("textbox", { name: "Display name" }),
    ).toBeDisabled();
    await expect(page.getByText("Read-only sample")).toBeVisible();
  });

  test("second-year undergraduate journey saves cleanly, persists on reload, ranks founders, and generates grounded draft", async ({
    page,
  }) => {
    await page.goto(`${app}/app/profile/`);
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
    await expect(
      page.getByRole("button", { name: "Remove Platform Engineer" }),
    ).toBeVisible();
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
});
