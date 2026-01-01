import { PageProps } from "https://jsr.io/@fresh/core/2.2.0/src/render.ts";
import { ContextState } from "../utils.ts";

export function AppWrapper({ Component }: PageProps<unknown, ContextState>) {
  console.log("AppWrapper");
  return (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="color-scheme" content="light dark" />
        <title>Inku Kami</title>
      </head>
      <body>
        <Component />
      </body>
    </html>
  );
}
