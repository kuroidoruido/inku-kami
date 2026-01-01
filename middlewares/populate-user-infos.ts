import { MaybeLazyMiddleware } from "https://jsr.io/@fresh/core/2.2.0/src/middlewares/mod.ts";
import { ContextState } from "../utils.ts";
import { isDefinedAndNotEmpty } from "@anthonypena/fp";
import { verifyJwt } from "../utils/jwt.utils.ts";

export function populateUserInfos(): MaybeLazyMiddleware<ContextState> {
  return async (ctx) => {
    const cookiesStr = ctx.req.headers.get("Cookie");

    if (isDefinedAndNotEmpty(cookiesStr)) {
      const cookies = Object.fromEntries(
        cookiesStr.split(";")
          .map((cookie) => cookie.trim().split("=")),
      );
      const token = cookies["InkuKamiToken"];
      if (isDefinedAndNotEmpty(token)) {
        const tokenInfos = await verifyJwt(token);
        if (tokenInfos === false) {
          return new Response("", { status: 401 });
        }
        ctx.state.user = ctx.state.user ?? {};
        ctx.state.user.email = tokenInfos.sub;
        ctx.state.user.username = tokenInfos.name;
        ctx.state.user.subscription = tokenInfos.subscription;
      }
    }

    return ctx.next();
  };
}
