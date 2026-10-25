import { expect, test } from "../fixture";
import { Persona } from "../persona";

test.describe.configure({ mode: "serial" });
test.beforeAll(async ({ storageHelper }) => {
  await storageHelper.clear();
});

const UUID_V7_PATTERN =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/;

test("Can login with valid credentials", async ({ usersAuthApi }) => {
  const loginRes = await usersAuthApi.login(Persona.users.John);

  expect(loginRes.status()).toBe(200);
  const { username, accessToken } = await loginRes.json();
  expect(username).toBe(Persona.users.John.username);
  expect(accessToken).toMatch(UUID_V7_PATTERN);
});

test("Cannot login with wrong password", async ({ usersAuthApi }) => {
  const loginRes = await usersAuthApi.login({
    username: Persona.users.John.username,
    password: Persona.users.John.password + "_wrong",
  });
  expect(loginRes.status()).toBe(401);
  expect(await loginRes.text()).toBe("");
});

test("Can get token info with valid token", async ({ storageHelper, usersAuthApi }) => {
  const token = await storageHelper.createToken(Persona.users.John);

  const tokenInfoRes = await usersAuthApi.tokenInfo(token.accessToken);
  expect(tokenInfoRes.status()).toBe(200);
  const tokenInfoResBody = await tokenInfoRes.json();
  expect(tokenInfoResBody.username).toBe(token.username);
  expect(tokenInfoResBody.expires).toBeGreaterThan(1);
});

test("Cannot get token info with expired token", async ({ storageHelper, usersAuthApi }) => {
  const token = await storageHelper.createToken(Persona.users.John, -1);

  const tokenInfoRes = await usersAuthApi.tokenInfo(token.accessToken);
  expect(tokenInfoRes.status()).toBe(401);
});
