import { expect, test } from "../fixture";
import { Persona } from "../persona";

test("Can navigate to about page", async ({ page, loginPO, navbarPO, settingsPO, userToReadStackPO }) => {
    await page.goto("/");

    // login
    await loginPO.username().fill(Persona.users.John.username);
    await loginPO.password().fill(Persona.users.John.password);
    await loginPO.loginBtn().click();
    await expect(userToReadStackPO.self()).toBeVisible();

    // I can navigate to about
    await navbarPO.settingsLink().click();
    await expect(settingsPO.accountTab()).toHaveClass(/active/);
    await expect(settingsPO.aboutTab()).not.toHaveClass(/active/);
    await expect(navbarPO.self()).toBeVisible();
    await settingsPO.aboutTab().click();
    await expect(settingsPO.accountTab()).not.toHaveClass(/active/);
    await expect(settingsPO.aboutTab()).toHaveClass(/active/);
    await expect(settingsPO.aboutView().self()).toBeVisible();
    await expect(navbarPO.self()).toBeVisible();
});

test("Can see everything on about view", async ({ page, loginPO, settingsPO, userToReadStackPO }) => {
    await page.goto("/");

    // login
    await loginPO.username().fill(Persona.users.John.username);
    await loginPO.password().fill(Persona.users.John.password);
    await loginPO.loginBtn().click();
    await expect(userToReadStackPO.self()).toBeVisible();

    // Go to about view
    await page.goto("/settings/about");

    // I see app version
    await expect(settingsPO.aboutView().versionSection()).toBeVisible();
    await expect(settingsPO.aboutView().frontendVersion()).toBeVisible();
    await expect(settingsPO.aboutView().backendVersion()).toBeVisible();

    // I see author infos
    await expect(settingsPO.aboutView().authorCard()).toBeVisible();
    await expect(settingsPO.aboutView().authorCard()).toContainText(
        /Anthony PENA/,
    );
    await expect(settingsPO.aboutView().authorCard()).toContainText(
        /Auteur et développeur d'Inku Kami./,
    );
    await expect(settingsPO.aboutView().authorCard()).toContainText(
        /Papier, encre et lignes de code./,
    );
    await expect(settingsPO.aboutView().authorLink()).toBeVisible();

    // I see stack section
    await expect(settingsPO.aboutView().stackSection()).toBeVisible();
});
