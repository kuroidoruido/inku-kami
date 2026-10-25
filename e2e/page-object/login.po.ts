import { Page } from "@playwright/test";

export class LoginPO {
    constructor(private page: Page) {}

    self() {
        return this.page.locator("p", { hasText: "Retrouve ta collection." });
    }

    form() {
        return this.page.getByRole("form", { name: "login" });
    }

    username() {
        return this.form().getByRole("textbox", { name: "Pseudo" });
    }

    password() {
        return this.form().getByRole("textbox", { name: "Mot de passe" });
    }

    loginBtn() {
        return this.form().getByRole("button", { name: "Se connecter" });
    }

    createAccountSentence() {
        return this.page.locator("p", {
            hasText: "Pas encore de compte ? Créer un compte",
        });
    }

    createAccountLink() {
        return this.page.getByRole("link", { name: "Créer un compte" });
    }
}
