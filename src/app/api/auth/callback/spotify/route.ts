import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { origineApp, scambiaCodice } from "@/lib/spotify";
import { salvaToken } from "@/lib/sessione";

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const code = params.get("code");
  const state = params.get("state");
  const jar = await cookies();
  const atteso = jar.get("spotiplay_state")?.value;
  jar.delete("spotiplay_state");

  const home = new URL("/", origineApp());
  const fallisci = (motivo: string) => {
    console.warn(`[login] non riuscito: ${motivo}`);
    home.searchParams.set("errore", motivo);
    return NextResponse.redirect(home);
  };

  if (params.get("error")) return fallisci(`spotify-${params.get("error")}`);
  if (!code) return fallisci("codice-mancante");
  if (!atteso) return fallisci("stato-mancante");
  if (state !== atteso) return fallisci("stato-diverso");
  try {
    await salvaToken(await scambiaCodice(code));
  } catch (e) {
    console.error("[login] scambio del codice fallito:", e);
    return fallisci("token");
  }
  return NextResponse.redirect(home);
}
