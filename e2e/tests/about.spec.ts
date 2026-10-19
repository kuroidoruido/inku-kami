import { expect, test } from "../fixture";

test("Everything is here", async ({ page, aboutPO, navbarPO, themePO }) => {
    await page.goto("/");
    await expect(page).toHaveTitle("Inku Kami");

    // I can navigate to the about page
    await navbarPO.aboutLink().click();

    // I expect tab title is correct
    await expect(page).toHaveTitle(/Inku Kami/);
    await expect(page).toHaveTitle(/À Propos de/);

    // I expect to see the app logo, version depending on the color scheme
    await expect(aboutPO.logo()).toBeVisible();
    await themePO.setTheme("dark");
    await expect(aboutPO.logo()).toHaveAttribute("src", /logo_white/);
    await themePO.setTheme("light");
    await expect(aboutPO.logo()).toHaveAttribute("src", /logo_black/);

    // I expect author section
    await expect(aboutPO.authorMessage()).toContainText(
        "Made with ❤️ by Anthony PENA",
    );
    await expect(aboutPO.authorLink())
        .toHaveAttribute("href", "https://anthonypena.fr");
    await expect(aboutPO.authorLink())
        .toHaveAttribute("target", "_blank");

    // I expect the page contain components versions
    await expect(aboutPO.frontendVersion()).toContainText(
        /Frontend: \d+\.\d+\.\d+/,
    );
    await expect(aboutPO.backendVersion()).toContainText(
        /Backend: \d+\.\d+\.\d+/,
    );

    // I can navigate back to the home page
    await navbarPO.homeLink().click();
    await expect(page).toHaveTitle("Inku Kami");
});
