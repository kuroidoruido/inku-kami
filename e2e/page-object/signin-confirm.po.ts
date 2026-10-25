import { Page } from "@playwright/test";

export class SigninConfirmPO {
    constructor(private page: Page) {}

    title() {
        return this.page.getByRole("heading", {
            name: "Bienvenue !",
            level: 1,
        });
    }

    accountCreatedMessage() {
        return this.page.locator("p", {
            hasText:
                "Ton compte est prêt. Ta bibliothèque attend son premier livre.",
        });
    }

    confirmPseudo() {
        return this.page.locator(".confirm-list .kv", { hasText: /Pseudo/ });
    }

    confirmLibrary() {
        return this.page.locator(".confirm-list .kv", {
            hasText: /Bibliothèque/,
        });
    }

    confirmAccount() {
        return this.page.locator(".confirm-list .kv", { hasText: /Compte/ });
    }

    goToLogin() {
        return this.page.getByRole("link", { name: "Commencer ma collection" });
    }
}
