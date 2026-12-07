import { expect, test } from "@playwright/test";

const app = "http://127.0.0.1:4400";

test("landing opens labeled sample discovery with a fit label and section links", async ({
  page,
}) => {
  await page.goto(app);
  await expect(page.locator("[data-product-preview] li")).toHaveCount(4);
  await expect(
    page.getByRole("link", { name: "Read the source" }),
  ).toHaveAttribute("href", /groww\.in/);
  await page.getByRole("button", { name: "Try a synthetic sample" }).click();
  await expect(
    page.getByRole("heading", { name: "Founder discovery" }),
  ).toBeVisible();
  await expect(
    page.getByText("(synthetic)", { exact: false }).first(),
  ).toBeVisible();
  const ranked = page.getByRole("region", { name: "Ranked for you" });
  await expect(ranked.getByText("fit", { exact: true }).first()).toBeVisible();
  await page.getByRole("link", { name: "Jump to Explore" }).click();
  await expect(page).toHaveURL(/#explore-heading$/);
  await expect(
    page.getByRole("heading", { name: "Explore", exact: true }),
  ).toBeInViewport();
});

test("keyboard selection updates the preview founder, match and source", async ({
  page,
}) => {
  await page.goto(app, { waitUntil: "networkidle" });
  const shortlist = page.locator(".preview-shortlist");
  const first = shortlist.getByRole("button", { name: /Lalit Keshre/ });
  const second = shortlist.getByRole("button", { name: /Neha Gupta/ });
  const third = shortlist.getByRole("button", { name: /Abhinav Asthana/ });
  const source = page.getByRole("link", { name: "Read the source" });
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await second.focus();
  await page.keyboard.press("Enter");
  await expect(second).toBeFocused();
  await expect(second).toHaveAttribute("aria-pressed", "true");
  await expect(first).toHaveAttribute("aria-pressed", "false");
  const inspector = page.getByRole("article", { name: "Neha Gupta" });
  await expect(inspector.getByText("fit", { exact: true })).toBeVisible();
  await expect(inspector.getByText("40% coverage")).toBeVisible();
  await expect(source).toHaveAttribute("href", "https://keploy.io/about");
  await third.click();
  await expect(
    page
      .getByRole("article", { name: "Abhinav Asthana" })
      .getByText("55% coverage"),
  ).toBeVisible();
  await second.click();
  await page.getByRole("link", { name: "Try the demo" }).click();
  await expect(page).toHaveURL(/#showcase$/);
  await page.getByRole("button", { name: "Preview draft" }).click();
  await expect(page.getByRole("textbox", { name: "Subject" })).toHaveValue(
    /Keploy/,
  );
  const message = page.getByRole("textbox", { name: "Message" });
  await expect(message).toHaveValue(/^Hi Neha,/);
  await message.fill("Edited preview");
  await expect(message).toHaveValue("Edited preview");
  expect(
    await page.evaluate(() => localStorage.getItem("cg-profile")),
  ).toBeNull();
});

test("the palette ignores old preferences, removes obsolete review routes and keeps keyboard navigation visible", async ({
  page,
  request,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.addInitScript(() => localStorage.setItem("cg-theme", "dark"));
  const removed = await request.get(`${app}/review/obsidian/dark/`);
  expect(removed.status()).toBe(404);
  await page.goto(app);
  const canvas = page.locator("html");
  await expect(canvas).toHaveCSS(
    "background-color",
    "lab(96.7443 -0.330746 -1.47088)",
  );

  await page.goto(`${app}/app/discover/?q=Facets`);
  await expect(page.getByRole("searchbox")).toHaveValue("Facets");
  await expect(page.getByRole("radiogroup", { name: "Theme" })).toHaveCount(0);
  await expect(canvas).toHaveCSS(
    "background-color",
    "lab(96.7443 -0.330746 -1.47088)",
  );
  expect(await canvas.getAttribute("data-theme")).toBeNull();

  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await expect(skip).toHaveCSS("outline-width", "2px");
});

test("mobile studio exposes source evidence and keeps edits when cancelling regeneration", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(app);
  await page.getByRole("button", { name: "Try a synthetic sample" }).click();
  await page.goto(`${app}/app/studio/?id=abhinav-asthana`);
  const subject = page.getByRole("textbox", { name: "Subject" });
  await expect(subject).toHaveValue(/Postman/);
  const disclosure = page
    .locator("details")
    .filter({ hasText: "Personalisation evidence" });
  await expect(disclosure).not.toHaveAttribute("open", "");
  await page.getByRole("link", { name: "Review sources" }).click();
  await expect(disclosure).toHaveAttribute("open", "");
  await subject.fill("Synthetic test revision");
  const regenerate = page.getByRole("button", { name: "Regenerate" });
  await regenerate.click();
  const dialog = page.getByRole("dialog", { name: "Replace your edits?" });
  await expect(
    dialog.getByRole("button", { name: "Keep my edits" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(regenerate).toBeFocused();
  await expect(subject).toHaveValue("Synthetic test revision");
});

test("desktop directory fits at least seven ranked founders and aligns its columns", async ({
  page,
}) => {
  await page.goto(app);
  await page.getByRole("button", { name: "Try a synthetic sample" }).click();
  const section = page.getByRole("region", { name: "Ranked for you" });
  const rows = section.locator("ol > li");
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewportSize(viewport);
    await expect(rows.nth(6)).toBeInViewport({ ratio: 1 });
    const first = await rows
      .first()
      .locator("[data-directory-cell]")
      .evaluateAll((cells) =>
        cells.map((c) => Math.round(c.getBoundingClientRect().x)),
      );
    const fourth = await rows
      .nth(3)
      .locator("[data-directory-cell]")
      .evaluateAll((cells) =>
        cells.map((c) => Math.round(c.getBoundingClientRect().x)),
      );
    expect(fourth).toEqual(first);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
    ).toBe(0);
  }
  await rows.first().getByRole("link").focus();
  await expect(rows.first()).toHaveCSS("outline-width", "2px");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/app\/founder\//);
});

test("mobile discovery collapses explore rows behind an accessible control by default", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(app);
  await page.getByRole("button", { name: "Try a synthetic sample" }).click();
  await expect(
    page.getByRole("region", { name: "Ranked for you" }),
  ).toBeVisible();
  const exploreList = page.locator("#explore-list");
  await expect(exploreList).toHaveCount(0);
  const toggle = page.getByRole("button", {
    name: /Explore \d+ additional founders/,
  });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await expect(exploreList).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Hide \d+ additional founders/ }),
  ).toHaveAttribute("aria-expanded", "true");
});
