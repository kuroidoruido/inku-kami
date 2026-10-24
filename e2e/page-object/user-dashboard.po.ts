import { Page } from "@playwright/test";

export class UserDashboardPO {
    constructor(private page: Page) {}

    self() {
        return this.page.getByRole("heading", {
            name: /Welcome .+!/,
            level: 1,
        });
    }
}
