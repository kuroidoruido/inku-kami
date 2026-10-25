import { Page } from "@playwright/test";

export class UserToReadStackPO {
    constructor(private page: Page) {}

    self() {
        return this.page.locator(".hello", {
            hasText: /(Bonsoir|Bonjour) [a-zA-Z0-9]+, \d+ livres? dans ta pile/,
        });
    }
}
