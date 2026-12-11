// Sceglie i brani per un contesto (umore + attività + nota) partendo dalla libreria dell'utente,
// più una quota esatta di brani nuovi trovati con la ricerca Spotify. Funzione pura.
import type { Brano } from "./spotify";
import type { Opzione } from "./contesto";
import {
  chiedeGenere,
  haVincoli,
  valutaNota,
  normalizza,
  type Filtri,
} from "./nota";

export type BranoScelto = {
  id: string;
  uri: string;
  titolo: string;
  artisti: string;
  copertina?: string;
  link?: string;
  anno?: number;
  fonte: "libreria" | "nuovo";
  motivi: string[];
};

export type Candidato = {
  brano: Brano;
  chiave: string;
  generi: string[];
  anno?: number;
  playlist: string[];
  affinita: number; // 0..1, 0 per i brani nuovi
  copertina?: string;
};

export type Ingresso = {
  umore: Opzione;
  attivita: Opzione;
  filtri: Filtri;
  libreria: Candidato[];
  nuovi: Candidato[];
  lunghezza: number;
  quotaNuovi: number; // 0..1, rispettata esattamente quando possibile
  generiPrincipali?: string[]; // i generi più presenti nella libreria (paesi compresi)
  casuale?: () => number;
};

export type Risultato = {
  brani: BranoScelto[];
  statistiche: {
    libreria: number;
    nuovi: number;
    richiesti: number;
    candidatiLibreria: number;
  };
  avvisi: string[];
};

const contiene = (testo: string, parole: string[]) =>
  parole.find((p) => testo.includes(p));

export type Valutato = Candidato & {
  punti: number;
  livello: number;
  motivi: string[];
};

/** Punteggio di contesto e rispetto della nota. livello: 0 ottimo, 1 buono, 2 incerto, 4 riempimento, 5 scartato. */
export function valuta(
  c: Candidato,
  i: Pick<Ingresso, "umore" | "attivita" | "filtri" | "generiPrincipali">,
): Valutato {
  const motivi: string[] = [];
  let ctx = 0;

  // 1. Le tue playlist: il segnale più forte (es. un brano nella tua playlist "Gym" per Palestra).
  const nomiPlaylist = c.playlist.map((n) => ({ n, t: ` ${normalizza(n)} ` }));
  const plAtt = nomiPlaylist.find((p) => contiene(p.t, i.attivita.parole));
  const plUmo = nomiPlaylist.find((p) => contiene(p.t, i.umore.parole));
  if (plAtt) {
    ctx += 3;
    motivi.push(`playlist "${plAtt.n}"`);
  }
  if (plUmo) {
    ctx += 2;
    if (plUmo !== plAtt) motivi.push(`playlist "${plUmo.n}"`);
  }

  // 2. Generi degli artisti.
  const generi = c.generi.map((g) => g.toLowerCase());
  const gAtt = generi.find((g) => contiene(g, i.attivita.generi));
  const gUmo = generi.find((g) => contiene(g, i.umore.generi));
  if (gAtt) ctx += 1.5;
  if (gUmo) ctx += 1;
  if (gAtt || gUmo) motivi.push((gAtt ?? gUmo)!);

  // 3. La nota.
  const f = i.filtri;
  const conNota = haVincoli(f);
  const testo = normalizza(
    [
      c.brano.name,
      c.brano.album?.name ?? "",
      ...c.brano.artists.map((a) => a.name),
      ...c.playlist,
    ].join(" "),
  );
  const n = conNota
    ? valutaNota(f, { generi: c.generi, anno: c.anno, testo })
    : { ok: true, punti: 0, sconosciuto: false };
  if (!n.ok) return { ...c, punti: -1, livello: 5, motivi };
  if (conNota && n.punti > 0) motivi.unshift("come hai chiesto");

  const punti = ctx + n.punti * 1.5 + c.affinita * 1.5;
  if (c.affinita >= 0.45 && motivi.length === 0 && ctx > 0)
    motivi.push("lo ascolti spesso");

  const ignoto = c.generi.length === 0;
  // Genere chiesto esplicitamente (es. "elettronica"): un brano di cui non conosciamo il genere non entra,
  // altrimenti a chi ascolta soprattutto rap riempiremmo la playlist di rap.
  // Se invece il genere chiesto è quello che ascolti di più, un brano ignoto probabilmente lo è e può fare da riempimento.
  if (ignoto && chiedeGenere(f)) {
    const g = i.generiPrincipali ?? [];
    const probabile =
      g.length > 0 &&
      (() => {
        const e = valutaNota(f, { generi: g, testo: "" });
        return e.ok && !e.sconosciuto && e.punti > 0;
      })();
    if (!probabile) return { ...c, punti, livello: 5, motivi };
  }
  // Livelli: 0 ottimo, 1 buono, 2 incerto, 4 riempimento (solo per i tuoi brani, se mancano i migliori).
  let livello: number;
  if (conNota) {
    const notaOk = n.punti > 0 && !n.sconosciuto;
    if (notaOk && ctx > 0) livello = 0;
    else if (notaOk)
      livello = 1; // rispetta la nota ma non il contesto
    else if (n.sconosciuto)
      livello = ctx > 0 ? 2 : 4; // non sappiamo se rispetta la nota: non lo scartiamo
    else livello = ctx > 0 ? 1 : ignoto ? 4 : 5; // solo parole libere non trovate
  } else {
    livello = ctx > 0 ? 0 : ignoto ? 4 : 5; // generi noti e fuori tema: scartato
  }
  if (livello === 4 && motivi.length === 0)
    motivi.push(c.affinita > 0 ? "tra i tuoi preferiti" : "dalla tua libreria");
  return { ...c, punti, livello, motivi };
}

function scegliDa(
  lista: Valutato[],
  quanti: number,
  visti: Set<string>,
  perArtista: Map<string, number>,
  maxPerArtista: number,
): Valutato[] {
  const out: Valutato[] = [];
  for (const x of lista) {
    if (out.length >= quanti) break;
    if (visti.has(x.chiave) || visti.has(x.brano.id)) continue;
    const a = x.brano.artists[0]?.id ?? "?";
    if ((perArtista.get(a) ?? 0) >= maxPerArtista) continue;
    perArtista.set(a, (perArtista.get(a) ?? 0) + 1);
    visti.add(x.chiave);
    visti.add(x.brano.id);
    out.push(x);
  }
  return out;
}

export function ordina(
  lista: Valutato[],
  rnd: () => number,
  livelloMax: number,
) {
  return lista
    .filter((x) => x.livello <= livelloMax)
    .map((x) => ({ x, ord: x.livello * -100 + x.punti + rnd() * 1.2 }))
    .sort((a, b) => b.ord - a.ord)
    .map((y) => y.x);
}

export function converti(
  x: Valutato,
  fonte: BranoScelto["fonte"],
): BranoScelto {
  const motivi =
    fonte === "nuovo"
      ? ["nuovo", ...x.motivi.filter((m) => !m.startsWith("playlist"))]
      : x.motivi;
  return {
    id: x.brano.id,
    uri: x.brano.uri,
    titolo: x.brano.name,
    artisti: x.brano.artists.map((a) => a.name).join(", "),
    copertina: x.copertina,
    link: x.brano.external_urls?.spotify,
    anno: x.anno,
    fonte,
    motivi: [...new Set(motivi)].slice(0, 3),
  };
}

export function scegliBrani(i: Ingresso): Risultato {
  const rnd = i.casuale ?? Math.random;
  const n = Math.max(1, Math.min(100, i.lunghezza));
  const quota = Math.min(1, Math.max(0, i.quotaNuovi));
  const avvisi: string[] = [];

  const lib = i.libreria.map((c) => valuta(c, i));
  const chiaviLibreria = new Set(
    i.libreria.flatMap((c) => [c.chiave, c.brano.id]),
  );
  const nuovi = i.nuovi
    .filter(
      (c) => !chiaviLibreria.has(c.chiave) && !chiaviLibreria.has(c.brano.id),
    )
    .map((c) => valuta(c, i));

  const quantiNuovi = Math.round(n * quota);
  const quantiLibreria = n - quantiNuovi;

  const visti = new Set<string>();
  const perArtista = new Map<string, number>();

  // Libreria: prima i brani migliori (livelli 0-2), con max 2 brani per artista, poi si allenta a 3.
  // Se ancora non bastano, si riempie con i tuoi brani più ascoltati (livello 4), ordinati per affinità.
  // Con un genere preciso i riempitivi (livello 4) vengono dopo i brani nuovi di quel genere.
  const vincolo = chiedeGenere(i.filtri);
  const libOrdinata = ordina(lib, rnd, vincolo ? 2 : 4);
  let daLibreria = scegliDa(libOrdinata, quantiLibreria, visti, perArtista, 2);
  if (daLibreria.length < quantiLibreria)
    daLibreria = daLibreria.concat(
      scegliDa(
        libOrdinata,
        quantiLibreria - daLibreria.length,
        visti,
        perArtista,
        3,
      ),
    );

  // Nuovi: solo brani che rispettano la nota e hanno un legame col contesto (livelli 0-1).
  const nuoviOrdinati = ordina(nuovi, rnd, 1);
  let daNuovi = scegliDa(nuoviOrdinati, quantiNuovi, visti, perArtista, 2);

  // Se la libreria non basta, completiamo con brani nuovi se l'utente ne ha chiesti, oppure se ha chiesto
  // un genere preciso: meglio brani nuovi di quel genere che brani della libreria fuori genere.
  const mancanti = n - daLibreria.length - daNuovi.length;
  let aggiuntiPerGenere = 0;
  if (mancanti > 0 && (quota > 0 || vincolo)) {
    let extra = scegliDa(nuoviOrdinati, mancanti, visti, perArtista, 2);
    if (vincolo && extra.length < mancanti)
      extra = extra.concat(
        scegliDa(nuoviOrdinati, mancanti - extra.length, visti, perArtista, 3),
      );
    daNuovi = daNuovi.concat(extra);
    if (vincolo) aggiuntiPerGenere = extra.length;
  }
  // Se i nuovi non bastano, completiamo con la libreria.
  const ancora = n - daLibreria.length - daNuovi.length;
  if (ancora > 0)
    daLibreria = daLibreria.concat(
      scegliDa(ordina(lib, rnd, 4), ancora, visti, perArtista, 3),
    );

  const candidatiLibreria = lib.filter((x) => x.livello < 4).length;
  const riempiti = daLibreria.filter((x) => x.livello === 4).length;
  if (riempiti > 0)
    avvisi.push(
      riempiti === 1
        ? "1 brano è tra i tuoi più ascoltati ma non sono sicuro che c'entri: Spotify non mi dà abbastanza informazioni su di lui."
        : `${riempiti} brani sono tra i tuoi più ascoltati ma non sono sicuro che c'entrino: Spotify non mi dà abbastanza informazioni su di loro.`,
    );
  if (aggiuntiPerGenere > 0) {
    const genere = i.filtri.capito.filter(Boolean).join(", ");
    avvisi.push(
      `Per "${genere}" la tua libreria aveva solo ${daLibreria.length} brani adatti: ho aggiunto ${aggiuntiPerGenere} brani nuovi di artisti di quel genere, invece di riempire con altro.`,
    );
  }
  if (daLibreria.length + daNuovi.length < n) {
    avvisi.push(
      quota === 0 && !vincolo
        ? `Nella tua libreria ho trovato solo ${daLibreria.length} brani adatti. Aumenta i brani nuovi per arrivare a ${n}.`
        : `Ho trovato solo ${daLibreria.length + daNuovi.length} brani adatti su ${n}.`,
    );
    if (daLibreria.length + daNuovi.length < n / 3 && haVincoli(i.filtri))
      avvisi.push(
        "Le rifiniture scelte insieme sono molto strette: prova a toglierne una o a sceglierne di più larghe.",
      );
  }
  if (i.filtri.testo && i.filtri.capito.filter(Boolean).length === 0)
    avvisi.push(`Non ho capito la nota "${i.filtri.testo}".`);

  // Distribuisce i nuovi lungo la lista.
  const a = daLibreria.map((x) => converti(x, "libreria"));
  const b = daNuovi.map((x) => converti(x, "nuovo"));
  const totale = a.length + b.length;
  const out: BranoScelto[] = [];
  const passo = b.length ? totale / b.length : Infinity;
  let prossima = passo / 2;
  for (let k = 0; k < totale; k++) {
    if (b.length && (k >= prossima || !a.length)) {
      out.push(b.shift()!);
      prossima += passo;
    } else out.push((a.shift() ?? b.shift())!);
  }

  return {
    brani: out,
    statistiche: {
      libreria: daLibreria.length,
      nuovi: daNuovi.length,
      richiesti: n,
      candidatiLibreria,
    },
    avvisi,
  };
}
