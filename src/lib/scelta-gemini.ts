// Unisce la proposta di Gemini con i dati Spotify: verifica gli id, cerca i brani nuovi su Spotify,
// rispetta quota e varietà, e completa con la scelta automatica se qualcosa manca.
import { entro, inParallelo, spotify, type Brano } from "./spotify";
import { chiaveBrano, annoDi, immaginePiccola } from "./libreria";
import { chiedeGenere, normalizza, valutaNota } from "./nota";
import { generiNoti } from "./artisti-noti";
import { proponiConGemini } from "./gemini";
import { soloLatino } from "./casuale";
import {
  ordina,
  valuta,
  type BranoScelto,
  type Ingresso,
  type Risultato,
} from "./selezione";

const stessoArtista = (a: string, b: string) => {
  const x = normalizza(a).replace(/\s/g, "");
  const y = normalizza(b).replace(/\s/g, "");
  return !!x && !!y && (x === y || x.includes(y) || y.includes(x));
};

export async function sceltaConGemini(
  t: string,
  i: Ingresso,
  nota: string,
  esempiArtisti: string[],
  riserva: Risultato, // scelta automatica, usata per completare
): Promise<Risultato & { spiegazione: string }> {
  const n = i.lunghezza;
  // Se le regole hanno dovuto aggiungere brani nuovi (genere preciso e libreria povera), teniamo la stessa proporzione.
  const quantiNuovi = Math.min(
    n,
    Math.max(Math.round(n * i.quotaNuovi), riserva.statistiche.nuovi),
  );
  const quantiLibreria = n - quantiNuovi;
  const vincolo = chiedeGenere(i.filtri);

  // Ai brani dell'utente passiamo i più promettenti secondo le regole (scartati esclusi).
  // Con un genere preciso, solo quelli di cui siamo sicuri che siano di quel genere.
  const valutati = ordina(
    i.libreria.map((c) => valuta(c, i)),
    i.casuale ?? Math.random,
    vincolo ? 1 : 4,
  ).slice(0, 120);
  // Un brano nuovo proposto da Gemini va scartato se il suo artista è noto e di un altro genere.
  const generiPerNome = new Map<string, string[]>();
  for (const c of i.libreria)
    for (const a of c.brano.artists)
      if (c.generi.length && c.brano.artists.length === 1)
        generiPerNome.set(normalizza(a.name), c.generi);
  const fuoriGenere = (artista: string) => {
    if (!vincolo) return false;
    const generi =
      generiNoti(artista) ?? generiPerNome.get(normalizza(artista));
    if (!generi?.length) return false;
    return !valutaNota(
      { ...i.filtri, anni: undefined, parole: [] },
      { generi, testo: "" },
    ).ok;
  };
  const perId = new Map(valutati.map((v) => [v.brano.id, v]));

  const proposta = await proponiConGemini({
    umore: i.umore,
    attivita: i.attivita,
    nota,
    quantiLibreria: Math.min(quantiLibreria, valutati.length),
    quantiNuovi: quantiNuovi + (quantiNuovi > 0 ? 3 : 0), // qualcuno in più: non tutti si trovano su Spotify
    candidati: valutati,
    esempiArtisti,
  });

  // Brani nuovi proposti: li cerchiamo su Spotify.
  const chiaviLibreria = new Set(i.libreria.map((c) => c.chiave));
  const nuoviProposti = proposta.lista.filter(
    (x) => x.tipo === "nuovo" && x.titolo && x.artista,
  );
  const trovati = await entro(
    inParallelo(nuoviProposti, 4, async (x) => {
      const risultati = await spotify
        .cercaBrani(t, `track:${x.titolo} artist:${x.artista}`)
        .catch(() => [] as Brano[]);
      return (
        risultati.find((b) =>
          b.artists.some((a) => stessoArtista(a.name, x.artista!)),
        ) ?? null
      );
    }),
    8000,
    nuoviProposti.map(() => null),
  );
  const nuoviTrovati = new Map(nuoviProposti.map((x, k) => [x, trovati[k]]));

  const out: BranoScelto[] = [];
  const visti = new Set<string>();
  const perArtista = new Map<string, number>();
  let lib = 0;
  let nuo = 0;
  const prova = (
    b: Brano,
    crea: () => BranoScelto,
    fonte: "libreria" | "nuovo",
  ) => {
    const chiave = chiaveBrano(b);
    const art = b.artists[0]?.id ?? "?";
    if (visti.has(chiave) || visti.has(b.id) || (perArtista.get(art) ?? 0) >= 2)
      return;
    if (fonte === "libreria" ? lib >= quantiLibreria : nuo >= quantiNuovi)
      return;
    visti.add(chiave);
    visti.add(b.id);
    perArtista.set(art, (perArtista.get(art) ?? 0) + 1);
    if (fonte === "libreria") lib++;
    else nuo++;
    out.push(crea());
  };

  for (const x of proposta.lista) {
    const motivo = (x.motivo ?? "").trim().slice(0, 40);
    if (x.tipo === "libreria" && x.id) {
      const v = perId.get(x.id.trim());
      if (!v) continue;
      prova(
        v.brano,
        () => ({
          ...convertiSemplice(v.brano, "libreria", v.copertina, v.anno),
          motivi: [motivo, ...v.motivi.filter((m) => m.startsWith("playlist"))]
            .filter(Boolean)
            .slice(0, 2),
        }),
        "libreria",
      );
    } else if (x.tipo === "nuovo") {
      const b = nuoviTrovati.get(x);
      if (
        !b ||
        chiaviLibreria.has(chiaveBrano(b)) ||
        fuoriGenere(b.artists[0]?.name ?? "")
      )
        continue;
      if (
        !soloLatino(`${b.name} ${b.artists[0]?.name ?? ""}`) &&
        soloLatino(nota)
      )
        continue;
      prova(
        b,
        () => ({
          ...convertiSemplice(
            b,
            "nuovo",
            immaginePiccola(b.album?.images),
            annoDi(b),
          ),
          motivi: ["nuovo", motivo].filter(Boolean),
        }),
        "nuovo",
      );
    }
  }

  // Completa con la scelta automatica, nella stessa proporzione.
  const mancanti = n - out.length;
  for (const r of riserva.brani) {
    if (out.length >= n) break;
    const fonte = r.fonte;
    if (fonte === "libreria" ? lib >= quantiLibreria : nuo >= quantiNuovi)
      continue;
    if (visti.has(r.id)) continue;
    visti.add(r.id);
    if (fonte === "libreria") lib++;
    else nuo++;
    out.push(r);
  }

  const avvisi = riserva.avvisi.filter(
    (a) =>
      !a.startsWith("Ho trovato solo") && !a.startsWith("Nella tua libreria"),
  );
  if (mancanti > 0 && out.length > n - mancanti)
    avvisi.push(
      `${out.length - (n - mancanti)} brani aggiunti dalla scelta automatica.`,
    );
  if (out.length < n)
    avvisi.push(`Ho trovato solo ${out.length} brani adatti su ${n}.`);

  return {
    brani: out,
    statistiche: {
      libreria: lib,
      nuovi: nuo,
      richiesti: n,
      candidatiLibreria: valutati.length,
    },
    avvisi,
    spiegazione: proposta.spiegazione,
  };
}

function convertiSemplice(
  b: Brano,
  fonte: BranoScelto["fonte"],
  copertina?: string,
  anno?: number,
): BranoScelto {
  return {
    id: b.id,
    uri: b.uri,
    titolo: b.name,
    artisti: b.artists.map((a) => a.name).join(", "),
    copertina,
    link: b.external_urls?.spotify,
    anno,
    fonte,
    motivi: [],
  };
}
