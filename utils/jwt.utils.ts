import * as jose from "@panva/jose";
import { JWSSignatureVerificationFailed } from "@panva/jose/errors";

function getSecret() {
  return new TextEncoder().encode(Deno.env.get("FRESH_PUBLIC_JWT_SECRET"));
}

const JWT_ALG = "HS512";

export interface TokenInfos {
  sub: string;
  name: string;
  subscription: UserInfos["subscription"];
}

export function buildJwt(user: UserInfos): Promise<string> {
  return new jose.SignJWT(
    {
      sub: user.email,
      "name": user.username,
      subscription: user.subscription,
    } satisfies TokenInfos,
  )
    .setProtectedHeader({ alg: JWT_ALG, typ: "jwt" })
    .setIssuedAt()
    .setExpirationTime("5d")
    .sign(getSecret());
}

export async function verifyJwt(token: string): Promise<TokenInfos | false> {
  try {
    const result = await jose.jwtVerify<TokenInfos>(token, getSecret(), {
      maxTokenAge: "5d",
      typ: "jwt",
      algorithms: [JWT_ALG],
    });
    return result?.payload ?? false;
  } catch (err) {
    if (err instanceof JWSSignatureVerificationFailed) {
      return false;
    }
    throw err;
  }
}
