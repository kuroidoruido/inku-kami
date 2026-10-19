import { Page } from "@playwright/test";

export class ThemePO {
    constructor(private page: Page) {}

    setTheme(colorScheme: "dark" | "light") {
        return this.page.emulateMedia({ colorScheme });
    }
}
