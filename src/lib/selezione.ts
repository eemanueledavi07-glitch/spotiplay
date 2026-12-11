// Sceglie i brani per un contesto (umore + attività) a partire dalla libreria dell'utente,
// più alcune "aggiunte" trovate con la ricerca Spotify. Funzione pura: nessuna chiamata di rete.
import type { Artista, Brano } from "./spotify";
import type { Opzione } from "./contesto";

export type BranoScelto = {
  id: string;
  uri: string;
  titolo: string;
  artisti: string;
  copertina?: string;
  link?: string;
  fonte: "libreria" | "aggiunta";
  motivo?: string;
};

export type Ingresso = {
  umore: Opzione;
  attivita: Opzione;
  topArtisti: Artista[];
  braniLibreria: Brano[]; // top + salvati, anche con duplicati
  candidatiAggiunte: Brano[]; // risultati di ricerca
  lunghezza?: number;
  quotaAggiunte?: number; // 0..1
  casuale?: () => number;
};

const MAX_PER_ARTISTA = 2;

/** Punteggio di un artista: quanti dei suoi generi corrispondono al contesto. */
export function punteggioArtista(generi: string[], umore: Opzione, attivita: Opzione): { punti: number; motivo?: string } {
  let punti = 0;
  let motivo: string | undefined;
  for (const g of generi.map((x) => x.toLowerCase())) {
    for (const [lista, peso] of [
      [umore.generi, 1],
      [attivita.generi, 1.2],
    ] as const) {
      for (const k of lista) {
        if (g.includes(k)) {
          punti += peso;
          motivo ??= g;
        }
      }
    }
  }
  return { punti, motivo };
}

function converti(b: Brano, fonte: BranoScelto["fonte"], motivo?: string): BranoScelto {
  const imgs = b.album?.images ?? [];
  return {
    id: b.id,
    uri: b.uri,
    titolo: b.name,
    artisti: b.artists.map((a) => a.name).join(", "),
    copertina: imgs[imgs.length - 1]?.url ?? imgs[0]?.url,
    link: b.external_urls?.spotify,
    fonte,
    motivo,
  };
}

function prendiVari<T extends { b: Brano }>(lista: T[], n: number, contatori: Map<string, number>, visti: Set<string>): T[] {
  const out: T[] = [];
  for (const x of lista) {
    if (out.length >= n) break;
    if (visti.has(x.b.id)) continue;
    const a = x.b.artists[0]?.id ?? "?";
    if ((contatori.get(a) ?? 0) >= MAX_PER_ARTISTA) continue;
    contatori.set(a, (contatori.get(a) ?? 0) + 1);
    visti.add(x.b.id);
    out.push(x);
  }
  return out;
}

export function scegliBrani(i: Ingresso): BranoScelto[] {
  const n = i.lunghezza ?? 30;
  const quota = Math.min(1, Math.max(0, i.quotaAggiunte ?? 0.3));
  const rnd = i.casuale ?? Math.random;

  const perArtista = new Map<string, { punti: number; motivo?: string }>();
  for (const a of i.topArtisti) perArtista.set(a.id, punteggioArtista(a.genres ?? [], i.umore, i.attivita));

  // Brani della libreria con almeno un artista in tema; un po' di casualità per variare ogni volta.
  const libreria = new Map<string, { b: Brano; punti: number; motivo?: string }>();
  for (const b of i.braniLibreria) {
    if (!b?.id || libreria.has(b.id)) continue;
    let best = { punti: 0, motivo: undefined as string | undefined };
    for (const a of b.artists) {
      const s = perArtista.get(a.id);
      if (s && s.punti > best.punti) best = { punti: s.punti, motivo: s.motivo };
    }
    if (best.punti > 0) libreria.set(b.id, { b, ...best });
  }
  const ordinati = [...libreria.values()]
    .map((x) => ({ ...x, ord: x.punti + rnd() * 1.5 }))
    .sort((a, b) => b.ord - a.ord);

  const contatori = new Map<string, number>();
  const visti = new Set<string>();
  const quantiLibreria = Math.round(n * (1 - quota));
  const daLibreria = prendiVari(ordinati, quantiLibreria, contatori, visti);

  // Le aggiunte escludono brani già presenti in libreria e riempiono i posti rimasti.
  const idLibreria = new Set(i.braniLibreria.map((b) => b?.id));
  const aggiunte = i.candidatiAggiunte
    .filter((b) => b?.id && !idLibreria.has(b.id))
    .map((b) => ({ b, ord: rnd() }))
    .sort((a, b) => a.ord - b.ord);
  const daAggiunte = prendiVari(aggiunte, n - daLibreria.length, contatori, visti);

  // Distribuisce le aggiunte lungo la lista invece di metterle tutte in fondo.
  const out: BranoScelto[] = [];
  const lib = daLibreria.map((x) => converti(x.b, "libreria", x.motivo));
  const agg = daAggiunte.map((x) => converti(x.b, "aggiunta"));
  const totale = lib.length + agg.length;
  const passo = agg.length ? totale / agg.length : Infinity;
  let prossima = passo / 2;
  for (let k = 0; k < totale; k++) {
    if (agg.length && (k >= prossima || !lib.length)) {
      out.push(agg.shift()!);
      prossima += passo;
    } else if (lib.length) {
      out.push(lib.shift()!);
    } else {
      out.push(agg.shift()!);
    }
  }
  return out;
}
