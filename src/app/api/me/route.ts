import { NextResponse } from "next/server";
import { accessToken } from "@/lib/sessione";
import { ErroreSpotify, spotify } from "@/lib/spotify";

export async function GET() {
  const t = await accessToken();
  if (!t) return NextResponse.json({ collegato: false });
  try {
    const me = await spotify.me(t);
    return NextResponse.json({ collegato: true, nome: me.display_name ?? me.id, immagine: me.images?.[0]?.url });
  } catch (e) {
    console.error("[me]", e);
    // 403 in modalità sviluppo: account non tra gli utenti dell'app, oppure senza Premium.
    const motivo = e instanceof ErroreSpotify && e.status === 403 ? "spotify-403" : "spotify";
    return NextResponse.json({ collegato: false, errore: motivo });
  }
}
