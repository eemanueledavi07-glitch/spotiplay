// Esegui con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { interpretaNota, valutaNota } from "./nota";
import { scegliBrani, type Candidato } from "./selezione";
import { ATTIVITA, UMORI } from "./contesto";
import { chiaveBrano } from "./libreria";

const carico = UMORI.find((u) => u.id === "carico")!;
const corsa = ATTIVITA.find((a) => a.id === "corsa")!;

function c(id: string, artista: string, o: Partial<Candidato> = {}): Candidato {
  const brano = {
    id,
    name: `Brano ${id}`,
    uri: `spotify:track:${id}`,
    artists: [{ id: artista, name: artista }],
  };
  return {
    brano,
    chiave: chiaveBrano(brano),
    generi: [],
    playlist: [],
    affinita: 0,
    ...o,
  };
}

test("nota: hiphop americano", () => {
  const f = interpretaNota("hiphop americano");
  assert.deepEqual(f.capito, ["hip hop / rap", "americano"]);
  assert.ok(f.ricerche.includes("east coast hip hop"));
  assert.equal(
    valutaNota(f, { generi: ["italian hip hop", "trap italiana"], testo: "" })
      .ok,
    false,
    "rap italiano escluso",
  );
  assert.equal(
    valutaNota(f, { generi: ["east coast hip hop"], testo: "" }).ok,
    true,
  );
  assert.equal(
    valutaNota(f, { generi: ["hip hop", "rap"], testo: "" }).ok,
    true,
  );
  assert.equal(
    valutaNota(f, { generi: ["edm", "house"], testo: "" }).ok,
    false,
    "non hip hop escluso",
  );
});

test("nota: decenni e parole", () => {
  assert.deepEqual(interpretaNota("anni 90").anni, [1990, 1999]);
  assert.deepEqual(interpretaNota("rock 80s").anni, [1980, 1989]);
  assert.deepEqual(interpretaNota("2000s pop").anni, [2000, 2009]);
  assert.deepEqual(interpretaNota("eminem").parole, ["eminem"]);
});

test("con 0% di nuovi non entra nessun brano nuovo", () => {
  const r = scegliBrani({
    umore: carico,
    attivita: corsa,
    filtri: interpretaNota(""),
    lunghezza: 5,
    quotaNuovi: 0,
    casuale: () => 0.5,
    libreria: [
      c("a", "A", { playlist: ["Running 🏃"] }),
      c("b", "B", { generi: ["house"] }),
      c("z", "Z", { generi: ["bossa nova"] }),
    ],
    nuovi: [
      c("n1", "N", { generi: ["house"] }),
      c("n2", "M", { generi: ["edm"] }),
    ],
  });
  assert.equal(r.brani.filter((b) => b.fonte === "nuovo").length, 0);
  assert.deepEqual(
    r.brani.map((b) => b.id).sort(),
    ["a", "b"],
    "il brano fuori tema resta fuori",
  );
  assert.equal(r.avvisi.length, 1, "avvisa che i brani adatti sono pochi");
  assert.ok(r.brani.find((b) => b.id === "a")!.motivi[0].includes("Running"));
});

test("quota esatta di nuovi, niente doppioni, rispetto della nota", () => {
  const lib = Array.from({ length: 12 }, (_, k) =>
    c(`l${k}`, `art${k}`, {
      generi: k % 2 ? ["east coast hip hop"] : ["italian hip hop"],
    }),
  );
  const nuovi = [
    ...Array.from({ length: 6 }, (_, k) =>
      c(`n${k}`, `nuovo${k}`, { generi: ["west coast rap"] }),
    ),
    c("dup", "art1", { generi: ["east coast hip hop"] }),
    c("ita", "itaN", { generi: ["trap italiana"] }),
  ];
  nuovi[6].brano.name = lib[1].brano.name; // stesso brano di l1 con un altro id
  nuovi[6].chiave = lib[1].chiave;
  const r = scegliBrani({
    umore: carico,
    attivita: corsa,
    filtri: interpretaNota("hiphop americano"),
    libreria: lib,
    nuovi,
    lunghezza: 8,
    quotaNuovi: 0.25,
    casuale: () => 0.5,
  });
  const ids = r.brani.map((b) => b.id);
  assert.equal(r.brani.filter((b) => b.fonte === "nuovo").length, 2);
  assert.ok(!ids.includes("dup") && !ids.includes("ita"));
  assert.ok(
    ids
      .filter((i) => i.startsWith("l"))
      .every((i) => Number(i.slice(1)) % 2 === 1),
    "solo hip hop americano dalla libreria",
  );
  assert.equal(new Set(ids).size, ids.length);
});

test("senza generi Spotify: elenco interno, playlist e riempimento con i preferiti", async () => {
  const { generiNoti } = await import("./artisti-noti");
  const { deduciDallePlaylist } = await import("./libreria");
  assert.ok(generiNoti("Travis Scott")!.includes("usa"));
  assert.ok(generiNoti("playboi carti")!.includes("hip hop"));
  assert.ok(generiNoti("Marracash")!.includes("italian"));

  // "Sconosciuto" compare in una playlist piena di rap americano noto: ne eredita i generi.
  const art = (id: string, nome: string, generi: string[] = []) =>
    [id, { id, nome, generi, brani: 1, top: false }] as const;
  const artisti = new Map([
    art("t", "Travis Scott", generiNoti("Travis Scott")),
    art("f", "Future", generiNoti("Future")),
    art("g", "Gunna", generiNoti("Gunna")),
    art("x", "Sconosciuto"),
    art("r", "Cantante"),
  ]);
  const b = (id: string, a: string) => ({
    id,
    name: id,
    uri: id,
    artists: [{ id: a, name: a }],
  });
  deduciDallePlaylist(
    [
      {
        nome: "CAR MIX",
        brani: [b("1", "t"), b("2", "f"), b("3", "g"), b("4", "x")],
      },
      { nome: "R&B", brani: [b("5", "r")] },
    ],
    artisti,
  );
  assert.ok(
    artisti.get("x")!.generi.includes("hip hop") &&
      artisti.get("x")!.generi.includes("usa"),
  );
  assert.deepEqual(artisti.get("r")!.generi, ["r&b"]);

  // Nessun genere noto, nota "hiphop americano", 0% nuovi: la lista non resta vuota.
  const palestra = ATTIVITA.find((a) => a.id === "palestra")!;
  const lib = Array.from({ length: 20 }, (_, k) =>
    c(`u${k}`, `ignoto${k}`, { affinita: k / 20 }),
  );
  const r = scegliBrani({
    umore: carico,
    attivita: palestra,
    filtri: interpretaNota("hiphop americano"),
    libreria: lib,
    nuovi: [],
    lunghezza: 10,
    quotaNuovi: 0,
    casuale: () => 0.5,
    generiPrincipali: ["hip hop", "rap", "usa"],
  });
  assert.equal(r.brani.length, 10);
  assert.equal(r.brani[0].id, "u19", "prima i più ascoltati");
  assert.ok(r.avvisi.some((a) => a.includes("più ascoltati")));
});

test("alfabeto e casualità riproducibile", async () => {
  const { soloLatino, casualeDa } = await import("./casuale");
  assert.ok(soloLatino("Pokémon – Ça va, Señor 2024"));
  assert.equal(soloLatino("Мой рэп"), false);
  assert.equal(soloLatino("東京"), false);
  const a = casualeDa("carico|palestra|0");
  const b = casualeDa("carico|palestra|0");
  const c = casualeDa("carico|palestra|1");
  const x = [a(), a(), a()];
  assert.deepEqual(x, [b(), b(), b()]);
  assert.notDeepEqual(x, [c(), c(), c()]);
});

test("due rifiniture e due umori", async () => {
  const { combinaRifiniture } = await import("./nota");
  const { combina } = await import("./contesto");
  // Aspetti diversi: valgono insieme.
  const insieme = combinaRifiniture(["hip hop americano", "anni 90"], "");
  assert.deepEqual(insieme.anni, [1990, 1999]);
  assert.equal(
    valutaNota(insieme, {
      generi: ["east coast hip hop", "usa"],
      anno: 1994,
      testo: "",
    }).ok,
    true,
  );
  assert.equal(
    valutaNota(insieme, {
      generi: ["east coast hip hop", "usa"],
      anno: 2015,
      testo: "",
    }).ok,
    false,
  );
  // Due generi/provenienze: basta una.
  const oppure = combinaRifiniture(["rap italiano", "hip hop americano"], "");
  assert.ok(oppure.alternative?.length === 2);
  assert.equal(
    valutaNota(oppure, { generi: ["italian hip hop", "italian"], testo: "" })
      .ok,
    true,
  );
  assert.equal(
    valutaNota(oppure, { generi: ["west coast rap", "usa"], testo: "" }).ok,
    true,
  );
  assert.equal(valutaNota(oppure, { generi: ["edm"], testo: "" }).ok, false);

  const felice = UMORI.find((u) => u.id === "felice")!;
  const doppio = combina([carico, felice])!;
  assert.equal(doppio.etichetta, "Carico + Felice");
  assert.ok(doppio.generi.includes("metal") && doppio.generi.includes("disco"));
});

test("genere chiesto: niente rap né brani di genere ignoto, si completa con brani nuovi del genere", () => {
  const lib = [
    ...Array.from({ length: 10 }, (_, k) =>
      c(`r${k}`, `rap${k}`, { generi: ["hip hop", "rap"], affinita: 0.9 }),
    ),
    ...Array.from({ length: 10 }, (_, k) =>
      c(`u${k}`, `ignoto${k}`, { affinita: 0.9, playlist: ["Running"] }),
    ),
    c("e1", "Avicii", { generi: ["edm", "house"] }),
  ];
  const nuovi = Array.from({ length: 8 }, (_, k) =>
    c(`n${k}`, `dj${k}`, { generi: ["edm", "house"] }),
  );
  const r = scegliBrani({
    umore: carico,
    attivita: corsa,
    filtri: interpretaNota("elettronica"),
    libreria: lib,
    nuovi,
    lunghezza: 6,
    quotaNuovi: 0,
    casuale: () => 0.5,
    generiPrincipali: ["hip hop", "rap", "usa"],
  });
  const ids = r.brani.map((b) => b.id);
  assert.equal(ids.length, 6);
  assert.ok(
    ids.every((id) => id === "e1" || id.startsWith("n")),
    `solo elettronica: ${ids}`,
  );
  assert.ok(r.avvisi.some((a) => a.includes("brani nuovi")));
});
