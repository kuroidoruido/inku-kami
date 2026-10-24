import { Page } from "@playwright/test";

export class NavbarPO {
    constructor(private page: Page) {}

    self() {
        return this.page.locator('nav[data-testid="main-menu"]');
    }

    homeLink() {
        return this.self().getByRole("link", { name: "Accueil" });
    }

    aboutLink() {
        return this.self().getByRole("link", { name: "À Propos" });
    }

    loginLink() {
        return this.self().getByRole("link", { name: "Login" });
    }

    accountIcon() {
        return this.self().getByRole("button", { name: "Account" });
    }
}
