import { expect, test } from "@playwright/test";

const app = "http://127.0.0.1:4400";

test.describe("five-page navigation & outreach workflow", () => {
  test("primary navigation has five destinations, bottom identity opens Profile, and active routes highlight correctly", async ({
    page,
  }) => {
    await page.goto(`${app}/app/`);

    const desktopNav = page
      .getByRole("navigation", { name: "Workspace" })
      .first();
    const expectedLabels = [
      "Workspace",
      "Discover",
      "Shortlist",
      "Introductions",
      "Tracker",
    ];
    for (const label of expectedLabels) {
      await expect(
        desktopNav.getByRole("link", { name: label, exact: true }),
      ).toBeVisible();
    }
    await expect(
      desktopNav.getByRole("link", { name: "Profile", exact: true }),
    ).toHaveCount(0);

    // /app/ -> Workspace active
    await expect(
      desktopNav.getByRole("link", { name: "Workspace", exact: true }),
    ).toHaveAttribute("aria-current", "page");

    // /app/founder/ -> Discover active
    await page.goto(`${app}/app/founder/?id=abhinav-asthana`);
    await expect(
      desktopNav.getByRole("link", { name: "Discover", exact: true }),
    ).toHaveAttribute("aria-current", "page");

    // /app/shortlist/ -> Shortlist active
    await desktopNav
      .getByRole("link", { name: "Shortlist", exact: true })
      .click();
    await expect(page).toHaveURL(/\/app\/shortlist\//);
    await expect(
      desktopNav.getByRole("link", { name: "Shortlist", exact: true }),
    ).toHaveAttribute("aria-current", "page");
    await expect(page.getByText("No saved founders yet.")).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Discover founders." }),
    ).toBeVisible();

    // /app/introductions/ and /app/studio/ -> Introductions active
    await desktopNav
      .getByRole("link", { name: "Introductions", exact: true })
      .click();
    await expect(page).toHaveURL(/\/app\/introductions\//);
    await expect(
      desktopNav.getByRole("link", { name: "Introductions", exact: true }),
    ).toHaveAttribute("aria-current", "page");
    await expect(page.getByText("No introductions yet.")).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Write an introduction." }),
    ).toBeVisible();

    await page.goto(`${app}/app/studio/?id=abhinav-asthana`);
    await expect(
      desktopNav.getByRole("link", { name: "Introductions", exact: true }),
    ).toHaveAttribute("aria-current", "page");

    // Bottom candidate identity opens /app/profile/ and highlights identity link (none of the 5 tabs active)
    const identityLink = page
      .locator("a[data-profile-identity-link]:visible")
      .first();
    await identityLink.click();
    await expect(page).toHaveURL(/\/app\/profile\//);
    await expect(identityLink).toHaveAttribute("aria-current", "page");
    for (const label of expectedLabels) {
      await expect(
        desktopNav.getByRole("link", { name: label, exact: true }),
      ).not.toHaveAttribute("aria-current", "page");
    }

    // Mobile bottom dock has 5 items + zero horizontal overflow at 320px
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto(`${app}/app/`);
    const mobileNav = page
      .getByRole("navigation", { name: "Workspace" })
      .last();
    await expect(mobileNav.getByRole("link")).toHaveCount(5);
    const overflow320 = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow320).toBe(0);
  });

  test("shortlist bookmarks sync across Discover, Founder, Shortlist, and Workspace and isolate profiles", async ({
    page,
  }) => {
    // Select Platform engineering sample inside Candidate profile
    await page.goto(`${app}/app/profile/`);
    await page.locator("button[data-profile-switcher]:visible").first().click();
    await page
      .getByRole("menuitemradio", { name: /Platform engineering/i })
      .click();

    // Toggle bookmark directly on Discover row without navigating
    await page.goto(`${app}/app/discover/`);
    const abhinavBookmark = page.locator(
      'button[data-bookmark-founder="abhinav-asthana"]',
    );
    await abhinavBookmark.click();
    await expect(abhinavBookmark).toHaveAttribute("aria-pressed", "true");
    await expect(page).toHaveURL(/\/app\/discover\//);

    // Toggle second bookmark inside Founder profile hero
    await page.goto(`${app}/app/founder/?id=pravanjan-choudhury`);
    const pravanjanBookmark = page.locator(
      'button[data-bookmark-founder="pravanjan-choudhury"]',
    );
    await expect(pravanjanBookmark).toHaveAttribute("aria-pressed", "false");
    await pravanjanBookmark.click();
    await expect(pravanjanBookmark).toHaveAttribute("aria-pressed", "true");

    // Navigate to Shortlist and verify both saved founders + reload persistence
    await page
      .getByRole("navigation", { name: "Workspace" })
      .first()
      .getByRole("link", { name: "Shortlist", exact: true })
      .click();
    await expect(page).toHaveURL(/\/app\/shortlist\//);
    await expect(
      page.getByRole("link", { name: "Abhinav Asthana" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Pravanjan Choudhury" }),
    ).toBeVisible();

    await page.reload();
    await expect(
      page.getByRole("link", { name: "Abhinav Asthana" }),
    ).toBeVisible();

    // Workspace metric reflects shortlist count and links cleanly
    await page.goto(`${app}/app/`);
    await expect(page.getByText("2 saved founders")).toBeVisible();

    // Profile isolation: Applied ML starts empty
    await page.goto(`${app}/app/profile/`);
    await page.locator("button[data-profile-switcher]:visible").first().click();
    await page.getByRole("menuitemradio", { name: /Applied ML/i }).click();
    await page.goto(`${app}/app/shortlist/`);
    await expect(page.getByText("No saved founders yet.")).toBeVisible();

    // Switch back to Platform engineering and remove one bookmark from Shortlist
    await page.goto(`${app}/app/profile/`);
    await page.locator("button[data-profile-switcher]:visible").first().click();
    await page
      .getByRole("menuitemradio", { name: /Platform engineering/i })
      .click();
    await page.goto(`${app}/app/shortlist/`);
    await page
      .locator('button[data-bookmark-founder="abhinav-asthana"]')
      .click();
    await expect(
      page.getByRole("link", { name: "Abhinav Asthana" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: "Pravanjan Choudhury" }),
    ).toBeVisible();
  });

  test("deleting personal profile clears its personal shortlist", async ({
    page,
  }) => {
    await page.goto(`${app}/app/profile/`);
    await page
      .locator("#section-preferences")
      .getByRole("button", { name: "Edit preferences" })
      .click();
    await page
      .getByRole("textbox", { name: /Display name/ })
      .fill("Delete Shortlist Owner");
    await page
      .getByRole("button", { name: "Save profile", exact: true })
      .click();
    await expect(page.getByText(/Saved revision 0/)).toBeVisible();

    await page.goto(`${app}/app/founder/?id=abhinav-asthana`);
    await page
      .locator('button[data-bookmark-founder="abhinav-asthana"]')
      .click();
    await page.goto(`${app}/app/shortlist/`);
    await expect(
      page.getByRole("link", { name: "Abhinav Asthana" }),
    ).toBeVisible();

    await page.goto(`${app}/app/profile/`);
    await page
      .getByRole("button", { name: /Delete personal profile/i })
      .click();
    await page
      .getByRole("dialog", { name: "Delete personal profile?" })
      .getByRole("button", { name: "Delete profile", exact: true })
      .click();
    await expect(
      page.getByText(/Personal profile and related local history deleted/i),
    ).toBeVisible();

    await page.goto(`${app}/app/shortlist/`);
    await expect(page.getByText("No saved founders yet.")).toBeVisible();
  });

  test("introductions tracks saved drafts, approval state, and deep-links without regenerating", async ({
    page,
  }) => {
    await page.goto(`${app}/app/profile/`);
    await page.locator("button[data-profile-switcher]:visible").first().click();
    await page
      .getByRole("menuitemradio", { name: /Platform engineering/i })
      .click();

    await page.goto(`${app}/app/studio/?id=abhinav-asthana`);
    await page
      .getByRole("textbox", { name: "Subject" })
      .fill("API telemetry overlap note");
    await page
      .getByRole("textbox", { name: "Body" })
      .fill("Hi Abhinav, keeping this custom draft body intact.");
    await page.getByRole("button", { name: "Save draft", exact: true }).click();
    await expect(page.getByText("Saved revision 0.")).toBeVisible();

    // Appears in Introductions as Draft and preserves custom subject/body via deep-link
    await page.goto(`${app}/app/introductions/`);
    await expect(page.getByText("API telemetry overlap note")).toBeVisible();
    await expect(page.getByText("Draft", { exact: true }).last()).toBeVisible();

    await page.getByRole("radio", { name: "Draft" }).click();
    await expect(page.getByText("API telemetry overlap note")).toBeVisible();
    await page.getByRole("radio", { name: "Approved" }).click();
    await expect(page.getByText("API telemetry overlap note")).toHaveCount(0);

    await page.getByRole("radio", { name: "All" }).click();
    await page.getByRole("link", { name: /Open draft/i }).click();
    await expect(page).toHaveURL(/\/app\/studio\/\?id=abhinav-asthana#draft=/);
    await expect(page.getByRole("textbox", { name: "Subject" })).toHaveValue(
      "API telemetry overlap note",
    );
    await expect(page.getByRole("textbox", { name: "Body" })).toHaveValue(
      "Hi Abhinav, keeping this custom draft body intact.",
    );

    // Check review + handoff to mark current revision as approved
    await page.getByRole("checkbox", { name: /reviewed the exact/ }).check();
    await page
      .getByRole("textbox", { name: /Email address you own/i })
      .fill("candidate-self@example.com");
    await page.getByRole("checkbox", { name: /own this mailbox/i }).check();
    await page
      .getByRole("button", { name: /Open self-test in mail app/i })
      .click();
    await expect(
      page.getByRole("button", { name: /I received this test in my inbox/i }),
    ).toBeVisible();

    await page.goto(`${app}/app/introductions/`);
    await page.getByRole("radio", { name: "Approved" }).click();
    await expect(page.getByText("API telemetry overlap note")).toBeVisible();
    await expect(
      page.getByText("Reviewed & approved · Handoff opened"),
    ).toBeVisible();
  });
});
