// Per gli artisti senza generi chiediamo alla ricerca Spotify: se `artist:"X" genre:"hip hop"`
// restituisce un brano di X, l'artista è hip hop. Il filtro genre: della ricerca funziona anche
// quando Spotify non mostra più i generi. I risultati restano in memoria.
import { entro, inParallelo, spotify } from "./spotify";
import type { ArtistaLibreria } from "./libreria";

const cache = new Map<string, boolean>(); // `${artistaId}|${genere}` -> appartiene

export async function sondaGeneri(
  t: string,
  artisti: ArtistaLibreria[],
  generi: string[],
  maxArtisti = 20,
): Promise<number> {
  const daSondare = artisti
    .filter((a) => !a.generi.length || a.fonteGeneri === "playlist")
    .sort((a, b) => b.brani - a.brani)
    .slice(0, maxArtisti);
  const compiti = daSondare
    .flatMap((a) => generi.map((g) => ({ a, g })))
    .filter(({ a, g }) => !cache.has(`${a.id}|${g}`));
  // Al massimo 6 secondi: quello che non arriva in tempo resta sconosciuto (e si riproverà la prossima volta).
  const scadenza = Date.now() + 6000;
  const lavoro = inParallelo(compiti, 5, async ({ a, g }) => {
    if (Date.now() > scadenza) return;
    try {
      const r = await spotify.cercaBrani(
        t,
        `artist:"${a.nome.replace(/"/g, "")}" genre:"${g}"`,
      );
      cache.set(
        `${a.id}|${g}`,
        r.some((b) => b.artists.some((x) => x.id === a.id)),
      );
    } catch {
      /* in caso di errore non sappiamo: riproveremo */
    }
  });
  await entro(lavoro, 6500, undefined);
  let trovati = 0;
  for (const a of daSondare) {
    const nuovi = generi.filter(
      (g) => cache.get(`${a.id}|${g}`) && !a.generi.includes(g),
    );
    if (nuovi.length) {
      a.generi = [...a.generi, ...nuovi];
      a.fonteGeneri = "ricerca";
      trovati++;
    }
  }
  return trovati;
}
