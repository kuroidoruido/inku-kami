import { Page } from "@playwright/test";

export class HomePO {
    constructor(private page: Page) {}

    logo() {
        return this.page.getByRole("img", { name: "logo" });
    }
}
