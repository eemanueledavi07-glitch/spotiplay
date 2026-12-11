import { NextResponse, type NextRequest } from "next/server";
import { accessToken } from "@/lib/sessione";
import { ErroreSpotify, entro, inParallelo, spotify, type Brano } from "@/lib/spotify";
import { ATTIVITA, UMORI, trovaOpzione } from "@/lib/contesto";
import { interpretaNota } from "@/lib/nota";
import { analizzaLibreria, annoDi, chiaveBrano, generiBrano, immaginePiccola } from "@/lib/libreria";
import { scegliBrani, type Candidato } from "@/lib/selezione";
import { generiNoti } from "@/lib/artisti-noti";
import { sondaGeneri } from "@/lib/sonda";
import { descriviErroreGemini, geminiAttivo } from "@/lib/gemini";
import { sceltaConGemini } from "@/lib/scelta-gemini";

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

  const inizio = Date.now();
  const tempo = (fase: string) => console.log(`[genera] ${fase}: ${((Date.now() - inizio) / 1000).toFixed(1)} s`);
  try {
    const lib = await analizzaLibreria(t);
    tempo("libreria pronta");

    // Generi che servono per questa richiesta: chiediamo alla ricerca Spotify per gli artisti senza generi.
    const generiDaSondare = filtri.generiBase.length ? filtri.generiBase.slice(0, 2) : [attivita.ricerche[0], umore.ricerche[0]];
    if (generiDaSondare.length) await sondaGeneri(t, [...lib.artisti.values()], [...new Set(generiDaSondare)]);
    tempo("generi verificati");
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
      const risultati = await entro(
        inParallelo(query, 4, ({ q, off }) => spotify.cercaBrani(t, q, off).catch(() => [] as Brano[])),
        8000,
        query.map(() => [] as Brano[]),
      );

      // Il genere cercato vale come genere del brano trovato (la ricerca lo filtra davvero).
      const unici = new Map<string, Brano>();
      const generiDaRicerca = new Map<string, string[]>();
      risultati.forEach((lista, k) => {
        const g = query[k].q.match(/genre:"([^"]+)"/)?.[1];
        for (const b of lista) {
          if (!b?.id || !b.artists?.length) continue;
          const chiave = chiaveBrano(b);
          if (!unici.has(chiave)) unici.set(chiave, b);
          if (g) generiDaRicerca.set(chiave, [...(generiDaRicerca.get(chiave) ?? []), g]);
        }
      });
      const daConoscere = [...new Set([...unici.values()].map((b) => b.artists[0].id))].filter((id) => !lib.artisti.has(id)).slice(0, 50);
      await entro(inParallelo(daConoscere, 4, async (id) => {
        try {
          const a = await spotify.artista(t, id);
          const generi = a.genres?.length ? a.genres : (generiNoti(a.name) ?? []);
          lib.artisti.set(id, { id, nome: a.name, generi, brani: 0, top: false });
        } catch {
          /* ignora */
        }
      }), 6000, undefined);
      tempo("brani nuovi cercati");
      nuovi = [...unici.entries()].map(([chiave, b]) => ({
        brano: b,
        chiave,
        // Se conosciamo già i generi dell'artista valgono quelli; altrimenti quello della ricerca che l'ha trovato.
        generi: generiBrano(lib, b).length ? generiBrano(lib, b) : [...new Set(generiDaRicerca.get(chiave) ?? [])],
        anno: annoDi(b),
        playlist: [],
        affinita: 0,
        copertina: immaginePiccola(b.album?.images),
      }));
    }

    const ingresso = { umore, attivita, filtri, libreria, nuovi, lunghezza, quotaNuovi: quota };
    const r = scegliBrani(ingresso);
    tempo("scelta automatica pronta");

    if (geminiAttivo()) {
      try {
        const preferiti = [...lib.artisti.values()].filter((a) => a.top).map((a) => a.nome);
        const g = await sceltaConGemini(t, ingresso, nota, preferiti, r);
        tempo("Gemini ha scelto");
        return NextResponse.json({ ...g, nota: filtri.capito, motore: "gemini" });
      } catch (e) {
        console.error("[gemini]", e instanceof Error ? e.message : e);
        tempo("Gemini non disponibile, uso la scelta automatica");
        return NextResponse.json({ ...r, avvisi: [`${descriviErroreGemini(e)}: ho usato la scelta automatica.`, ...r.avvisi], nota: filtri.capito, motore: "regole" });
      }
    }
    return NextResponse.json({ ...r, nota: filtri.capito, motore: "regole" });
  } catch (e) {
    console.error("[genera]", e);
    const status = e instanceof ErroreSpotify ? e.status : 500;
    return NextResponse.json({ errore: "Errore nel parlare con Spotify" }, { status });
  }
}
