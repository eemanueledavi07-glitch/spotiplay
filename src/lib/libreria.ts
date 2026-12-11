// Analisi della libreria Spotify dell'utente: brani top, salvati e delle sue playlist,
// con i generi degli artisti. Il risultato resta in memoria per 30 minuti.
import {
  inParallelo,
  spotify,
  type Artista,
  type Brano,
  type Immagine,
} from "./spotify";
import { normalizza } from "./nota";
import { generiNoti } from "./artisti-noti";

export type BranoLibreria = {
  brano: Brano;
  chiave: string; // titolo+artista normalizzati, per riconoscere i doppioni
  anno?: number;
  top: { breve: boolean; medio: boolean; lungo: boolean };
  salvato: boolean;
  playlist: string[]; // nomi delle playlist dell'utente che lo contengono
  affinita: number; // quanto lo ascolti, 0..1
};

export type ArtistaLibreria = {
  id: string;
  nome: string;
  generi: string[];
  /** da dove arrivano i generi: Spotify, elenco interno, dedotti dalle playlist o da una ricerca */
  fonteGeneri?: "spotify" | "noti" | "playlist" | "ricerca";
  immagine?: string;
  brani: number;
  top: boolean;
};

export type Libreria = {
  utente: { id: string; nome: string };
  brani: BranoLibreria[];
  artisti: Map<string, ArtistaLibreria>;
  playlist: {
    id: string;
    nome: string;
    brani: number;
    immagine?: string;
    analizzata: boolean;
  }[];
  creata: number;
};

const TTL = 30 * 60 * 1000;
const cache = new Map<string, Libreria>();

/** Titolo senza versioni ("- Remastered", "(Sped Up)", "feat."), per riconoscere lo stesso brano. */
export function chiaveBrano(b: {
  name: string;
  artists: { name: string }[];
}): string {
  const titolo = normalizza(
    b.name
      .replace(
        /\s*[-–]\s*(remaster|live|radio|edit|version|versione|mono|stereo|remix|sped|slowed).*$/i,
        "",
      )
      .replace(
        /\s*[([].*?(remaster|live|edit|version|sped|slowed|feat|with|remix|mix).*?[)\]]/gi,
        "",
      ),
  );
  return `${titolo}|${normalizza(b.artists[0]?.name ?? "")}`;
}

export function annoDi(b: Brano): number | undefined {
  const y = Number(b.album?.release_date?.slice(0, 4));
  return Number.isFinite(y) && y > 1900 ? y : undefined;
}

export const immaginePiccola = (imgs?: Immagine[] | null) =>
  imgs?.length
    ? ([...imgs]
        .sort((a, b) => (a.width ?? 0) - (b.width ?? 0))
        .find((i) => (i.width ?? 300) >= 60)?.url ?? imgs[0].url)
    : undefined;

export async function analizzaLibreria(
  t: string,
  forza = false,
): Promise<Libreria> {
  const me = await spotify.me(t);
  const inCache = cache.get(me.id);
  if (!forza && inCache && Date.now() - inCache.creata < TTL) return inCache;

  const vuoto = <T>() => [] as T[];
  const [tb, tm, tl, ab, am, al, salvati, playlist] = await Promise.all([
    spotify.topBrani(t, "short_term").catch(vuoto<Brano>),
    spotify.topBrani(t, "medium_term").catch(vuoto<Brano>),
    spotify.topBrani(t, "long_term").catch(vuoto<Brano>),
    spotify.topArtisti(t, "short_term").catch(vuoto<Artista>),
    spotify.topArtisti(t, "medium_term").catch(vuoto<Artista>),
    spotify.topArtisti(t, "long_term").catch(vuoto<Artista>),
    spotify.braniSalvati(t, 500).catch(vuoto<Brano>),
    spotify
      .playlist(t, 100)
      .catch(vuoto<Awaited<ReturnType<typeof spotify.playlist>>[number]>),
  ]);

  // Solo le playlist create da te o collaborative (Spotify non dà i brani delle altre).
  const mie = playlist.filter((p) => p.owner?.id === me.id || p.collaborative);
  const daLeggere = mie.slice(0, 40);
  const braniPerPlaylist = await inParallelo(daLeggere, 4, (p) =>
    spotify.braniPlaylist(t, p.id, 200).catch(vuoto<Brano>),
  );

  const perChiave = new Map<string, BranoLibreria>();
  const aggiungi = (
    b: Brano | null | undefined,
    fn: (x: BranoLibreria) => void,
  ) => {
    if (!b?.id || !b.artists?.length) return;
    const chiave = chiaveBrano(b);
    let x = perChiave.get(chiave);
    if (!x) {
      x = {
        brano: b,
        chiave,
        anno: annoDi(b),
        top: { breve: false, medio: false, lungo: false },
        salvato: false,
        playlist: [],
        affinita: 0,
      };
      perChiave.set(chiave, x);
    }
    fn(x);
  };
  tb.forEach((b) => aggiungi(b, (x) => (x.top.breve = true)));
  tm.forEach((b) => aggiungi(b, (x) => (x.top.medio = true)));
  tl.forEach((b) => aggiungi(b, (x) => (x.top.lungo = true)));
  salvati.forEach((b) => aggiungi(b, (x) => (x.salvato = true)));
  daLeggere.forEach((p, i) =>
    braniPerPlaylist[i].forEach((b) =>
      aggiungi(
        b,
        (x) => !x.playlist.includes(p.name) && x.playlist.push(p.name),
      ),
    ),
  );

  // Artisti: generi dai top artisti, poi dal profilo dei più presenti che mancano.
  const artisti = new Map<string, ArtistaLibreria>();
  for (const a of [...ab, ...am, ...al]) {
    if (!artisti.has(a.id))
      artisti.set(a.id, {
        id: a.id,
        nome: a.name,
        generi: a.genres ?? [],
        immagine: immaginePiccola(a.images),
        brani: 0,
        top: true,
      });
  }
  for (const x of perChiave.values()) {
    for (const a of x.brano.artists) {
      const esistente = artisti.get(a.id) ?? {
        id: a.id,
        nome: a.name,
        generi: [],
        brani: 0,
        top: false,
      };
      esistente.brani++;
      artisti.set(a.id, esistente);
    }
  }
  const senzaGeneri = [...artisti.values()]
    .filter((a) => !a.top)
    .sort((a, b) => b.brani - a.brani)
    .slice(0, 30);
  await inParallelo(senzaGeneri, 4, async (a) => {
    try {
      const det = await spotify.artista(t, a.id);
      a.generi = det.genres ?? [];
      a.immagine = immaginePiccola(det.images);
    } catch {
      /* va bene anche senza */
    }
  });

  // Spotify spesso non dà più i generi: li completiamo con l'elenco interno e poi con le playlist.
  for (const a of artisti.values()) {
    if (a.generi.length) a.fonteGeneri = "spotify";
    else {
      const noti = generiNoti(a.nome);
      if (noti) {
        a.generi = noti;
        a.fonteGeneri = "noti";
      }
    }
  }
  deduciDallePlaylist(
    daLeggere.map((p, i) => ({ nome: p.name, brani: braniPerPlaylist[i] })),
    artisti,
  );

  for (const x of perChiave.values()) {
    x.affinita = Math.min(
      1,
      (x.top.breve ? 0.45 : 0) +
        (x.top.medio ? 0.3 : 0) +
        (x.top.lungo ? 0.2 : 0) +
        (x.salvato ? 0.2 : 0) +
        Math.min(x.playlist.length, 3) * 0.1,
    );
  }

  const lib: Libreria = {
    utente: { id: me.id, nome: me.display_name ?? me.id },
    brani: [...perChiave.values()],
    artisti,
    playlist: playlist.map((p) => ({
      id: p.id,
      nome: p.name,
      brani: p.items?.total ?? p.tracks?.total ?? 0,
      immagine: immaginePiccola(p.images),
      analizzata: daLeggere.some((d) => d.id === p.id),
    })),
    creata: Date.now(),
  };
  cache.set(me.id, lib);
  return lib;
}

/**
 * Un artista senza generi prende quelli che dominano le playlist in cui compare
 * (es. sta in "CAR MIX" dove quasi tutti gli artisti noti sono hip hop americano).
 * Conta anche il nome della playlist, se contiene un genere ("R&B", "Rap", "Rock"...).
 */
export function deduciDallePlaylist(
  playlist: { nome: string; brani: Brano[] }[],
  artisti: Map<string, ArtistaLibreria>,
) {
  const GENERI_NEL_NOME: [RegExp, string[]][] = [
    [/\br\s*&\s*b\b|\brnb\b/i, ["r&b"]],
    [/\brap\b|hip\s*-?hop|\btrap\b/i, ["hip hop", "rap"]],
    [/\bdrill\b/i, ["drill", "hip hop"]],
    [/\brock\b/i, ["rock"]],
    [/\bmetal\b/i, ["metal"]],
    [/\bedm\b|\btechno\b|\bhouse\b/i, ["edm", "house"]],
    [/reggaeton|latin/i, ["reggaeton", "latin"]],
    [/\bjazz\b/i, ["jazz"]],
    [/lo-?fi/i, ["lo-fi"]],
    [/\bindie\b/i, ["indie"]],
  ];
  const voti = new Map<string, Map<string, number>>(); // artista -> genere -> voti
  const vota = (id: string, g: string, peso: number) => {
    const m = voti.get(id) ?? new Map<string, number>();
    m.set(g, (m.get(g) ?? 0) + peso);
    voti.set(id, m);
  };
  for (const pl of playlist) {
    const artistiPl = [
      ...new Set(pl.brani.map((b) => b.artists[0]?.id).filter(Boolean)),
    ] as string[];
    const noti = artistiPl.filter((id) => artisti.get(id)?.generi.length);
    const conteggio = new Map<string, number>();
    for (const id of noti)
      for (const g of new Set(artisti.get(id)!.generi))
        conteggio.set(g, (conteggio.get(g) ?? 0) + 1);
    const dominanti =
      noti.length >= 3
        ? [...conteggio]
            .filter(([, n]) => n / noti.length >= 0.5)
            .map(([g]) => g)
        : [];
    const dalNome = GENERI_NEL_NOME.filter(([re]) => re.test(pl.nome)).flatMap(
      ([, g]) => g,
    );
    for (const id of artistiPl) {
      if (artisti.get(id)?.generi.length) continue;
      for (const g of dominanti) vota(id, g, 1);
      for (const g of dalNome) vota(id, g, 2);
    }
  }
  for (const [id, m] of voti) {
    const a = artisti.get(id);
    if (!a) continue;
    const max = Math.max(...m.values());
    a.generi = [...m].filter(([, v]) => v >= max * 0.6).map(([g]) => g);
    if (a.generi.length) a.fonteGeneri = "playlist";
  }
}

/** Generi noti dei brani di un artista (unione dei suoi artisti). */
export function generiBrano(lib: Libreria, b: Brano): string[] {
  return [
    ...new Set(b.artists.flatMap((a) => lib.artisti.get(a.id)?.generi ?? [])),
  ];
}

/** Riassunto per la pagina "Il tuo profilo musicale". */
export function riassunto(lib: Libreria) {
  const conteggioGeneri = new Map<string, number>();
  const PAESI = new Set([
    "usa",
    "canadian",
    "italian",
    "uk",
    "french",
    "spanish",
    "african",
    "belgian",
  ]);
  for (const a of lib.artisti.values())
    for (const g of a.generi.filter((x) => !PAESI.has(x)))
      conteggioGeneri.set(
        g,
        (conteggioGeneri.get(g) ?? 0) + a.brani + (a.top ? 3 : 0),
      );
  const decenni = new Map<number, number>();
  for (const b of lib.brani)
    if (b.anno)
      decenni.set(
        Math.floor(b.anno / 10) * 10,
        (decenni.get(Math.floor(b.anno / 10) * 10) ?? 0) + 1,
      );
  const topArtisti = [...lib.artisti.values()]
    .filter((a) => a.top)
    .slice(0, 12);
  return {
    utente: lib.utente,
    numeri: {
      brani: lib.brani.length,
      artisti: lib.artisti.size,
      playlist: lib.playlist.filter((p) => p.analizzata).length,
      salvati: lib.brani.filter((b) => b.salvato).length,
      artistiConGeneri: [...lib.artisti.values()].filter((a) => a.generi.length)
        .length,
    },
    generi: [...conteggioGeneri.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15)
      .map(([nome, peso]) => ({ nome, peso })),
    decenni: [...decenni.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([decennio, brani]) => ({ decennio, brani })),
    artisti: topArtisti.map((a) => ({
      nome: a.nome,
      immagine: a.immagine,
      generi: a.generi.slice(0, 2),
    })),
    playlist: lib.playlist
      .filter((p) => p.analizzata)
      .slice(0, 40)
      .map((p) => ({ nome: p.nome, brani: p.brani, immagine: p.immagine })),
    aggiornata: lib.creata,
  };
}
export type Riassunto = ReturnType<typeof riassunto>;
