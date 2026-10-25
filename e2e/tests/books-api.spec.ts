import { expect, test } from "../fixture";
import { Persona } from "../persona";

test.beforeAll(async ({ storageHelper }) => {
    await storageHelper.clear();
});

test("cannot get book without be authenticated", async ({ booksApi }) => {
    const bookRes = await booksApi.getBooks(Persona.users.John.username, null);

    expect(bookRes.status()).toBe(401);
});

test("can get book with correct token", async ({ booksApi, usersAuthApi }) => {
    const loginRes = await usersAuthApi.login(Persona.users.John);
    const { username, accessToken } = await loginRes.json();

    const bookRes = await booksApi.getBooks(username, accessToken);

    expect(bookRes.status()).toBe(200);
    const { books } = await bookRes.json();
    expect(books).toHaveLength(7);
});

test("cannot get book of another user", async ({ booksApi, usersAuthApi }) => {
    const loginRes = await usersAuthApi.login(Persona.users.Jane);
    const { accessToken } = await loginRes.json();

    const res = await booksApi.getBooks(
        Persona.users.John.username,
        accessToken,
    );

    expect(res.status()).toBe(403);
});

test("can get book pre-filtered", async ({ booksApi, usersAuthApi }) => {
    const loginRes = await usersAuthApi.login(Persona.users.John);
    const { username, accessToken } = await loginRes.json();

    const bookRes = await booksApi.getBooks(
        username,
        accessToken,
        [booksApi.BooksFilters.state("pending")],
    );

    expect(bookRes.status()).toBe(200);
    const { books } = await bookRes.json();
    expect(books).toHaveLength(3);
});
