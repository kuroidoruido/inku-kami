import { Page } from "@playwright/test";

export class LoginPO {
    constructor(private page: Page) {}

    self() {
        return this.page.getByRole("heading", { name: "Login", level: 1 });
    }

    form() {
        return this.page.getByRole("form", { name: "login" });
    }

    username() {
        return this.form().getByRole("textbox", { name: "username" });
    }

    password() {
        return this.form().getByRole("textbox", { name: "password" });
    }

    loginBtn() {
        return this.form().getByRole("button", { name: "Login" });
    }

    createAccountLink() {
        return this.page.getByRole("link", { name: "Create an account" });
    }
}
