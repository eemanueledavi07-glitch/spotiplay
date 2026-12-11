import { NextResponse, type NextRequest } from "next/server";
import { accessToken } from "@/lib/sessione";
import { spotify, ErroreSpotify } from "@/lib/spotify";

export async function POST(req: NextRequest) {
  const t = await accessToken();
  if (!t) return NextResponse.json({ errore: "Non sei collegato a Spotify" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const uris: string[] = Array.isArray(body.uris)
    ? body.uris.filter((u: unknown) => typeof u === "string" && u.startsWith("spotify:track:"))
    : [];
  const nome = typeof body.nome === "string" && body.nome.trim() ? body.nome.trim().slice(0, 100) : "Spotiplay";
  if (!uris.length) return NextResponse.json({ errore: "Nessun brano" }, { status: 400 });

  try {
    const pl = await spotify.creaPlaylist(t, nome, "Creata con Spotiplay in base a umore e attività");
    await spotify.aggiungiBrani(t, pl.id, uris);
    return NextResponse.json({ url: pl.external_urls.spotify });
  } catch (e) {
    console.error(e);
    const status = e instanceof ErroreSpotify ? e.status : 500;
    return NextResponse.json({ errore: "Non sono riuscito a creare la playlist" }, { status });
  }
}
