import { expect, test } from "@playwright/test";

test("frontend app is ready", async ({ page }) => {
  await page.goto("/");

  // I expect a title "to contain" a substring.
  await expect(page).toHaveTitle(/Inku Kami/);

  // I expect to see the app logo, version depending on the color scheme
  await expect(page.getByRole("img", { name: "logo" })).toBeVisible();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.getByRole("img", { name: "logo" })).toHaveAttribute(
    "src",
    /logo_white/,
  );
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.getByRole("img", { name: "logo" })).toHaveAttribute(
    "src",
    /logo_black/,
  );
});

test("backend app is ready", async ({ request }) => {
  const r = await request.get("/api/health");

  await expect(r.status()).toBe(200);
  expect(await r.json().then((o) => o.status)).toBe("READY");
});

test("fullstack app ready", async ({ page }) => {
  await page.goto("/about");

  // I expect tab title is correct
  await expect(page).toHaveTitle(/Inku Kami/);
  await expect(page).toHaveTitle(/À Propos de/);

  // I expect the page contain components versions
  await expect(page.getByRole("paragraph")).toContainText(
    /Frontend: \d+\.\d+\.\d+/,
  );
  await expect(page.getByRole("paragraph")).toContainText(
    /Backend: \d+\.\d+\.\d+/,
  );
});
