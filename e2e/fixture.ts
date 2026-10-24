import { test as base } from "@playwright/test";
import { AboutPO } from "./page-object/about.po";
import { HomePO } from "./page-object/home.po";
import { ThemePO } from "./page-object/theme.po";
import { NavbarPO } from "./page-object/navbar.po";
import { SigninPO } from "./page-object/signin.po";
import { SigninConfirmPO } from "./page-object/signin-confirm.po";
import { StorageHelper } from "./page-object/storage.helper";
import { LoginPO } from "./page-object/login.po";
import { UserDashboardPO } from "./page-object/user-dashboard.po";

export { expect } from "@playwright/test";

interface Fixture {
    aboutPO: AboutPO;
    homePO: HomePO;
    loginPO: LoginPO;
    navbarPO: NavbarPO;
    signinPO: SigninPO;
    signinConfirmPO: SigninConfirmPO;
    storageHelper: StorageHelper;
    themePO: ThemePO;
    userDashboardPO: UserDashboardPO;
}

// Extend basic test by providing a "todoPage" fixture.
export const test = base.extend<Fixture>({
    aboutPO: async ({ page }, use) => use(new AboutPO(page)),
    homePO: async ({ page }, use) => use(new HomePO(page)),
    loginPO: async ({ page }, use) => use(new LoginPO(page)),
    navbarPO: async ({ page }, use) => use(new NavbarPO(page)),
    signinPO: async ({ page }, use) => use(new SigninPO(page)),
    signinConfirmPO: async ({ page }, use) => use(new SigninConfirmPO(page)),
    storageHelper: async ({}, use) => use(new StorageHelper()),
    themePO: async ({ page }, use) => use(new ThemePO(page)),
    userDashboardPO: async ({ page }, use) => use(new UserDashboardPO(page)),
});
