// Token Spotify salvato in un cookie httpOnly. Va usato solo nei Route Handler,
// perché il rinnovo del token deve poter riscrivere il cookie.
import { cookies } from "next/headers";
import { rinnovaToken, type Token } from "./spotify";

const COOKIE = "spotiplay_token";
const UN_MESE = 60 * 60 * 24 * 30;

export async function salvaToken(t: Token) {
  (await cookies()).set(COOKIE, JSON.stringify(t), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: UN_MESE,
  });
}

export async function cancellaToken() {
  (await cookies()).delete(COOKIE);
}

/** Restituisce un access token valido, rinnovandolo se scade entro un minuto. */
export async function accessToken(): Promise<string | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  let t: Token;
  try {
    t = JSON.parse(raw);
  } catch {
    return null;
  }
  if (Date.now() < t.expires_at - 60_000) return t.access_token;
  try {
    const nuovo = await rinnovaToken(t);
    await salvaToken(nuovo);
    return nuovo.access_token;
  } catch {
    await cancellaToken();
    return null;
  }
}
