import { Page } from "@playwright/test";

export class NotFoundPO {
    constructor(private page: Page) {}

    title() {
        return this.page.getByRole("heading", {
            name: "Cette page a été empruntée",
            level: 1,
        });
    }

    goBackHome() {
        return this.page.getByRole("link", { name: "Retourner à ma pile" });
    }
}
