// Esegui con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error estensione .ts necessaria per node --experimental-strip-types
import { scegliBrani, punteggioArtista } from "./selezione.ts";

const umore = { id: "carico", etichetta: "", emoji: "", generi: ["rock", "metal"], ricerche: [] };
const attivita = { id: "palestra", etichetta: "", emoji: "", generi: ["hip hop", "metal"], ricerche: [] };

const brano = (id: string, artista: string) => ({ id, name: id, uri: `spotify:track:${id}`, artists: [{ id: artista, name: artista }] });

test("punteggio: i generi in tema danno punti, gli altri no", () => {
  assert.ok(punteggioArtista(["alternative metal"], umore, attivita).punti > 0);
  assert.equal(punteggioArtista(["bossa nova"], umore, attivita).punti, 0);
});

test("sceglie solo brani in tema, max 2 per artista, e mescola le aggiunte", () => {
  const risultato = scegliBrani({
    umore,
    attivita,
    topArtisti: [
      { id: "A", name: "A", genres: ["metal"] },
      { id: "B", name: "B", genres: ["bossa nova"] },
      { id: "C", name: "C", genres: ["hip hop"] },
    ],
    braniLibreria: [brano("a1", "A"), brano("a2", "A"), brano("a3", "A"), brano("b1", "B"), brano("c1", "C")],
    candidatiAggiunte: [brano("x1", "X"), brano("a1", "A"), brano("y1", "Y")],
    lunghezza: 6,
    quotaAggiunte: 0.3,
    casuale: () => 0.5,
  });
  const ids = risultato.map((b) => b.id);
  assert.ok(!ids.includes("b1"), "il brano fuori tema non deve esserci");
  assert.equal(ids.filter((i) => i.startsWith("a")).length, 2);
  assert.ok(ids.includes("x1") && ids.includes("y1"));
  assert.equal(new Set(ids).size, ids.length, "niente duplicati");
  assert.ok(ids.includes("c1"));
  const fonti = risultato.map((b) => b.fonte);
  assert.ok(fonti.indexOf("aggiunta") < fonti.lastIndexOf("libreria"), "aggiunte distribuite, non tutte in fondo");
});
