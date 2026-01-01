export async function hashPassword(password: string): Promise<string> {
  const salt = Deno.env.get("FRESH_PUBLIC_PASSWORD_SALT");
  const passwordAsArrayBuffer = new TextEncoder().encode(password + salt);
  const hashedPasswordAsArrayBuffer = await crypto.subtle.digest(
    "SHA-512",
    passwordAsArrayBuffer,
  );
  return new TextDecoder().decode(hashedPasswordAsArrayBuffer);
}
