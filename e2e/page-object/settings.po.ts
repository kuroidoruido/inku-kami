import { Page } from "@playwright/test";

export class SettingsPO {
    constructor(private page: Page) {}

    self() {
        return this.page.locator(".brand", { hasText: "Réglages" });
    }

    accountTab() {
        return this.page.locator(".tabs .tab", { hasText: "Compte" });
    }

    accountView() {
        return new SettingsAccountPO(this.page);
    }

    configTab() {
        return this.page.locator(".tabs .tab", { hasText: "Config" });
    }

    configView() {
        return new SettingsConfigPO(this.page);
    }

    aboutTab() {
        return this.page.locator(".tabs .tab", { hasText: "À Propos" });
    }

    aboutView() {
        return new SettingsAboutPO(this.page);
    }
}

export class SettingsAccountPO {
    constructor(private page: Page) {}

    logoutBtn() {
        return this.page.getByRole("button", { name: "Se déconnecter" });
    }
}

export class SettingsConfigPO {
    constructor(private page: Page) {}

    self() {
        return this.page.getByRole("heading", { name: "Thème", level: 5 });
    }

    themeSection() {
        return this.page.getByRole("heading", { name: "Thème", level: 5 });
    }

    themeLightBtn() {
        return this.page.getByRole("radio", { name: "Light" });
    }

    themeDarkBtn() {
        return this.page.getByRole("radio", { name: "Dark" });
    }

    themeSystemBtn() {
        return this.page.getByRole("radio", { name: "Système" });
    }
}

export class SettingsAboutPO {
    constructor(private page: Page) {}

    self() {
        return this.page.locator("p", {
            hasText:
                "Inku pour l'encre, Kami pour le papier — une bibliothèque de poche pour les livres que l'on garde.",
        });
    }

    versionSection() {
        return this.page.getByRole("heading", { name: "Versions", level: 5 });
    }

    frontendVersion() {
        return this.page.locator(".tool-row", {
            hasText: /Front v\d+\.\d+\.\d+/,
        });
    }

    backendVersion() {
        return this.page.locator(".tool-row", {
            hasText: /Back v\d+\.\d+\.\d+/,
        });
    }

    authorCard() {
        return this.page.locator(".author-card");
    }

    authorLink() {
        return this.authorCard().getByRole("link", { name: "anthonypena.fr" });
    }

    stackSection() {
        return this.page.getByRole("heading", { name: "Stack", level: 5 });
    }
}
