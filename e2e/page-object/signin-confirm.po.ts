import { Page } from "@playwright/test";

export class SigninConfirmPO {
    constructor(private page: Page) {}

    accountCreatedMessage() {
        return this.page.locator("p", { hasText: /Your account was created./ });
    }

    goToLogin() {
        return this.page.getByRole("link", { name: "Click here to login" });
    }
}
