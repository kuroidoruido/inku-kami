import { expect, test } from "../fixture";
import { Persona } from "../persona";
import { toPascalCase } from "../utils/string.utils";

test.describe.configure({ mode: "serial" });
test.beforeAll(async ({ storageHelper }) => {
  await storageHelper.clear();
});

test(
  "Can Signin and login",
  async (
    {
      page,
      loginPO,
      navbarPO,
      settingsPO,
      signinPO,
      signinConfirmPO,
      storageHelper,
      userToReadStackPO,
    },
    workerInfo,
  ) => {
    const username = "John" + toPascalCase(workerInfo.project.name);

    const signinRequest = page.waitForResponse(async (response) =>
      response.request().method() === "POST" &&
      response.url().includes("/api/users/signin")
    );
    await page.goto("/");

    // I start on login page
    await expect(loginPO.self()).toBeVisible();
    await expect(navbarPO.self()).not.toBeVisible();

    // I can go to signin page
    await expect(loginPO.createAccountSentence()).toBeVisible();
    await loginPO.createAccountLink().click();
    await expect(signinPO.self()).toBeVisible();
    await expect(navbarPO.self()).not.toBeVisible();

    // I can go back to login
    await expect(signinPO.alreadyHaveAccountSentence()).toBeVisible();
    await signinPO.alreadyHaveAccountLink().click();
    await expect(loginPO.self()).toBeVisible();

    // I can fill the signin form
    await loginPO.createAccountLink().click();
    await expect(signinPO.self()).toBeVisible();
    await signinPO.username().fill(username);
    await signinPO.password().fill("Doe@1234");
    await signinPO.createAccountBtn().click();

    // I see confirm message
    await expect(signinConfirmPO.title()).toBeVisible();
    await expect(signinConfirmPO.accountCreatedMessage()).toBeVisible();
    await expect(signinConfirmPO.confirmPseudo()).toContainText(username);
    await expect(signinConfirmPO.confirmLibrary()).toContainText(
      "0 livre · prête à se remplir",
    );
    await expect(signinConfirmPO.confirmAccount()).toContainText(
      "local · prêt",
    );
    await expect(navbarPO.self()).not.toBeVisible();

    // The signin request is ok
    const signinResponse = await signinRequest;
    expect(signinResponse.status()).toBe(201);
    expect(await signinResponse.json()).toHaveProperty(
      "username",
      username,
    );
    expect(Object.keys(await (signinResponse.json()))).toStrictEqual([
      "username",
    ]);

    // I see user infos in storage
    const createdUser = await storageHelper.getUser(username);
    await expect(createdUser.password).toMatch(
      /^\$argon2id\$v=19\$m=65536,t=2,p=4\$[a-zA-Z0-9+/]+\$[a-zA-Z0-9+/]+$/,
    );

    // I can go to login page
    await signinConfirmPO.goToLogin().click();
    await expect(loginPO.self()).toBeVisible();

    // I can login
    await loginPO.username().fill(username);
    await loginPO.password().fill("Doe@1234");
    await loginPO.loginBtn().click();

    // I see my home page
    await expect(userToReadStackPO.self()).toBeVisible();

    // I can go to settings - account to logout
    await navbarPO.settingsLink().click();
    await expect(settingsPO.self()).toBeVisible();
    await expect(settingsPO.accountTab()).toBeVisible();
    await expect(settingsPO.accountTab()).toHaveClass(/active/);
    await settingsPO.accountView().logoutBtn().click();
    await expect(loginPO.self()).toBeVisible();
  },
);

test("Cannot signin when toggle is disabled", async ({ loginPO, notFoundPO, page, storageHelper }) => {
  await storageHelper.setToggleFeature("signin", false);

  // I cannot access signin page
  await page.goto("/signin");
  await expect(notFoundPO.title()).toBeVisible();
  await notFoundPO.goBackHome().click();
  await expect(loginPO.self()).toBeVisible();

  // I cannot see account creation link
  await expect(loginPO.createAccountSentence()).not.toBeVisible();

  await storageHelper.setToggleFeature("signin", true);
});

test("Going / when login or not does not redirect to the same route", async ({ loginPO, page, userToReadStackPO }) => {
  // When not logged in: / redirect to /login
  await page.goto("/");
  await expect(loginPO.self()).toBeVisible();

  // login
  await loginPO.username().fill(Persona.users.John.username);
  await loginPO.password().fill(Persona.users.John.password);
  await loginPO.loginBtn().click();
  await expect(userToReadStackPO.self()).toBeVisible();

  // When not logged in: / redirect to /user/read-stack
  await page.goto("/");
  await expect(userToReadStackPO.self()).toBeVisible();
});

test("Signin: Invalid username", async ({ page, signinPO }) => {
  // username field should only accept /[a-zA-Z0-9]{5,30}/
  await page.goto("/signin");

  // required
  await signinPO.createAccountBtn().click();
  await expect(signinPO.username()).toHaveAttribute("aria-invalid", "true");
  await expect(signinPO.username()).toHaveAccessibleDescription(
    "Username field is required.",
  );
  expect(signinPO.usernameError("username-error-required")).toBeVisible();
  expect(signinPO.usernameError("username-error-required")).toHaveText(
    "Username field is required.",
  );

  // min 5 chars
  await signinPO.username().fill("Aa1");
  await signinPO.createAccountBtn().click();
  await expect(signinPO.username()).toHaveAttribute("aria-invalid", "true");
  await expect(signinPO.username()).toHaveAccessibleDescription(
    "Username should have at least 5 characters.",
  );
  expect(signinPO.usernameError("username-error-min-5-chars")).toBeVisible();
  expect(signinPO.usernameError("username-error-min-5-chars")).toHaveText(
    "Username should have at least 5 characters.",
  );

  // max 30 chars
  await signinPO.username().fill(`Aa1${new Array(28).fill("b").join("")}`);
  await signinPO.createAccountBtn().click();
  await expect(signinPO.username()).toHaveAttribute("aria-invalid", "true");
  await expect(signinPO.username()).toHaveAccessibleDescription(
    "Username should have at max 30 characters.",
  );
  expect(signinPO.usernameError("username-max-30-chars")).toBeVisible();
  expect(signinPO.usernameError("username-max-30-chars")).toHaveText(
    "Username should have at max 30 characters.",
  );

  // no special characters
  const specialChars = [
    "@",
    "/",
    "\\",
    ";",
    "-",
    "!",
    "=",
    "`",
    "_",
    ".",
    "+",
    ")",
    "(",
    "{",
    "}",
  ];
  for (const c of specialChars) {
    await signinPO.username().fill("AAaa1" + c);
    await signinPO.createAccountBtn().click();
    await expect(signinPO.username()).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(signinPO.username()).toHaveAccessibleDescription(
      "Username should not contains special characters.",
    );
    expect(signinPO.usernameError("username-special-chars"))
      .toBeVisible();
    expect(signinPO.usernameError("username-special-chars")).toHaveText(
      "Username should have at least 1 special characters.",
    );
  }
});

test("Signin: Invalid password", async ({ page, signinPO }) => {
  // password field should only accept /.{8,150}/
  await page.goto("/signin");

  // required
  await signinPO.createAccountBtn().click();
  await expect(signinPO.password()).toHaveAttribute("aria-invalid", "true");
  await expect(signinPO.password()).toHaveAccessibleDescription(
    "Password field is required.",
  );
  expect(signinPO.passwordError("password-error-required")).toBeVisible();
  expect(signinPO.passwordError("password-error-required")).toHaveText(
    "Password field is required.",
  );

  // min 8 chars
  await signinPO.password().fill("Aa1");
  await signinPO.createAccountBtn().click();
  await expect(signinPO.password()).toHaveAttribute("aria-invalid", "true");
  await expect(signinPO.password()).toHaveAccessibleDescription(
    "Password should have at least 8 characters.",
  );
  expect(signinPO.passwordError("password-error-min-8-chars")).toBeVisible();
  expect(signinPO.passwordError("password-error-min-8-chars")).toHaveText(
    "Password should have at least 8 characters.",
  );

  // max 150 chars
  await signinPO.password().fill(`Aa1${new Array(148).fill("b").join("")}`);
  await signinPO.createAccountBtn().click();
  await expect(signinPO.password()).toHaveAttribute("aria-invalid", "true");
  await expect(signinPO.password()).toHaveAccessibleDescription(
    "Password should have at max 150 characters.",
  );
  expect(signinPO.passwordError("password-max-150-chars")).toBeVisible();
  expect(signinPO.passwordError("password-max-150-chars")).toHaveText(
    "Password should have at max 150 characters.",
  );

  // lowercase
  await signinPO.password().fill("AAAAA1111.");
  await signinPO.createAccountBtn().click();
  await expect(signinPO.password()).toHaveAttribute("aria-invalid", "true");
  await expect(signinPO.password()).toHaveAccessibleDescription(
    "Password field require at least 1 lowercase letter.",
  );
  expect(signinPO.passwordError("username-error-lowercase-missing"))
    .toBeVisible();
  expect(signinPO.passwordError("username-error-lowercase-missing"))
    .toHaveText(
      "Password field require at least 1 lowercase letter.",
    );

  // uppercase
  await signinPO.password().fill("aaaa1111.");
  await signinPO.createAccountBtn().click();
  await expect(signinPO.password()).toHaveAttribute("aria-invalid", "true");
  await expect(signinPO.password()).toHaveAccessibleDescription(
    "Password field require at least 1 uppercase letter.",
  );
  expect(signinPO.passwordError("username-error-uppercase-missing"))
    .toBeVisible();
  expect(signinPO.passwordError("username-error-uppercase-missing"))
    .toHaveText(
      "Password field require at least 1 uppercase letter.",
    );

  // number
  await signinPO.password().fill("aaaaAAAA.");
  await signinPO.createAccountBtn().click();
  await expect(signinPO.password()).toHaveAttribute("aria-invalid", "true");
  await expect(signinPO.password()).toHaveAccessibleDescription(
    "Password field require at least 1 number character.",
  );
  expect(signinPO.passwordError("username-error-number-missing"))
    .toBeVisible();
  expect(signinPO.passwordError("username-error-number-missing")).toHaveText(
    "Password field require at least 1 number character.",
  );

  // special character
  await signinPO.password().fill("aaaaAAAA1");
  await signinPO.createAccountBtn().click();
  await expect(signinPO.password()).toHaveAttribute("aria-invalid", "true");
  await expect(signinPO.password()).toHaveAccessibleDescription(
    "Password field require at least 1 special character.",
  );
  expect(signinPO.passwordError("username-error-special-char-missing"))
    .toBeVisible();
  expect(signinPO.passwordError("username-error-special-char-missing"))
    .toHaveText(
      "Password field require at least 1 special character.",
    );
});

test(
  "Cannot Signin with an existing login name (+ rate limiting)",
  async ({ browserName, page, loginPO, signinPO }, workerInfo) => {
    test.skip(
      browserName !== "firefox",
      "Cannot have multiple tests like that",
    );
    const username = "John" + toPascalCase(workerInfo.project.name);
    await page.goto("/");

    // I can navigate to the login page
    await expect(loginPO.self()).toBeVisible();
    await loginPO.createAccountLink().click();

    // I can fill the form
    await expect(signinPO.self()).toBeVisible();
    await signinPO.username().fill(username);
    await signinPO.password().fill("Doe@1234");

    // I can try 5 times to create a user
    for (let i = 0; i < 5; i++) {
      const signinRequest = page.waitForResponse((response) =>
        response.request().method() === "POST" &&
        response.url().includes("/api/users/signin")
      );
      await signinPO.createAccountBtn().click();
      const signinResponse = await signinRequest;
      expect(signinResponse.status()).toBe(403);
      expect(await signinResponse.json()).toStrictEqual({
        "error": "Username already used.",
      });
      await await expect(signinPO.username()).toHaveAttribute(
        "aria-invalid",
        "true",
      );
      await expect(signinPO.username()).toHaveAccessibleDescription(
        "Username already used.",
      );
      expect(signinPO.usernameError("username-used"))
        .toBeVisible();
      expect(signinPO.usernameError("username-used")).toHaveText(
        "Username already used.",
      );
    }

    // I need to wait 5min before trying again because of rate limiting
    const signinRequest = page.waitForResponse((response) =>
      response.request().method() === "POST" &&
      response.url().includes("/api/users/signin")
    );
    await signinPO.createAccountBtn().click();
    const signinResponse = await signinRequest;
    expect(signinResponse.status()).toBe(429);
    expect(await signinResponse.text()).toStrictEqual("");
    await expect(signinPO.formError()).toHaveText(
      "Wait 5min and try again",
    );
  },
);
