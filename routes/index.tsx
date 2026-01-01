import { isNotDefined, isNotDefinedOrEmpty } from "@anthonypena/fp";
import { define } from "../utils.ts";
import { hashPassword } from "../utils/hash.utils.ts";
import { addDays, endOfToday } from "date-fns";

import "./index.css";
import { buildJwt } from "../utils/jwt.utils.ts";
import { isRegisterOpen } from "../utils/toggles.utils.ts";
import { WelcomeHeader } from "../components/WelcomeHeader.tsx";

type ErrorState = {
  error?: "no-user-password" | "no-user-infos" | "wrong-password";
};

type State = ErrorState;

export const handler = define.handlers<State>({
  async POST(ctx) {
    const form = await ctx.req.formData();
    const email = form.get("email")?.toString();
    const password = form.get("password")?.toString();

    if (isNotDefinedOrEmpty(email) || isNotDefinedOrEmpty(password)) {
      console.info("Failed to login: no-user-password");
      return { data: { error: "no-user-password" } };
    }

    const kv = await Deno.openKv();
    const userInfos = await kv.get<UserInfos>(["users", encodeURI(email)]);
    if (isNotDefined(userInfos?.value)) {
      console.info("Failed to login: no-user-infos");
      return { data: { error: "no-user-infos" } };
    }

    const passwordHash = await hashPassword(password);
    if (userInfos.value.password !== passwordHash) {
      console.info("Failed to login: wrong-password");
      return { data: { error: "wrong-password" } };
    }

    const headers = new Headers();
    headers.set("location", "/home");
    const expires = addDays(endOfToday(), 5);
    const cookieParts = [
      ["InkuKamiToken", await buildJwt(userInfos.value)],
      ["SameSite", "Strict"],
      ["Path", "/"],
      ["Expires", expires.toDateString()],
    ].map((part) => part.join("=")).join("; ");
    console.log({ cookieParts });
    headers.append("Set-Cookie", cookieParts);
    return new Response(null, { status: 303, headers });
  },
});

export default define.page<typeof handler>(function Index(ctx) {
  console.log("ctx.state ", ctx.state);

  return (
    <>
      <WelcomeHeader />
      <main>
        <ShowErrors error={ctx.data.error} />
        <LoginForm />
      </main>
    </>
  );
});

export function ShowErrors({ error }: Pick<ErrorState, "error">) {
  switch (error) {
    case "no-user-infos":
    case "no-user-password":
    case "wrong-password":
      return <p class="error">Verify your email/password</p>;
    default:
      return "";
  }
}

export function LoginForm() {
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
          <label>Password:</label>
          <input
            type="password"
            id="password"
            name="password"
            placeholder="password"
          />
        </fieldset>
        <button type="submit">Login</button>
      </form>
      {isRegisterOpen() && (
        <p>
          <a href="/register">Create an account</a>
        </p>
      )}
    </>
  );
}
