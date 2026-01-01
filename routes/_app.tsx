import { define } from "../utils.ts";

export default define.page(function AppWrapper({ Component }) {
  return (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta name="color-scheme" content="light dark" />
        <title>Inku Kami</title>
      </head>
      <body>
        <Component />
      </body>
    </html>
  );
});
