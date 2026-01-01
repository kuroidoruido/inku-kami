import { define } from "../utils.ts";

export default define.page(function Home(ctx) {
  return (
    <>
      <header>
        <h1>Welcome back {ctx.state.user.username}</h1>
      </header>
    </>
  );
});
