import { expect, test } from "../fixture";

test("frontend app is ready", async ({ page, homePO }) => {
  await page.goto("/");

  // I expect a title "to contain" a substring.
  await expect(page).toHaveTitle(/Inku Kami/);

  // I expect to see the app logo, version depending on the color scheme
  await expect(homePO.logo()).toBeVisible();
  await expect(homePO.logo()).toHaveAttribute("src", /logo.svg/);
});

test("backend app is ready", async ({ request }) => {
  const r = await request.get("/api/health");

  await expect(r.status()).toBe(200);
  expect(await r.json().then((o) => o.status)).toBe("READY");
});

test("fullstack app ready", async ({ page, settingsPO }) => {
  await page.goto("/settings/about");

  // I expect tab title is correct
  await expect(page).toHaveTitle(/Inku Kami/);
  await expect(page).toHaveTitle(/À Propos/);

  // I expect the page contain components versions
  await settingsPO.aboutTab().click();
  await expect(settingsPO.aboutView().frontendVersion()).toBeVisible();
});
