import { expect, test } from "../fixture";
import { Persona } from "../persona";

const COLOR_LIGHT = "rgb(34, 28, 22)";
const COLOR_DARK = "rgb(244, 236, 221)";

test("Can navigate to custom page", async ({ page, loginPO, navbarPO, settingsPO, userToReadStackPO }) => {
    await page.goto("/");

    // login
    await loginPO.username().fill(Persona.users.John.username);
    await loginPO.password().fill(Persona.users.John.password);
    await loginPO.loginBtn().click();
    await expect(userToReadStackPO.self()).toBeVisible();

    // I can navigate to setting
    await navbarPO.settingsLink().click();
    await expect(settingsPO.accountTab()).toHaveClass(/active/);
    await expect(settingsPO.configTab()).not.toHaveClass(/active/);
    await expect(settingsPO.aboutTab()).not.toHaveClass(/active/);
    await expect(navbarPO.self()).toBeVisible();
    await settingsPO.configTab().click();
    await expect(settingsPO.accountTab()).not.toHaveClass(/active/);
    await expect(settingsPO.configTab()).toHaveClass(/active/);
    await expect(settingsPO.aboutTab()).not.toHaveClass(/active/);
    await expect(settingsPO.configView().self()).toBeVisible();
    await expect(navbarPO.self()).toBeVisible();
});

test("Can change theme", async ({ page, loginPO, settingsPO, userToReadStackPO, storageHelper }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await storageHelper.setUserTheme(Persona.users.John, "system");
    await page.goto("/");

    // login
    await loginPO.username().fill(Persona.users.John.username);
    await loginPO.password().fill(Persona.users.John.password);
    await loginPO.loginBtn().click();
    await expect(userToReadStackPO.self()).toBeVisible();

    // Go to config view
    await page.goto("/settings/config");
    await expect(settingsPO.configView().self()).toBeVisible();

    // By default, system is chosed
    await expect(settingsPO.configView().themeSystemBtn()).toHaveClass(
        /active/,
    );

    // When I choose light, I see light theme be chosen
    await settingsPO.configView().themeLightBtn().click();
    await expect(page.locator("body")).toHaveAttribute("data-theme", "light");
    await expect(settingsPO.configTab()).toHaveCSS("color", COLOR_LIGHT);
    await page.reload();
    await expect(page.locator("body")).toHaveAttribute("data-theme", "light");
    await expect(settingsPO.configTab()).toHaveCSS("color", COLOR_LIGHT);
    expect(await storageHelper.getUser(Persona.users.John.username))
        .toHaveProperty("theme", "light");

    // When I choose dark, I see dark theme be chosen
    await settingsPO.configView().themeDarkBtn().click();
    await expect(page.locator("body")).toHaveAttribute("data-theme", "dark");
    await expect(settingsPO.configTab()).toHaveCSS("color", COLOR_DARK);
    await page.reload();
    await expect(page.locator("body")).toHaveAttribute("data-theme", "dark");
    await expect(settingsPO.configTab()).toHaveCSS("color", COLOR_DARK);
    expect(await storageHelper.getUser(Persona.users.John.username))
        .toHaveProperty("theme", "dark");

    // When I choose system, I see light on system light
    await settingsPO.configView().themeSystemBtn().click();
    await expect(page.locator("body")).toHaveAttribute("data-theme", "system");
    await expect(settingsPO.configTab()).toHaveCSS("color", COLOR_LIGHT);
    await page.reload();
    await expect(page.locator("body")).toHaveAttribute("data-theme", "system");
    await expect(settingsPO.configTab()).toHaveCSS("color", COLOR_LIGHT);
    expect(await storageHelper.getUser(Persona.users.John.username))
        .toHaveProperty("theme", "system");
    // and dark on system dark
    await page.emulateMedia({ colorScheme: "dark" });
    await page.reload();
    await expect(page.locator("body")).toHaveAttribute("data-theme", "system");
    await expect(settingsPO.configTab()).toHaveCSS("color", COLOR_DARK);
});

test("System theme is enabled on any device when selected", async ({ page, loginPO, userToReadStackPO, storageHelper }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await storageHelper.setUserTheme(Persona.users.John, "system");
    await page.goto("/");

    // login
    await loginPO.username().fill(Persona.users.John.username);
    await loginPO.password().fill(Persona.users.John.password);
    await loginPO.loginBtn().click();
    await expect(userToReadStackPO.self()).toBeVisible();

    // When I see system theme
    await expect(page.locator("body")).toHaveAttribute("data-theme", "system");
});

test("Dark theme is enabled on any device when selected", async ({ page, loginPO, userToReadStackPO, storageHelper }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await storageHelper.setUserTheme(Persona.users.John, "dark");
    await page.goto("/");

    // login
    await loginPO.username().fill(Persona.users.John.username);
    await loginPO.password().fill(Persona.users.John.password);
    await loginPO.loginBtn().click();
    await expect(userToReadStackPO.self()).toBeVisible();

    // When I see system theme
    await expect(page.locator("body")).toHaveAttribute("data-theme", "dark");
});

test("Light theme is enabled on any device when selected", async ({ page, loginPO, userToReadStackPO, storageHelper }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await storageHelper.setUserTheme(Persona.users.John, "light");
    await page.goto("/");

    // login
    await loginPO.username().fill(Persona.users.John.username);
    await loginPO.password().fill(Persona.users.John.password);
    await loginPO.loginBtn().click();
    await expect(userToReadStackPO.self()).toBeVisible();

    // When I see system theme
    await expect(page.locator("body")).toHaveAttribute("data-theme", "light");
});
