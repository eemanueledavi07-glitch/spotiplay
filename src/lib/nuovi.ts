// Brani nuovi da proporre. Si parte da artisti affidabili: quelli che ascolti e quelli dell'elenco
// interno adatti alla richiesta. La ricerca per genere da sola dava risultati incoerenti (es. rap russo
// per "hip hop americano"), quindi da lì teniamo solo brani di artisti che conosciamo.
import { entro, inParallelo, spotify, type Brano } from "./spotify";
import { artistiNoti } from "./artisti-noti";
import {
  annoDi,
  chiaveBrano,
  generiBrano,
  immaginePiccola,
  type Libreria,
} from "./libreria";
import { normalizza, valutaNota, type Filtri } from "./nota";
import type { Opzione } from "./contesto";
import type { Candidato } from "./selezione";
import { soloLatino } from "./casuale";

type Artista = {
  id?: string;
  nome: string;
  generi: string[];
  tuo: boolean;
  punti: number;
};

function adatto(
  a: { nome: string; generi: string[] },
  filtri: Filtri,
  umore: Opzione,
  attivita: Opzione,
): number {
  if (filtri.alternative?.length)
    return Math.max(
      ...filtri.alternative.map((f) => adatto(a, f, umore, attivita)),
    );
  const conNota = filtri.generi.length > 0 || !!filtri.anni;
  if (conNota) {
    const n = valutaNota(
      { ...filtri, anni: undefined, parole: [] },
      { generi: a.generi, testo: "" },
    );
    if (!n.ok || n.sconosciuto || (filtri.generi.length && n.punti === 0))
      return -1;
  }
  const g = a.generi.join(" ");
  let p = 0;
  if (attivita.generi.some((x) => g.includes(x))) p += 1.5;
  if (umore.generi.some((x) => g.includes(x))) p += 1;
  return conNota ? p + 2 : p;
}

export async function cercaNuovi(
  t: string,
  lib: Libreria,
  filtri: Filtri,
  umore: Opzione,
  attivita: Opzione,
  quanti: number,
  rnd: () => number,
): Promise<Candidato[]> {
  if (quanti <= 0) return [];
  const anni = filtri.anni ? ` year:${filtri.anni[0]}-${filtri.anni[1]}` : "";
  const chiaviLibreria = new Set(lib.brani.map((b) => b.chiave));
  const nomiTuoi = new Set(
    [...lib.artisti.values()].map((a) => normalizza(a.nome)),
  );

  // 1. Artisti adatti: i tuoi (prima i più ascoltati) e quelli dell'elenco interno che non hai.
  const tuoi: Artista[] = [...lib.artisti.values()]
    .filter((a) => a.generi.length)
    .map((a) => ({
      id: a.id,
      nome: a.nome,
      generi: a.generi,
      tuo: true,
      punti:
        adatto({ nome: a.nome, generi: a.generi }, filtri, umore, attivita) +
        (a.top ? 1 : 0) +
        Math.min(a.brani, 5) * 0.2,
    }))
    .filter((a) => a.punti > 0.5);
  const noti: Artista[] = artistiNoti()
    .filter((a) => !nomiTuoi.has(normalizza(a.nome)))
    .map((a) => ({
      nome: a.nome,
      generi: a.generi,
      tuo: false,
      punti: adatto(a, filtri, umore, attivita),
    }))
    .filter((a) => a.punti > 0.5);
  const ordina = (l: Artista[]) =>
    l
      .map((a) => ({ a, o: a.punti + rnd() * 1.5 }))
      .sort((x, y) => y.o - x.o)
      .map((x) => x.a);
  // Metà da artisti che già ascolti (brani loro che non hai), metà da artisti nuovi ma affini.
  // Se i tuoi artisti adatti sono pochi, il resto dei posti va agli artisti dell'elenco.
  const quantiArtisti = Math.min(20, Math.max(4, Math.ceil(quanti * 0.8)));
  const daTuoi = ordina(tuoi).slice(0, Math.ceil(quantiArtisti / 2));
  const scelti = [
    ...daTuoi,
    ...ordina(noti).slice(0, quantiArtisti - daTuoi.length + 2),
  ];

  // 2. Per ogni artista, la ricerca Spotify dei suoi brani.
  const risultati = await entro(
    inParallelo(scelti, 4, (a) =>
      spotify
        .cercaBrani(
          t,
          `artist:"${a.nome.replace(/"/g, "")}"${anni}`,
          rnd() < 0.5 ? 0 : 10,
        )
        .catch(() => [] as Brano[]),
    ),
    8000,
    scelti.map(() => [] as Brano[]),
  );

  const out = new Map<string, Candidato>();
  scelti.forEach((a, k) => {
    for (const b of risultati[k]) {
      if (!b?.id || !b.artists?.length) continue;
      // Il brano deve essere proprio di quell'artista (non un omonimo) e in alfabeto latino.
      const principale = b.artists[0];
      if (
        a.id
          ? principale.id !== a.id
          : normalizza(principale.name) !== normalizza(a.nome)
      )
        continue;
      if (!soloLatino(`${b.name} ${principale.name}`) && !filtri.parole.length)
        continue;
      const chiave = chiaveBrano(b);
      if (chiaviLibreria.has(chiave) || out.has(chiave)) continue;
      out.set(chiave, {
        brano: b,
        chiave,
        generi: a.tuo ? generiBrano(lib, b) : a.generi,
        anno: annoDi(b),
        playlist: [],
        affinita: 0,
        copertina: immaginePiccola(b.album?.images),
      });
    }
  });

  // 3. Parole libere della nota (es. un artista): ricerca diretta.
  if (filtri.parole.length) {
    const extra = await spotify
      .cercaBrani(t, filtri.parole.join(" ") + anni)
      .catch(() => [] as Brano[]);
    for (const b of extra) {
      const chiave = b?.id ? chiaveBrano(b) : "";
      if (!chiave || chiaviLibreria.has(chiave) || out.has(chiave)) continue;
      out.set(chiave, {
        brano: b,
        chiave,
        generi: generiBrano(lib, b),
        anno: annoDi(b),
        playlist: [],
        affinita: 0,
        copertina: immaginePiccola(b.album?.images),
      });
    }
  }
  return [...out.values()];
}
