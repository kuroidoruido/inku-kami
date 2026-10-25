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
