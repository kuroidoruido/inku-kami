function readToggle(toggle: string) {
  return Deno.env.get(`FRESH_PUBLIC_TOGGLE_${toggle}`) === "true";
}

export function isRegisterOpen() {
  return readToggle("REGISTER_OPEN");
}
