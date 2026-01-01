export function WelcomeHeader() {
  return (
    <header>
      <img
        class="theme-light-only"
        src="/logo.svg"
        width="128"
        height="128"
        alt="the Inku Kami logo: an open book drawn with ink and paintbrush"
      />
      <img
        class="theme-dark-only"
        src="/logo_white.svg"
        width="128"
        height="128"
        alt="the Inku Kami logo: an open book drawn with ink and paintbrush"
      />
      <h1>Welcome to Inku Kami</h1>
    </header>
  );
}
