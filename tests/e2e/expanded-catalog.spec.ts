import { expect, test } from "@playwright/test";

import { catalog } from "../../src/catalog/catalog";

test("expanded discovery reaches a sourced founder, saved draft and tracker", async ({
  page,
}) => {
  await page.goto("http://127.0.0.1:4400/app/discover/");
  const explore = page.getByRole("region", { name: "Explore" });
  await expect(explore.getByRole("heading", { level: 3 })).toHaveCount(
    catalog.founders.length,
  );
  await page
    .getByRole("button", { name: /Sample: .*Platform engineering/ })
    .click();
  const ranked = page.getByRole("region", { name: "Ranked for you" });
  await expect(
    ranked.getByRole("link", { name: "Lalit Keshre" }),
  ).toBeVisible();
  await expect(
    ranked.getByRole("link", { name: "Pravanjan Choudhury" }),
  ).toBeVisible();
  await expect(
    explore.getByRole("link", { name: "Srinath Ravichandran" }),
  ).toBeVisible();

  const search = page.getByRole("searchbox");
  await search.fill("Facets");
  await expect(ranked.getByRole("heading", { level: 3 })).toHaveCount(1);
  const industry = page.getByRole("combobox", { name: "Industry" });
  const location = page.getByRole("combobox", { name: "Startup location" });
  await industry.selectOption("Fintech");
  await expect(page.getByText("No founders match these filters")).toBeVisible();
  await page
    .getByRole("button", { name: "Clear filters", exact: true })
    .click();
  await expect(search).toBeEmpty();
  await expect(industry).toHaveValue("");
  await expect(
    explore.getByRole("link", { name: "Srinath Ravichandran" }),
  ).toBeVisible();

  await industry.selectOption("Cloud infrastructure");
  await location.selectOption("Bengaluru");
  await search.fill("Facets");
  await expect(ranked.getByRole("heading", { level: 3 })).toHaveCount(1);
  await ranked.getByRole("link", { name: "Pravanjan Choudhury" }).click();
  await expect(
    page.getByRole("heading", { name: "Pravanjan Choudhury" }),
  ).toBeVisible();
  await expect(
    page.getByText("India connection", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Product overview or company description" }),
  ).toHaveAttribute("href", /facets\.cloud\/blog\//);
  await expect(
    page.getByRole("link", {
      name: "Company location, registration or founding history",
    }),
  ).toBeVisible();
  await page.getByText("Match evidence", { exact: true }).first().click();
  await expect(
    page.getByText(/matches your preferred industry/).first(),
  ).toBeVisible();
  await page.getByRole("link", { name: "Draft introduction" }).click();
  await expect(page.getByRole("textbox", { name: "Subject" })).toHaveValue(
    /Facets\.cloud/,
  );
  await expect(page.getByRole("textbox", { name: "Body" })).toHaveValue(
    /cloud deployment platform/,
  );
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.getByText("Saved revision 0.")).toBeVisible();

  await page
    .getByRole("link", { name: "Tracker", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("link", { name: "Pravanjan Choudhury" }),
  ).toBeVisible();
  await expect(page.getByText("No contact recorded")).toBeVisible();

  await page.goto("http://127.0.0.1:4400/app/founder/?id=awais-ahmed");
  await expect(
    page.getByRole("heading", { name: "Awais Ahmed" }),
  ).toBeVisible();
  await expect(page.getByText("Growth stage", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "September 2026 Series C announcement" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Founder public profiles" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Company alternatives" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Open Pixxel contact page/ }),
  ).toHaveAttribute("href", "https://www.pixxel.space/contact");

  await page.goto("http://127.0.0.1:4400/app/founder/?id=nishant-modak");
  await expect(
    page.getByRole("heading", { name: "Nishant Modak" }),
  ).toBeVisible();
  await expect(
    page.getByText(/Founder-published business email on GitHub profile/),
  ).toBeVisible();
  await expect(
    page.getByText("This release omits the address", { exact: false }),
  ).toBeVisible();
  await expect(page.getByText(/@last9\.io/)).toHaveCount(0);
  const contactPanel = page.getByRole("region", {
    name: "Contact and routing",
  });
  await expect(
    page.getByRole("region", { name: "Recommended outreach path" }),
  ).toBeVisible();
  await expect(
    contactPanel.getByRole("link", { name: /Open Nishant Modak source/ }),
  ).toHaveAttribute("href", "https://github.com/nishantmodak/nishantmodak");

  await page.goto("http://127.0.0.1:4400/app/founder/?id=laduram-vishnoi");
  await expect(
    page.getByRole("heading", { name: "Laduram Vishnoi" }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "Contact and routing" })
      .getByRole("link", { name: /Open Laduram Vishnoi contact form/ }),
  ).toHaveAttribute("href", "https://laduram.com/#contact-section");
});
