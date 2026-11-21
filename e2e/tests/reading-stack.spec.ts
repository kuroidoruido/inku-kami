import { formatDate } from "date-fns";
import { expect, test } from "../fixture";
import { Persona } from "../persona";

test.beforeAll(async ({ storageHelper }) => {
  await storageHelper.clear();
});

test("default view is ok", async ({ loginPO, navbarPO, page, userToReadStackPO }) => {
  await page.goto("/");

  // login as John
  await loginPO.username().fill(Persona.users.John.username);
  await loginPO.password().fill(Persona.users.John.password);
  await loginPO.loginBtn().click();
  await expect(userToReadStackPO.self()).toBeVisible();
  await expect(userToReadStackPO.self()).toContainText(
    Persona.users.John.username,
  );
  await expect(userToReadStackPO.self()).toContainText(" 3 livres");

  // I expect to see the navbar with reading stack tab active
  await expect(navbarPO.self()).toBeVisible();
  await expect(navbarPO.readingStackLink()).toBeVisible();
  await expect(navbarPO.readingStackLink()).toHaveClass(/active/);

  // I see state filters
  // all books from this year
  await expect(userToReadStackPO.stateFilterAllButton()).toBeVisible();
  await expect(userToReadStackPO.stateFilterAllButton()).toContainText(" 7");
  // all books in status "reading" or "to read"
  await expect(userToReadStackPO.stateFilterPendingButton()).toBeVisible();
  await expect(userToReadStackPO.stateFilterPendingButton()).toContainText(
    " 3",
  );
  await expect(userToReadStackPO.stateFilterPendingButton()).toHaveClass(/sel/);
  // all books in status "done" or "not-done"
  await expect(userToReadStackPO.stateFilterDoneButton()).toBeVisible();
  await expect(userToReadStackPO.stateFilterDoneButton()).toContainText(" 4");

  // I see pending books
  await expect(userToReadStackPO.books()).toHaveCount(3);

  const book0 = () => userToReadStackPO.book(0);
  await expect(book0().label()).toHaveText(
    "Le Halo des Ombres - Cycle 1 - L'Académie de Santhoryne",
  );
  await expect(book0().self()).toHaveAttribute("data-priority", "1");
  await expect(book0().chip("En cours")).toBeVisible();
  await expect(book0().chip("En cours")).toHaveClass(/chip--state/);
  await expect(book0().chip("En cours")).toHaveClass(/state--reading/);
  await expect(book0().chip("Viviane De Clairval")).toBeVisible();
  await expect(book0().chip("Viviane De Clairval")).toHaveClass(/chip--author/);
  await expect(book0().chip("Céline De Clairval")).toBeVisible();
  await expect(book0().chip("Céline De Clairval")).toHaveClass(/chip--author/);
  await expect(book0().chip("Xteink X4")).toBeVisible();
  await expect(book0().chip("Xteink X4")).toHaveClass(/chip--source/);

  const book1 = () => userToReadStackPO.book(1);
  await expect(book1().label()).toHaveText(
    "Colorer le monde / Qui possède la Lune",
  );
  await expect(book1().self()).toHaveAttribute("data-priority", "2");
  await expect(book1().chip("À lire")).toBeVisible();
  await expect(book1().chip("À lire")).toHaveClass(/chip--state/);
  await expect(book1().chip("À lire")).toHaveClass(/state--to-read/);
  await expect(book1().chip("Mu Ming")).toHaveClass(/chip--author/);
  await expect(book1().chip("Ma collection")).toHaveClass(/chip--source/);

  const book2 = () => userToReadStackPO.book(2);
  await expect(book2().label()).toHaveText(
    "Les Désastreuses Aventures des Orphelins Baudelaire Tome 11",
  );
  await expect(book2().self()).toHaveAttribute("data-priority", "3");
  await expect(book2().chip("À lire")).toBeVisible();
  await expect(book2().chip("À lire")).toHaveClass(/chip--state/);
  await expect(book2().chip("À lire")).toHaveClass(/state--to-read/);
  await expect(book2().chip("Lemony Snicket")).toHaveClass(/chip--author/);
  await expect(book2().chip("Bibliothèque Trémentines")).toBeVisible();
  await expect(book2().chip("Bibliothèque Trémentines")).toHaveClass(
    /chip--source/,
  );
});

test("can change filter", async ({ loginPO, page, userToReadStackPO }) => {
  await page.goto("/");

  // login as John
  await loginPO.username().fill(Persona.users.John.username);
  await loginPO.password().fill(Persona.users.John.password);
  await loginPO.loginBtn().click();
  await expect(userToReadStackPO.self()).toBeVisible();

  // I can show all books
  await userToReadStackPO.stateFilterAllButton().click();
  await expect(userToReadStackPO.books()).toHaveCount(7);

  // I can show read books
  await userToReadStackPO.stateFilterDoneButton().click();
  await expect(userToReadStackPO.books()).toHaveCount(4);

  // I can show pending books
  await userToReadStackPO.stateFilterPendingButton().click();
  await expect(userToReadStackPO.books()).toHaveCount(3);
});

test("can add a book", async ({ bookAddPO, loginPO, page, userToReadStackPO }) => {
  await page.goto("/");

  // login as John
  await loginPO.username().fill(Persona.users.John.username);
  await loginPO.password().fill(Persona.users.John.password);
  await loginPO.loginBtn().click();
  await expect(userToReadStackPO.self()).toBeVisible();
  // check book count
  await userToReadStackPO.stateFilterPendingButton().click();
  const initialCount = await userToReadStackPO.books().count();

  // go to add a book
  await bookAddPO.addBookFlottingButton().click();
  await expect(bookAddPO.self()).toBeVisible();
  await expect(page).toHaveURL("/user/book/add");

  // fill the form
  await bookAddPO.titleInput().fill("Frankenstein ou Le Prométhée moderne");
  await bookAddPO.isbnInput().fill("9782070468089");
  await bookAddPO.authorInput().fill("Mary Shelley");
  await bookAddPO.authorAddBtn().click();
  await expect(bookAddPO.authorInput()).toHaveValue("");
  await expect(bookAddPO.authorTag("Mary Shelley")).toBeVisible();
  await bookAddPO.categoryRadio("Roman").click();
  await bookAddPO.sourceRadio("Ma bibliothèque").click();
  await bookAddPO.stateRadio("À lire").click();
  await bookAddPO.boughtStateRadio("Neuf").click();
  await bookAddPO.ownStateRadio("Possédé").click();
  await expect(bookAddPO.boughtOnDatePicker()).toHaveAttribute("type", "date");
  await bookAddPO.boughtOnDatePicker().fill("2025-11-15");
  await expect(bookAddPO.addedOnDatePicker()).toHaveAttribute("type", "date");
  await expect(bookAddPO.addedOnDatePicker()).toHaveValue(
    formatDate(new Date(), "yyyy-MM-dd"),
  );
  await bookAddPO.addBookToStack().click();

  // redirect to "to read" list
  await expect(page).toHaveURL("/user/read-stack?state=to-read");

  // the new book should be visible
  await expect(userToReadStackPO.stateFilterPendingButton()).toContainText(
    " " + (initialCount + 1),
  );
  const newBook = () => userToReadStackPO.book(initialCount);
  await expect(newBook().label()).toHaveText(
    "Frankenstein ou Le Prométhée moderne",
  );
  await expect(newBook().self()).toHaveAttribute("data-priority", "4");
  await expect(newBook().chip("À lire")).toHaveClass(/chip--state/);
  await expect(newBook().chip("Mary Shelley")).toHaveClass(/chip--author/);
  await expect(newBook().chip("Ma bibliothèque")).toHaveClass(/chip--source/);
});

test("can use author autocomplete", async ({ bookAddPO, loginPO, page, userToReadStackPO }) => {
  await page.goto("/");

  // login as John
  await loginPO.username().fill(Persona.users.John.username);
  await loginPO.password().fill(Persona.users.John.password);
  await loginPO.loginBtn().click();
  await expect(userToReadStackPO.self()).toBeVisible();

  // go to add a book
  await bookAddPO.addBookFlottingButton().click();
  await expect(bookAddPO.self()).toBeVisible();

  // use author autocomplete
  // add author with add button
  await bookAddPO.authorInput().fill("Mary Shelley");
  await bookAddPO.authorAddBtn().click();
  await expect(bookAddPO.authorInput()).toHaveValue("");
  await expect(bookAddPO.authorTag("Mary Shelley")).toBeVisible();
  // add author from autocomplete
  await bookAddPO.authorInput().pressSequentially("Viviane");
  await bookAddPO.authorAutocomplete("Viviane De Clairval").click();
  await expect(bookAddPO.authorInput()).toHaveValue("Viviane De Clairval");
  await bookAddPO.authorAddBtn().click();
  await expect(bookAddPO.authorInput()).toHaveValue("");
  await expect(bookAddPO.authorTag("Mary Shelley")).toBeVisible();
  await expect(bookAddPO.authorTag("Viviane De Clairval")).toBeVisible();
  // add author with "Enter"
  await bookAddPO.authorInput().pressSequentially("Viviane");
  await bookAddPO.authorInput().press("Enter");
  await expect(bookAddPO.authorTag("Mary Shelley")).toBeVisible();
  await expect(bookAddPO.authorTag("Viviane De Clairval")).toBeVisible();
  await expect(bookAddPO.authorTag(/^Viviane$/)).toBeVisible();
  // Delete one
  await bookAddPO.authorTagDelete("Viviane De Clairval").click();
  await expect(bookAddPO.authorTag("Mary Shelley")).toBeVisible();
  await expect(bookAddPO.authorTag(/^Viviane$/)).toBeVisible();
  await expect(bookAddPO.authorTag("Viviane De Clairval")).not.toBeVisible();
  // Delete another
  await bookAddPO.authorTagDelete(/^Viviane$/).click();
  await expect(bookAddPO.authorTag("Mary Shelley")).toBeVisible();
  await expect(bookAddPO.authorTag(/^Viviane$/)).not.toBeVisible();
  await expect(bookAddPO.authorTag("Viviane De Clairval")).not.toBeVisible();
});

test("can select any state", async ({ bookAddPO, loginPO, page, userToReadStackPO }) => {
  await page.goto("/");

  // login as John
  await loginPO.username().fill(Persona.users.John.username);
  await loginPO.password().fill(Persona.users.John.password);
  await loginPO.loginBtn().click();
  await expect(userToReadStackPO.self()).toBeVisible();

  // go to add a book
  await bookAddPO.addBookFlottingButton().click();
  await expect(bookAddPO.self()).toBeVisible();

  // To Read is selected by default
  await expect(bookAddPO.stateRadio("À lire")).toBeChecked();

  // use state selector
  await bookAddPO.stateRadio("En cours").click();
  await expect(bookAddPO.stateRadio("À lire")).not.toBeChecked();
  await expect(bookAddPO.stateRadio("En cours")).toBeChecked();
  await expect(bookAddPO.stateRadio("Terminé")).not.toBeChecked();
  await expect(bookAddPO.stateRadio("Abandonné")).not.toBeChecked();

  await bookAddPO.stateRadio("Terminé").click();
  await expect(bookAddPO.stateRadio("À lire")).not.toBeChecked();
  await expect(bookAddPO.stateRadio("En cours")).not.toBeChecked();
  await expect(bookAddPO.stateRadio("Terminé")).toBeChecked();
  await expect(bookAddPO.stateRadio("Abandonné")).not.toBeChecked();

  await bookAddPO.stateRadio("Abandonné").click();
  await expect(bookAddPO.stateRadio("À lire")).not.toBeChecked();
  await expect(bookAddPO.stateRadio("En cours")).not.toBeChecked();
  await expect(bookAddPO.stateRadio("Terminé")).not.toBeChecked();
  await expect(bookAddPO.stateRadio("Abandonné")).toBeChecked();

  await bookAddPO.stateRadio("À lire").click();
  await expect(bookAddPO.stateRadio("À lire")).toBeChecked();
  await expect(bookAddPO.stateRadio("En cours")).not.toBeChecked();
  await expect(bookAddPO.stateRadio("Terminé")).not.toBeChecked();
  await expect(bookAddPO.stateRadio("Abandonné")).not.toBeChecked();
});

test("can select any bought state", async ({ bookAddPO, loginPO, page, userToReadStackPO }) => {
  await page.goto("/");

  // login as John
  await loginPO.username().fill(Persona.users.John.username);
  await loginPO.password().fill(Persona.users.John.password);
  await loginPO.loginBtn().click();
  await expect(userToReadStackPO.self()).toBeVisible();

  // go to add a book
  await bookAddPO.addBookFlottingButton().click();
  await expect(bookAddPO.self()).toBeVisible();

  // New is selected by default
  await expect(bookAddPO.boughtStateRadio("Neuf")).toBeChecked();

  // use state selector
  await bookAddPO.boughtStateRadio("Occasion").click();
  await expect(bookAddPO.boughtStateRadio("Neuf")).not.toBeChecked();
  await expect(bookAddPO.boughtStateRadio("Occasion")).toBeChecked();

  await bookAddPO.boughtStateRadio("Neuf").click();
  await expect(bookAddPO.boughtStateRadio("Neuf")).toBeChecked();
  await expect(bookAddPO.boughtStateRadio("Occasion")).not.toBeChecked();
});

test("can select any own state", async ({ bookAddPO, loginPO, page, userToReadStackPO }) => {
  await page.goto("/");

  // login as John
  await loginPO.username().fill(Persona.users.John.username);
  await loginPO.password().fill(Persona.users.John.password);
  await loginPO.loginBtn().click();
  await expect(userToReadStackPO.self()).toBeVisible();

  // go to add a book
  await bookAddPO.addBookFlottingButton().click();
  await expect(bookAddPO.self()).toBeVisible();

  // New is selected by default
  await expect(bookAddPO.ownStateRadio("Possédé")).toBeChecked();

  // use state selector
  await bookAddPO.ownStateRadio("Vendu").click();
  await expect(bookAddPO.ownStateRadio("Possédé")).not.toBeChecked();
  await expect(bookAddPO.ownStateRadio("Vendu")).toBeChecked();
  await expect(bookAddPO.ownStateRadio("Donné")).not.toBeChecked();

  await bookAddPO.ownStateRadio("Donné").click();
  await expect(bookAddPO.ownStateRadio("Possédé")).not.toBeChecked();
  await expect(bookAddPO.ownStateRadio("Vendu")).not.toBeChecked();
  await expect(bookAddPO.ownStateRadio("Donné")).toBeChecked();

  await bookAddPO.ownStateRadio("Possédé").click();
  await expect(bookAddPO.ownStateRadio("Possédé")).toBeChecked();
  await expect(bookAddPO.ownStateRadio("Vendu")).not.toBeChecked();
  await expect(bookAddPO.ownStateRadio("Donné")).not.toBeChecked();
});
