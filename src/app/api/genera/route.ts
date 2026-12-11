import { NextResponse, type NextRequest } from "next/server";
import { accessToken } from "@/lib/sessione";
import { spotify, ErroreSpotify, type Brano } from "@/lib/spotify";
import { ATTIVITA, UMORI, trovaOpzione } from "@/lib/contesto";
import { scegliBrani } from "@/lib/selezione";

export async function POST(req: NextRequest) {
  const t = await accessToken();
  if (!t) return NextResponse.json({ errore: "Non sei collegato a Spotify" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const umore = trovaOpzione(UMORI, body.umore);
  const attivita = trovaOpzione(ATTIVITA, body.attivita);
  if (!umore || !attivita) return NextResponse.json({ errore: "Scegli umore e attività" }, { status: 400 });
  const nota = typeof body.nota === "string" ? body.nota.trim().slice(0, 80) : "";
  const quota = typeof body.quotaAggiunte === "number" ? body.quotaAggiunte : 0.3;

  try {
    const ricerche = [...new Set([...umore.ricerche, ...attivita.ricerche])].map((g) =>
      spotify.cercaBrani(t, `genre:"${g}"`, Math.floor(Math.random() * 40)).catch(() => [] as Brano[]),
    );
    if (nota) ricerche.push(spotify.cercaBrani(t, nota).catch(() => [] as Brano[]));

    const [artistiMedio, artistiBreve, braniMedio, braniBreve, salvati, ...risultati] = await Promise.all([
      spotify.topArtisti(t, "medium_term"),
      spotify.topArtisti(t, "short_term"),
      spotify.topBrani(t, "medium_term"),
      spotify.topBrani(t, "short_term"),
      spotify.braniSalvati(t),
      ...ricerche,
    ]);

    const brani = scegliBrani({
      umore,
      attivita,
      topArtisti: [...artistiBreve, ...artistiMedio],
      braniLibreria: [...braniBreve, ...braniMedio, ...salvati],
      candidatiAggiunte: risultati.flat(),
      quotaAggiunte: quota,
    });
    return NextResponse.json({ brani });
  } catch (e) {
    console.error(e);
    const status = e instanceof ErroreSpotify ? e.status : 500;
    return NextResponse.json({ errore: "Errore nel parlare con Spotify" }, { status });
  }
}
