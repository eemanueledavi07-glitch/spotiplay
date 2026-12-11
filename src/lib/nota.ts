// Interpreta la nota libera ("hiphop americano", "anni 90", "rap italiano"...) in filtri concreti.

export type Filtri = {
  testo: string;
  generi: string[][]; // gruppi in AND: ogni gruppo è un OR di generi
  escludiGeneri: string[];
  anni?: [number, number];
  parole: string[]; // parole rimaste: cercate in artisti, titoli, album e playlist
  ricerche: string[]; // query per la ricerca Spotify dei brani nuovi
  generiBase: string[]; // generi "puri" riconosciuti (es. "hip hop"), senza provenienza
  capito: string[]; // descrizione leggibile di cosa è stato riconosciuto
  alternative?: Filtri[]; // due rifiniture incompatibili (es. due generi): basta rispettarne una
};

/** true se la nota pone dei vincoli (genere, epoca, parole), anche tramite alternative. */
export function haVincoli(f: Filtri): boolean {
  return (
    f.generi.length > 0 ||
    !!f.anni ||
    f.parole.length > 0 ||
    !!f.alternative?.some(haVincoli)
  );
}

/** true se la nota chiede un genere preciso (anche tramite alternative): allora il genere è vincolante. */
export function chiedeGenere(f: Filtri): boolean {
  return f.generi.length > 0 || !!f.alternative?.some(chiedeGenere);
}

/**
 * Combina fino a due rifiniture scelte (es. "hip hop americano" e "anni 90") più il testo libero.
 * Se riguardano aspetti diversi (genere + epoca) valgono insieme; se sono due generi o due provenienze
 * (es. "rap italiano" e "hip hop americano") basta rispettarne una.
 */
export function combinaRifiniture(scelte: string[], testo: string): Filtri {
  const pezzi = scelte
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 2);
  const libero = testo.trim();
  if (pezzi.length < 2)
    return interpretaNota([...pezzi, libero].filter(Boolean).join(" "));
  const [a, b] = pezzi.map((p) => interpretaNota(p));
  const conGeneri = (f: Filtri) => f.generi.length > 0;
  if (!(conGeneri(a) && conGeneri(b)))
    return interpretaNota([...pezzi, libero].filter(Boolean).join(" "));
  const alternative = pezzi.map((p) =>
    interpretaNota([p, libero].filter(Boolean).join(" ")),
  );
  return {
    testo: [pezzi.join(" oppure "), libero].filter(Boolean).join(", "),
    generi: [],
    escludiGeneri: [],
    parole: [],
    ricerche: alternative.flatMap((f) => f.ricerche),
    generiBase: [...new Set(alternative.flatMap((f) => f.generiBase))],
    capito: [alternative.map((f) => f.capito.join(" ")).join(" oppure ")],
    alternative,
  };
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9&\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

type Concetto = {
  chiavi: string[];
  generi: string[];
  ricerca: string;
  nome: string;
};

const GENERI: Concetto[] = [
  {
    nome: "hip hop / rap",
    chiavi: ["hiphop", "hip hop", "hip-hop", "rap", "rapper"],
    generi: ["hip hop", "rap", "trap", "drill", "boom bap", "g funk"],
    ricerca: "hip hop",
  },
  { nome: "trap", chiavi: ["trap"], generi: ["trap"], ricerca: "trap" },
  { nome: "drill", chiavi: ["drill"], generi: ["drill"], ricerca: "drill" },
  { nome: "rock", chiavi: ["rock"], generi: ["rock"], ricerca: "rock" },
  {
    nome: "metal",
    chiavi: ["metal"],
    generi: ["metal", "metalcore"],
    ricerca: "metal",
  },
  { nome: "punk", chiavi: ["punk"], generi: ["punk"], ricerca: "punk" },
  { nome: "pop", chiavi: ["pop"], generi: ["pop"], ricerca: "pop" },
  {
    nome: "elettronica",
    chiavi: ["edm", "elettronica", "electronic", "elettronic"],
    generi: [
      "edm",
      "electro",
      "house",
      "techno",
      "trance",
      "dubstep",
      "drum and bass",
    ],
    ricerca: "edm",
  },
  { nome: "house", chiavi: ["house"], generi: ["house"], ricerca: "house" },
  { nome: "techno", chiavi: ["techno"], generi: ["techno"], ricerca: "techno" },
  {
    nome: "reggaeton",
    chiavi: ["reggaeton", "latino", "latin"],
    generi: ["reggaeton", "latin", "urbano"],
    ricerca: "reggaeton",
  },
  {
    nome: "r&b",
    chiavi: ["rnb", "r&b", "r and b"],
    generi: ["r&b", "rnb"],
    ricerca: "r&b",
  },
  { nome: "soul", chiavi: ["soul"], generi: ["soul"], ricerca: "soul" },
  { nome: "jazz", chiavi: ["jazz"], generi: ["jazz"], ricerca: "jazz" },
  { nome: "funk", chiavi: ["funk"], generi: ["funk"], ricerca: "funk" },
  { nome: "indie", chiavi: ["indie"], generi: ["indie"], ricerca: "indie" },
  {
    nome: "lo-fi",
    chiavi: ["lofi", "lo-fi", "lo fi"],
    generi: ["lo-fi", "lofi"],
    ricerca: "lo-fi",
  },
  {
    nome: "classica",
    chiavi: ["classica", "classical", "orchestra"],
    generi: ["classical", "orchestra", "baroque", "romantic era"],
    ricerca: "classical",
  },
  { nome: "phonk", chiavi: ["phonk"], generi: ["phonk"], ricerca: "phonk" },
  {
    nome: "cantautorato",
    chiavi: ["cantautor"],
    generi: ["cantautor", "singer-songwriter"],
    ricerca: "cantautori",
  },
  {
    nome: "acustica",
    chiavi: ["acustic", "acoustic", "unplugged"],
    generi: ["acoustic", "folk"],
    ricerca: "acoustic",
  },
];

// Provenienza: i generi Spotify la indicano spesso ("italian hip hop", "west coast rap", "rap francais"...).
type Paese = {
  chiavi: string[];
  nome: string;
  generi: string[];
  esclusivo: boolean;
  ricercaPrefisso?: string;
  extra?: Record<string, string[]>;
};
const STRANIERI = [
  "italian",
  "italiano",
  "italiana",
  "francais",
  "french",
  "german",
  "deutsch",
  "uk ",
  "british",
  "spanish",
  "espanol",
  "latin",
  "brazilian",
  "brasileiro",
  "polish",
  "dutch",
  "turkish",
  "russian",
  "korean",
  "k-",
  "j-",
  "japanese",
  "african",
  "afro",
  "nigerian",
  "belgian",
];
const PAESI: Paese[] = [
  {
    nome: "americano",
    chiavi: [
      "americano",
      "americana",
      "americani",
      "usa",
      "us",
      "american",
      "statunitense",
    ],
    esclusivo: true,
    generi: [
      "usa",
      "canadian",
      "east coast",
      "west coast",
      "southern",
      "dirty south",
      "atl",
      "atlanta",
      "chicago",
      "detroit",
      "memphis",
      "houston",
      "new york",
      "nyc",
      "philly",
      "florida",
      "miami",
      "texas",
      "bay area",
      "g funk",
      "gangster rap",
      "boom bap",
      "conscious hip hop",
      "crunk",
      "new orleans",
      "country",
      "americana",
    ],
    ricercaPrefisso: "",
    extra: {
      "hip hop": [
        "east coast hip hop",
        "west coast rap",
        "southern hip hop",
        "atl hip hop",
        "gangster rap",
      ],
      trap: ["atl trap", "southern trap"],
      rock: ["classic rock", "southern rock", "alternative rock"],
      pop: ["dance pop", "pop rap"],
      "r&b": ["contemporary r&b", "urban contemporary"],
    },
  },
  {
    nome: "italiano",
    chiavi: ["italiano", "italiana", "italiani", "italia", "ita", "italian"],
    esclusivo: false,
    generi: [
      "italian",
      "italiano",
      "italiana",
      "cantautor",
      "napoletan",
      "milan",
      "roman",
    ],
    ricercaPrefisso: "italian",
  },
  {
    nome: "inglese",
    chiavi: ["inglese", "uk", "british", "londra", "london"],
    esclusivo: false,
    generi: ["uk ", "british", "london", "grime"],
    ricercaPrefisso: "uk",
  },
  {
    nome: "francese",
    chiavi: ["francese", "francais", "french"],
    esclusivo: false,
    generi: ["francais", "french"],
    ricercaPrefisso: "french",
  },
  {
    nome: "spagnolo",
    chiavi: ["spagnolo", "spanish", "espanol"],
    esclusivo: false,
    generi: ["spanish", "espanol", "latin"],
    ricercaPrefisso: "spanish",
  },
];

export function interpretaNota(
  nota: string,
  annoCorrente = new Date().getFullYear(),
): Filtri {
  let t = ` ${norm(nota)} `;
  const f: Filtri = {
    testo: nota.trim(),
    generi: [],
    escludiGeneri: [],
    parole: [],
    ricerche: [],
    generiBase: [],
    capito: [],
  };
  if (!t.trim()) return f;

  const consuma = (chiave: string) => {
    const re = new RegExp(
      `(^|\\s)${chiave.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=\\s|$)`,
      "g",
    );
    if (!re.test(t)) return false;
    t = t.replace(re, " ");
    return true;
  };

  // Decenni: "anni 90", "anni '80", "90s", "1990", "2000s"
  const dec = t.match(/anni\s*(\d{2,4})|\b(\d{2})s\b|\b((?:19|20)\d0)s?\b/);
  if (dec) {
    let anno = Number(dec[1] ?? dec[2] ?? dec[3]);
    if (anno < 100) anno += anno >= 30 ? 1900 : 2000;
    if (anno >= 1950 && anno <= annoCorrente && anno % 10 === 0) {
      f.anni = [anno, anno + 9];
      f.capito.push(`anni ${anno < 2000 ? String(anno).slice(2) : anno}`);
      t = t.replace(dec[0], " ");
    }
  }
  if (
    consuma("old school") ||
    consuma("vecchia scuola") ||
    consuma("classici") ||
    consuma("vecchi")
  ) {
    f.anni = [1970, 2005];
    f.capito.push("classici / old school");
  }
  if (
    consuma("nuovi") ||
    consuma("recenti") ||
    consuma("nuove uscite") ||
    consuma("ultime uscite") ||
    consuma("new")
  ) {
    f.anni = [annoCorrente - 2, annoCorrente];
    f.capito.push("uscite recenti");
  }

  for (const g of GENERI) {
    if (g.chiavi.some((k) => consuma(k))) {
      f.generi.push(g.generi);
      f.capito.push(g.nome);
      f.ricerche.push(g.ricerca);
      f.generiBase.push(g.ricerca);
    }
  }

  for (const p of PAESI) {
    if (p.chiavi.some((k) => consuma(k))) {
      f.capito.push(p.nome);
      if (p.esclusivo) {
        // "americano": i generi locali americani contano come conferma, quelli di altri paesi escludono.
        f.escludiGeneri.push(...STRANIERI);
        f.generi.push([...p.generi, "__nessun_paese__"]);
      } else {
        f.generi.push(p.generi);
      }
      const base = f.ricerche;
      f.ricerche = base.length
        ? base.flatMap((r) =>
            p.extra?.[r]
              ? p.extra[r]
              : [p.ricercaPrefisso ? `${p.ricercaPrefisso} ${r}` : r],
          )
        : p.ricercaPrefisso
          ? [p.ricercaPrefisso]
          : [];
    }
  }

  const VUOTE = new Set([
    "di",
    "da",
    "e",
    "il",
    "la",
    "lo",
    "le",
    "i",
    "gli",
    "un",
    "una",
    "del",
    "della",
    "con",
    "per",
    "musica",
    "canzoni",
    "brani",
    "qualcosa",
    "tipo",
    "stile",
    "un po",
    "po",
    "molto",
    "solo",
    "anche",
    "the",
    "and",
    "of",
    "music",
    "songs",
  ]);
  f.parole = t.split(" ").filter((w) => w.length >= 3 && !VUOTE.has(w));
  if (f.parole.length) f.capito.push(`"${f.parole.join(" ")}"`);
  return f;
}

/**
 * Quanto un brano rispetta i filtri della nota: null = da escludere, altrimenti un punteggio >= 0.
 * `generiArtista` sono i generi noti dei suoi artisti (possono mancare).
 */
export function valutaNota(
  f: Filtri,
  b: { generi: string[]; anno?: number; testo: string },
): { ok: boolean; punti: number; sconosciuto: boolean } {
  if (f.alternative?.length) {
    // Vale la migliore delle alternative: prima quelle rispettate con certezza.
    const esiti = f.alternative
      .map((x) => valutaNota(x, b))
      .filter((e) => e.ok);
    if (!esiti.length) return { ok: false, punti: 0, sconosciuto: false };
    return esiti.sort(
      (x, y) =>
        Number(x.sconosciuto) - Number(y.sconosciuto) || y.punti - x.punti,
    )[0];
  }
  let punti = 0;
  let sconosciuto = false;
  const generi = b.generi.map((g) => ` ${g.toLowerCase()} `);
  const haGeneri = generi.length > 0;

  if (f.anni) {
    if (b.anno === undefined) sconosciuto = true;
    else if (b.anno < f.anni[0] || b.anno > f.anni[1])
      return { ok: false, punti: 0, sconosciuto };
    else punti += 2;
  }
  if (
    f.escludiGeneri.length &&
    haGeneri &&
    generi.some((g) =>
      f.escludiGeneri.some((x) => g.includes(x.trim()) && x.trim().length > 1),
    )
  )
    return { ok: false, punti: 0, sconosciuto };

  for (const gruppo of f.generi) {
    if (!haGeneri) {
      sconosciuto = true;
      continue;
    }
    const nessunPaese = gruppo.includes("__nessun_paese__");
    const match = gruppo.some(
      (k) => k !== "__nessun_paese__" && generi.some((g) => g.includes(k)),
    );
    if (match) punti += 3;
    else if (!nessunPaese) return { ok: false, punti: 0, sconosciuto };
  }
  for (const w of f.parole) if (b.testo.includes(w)) punti += 2;
  return { ok: true, punti, sconosciuto };
}

export { norm as normalizza };
