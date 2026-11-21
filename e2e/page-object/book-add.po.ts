import { Page } from "@playwright/test";

export class BookAddPO {
    constructor(private page: Page) {}

    self() {
        return this.page.getByRole("heading", {
            level: 1,
            name: "Ajouter un livre",
        });
    }

    addBookFlottingButton() {
        return this.page.getByRole("link", { name: "Ajouter un livre" });
    }

    titleInput() {
        return this.page.getByRole("textbox", { name: "Titre" });
    }

    isbnInput() {
        return this.page.getByRole("textbox", { name: "ISBN" });
    }

    authorGroup() {
        return this.page.locator(".control", { hasText: "Auteur·e·s" });
    }

    authorInput() {
        return this.authorGroup().getByRole("textbox");
    }

    authorAutocomplete(entry: string) {
        return this.authorGroup().locator(".autocomplete-entry", {
            hasText: entry,
        });
    }

    authorAddBtn() {
        return this.authorGroup().getByRole("button", { name: "Add" });
    }

    authorTag(author: string | RegExp) {
        return this.authorGroup().locator(".tag", { hasText: author });
    }

    authorTagDelete(author: string | RegExp) {
        return this.authorTag(author).getByRole("button", { name: "Delete" });
    }

    categoryGroup() {
        return this.page.locator(".control", { hasText: "Catégorie" });
    }

    categoryRadio(name: string) {
        return this.categoryGroup().getByRole("radio", { name });
    }

    sourceGroup() {
        return this.page.locator(".control", { hasText: "Source" });
    }

    sourceRadio(name: string) {
        return this.sourceGroup().getByRole("radio", { name });
    }

    stateGroup() {
        return this.page.locator(".control", { hasText: "État" });
    }

    stateRadio(name: "À lire" | "En cours" | "Terminé" | "Abandonné") {
        return this.stateGroup().getByRole("radio", { name });
    }

    boughtStateGroup() {
        return this.page.locator(".control", { hasText: "Achat" });
    }

    boughtStateRadio(name: "Neuf" | "Occasion") {
        return this.boughtStateGroup().getByRole("radio", { name });
    }

    ownStateGroup() {
        return this.page.locator(".control", { hasText: "Achat" });
    }

    ownStateRadio(name: "Possédé" | "Vendu" | "Donné") {
        return this.boughtStateGroup().getByRole("radio", { name });
    }

    boughtOnDatePicker() {
        return this.page.locator(".control", { hasText: "Acheté le" })
            .getByRole("textbox");
    }

    addedOnDatePicker() {
        return this.page.locator(".control", { hasText: "Ajouté le" })
            .getByRole("textbox");
    }

    // startedOnDatePicker() {
    //     return this.page.locator(".control", { hasText: "Commencé le" }).getByRole('textbox');
    // }

    // endedOnDatePicker() {
    //     return this.page.locator(".control", { hasText: "Commencé le" }).getByRole('textbox');
    // }

    // lastOnDatePicker() {
    //     return this.page.locator(".control", { hasText: "Terminé le" }).getByRole('textbox');
    // }

    addBookToStack() {
        return this.page.getByRole("button", { name: "Poser sur la pile" });
    }
}
