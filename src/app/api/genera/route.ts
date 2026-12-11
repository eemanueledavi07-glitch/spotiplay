import { NextResponse, type NextRequest } from "next/server";
import { accessToken } from "@/lib/sessione";
import { ErroreSpotify, inParallelo, spotify, type Brano } from "@/lib/spotify";
import { ATTIVITA, UMORI, trovaOpzione } from "@/lib/contesto";
import { interpretaNota } from "@/lib/nota";
import { analizzaLibreria, annoDi, chiaveBrano, generiBrano, immaginePiccola } from "@/lib/libreria";
import { scegliBrani, type Candidato } from "@/lib/selezione";

export async function POST(req: NextRequest) {
  const t = await accessToken();
  if (!t) return NextResponse.json({ errore: "Non sei collegato a Spotify" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const umore = trovaOpzione(UMORI, body.umore);
  const attivita = trovaOpzione(ATTIVITA, body.attivita);
  if (!umore || !attivita) return NextResponse.json({ errore: "Scegli umore e attività" }, { status: 400 });
  const nota = typeof body.nota === "string" ? body.nota.slice(0, 80) : "";
  const quota = typeof body.quotaNuovi === "number" ? Math.min(1, Math.max(0, body.quotaNuovi)) : 0.3;
  const lunghezza = [15, 30, 50].includes(body.lunghezza) ? body.lunghezza : 30;
  const filtri = interpretaNota(nota);

  try {
    const lib = await analizzaLibreria(t);
    const libreria: Candidato[] = lib.brani.map((b) => ({
      brano: b.brano,
      chiave: b.chiave,
      generi: generiBrano(lib, b.brano),
      anno: b.anno,
      playlist: b.playlist,
      affinita: b.affinita,
      copertina: immaginePiccola(b.brano.album?.images),
    }));

    // Brani nuovi: solo se richiesti. Ricerca per genere (dalla nota se c'è, altrimenti dal contesto),
    // poi leggiamo i generi dei loro artisti per scartare quelli fuori tema.
    let nuovi: Candidato[] = [];
    if (quota > 0) {
      const generiRicerca = filtri.ricerche.length
        ? filtri.ricerche
        : [...new Set([...attivita.ricerche.slice(0, 2), ...umore.ricerche.slice(0, 2)])];
      const anni = filtri.anni ? ` year:${filtri.anni[0]}-${filtri.anni[1]}` : "";
      const query = generiRicerca.slice(0, 6).flatMap((g) => [0, 10 + Math.floor(Math.random() * 30)].map((off) => ({ q: `genre:"${g}"${anni}`, off })));
      if (filtri.parole.length) query.push({ q: filtri.parole.join(" ") + anni, off: 0 });
      const risultati = (await inParallelo(query, 4, ({ q, off }) => spotify.cercaBrani(t, q, off).catch(() => [] as Brano[]))).flat();

      const unici = new Map<string, Brano>();
      for (const b of risultati) if (b?.id && b.artists?.length && !unici.has(chiaveBrano(b))) unici.set(chiaveBrano(b), b);
      const daConoscere = [...new Set([...unici.values()].map((b) => b.artists[0].id))].filter((id) => !lib.artisti.has(id)).slice(0, 50);
      await inParallelo(daConoscere, 4, async (id) => {
        try {
          const a = await spotify.artista(t, id);
          lib.artisti.set(id, { id, nome: a.name, generi: a.genres ?? [], brani: 0, top: false });
        } catch {
          /* ignora */
        }
      });
      nuovi = [...unici.entries()].map(([chiave, b]) => ({
        brano: b,
        chiave,
        generi: generiBrano(lib, b),
        anno: annoDi(b),
        playlist: [],
        affinita: 0,
        copertina: immaginePiccola(b.album?.images),
      }));
    }

    const r = scegliBrani({ umore, attivita, filtri, libreria, nuovi, lunghezza, quotaNuovi: quota });
    return NextResponse.json({ ...r, nota: filtri.capito });
  } catch (e) {
    console.error("[genera]", e);
    const status = e instanceof ErroreSpotify ? e.status : 500;
    return NextResponse.json({ errore: "Errore nel parlare con Spotify" }, { status });
  }
}
