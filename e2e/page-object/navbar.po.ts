import { Page } from "@playwright/test";

export class NavbarPO {
    constructor(private page: Page) {}

    self() {
        return this.page.locator("nav");
    }

    readingStackLink() {
        return this.self().getByRole("link", { name: "Ma pile" });
    }

    settingsLink() {
        return this.self().getByRole("link", { name: "Réglages" });
    }
}
