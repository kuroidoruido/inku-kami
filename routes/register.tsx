import { isDefined, isNotDefined, isNotDefinedOrEmpty } from "@anthonypena/fp";
import { define } from "../utils.ts";
import { hashPassword } from "../utils/hash.utils.ts";

import "./index.css";
import { buildJwt } from "../utils/jwt.utils.ts";
import { isRegisterOpen } from "../utils/toggles.utils.ts";
import { WelcomeHeader } from "../components/WelcomeHeader.tsx";

type ErrorState = {
  error?: "missing-required-field" | "already-existing-email";
};

type State = ErrorState;

export const handler = define.handlers<State>({
  async POST(ctx) {
    const form = await ctx.req.formData();
    const email = form.get("email")?.toString();
    const username = form.get("username")?.toString();
    const password = form.get("password")?.toString();

    if (
      isNotDefinedOrEmpty(email) || isNotDefinedOrEmpty(username) ||
      isNotDefinedOrEmpty(password)
    ) {
      console.info("Failed to register: missing-required-field");
      return { data: { error: "missing-required-field" } };
    }

    const kv = await Deno.openKv();
    const existingUserInfos = await kv.get<UserInfos>([
      "users",
      encodeURI(email),
    ]);
    if (isDefined(existingUserInfos?.value)) {
      console.info("Failed to register: already-existing-email");
      return { data: { error: "already-existing-email" } };
    }

    const passwordHash = await hashPassword(password);
    const userInfos: UserInfos = {
      email,
      password: passwordHash,
      username,
      subscription: "free",
    };
    kv.set(["users", encodeURI(email)], userInfos);

    const headers = new Headers();
    headers.set("location", "/");
    return new Response(null, { status: 303, headers });
  },
});

export default define.page<typeof handler>(function Register(ctx) {
  console.log("ctx.state ", ctx.state);

  if (!isRegisterOpen()) {
    const headers = new Headers();
    headers.set("location", "/");
    return new Response("", { status: 303, headers });
  }

  return (
    <>
      <WelcomeHeader />
      <main>
        <ShowErrors error={ctx.data.error} />
        <RegisterForm />
      </main>
    </>
  );
});

export function ShowErrors({ error }: Pick<ErrorState, "error">) {
  switch (error) {
    case "missing-required-field":
      return <p class="error">Missing required field</p>;
    case "already-existing-email":
      return <p class="error">Already existing account</p>;
    default:
      return "";
  }
}

export function RegisterForm() {
  return (
    <>
      <form method="POST">
        <fieldset>
          <label>Email:</label>
          <input
            type="text"
            id="email"
            name="email"
            placeholder="john.doe@email.com"
          />
        </fieldset>
        <fieldset>
          <label>Username:</label>
          <input
            type="text"
            id="username"
            name="username"
            placeholder="johnDoe123"
          />
        </fieldset>
        <fieldset>
          <label>Password:</label>
          <input
            type="password"
            id="password"
            name="password"
            placeholder="password"
          />
        </fieldset>
        <button type="submit">Register</button>
      </form>
      <p>
        <a href="/">Login</a>
      </p>
    </>
  );
}
