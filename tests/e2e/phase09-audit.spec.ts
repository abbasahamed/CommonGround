import { expect, test } from "@playwright/test";
import { syntheticResumePdf } from "../fixtures/pdf";

const app = "http://127.0.0.1:4400";

test("switching profiles in another tab preserves an open draft's identity and history", async ({
  page,
  context,
}) => {
  await page.goto(app);
  await page.getByRole("button", { name: "Try a demo" }).click();
  await expect(
    page.getByRole("region", { name: "Ranked for you" }),
  ).toBeVisible();
  await page.goto(`${app}/app/studio/?id=kedar-kulkarni`);
  const body = page.getByRole("textbox", { name: "Body" });
  await expect(body).toHaveValue(/Aarav Kulkarni/);
  await body.fill("Synthetic draft from the platform profile.");
  const other = await context.newPage();
  await other.goto(`${app}/app/profile/`);
  await other.locator("button[data-profile-switcher]:visible").first().click();
  const applied = other.getByRole("menuitemradio", { name: /Applied ML/i });
  await applied.click();
  await expect(
    other.getByRole("heading", { name: /Applied ML/i }),
  ).toBeVisible();
  await expect(
    page.getByText("Draft from another profile", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.getByText("Saved revision 0.")).toBeVisible();
  const [stored] = await page.evaluate(
    () =>
      new Promise<{ profileId: string; id: string }[]>((resolve, reject) => {
        const open = indexedDB.open("commonground");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const query = db.transaction("drafts").objectStore("drafts").getAll();
          query.onerror = () => {
            db.close();
            reject(query.error);
          };
          query.onsuccess = () => {
            db.close();
            resolve(query.result);
          };
        };
      }),
  );
  expect(stored.profileId).toBe("sample-platform");
  await expect(
    page.getByText(/profile.*changed|regenerate/i).last(),
  ).toBeVisible();
  await page.goto(`${app}/app/tracker/`);
  await page.getByRole("link", { name: "Open saved draft" }).click();
  await expect(page).toHaveURL(
    `${app}/app/studio/?id=kedar-kulkarni#draft=${stored.id}`,
  );
  await expect(body).toHaveValue("Synthetic draft from the platform profile.");
  await page.goto(`${app}/app/studio/?id=abhinav-asthana#draft=${stored.id}`);
  await expect(
    page.getByText("This saved draft is unavailable for this founder."),
  ).toBeVisible();
});

test("resume text stays local and oversized extracted text is rejected", async ({
  page,
}) => {
  const requests: { method: string; url: string; body: string | null }[] = [];
  page.on("request", (request) =>
    requests.push({
      method: request.method(),
      url: request.url(),
      body: request.postData(),
    }),
  );
  await page.goto(`${app}/app/profile/`);
  const file = page.locator("input[type=file]");
  const upload = (lines: string[], dense = false) =>
    file.setInputFiles({
      name: "synthetic-audit.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(
        syntheticResumePdf(
          lines,
          dense ? { fontSize: 1, leading: 1 } : undefined,
        ),
      ),
    });
  expect(requests.some((r) => r.url.includes("pdf.worker.min.mjs"))).toBe(
    false,
  );
  const marker = "SyntheticAuditNeverUpload";
  await upload([
    "Synthetic Auditor",
    "Skills",
    marker,
    "audit@example.test",
    "<b>inert fixture</b>",
  ]);
  await page.getByText(/Inspect extracted text/).click();
  const extracted = page.getByRole("textbox", { name: /Extracted text/ });
  await expect(extracted).toHaveValue(new RegExp(marker));
  await expect(
    page.locator("b").filter({ hasText: "inert fixture" }),
  ).toHaveCount(0);
  expect(requests.some((r) => r.url.includes("pdf.worker.min.mjs"))).toBe(true);
  expect(
    requests.filter(
      (r) =>
        !["GET", "HEAD"].includes(r.method) ||
        new URL(r.url).origin !== app ||
        r.url.includes(marker) ||
        r.body?.includes(marker),
    ),
  ).toEqual([]);
  await upload(
    Array.from({ length: 680 }, () => "Synthetic text ".repeat(15)),
    true,
  );
  await expect(page.getByText(/contains too much text/)).toBeVisible();
  await expect(extracted).toHaveCount(0);
});
