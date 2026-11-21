import { test as base } from "@playwright/test";
import { HomePO } from "./page-object/home.po";
import { ThemePO } from "./page-object/theme.po";
import { NavbarPO } from "./page-object/navbar.po";
import { SigninPO } from "./page-object/signin.po";
import { SigninConfirmPO } from "./page-object/signin-confirm.po";
import { StorageHelper } from "./page-object/storage.helper";
import { LoginPO } from "./page-object/login.po";
import { UserToReadStackPO } from "./page-object/user-to-read-stack.po";
import { NotFoundPO } from "./page-object/not-found.po";
import { BooksApi } from "./page-object/books.api";
import { UsersAuthApi } from "./page-object/users-auth.api";
import { SettingsPO } from "./page-object/settings.po";
import { BookAddPO } from "./page-object/book-add.po";

export { expect } from "@playwright/test";

interface Fixture {
    bookAddPO: BookAddPO;
    booksApi: BooksApi;
    homePO: HomePO;
    loginPO: LoginPO;
    navbarPO: NavbarPO;
    notFoundPO: NotFoundPO;
    settingsPO: SettingsPO;
    signinPO: SigninPO;
    signinConfirmPO: SigninConfirmPO;
    storageHelper: StorageHelper;
    themePO: ThemePO;
    usersAuthApi: UsersAuthApi;
    userToReadStackPO: UserToReadStackPO;
}

// Extend basic test by providing a "todoPage" fixture.
export const test = base.extend<Fixture>({
    bookAddPO: async ({ page }, use) => use(new BookAddPO(page)),
    booksApi: async ({ request }, use) => use(new BooksApi(request)),
    homePO: async ({ page }, use) => use(new HomePO(page)),
    loginPO: async ({ page }, use) => use(new LoginPO(page)),
    navbarPO: async ({ page }, use) => use(new NavbarPO(page)),
    notFoundPO: async ({ page }, use) => use(new NotFoundPO(page)),
    settingsPO: async ({ page }, use) => use(new SettingsPO(page)),
    signinPO: async ({ page }, use) => use(new SigninPO(page)),
    signinConfirmPO: async ({ page }, use) => use(new SigninConfirmPO(page)),
    storageHelper: async ({}, use) => use(new StorageHelper()),
    themePO: async ({ page }, use) => use(new ThemePO(page)),
    usersAuthApi: async ({ request }, use) => use(new UsersAuthApi(request)),
    userToReadStackPO: async ({ page }, use) =>
        use(new UserToReadStackPO(page)),
});
