import { expect, test } from "@playwright/test";

test("Everything is here", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle("Inku Kami");

    // I can navigate to the about page
    await page.getByRole("link", { name: "À Propos" }).click();

    // I expect tab title is correct
    await expect(page).toHaveTitle(/Inku Kami/);
    await expect(page).toHaveTitle(/À Propos de/);

    // I expect to see the app logo, version depending on the color scheme
    await expect(page.getByRole("img", { name: "logo" })).toBeVisible();
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.getByRole("img", { name: "logo" })).toHaveAttribute(
        "src",
        /logo_white/,
    );
    await page.emulateMedia({ colorScheme: "light" });
    await expect(page.getByRole("img", { name: "logo" })).toHaveAttribute(
        "src",
        /logo_black/,
    );

    // I expect author section
    await expect(page.getByRole("paragraph")).toContainText(
        "Made with ❤️ by Anthony PENA",
    );
    await expect(page.getByRole("link", { name: "Anthony PENA" }))
        .toHaveAttribute("href", "https://anthonypena.fr");
    await expect(page.getByRole("link", { name: "Anthony PENA" }))
        .toHaveAttribute("target", "_blank");

    // I expect the page contain components versions
    await expect(page.getByRole("paragraph")).toContainText(
        /Frontend: \d+\.\d+\.\d+/,
    );
    await expect(page.getByRole("paragraph")).toContainText(
        /Backend: \d+\.\d+\.\d+/,
    );

    // I can navigate back to the home page
    await page.getByRole("link", { name: "Accueil" }).click();
    await expect(page).toHaveTitle("Inku Kami");
});
