import { Page } from "@playwright/test";

export class SigninPO {
    constructor(private page: Page) {}

    self() {
        return this.page.getByRole("heading", { name: "Signin", level: 1 });
    }

    form() {
        return this.page.getByRole("form", { name: "signin" });
    }

    username() {
        return this.form().getByRole("textbox", { name: "username" });
    }

    usernameError(id: string) {
        return this.form().locator(errorLocator("username", id));
    }

    password() {
        return this.form().getByRole("textbox", { name: "password" });
    }

    passwordError(id: string) {
        return this.form().locator(errorLocator("password", id));
    }

    createAccountBtn() {
        return this.form().getByRole("button", { name: "Create account" });
    }

    formError() {
        return this.form().locator(".form-error");
    }
}

function errorLocator(inputId: string, errorId: string) {
    return `.control:has(input[name="${inputId}"]) .error#${errorId}`;
}
