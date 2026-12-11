import { NextResponse } from "next/server";
import { permessiMancanti, sessione } from "@/lib/sessione";
import { ErroreSpotify, spotify } from "@/lib/spotify";

export async function GET() {
  const s = await sessione();
  if (!s) return NextResponse.json({ collegato: false });
  // Chi ha fatto login con una versione precedente non ha il permesso di leggere le playlist.
  if (permessiMancanti(s).length) return NextResponse.json({ collegato: false, errore: "nuovi-permessi" });
  try {
    const me = await spotify.me(s.access_token);
    return NextResponse.json({ collegato: true, nome: me.display_name ?? me.id, immagine: me.images?.[0]?.url });
  } catch (e) {
    console.error("[me]", e);
    // 403 in modalità sviluppo: account non tra gli utenti dell'app, oppure senza Premium.
    const motivo = e instanceof ErroreSpotify && e.status === 403 ? "spotify-403" : "spotify";
    return NextResponse.json({ collegato: false, errore: motivo });
  }
}
