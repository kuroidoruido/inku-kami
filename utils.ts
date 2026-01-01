import { createDefine } from "fresh";

// This specifies the type of "ctx.state" which is used to share
// data among middlewares, layouts and routes.
export interface ContextState {
  user: Pick<UserInfos, "username" | "email" | "subscription">;
}

export const define = createDefine<ContextState>();
