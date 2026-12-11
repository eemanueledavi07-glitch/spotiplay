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
  const brano = { id, name: `Brano ${id}`, uri: `spotify:track:${id}`, artists: [{ id: artista, name: artista }] };
  return { brano, chiave: chiaveBrano(brano), generi: [], playlist: [], affinita: 0, ...o };
}

test("nota: hiphop americano", () => {
  const f = interpretaNota("hiphop americano");
  assert.deepEqual(f.capito, ["hip hop / rap", "americano"]);
  assert.ok(f.ricerche.includes("east coast hip hop"));
  assert.equal(valutaNota(f, { generi: ["italian hip hop", "trap italiana"], testo: "" }).ok, false, "rap italiano escluso");
  assert.equal(valutaNota(f, { generi: ["east coast hip hop"], testo: "" }).ok, true);
  assert.equal(valutaNota(f, { generi: ["hip hop", "rap"], testo: "" }).ok, true);
  assert.equal(valutaNota(f, { generi: ["edm", "house"], testo: "" }).ok, false, "non hip hop escluso");
});

test("nota: decenni e parole", () => {
  assert.deepEqual(interpretaNota("anni 90").anni, [1990, 1999]);
  assert.deepEqual(interpretaNota("rock 80s").anni, [1980, 1989]);
  assert.deepEqual(interpretaNota("2000s pop").anni, [2000, 2009]);
  assert.deepEqual(interpretaNota("eminem").parole, ["eminem"]);
});

test("con 0% di nuovi non entra nessun brano nuovo", () => {
  const r = scegliBrani({
    umore: carico, attivita: corsa, filtri: interpretaNota(""), lunghezza: 5, quotaNuovi: 0, casuale: () => 0.5,
    libreria: [c("a", "A", { playlist: ["Running 🏃"] }), c("b", "B", { generi: ["house"] }), c("z", "Z", { generi: ["bossa nova"] })],
    nuovi: [c("n1", "N", { generi: ["house"] }), c("n2", "M", { generi: ["edm"] })],
  });
  assert.equal(r.brani.filter((b) => b.fonte === "nuovo").length, 0);
  assert.deepEqual(r.brani.map((b) => b.id).sort(), ["a", "b"], "il brano fuori tema resta fuori");
  assert.equal(r.avvisi.length, 1, "avvisa che i brani adatti sono pochi");
  assert.ok(r.brani.find((b) => b.id === "a")!.motivi[0].includes("Running"));
});

test("quota esatta di nuovi, niente doppioni, rispetto della nota", () => {
  const lib = Array.from({ length: 12 }, (_, k) => c(`l${k}`, `art${k}`, { generi: k % 2 ? ["east coast hip hop"] : ["italian hip hop"] }));
  const nuovi = [
    ...Array.from({ length: 6 }, (_, k) => c(`n${k}`, `nuovo${k}`, { generi: ["west coast rap"] })),
    c("dup", "art1", { generi: ["east coast hip hop"] }),
    c("ita", "itaN", { generi: ["trap italiana"] }),
  ];
  nuovi[6].brano.name = lib[1].brano.name; // stesso brano di l1 con un altro id
  nuovi[6].chiave = lib[1].chiave;
  const r = scegliBrani({ umore: carico, attivita: corsa, filtri: interpretaNota("hiphop americano"), libreria: lib, nuovi, lunghezza: 8, quotaNuovi: 0.25, casuale: () => 0.5 });
  const ids = r.brani.map((b) => b.id);
  assert.equal(r.brani.filter((b) => b.fonte === "nuovo").length, 2);
  assert.ok(!ids.includes("dup") && !ids.includes("ita"));
  assert.ok(ids.filter((i) => i.startsWith("l")).every((i) => Number(i.slice(1)) % 2 === 1), "solo hip hop americano dalla libreria");
  assert.equal(new Set(ids).size, ids.length);
});
