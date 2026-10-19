import { Page } from "@playwright/test";

export class AboutPO {
    constructor(private page: Page) {}

    logo() {
        return this.page.getByRole("img", { name: "logo" });
    }

    versionSection() {
        return this.page.getByTestId("versions");
    }

    frontendVersion() {
        return this.versionSection().getByRole("listitem", {
            name: "frontend-version",
        });
    }

    backendVersion() {
        return this.versionSection().getByRole("listitem", {
            name: "backend-version",
        });
    }

    authorSection() {
        return this.page.getByTestId("author");
    }

    authorMessage() {
        return this.authorSection().getByRole("listitem", {
            name: "author-message",
        });
    }

    authorLink() {
        return this.authorMessage().getByRole("link", { name: "Anthony PENA" });
    }
}
