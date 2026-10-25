import { Locator, Page } from "@playwright/test";

export class UserToReadStackPO {
    constructor(private page: Page) {}

    self() {
        return this.page.locator(".hello", {
            hasText: /(Bonsoir|Bonjour) [a-zA-Z0-9]+, \d+ livres? dans ta pile/,
        });
    }

    stateFilterContainer() {
        return this.page.locator(".status-filter");
    }

    stateFilterAllButton() {
        return this.stateFilterContainer().getByRole("button", {
            name: /Tous/,
        });
    }

    stateFilterPendingButton() {
        return this.stateFilterContainer().getByRole("button", {
            name: /À lire/,
        });
    }

    stateFilterDoneButton() {
        return this.stateFilterContainer().getByRole("button", {
            name: /Terminés/,
        });
    }

    books() {
        return this.page.locator(".self a.book");
    }

    book(nth: number): BookCardPO {
        return new BookCardPO(this.books().nth(nth));
    }
}

export class BookCardPO {
    constructor(private card: Locator) {}

    self() {
        return this.card;
    }

    label() {
        return this.card.getByRole("heading", { level: 4 });
    }

    chip(label: string | RegExp) {
        return this.card.locator(".chip", { hasText: label });
    }
}
