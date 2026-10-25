import { Page } from "@playwright/test";

export class SigninPO {
    constructor(private page: Page) {}

    self() {
        return this.page.locator("p", {
            hasText:
                "Deux lignes à l'encre, et ta bibliothèque ouvre ses pages.",
        });
    }

    form() {
        return this.page.getByRole("form", { name: "signin" });
    }

    username() {
        return this.form().getByRole("textbox", { name: "Username" });
    }

    usernameError(id: string) {
        return this.form().locator(errorLocator("username", id));
    }

    password() {
        return this.form().getByRole("textbox", { name: "Mot de passe" });
    }

    passwordError(id: string) {
        return this.form().locator(errorLocator("password", id));
    }

    createAccountBtn() {
        return this.form().getByRole("button", { name: "Créer mon compte" });
    }

    formError() {
        return this.form().locator(".form-error");
    }

    alreadyHaveAccountSentence() {
        return this.page.locator("p", {
            hasText: "Déjà inscrit·e ? Se connecter",
        });
    }

    alreadyHaveAccountLink() {
        return this.page.getByRole("link", { name: "Se connecter" });
    }
}

function errorLocator(inputId: string, errorId: string) {
    return `.control:has(input[name="${inputId}"]) .error#${errorId}`;
}
