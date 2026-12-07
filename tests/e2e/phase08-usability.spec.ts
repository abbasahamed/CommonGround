import { expect, test } from "@playwright/test";

const app = "http://127.0.0.1:4400";

test("workspace adapts across no-profile, incomplete-profile, and ranked active states", async ({
  page,
}) => {
  await page.goto(`${app}/app/`);
  await expect(
    page.getByRole("heading", { name: "Start with your profile" }),
  ).toBeVisible();
  await expect(
    page.getByText("No profile selected", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("No saved drafts yet.", { exact: false }),
  ).toBeVisible();

  // Create an incomplete personal profile (display name + unconfirmed CV/manual fact, 0 ranked matches)
  await page.goto(`${app}/app/profile/`);
  await page
    .locator("#section-preferences")
    .getByRole("button", { name: "Edit preferences" })
    .click();
  await page
    .getByRole("textbox", { name: /Display name/ })
    .fill("Incomplete Tester");
  await page.getByRole("button", { name: "Save profile", exact: true }).click();
  await expect(page.getByText(/Saved revision 0/)).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Open discovery" }),
  ).toBeVisible();

  await page.goto(`${app}/app/`);
  await expect(
    page.getByRole("heading", { name: "Add confirmed profile details" }),
  ).toBeVisible();
  await expect(page.getByText("0 of 75 ranked")).toBeVisible();
  await expect(
    page.getByText("No ranked matches yet", { exact: true }),
  ).toBeVisible();

  // Select synthetic sample -> Workspace shows real ranked recommendations
  await page.goto(`${app}/app/profile/`);
  await page.locator("button[data-profile-switcher]:visible").first().click();
  await page
    .getByRole("menuitemradio", { name: /Platform engineering/i })
    .click();
  await page.goto(`${app}/app/`);
  const rec = page.getByRole("region", { name: "Recommended founders" });
  await expect(
    rec.getByRole("link", { name: "Abhinav Asthana" }),
  ).toBeVisible();
  await expect(page.getByText(/of 75 ranked/)).toBeVisible();
});

test("workspace and tracker show multiple real saved drafts, filters, outcomes, and reload persistence", async ({
  page,
}) => {
  await page.goto(`${app}/app/profile/`);
  await page.locator("button[data-profile-switcher]:visible").first().click();
  await page
    .getByRole("menuitemradio", { name: /Platform engineering/i })
    .click();

  // Save two drafts for two different founders
  await page.goto(`${app}/app/studio/?id=pravanjan-choudhury`);
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.getByText("Saved revision 0.")).toBeVisible();

  await page.goto(`${app}/app/studio/?id=abhinav-asthana`);
  await page
    .getByRole("textbox", { name: "Subject" })
    .fill("Postman API tooling note");
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.getByText("Saved revision 0.")).toBeVisible();

  // Workspace shows 2 saved drafts and resume links
  await page.goto(`${app}/app/`);
  await expect(page.getByText("2 saved drafts")).toBeVisible();
  const draftsSection = page.getByRole("region", { name: "Saved drafts" });
  await expect(
    draftsSection.getByText("Postman API tooling note"),
  ).toBeVisible();
  await expect(
    draftsSection.getByRole("link", { name: /Resume draft/ }).first(),
  ).toBeVisible();

  // Tracker shows both founders, separate self-test vs outcome state, search & filters, and persists after reload
  await page.goto(`${app}/app/tracker/`);
  const byFounder = page.getByRole("region", { name: "By founder" });
  await expect(
    byFounder.getByRole("link", { name: "Pravanjan Choudhury" }),
  ).toBeVisible();
  await expect(
    byFounder.getByRole("link", { name: "Abhinav Asthana" }),
  ).toBeVisible();
  await expect(
    byFounder.getByText("Self-test: Not self-tested").first(),
  ).toBeVisible();

  await page
    .getByRole("combobox", { name: "Record outcome for Abhinav Asthana" })
    .selectOption("replied");
  await expect(byFounder.getByText("replied", { exact: true })).toBeVisible();

  await page.getByRole("radio", { name: "Outcomes" }).click();
  await expect(
    byFounder.getByRole("link", { name: "Abhinav Asthana" }),
  ).toBeVisible();
  await expect(
    byFounder.getByRole("link", { name: "Pravanjan Choudhury" }),
  ).toHaveCount(0);

  await page.reload();
  await expect(byFounder.getByText("replied", { exact: true })).toBeVisible();
  await page.getByRole("radio", { name: "All" }).click();
  await page
    .getByRole("searchbox", { name: "Filter by founder, company or subject" })
    .fill("Postman");
  await expect(
    byFounder.getByRole("link", { name: "Abhinav Asthana" }),
  ).toBeVisible();
  await expect(
    byFounder.getByRole("link", { name: "Pravanjan Choudhury" }),
  ).toHaveCount(0);

  await byFounder.getByRole("link", { name: /Open draft/ }).click();
  await expect(page.getByRole("textbox", { name: "Subject" })).toHaveValue(
    "Postman API tooling note",
  );
});

test("studio preserves filter context back to founder and discovery, and enforces approval safeguards", async ({
  page,
}) => {
  await page.goto(`${app}/app/profile/`);
  await page.locator("button[data-profile-switcher]:visible").first().click();
  await page
    .getByRole("menuitemradio", { name: /Platform engineering/i })
    .click();

  await page.goto(
    `${app}/app/discover/?industry=Cloud%20infrastructure&q=Facets`,
  );
  await page.getByRole("link", { name: "Pravanjan Choudhury" }).click();
  await page.getByRole("link", { name: "Draft introduction" }).click();
  await expect(
    page.getByText(/Writing as .*Platform engineering.* \(synthetic\)/),
  ).toBeVisible();

  // Save and review, then edit -> invalidates approval
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.getByText("Saved revision 0.")).toBeVisible();
  await page.getByRole("checkbox", { name: /reviewed the exact/ }).check();
  await page.getByRole("textbox", { name: "Subject" }).fill("Edited subject");
  await expect(
    page.getByRole("checkbox", { name: /reviewed the exact/ }),
  ).not.toBeVisible();

  // Back to Founder -> Discovery keeps filters
  await page.getByRole("link", { name: "Pravanjan Choudhury" }).click();
  await expect(page).toHaveURL(/\/app\/founder\/\?id=pravanjan-choudhury/);
  await page.getByRole("link", { name: "Discovery" }).click();
  await expect(page).toHaveURL(/q=Facets/);
  await expect(page.getByRole("searchbox")).toHaveValue("Facets");
});

test("all nine routes render with zero horizontal overflow across desktop and mobile viewports", async ({
  page,
}) => {
  const routes = [
    "/",
    "/app/",
    "/app/discover/",
    "/app/shortlist/",
    "/app/introductions/",
    "/app/founder/?id=awais-ahmed",
    "/app/studio/?id=awais-ahmed",
    "/app/profile/",
    "/app/tracker/",
  ];
  const viewports = [
    { width: 1440, height: 900 },
    { width: 1280, height: 800 },
    { width: 390, height: 844 },
    { width: 320, height: 700 },
  ];

  await page.goto(`${app}/app/profile/`);
  await page.locator("button[data-profile-switcher]:visible").first().click();
  await page.getByRole("menuitemradio", { name: /Applied ML/i }).click();

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    for (const route of routes) {
      await page.goto(`${app}${route}`);
      await expect(page.locator("h1").first()).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `${route} at ${viewport.width}x${viewport.height}`).toBe(
        0,
      );
    }
  }

  // Verify mobile bottom navigation links work
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${app}/app/`);
  const mobileNav = page.getByRole("navigation", { name: "Workspace" }).last();
  await expect(mobileNav).toBeVisible();
  await mobileNav.getByRole("link", { name: "Tracker" }).click();
  await expect(page).toHaveURL(/\/app\/tracker\//);
});
