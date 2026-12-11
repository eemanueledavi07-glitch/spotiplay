import { NextResponse, type NextRequest } from "next/server";
import { accessToken } from "@/lib/sessione";
import { ErroreSpotify } from "@/lib/spotify";
import { ATTIVITA, UMORI, combina, trovaOpzione } from "@/lib/contesto";
import { chiedeGenere, combinaRifiniture } from "@/lib/nota";
import { analizzaLibreria, generiBrano, immaginePiccola } from "@/lib/libreria";
import { scegliBrani, valuta, type Candidato } from "@/lib/selezione";
import { sondaGeneri } from "@/lib/sonda";
import { cercaNuovi } from "@/lib/nuovi";
import { casualeDa } from "@/lib/casuale";
import { descriviErroreGemini, geminiAttivo } from "@/lib/gemini";
import { sceltaConGemini } from "@/lib/scelta-gemini";

export async function POST(req: NextRequest) {
  const t = await accessToken();
  if (!t)
    return NextResponse.json(
      { errore: "Non sei collegato a Spotify" },
      { status: 401 },
    );

  const body = await req.json().catch(() => ({}));
  // Fino a due umori (es. Carico + Felice), combinati in uno.
  const idUmori: string[] = Array.isArray(body.umori)
    ? body.umori.slice(0, 2)
    : [body.umore];
  const umore = combina(
    idUmori
      .map((id) => trovaOpzione(UMORI, id))
      .filter((x): x is NonNullable<typeof x> => !!x),
  );
  const attivita = trovaOpzione(ATTIVITA, body.attivita);
  if (!umore || !attivita)
    return NextResponse.json(
      { errore: "Scegli umore e attività" },
      { status: 400 },
    );
  const nota = typeof body.nota === "string" ? body.nota.slice(0, 80) : "";
  const quota =
    typeof body.quotaNuovi === "number"
      ? Math.min(1, Math.max(0, body.quotaNuovi))
      : 0.3;
  const lunghezza = [15, 30, 50].includes(body.lunghezza) ? body.lunghezza : 30;
  // Fino a due rifiniture scelte con i suggerimenti, più il testo libero.
  const rifiniture: string[] = Array.isArray(body.rifiniture)
    ? body.rifiniture.filter((x: unknown) => typeof x === "string").slice(0, 2)
    : [];
  const filtri = combinaRifiniture(rifiniture, nota);
  const notaCompleta = filtri.testo;

  const inizio = Date.now();
  const tempo = (fase: string) =>
    console.log(
      `[genera] ${fase}: ${((Date.now() - inizio) / 1000).toFixed(1)} s`,
    );
  try {
    const lib = await analizzaLibreria(t);
    tempo("libreria pronta");

    // Generi che servono per questa richiesta: chiediamo alla ricerca Spotify per gli artisti senza generi.
    const generiDaSondare = filtri.generiBase.length
      ? filtri.generiBase.slice(0, 2)
      : [attivita.ricerche[0], umore.ricerche[0]];
    if (generiDaSondare.length)
      await sondaGeneri(
        t,
        [...lib.artisti.values()],
        [...new Set(generiDaSondare)],
      );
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
    // Stessa richiesta = stessa playlist (nello stesso giorno); "Rigenera" passa una variante diversa.
    const variante = Number.isInteger(body.variante) ? body.variante : 0;
    const rnd = casualeDa(
      [
        umore.id,
        attivita.id,
        notaCompleta.toLowerCase(),
        lunghezza,
        quota,
        variante,
        new Date().toDateString(),
      ].join("|"),
    );
    // I generi che ascolti di più: un brano di genere ignoto probabilmente è di uno di questi.
    const pesi = new Map<string, number>();
    for (const a of lib.artisti.values())
      for (const g of a.generi)
        pesi.set(g, (pesi.get(g) ?? 0) + a.brani + (a.top ? 3 : 0));
    const generiPrincipali = [...pesi.entries()]
      .sort((x, y) => y[1] - x[1])
      .slice(0, 5)
      .map(([g]) => g);

    // Con un genere preciso, se la libreria non ne ha abbastanza cerchiamo più brani nuovi di quel genere.
    let daCercare = Math.round(lunghezza * quota);
    if (chiedeGenere(filtri)) {
      const adatti = libreria.filter(
        (c) =>
          valuta(c, { umore, attivita, filtri, generiPrincipali }).livello <= 2,
      ).length;
      daCercare = Math.max(
        daCercare,
        Math.min(lunghezza, lunghezza - adatti + 5),
      );
    }
    const nuovi: Candidato[] = await cercaNuovi(
      t,
      lib,
      filtri,
      umore,
      attivita,
      daCercare,
      rnd,
    );
    tempo("brani nuovi cercati");

    const ingresso = {
      umore,
      attivita,
      filtri,
      libreria,
      nuovi,
      lunghezza,
      quotaNuovi: quota,
      casuale: rnd,
      generiPrincipali,
    };
    const r = scegliBrani(ingresso);
    tempo("scelta automatica pronta");

    if (geminiAttivo()) {
      try {
        const preferiti = [...lib.artisti.values()]
          .filter((a) => a.top)
          .map((a) => a.nome);
        const g = await sceltaConGemini(
          t,
          ingresso,
          notaCompleta,
          preferiti,
          r,
        );
        tempo("Gemini ha scelto");
        return NextResponse.json({
          ...g,
          nota: filtri.capito,
          motore: "gemini",
        });
      } catch (e) {
        console.error("[gemini]", e instanceof Error ? e.message : e);
        tempo("Gemini non disponibile, uso la scelta automatica");
        return NextResponse.json({
          ...r,
          avvisi: [
            `${descriviErroreGemini(e)}: ho usato la scelta automatica.`,
            ...r.avvisi,
          ],
          nota: filtri.capito,
          motore: "regole",
        });
      }
    }
    return NextResponse.json({ ...r, nota: filtri.capito, motore: "regole" });
  } catch (e) {
    console.error("[genera]", e);
    const status = e instanceof ErroreSpotify ? e.status : 500;
    return NextResponse.json(
      { errore: "Errore nel parlare con Spotify" },
      { status },
    );
  }
}
