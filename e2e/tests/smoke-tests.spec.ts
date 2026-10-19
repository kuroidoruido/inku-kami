import { expect, test } from "../fixture";

test("frontend app is ready", async ({ page, homePO, themePO }) => {
  await page.goto("/");

  // I expect a title "to contain" a substring.
  await expect(page).toHaveTitle(/Inku Kami/);

  // I expect to see the app logo, version depending on the color scheme
  await expect(homePO.logo()).toBeVisible();
  await themePO.setTheme("dark");
  await expect(homePO.logo()).toHaveAttribute("src", /logo_white/);
  await themePO.setTheme("light");
  await expect(homePO.logo()).toHaveAttribute("src", /logo_black/);
});

test("backend app is ready", async ({ request }) => {
  const r = await request.get("/api/health");

  await expect(r.status()).toBe(200);
  expect(await r.json().then((o) => o.status)).toBe("READY");
});

test("fullstack app ready", async ({ page, aboutPO }) => {
  await page.goto("/about");

  // I expect tab title is correct
  await expect(page).toHaveTitle(/Inku Kami/);
  await expect(page).toHaveTitle(/À Propos de/);

  // I expect the page contain components versions
  await expect(aboutPO.frontendVersion()).toContainText(
    /Frontend: \d+\.\d+\.\d+/,
  );
  await expect(aboutPO.backendVersion()).toContainText(
    /Backend: \d+\.\d+\.\d+/,
  );
});
