import { test as base } from "@playwright/test";
import { AboutPO } from "./page-object/about.po";
import { HomePO } from "./page-object/home.po";
import { ThemePO } from "./page-object/theme.po";
import { NavbarPO } from "./page-object/navbar.po";

export { expect } from "@playwright/test";

interface Fixture {
    aboutPO: AboutPO;
    homePO: HomePO;
    themePO: ThemePO;
    navbarPO: NavbarPO;
}

// Extend basic test by providing a "todoPage" fixture.
export const test = base.extend<Fixture>({
    aboutPO: async ({ page }, use) => use(new AboutPO(page)),
    homePO: async ({ page }, use) => use(new HomePO(page)),
    navbarPO: async ({ page }, use) => use(new NavbarPO(page)),
    themePO: async ({ page }, use) => use(new ThemePO(page)),
});
