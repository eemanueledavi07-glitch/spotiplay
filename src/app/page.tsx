"use client";

import { useEffect, useState } from "react";
import { ATTIVITA, UMORI, trovaOpzione, type Opzione } from "@/lib/contesto";
import type { BranoScelto } from "@/lib/selezione";

type Utente = { collegato: boolean; nome?: string; immagine?: string };

function messaggioErrore(codice: string): string {
  const testi: Record<string, string> = {
    "spotify-403":
      "Spotify ha rifiutato l'accesso. Controlla nella dashboard Spotify (User Management) che il tuo account sia tra gli utenti dell'app, e che l'account del proprietario dell'app abbia Premium.",
    "spotify-access_denied": "Hai annullato l'accesso su Spotify.",
    "stato-mancante": "Il login è partito da un indirizzo diverso. Apri l'app da http://127.0.0.1:3000 e riprova.",
    "stato-diverso": "Il login è scaduto o è stato aperto due volte. Riprova.",
    token: "Spotify non ha accettato le credenziali. Controlla Client ID, Client Secret e redirect URI in .env.local.",
  };
  return testi[codice] ?? `Accesso a Spotify non riuscito (${codice}).`;
}

function Scelte({ titolo, opzioni, valore, onChange }: { titolo: string; opzioni: Opzione[]; valore: string; onChange: (id: string) => void }) {
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-semibold uppercase tracking-wide text-neutral-400">{titolo}</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {opzioni.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => onChange(o.id)}
            aria-pressed={valore === o.id}
            className={`rounded-xl border px-4 py-3 text-left transition ${
              valore === o.id ? "border-green-500 bg-green-500/15" : "border-neutral-700 hover:border-neutral-500"
            }`}
          >
            <span className="mr-2">{o.emoji}</span>
            {o.etichetta}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export default function Home() {
  const [utente, setUtente] = useState<Utente | null>(null);
  const [umore, setUmore] = useState("");
  const [attivita, setAttivita] = useState("");
  const [nota, setNota] = useState("");
  const [quota, setQuota] = useState(30);
  const [brani, setBrani] = useState<BranoScelto[] | null>(null);
  const [caricamento, setCaricamento] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);
  const [playlist, setPlaylist] = useState<string | null>(null);

  useEffect(() => {
    const e = new URLSearchParams(window.location.search).get("errore");
    fetch("/api/me")
      .then((r) => r.json())
      .catch(() => ({ collegato: false }))
      .then((u: Utente & { errore?: string }) => {
        setUtente(u);
        const motivo = u.errore ?? e;
        if (motivo) setErrore(messaggioErrore(motivo));
      });
  }, []);

  async function genera() {
    setCaricamento(true);
    setErrore(null);
    setPlaylist(null);
    try {
      const r = await fetch("/api/genera", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ umore, attivita, nota, quotaAggiunte: quota / 100 }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.errore);
      setBrani(j.brani);
      if (!j.brani.length) setErrore("Non ho trovato brani adatti. Prova un altro contesto o aumenta le aggiunte.");
    } catch (e) {
      setErrore(e instanceof Error ? e.message : "Errore");
    } finally {
      setCaricamento(false);
    }
  }

  async function salva() {
    if (!brani?.length) return;
    const u = trovaOpzione(UMORI, umore);
    const a = trovaOpzione(ATTIVITA, attivita);
    setCaricamento(true);
    try {
      const r = await fetch("/api/playlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome: `Spotiplay · ${u?.etichetta} · ${a?.etichetta}`, uris: brani.map((b) => b.uri) }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.errore);
      setPlaylist(j.url);
    } catch (e) {
      setErrore(e instanceof Error ? e.message : "Errore");
    } finally {
      setCaricamento(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-3xl space-y-8 px-5 py-10 text-neutral-100">
      <header className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">
          Spoti<span className="text-green-500">play</span>
        </h1>
        {utente?.collegato && (
          <form action="/api/auth/logout" method="post" className="flex items-center gap-3 text-sm text-neutral-400">
            <span>Ciao, {utente.nome}</span>
            <button className="underline hover:text-neutral-200">Esci</button>
          </form>
        )}
      </header>

      {errore && <p className="rounded-lg bg-red-500/15 px-4 py-3 text-red-300">{errore}</p>}

      {utente === null ? (
        <p className="text-neutral-400">Caricamento…</p>
      ) : !utente.collegato ? (
        <section className="space-y-4">
          <p className="text-lg text-neutral-300">La musica giusta per come ti senti e per cosa stai facendo, partendo dai tuoi ascolti.</p>
          <a href="/api/auth/login" className="inline-block rounded-full bg-green-500 px-6 py-3 font-semibold text-black hover:bg-green-400">
            Accedi con Spotify
          </a>
        </section>
      ) : (
        <>
          <Scelte titolo="Come ti senti?" opzioni={UMORI} valore={umore} onChange={setUmore} />
          <Scelte titolo="Cosa stai facendo?" opzioni={ATTIVITA} valore={attivita} onChange={setAttivita} />

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1 text-sm">
              <span className="text-neutral-400">Qualcosa in più (facoltativo)</span>
              <input
                value={nota}
                onChange={(e) => setNota(e.target.value)}
                placeholder="es. anni 90, italiano, piano…"
                className="w-full rounded-lg border border-neutral-700 bg-transparent px-3 py-2"
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-neutral-400">Brani nuovi da scoprire: {quota}%</span>
              <input type="range" min={0} max={100} step={10} value={quota} onChange={(e) => setQuota(+e.target.value)} className="w-full accent-green-500" />
            </label>
          </div>

          <button
            onClick={genera}
            disabled={!umore || !attivita || caricamento}
            className="rounded-full bg-green-500 px-6 py-3 font-semibold text-black enabled:hover:bg-green-400 disabled:opacity-40"
          >
            {caricamento ? "Un attimo…" : brani ? "Rigenera" : "Crea la mia musica"}
          </button>

          {brani && brani.length > 0 && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-semibold">{brani.length} brani</h2>
                {playlist ? (
                  <a href={playlist} target="_blank" rel="noreferrer" className="text-green-400 underline">
                    Apri la playlist su Spotify
                  </a>
                ) : (
                  <button onClick={salva} disabled={caricamento} className="rounded-full border border-green-500 px-4 py-2 text-sm text-green-400 hover:bg-green-500/10">
                    Salva come playlist
                  </button>
                )}
              </div>
              <ol className="divide-y divide-neutral-800">
                {brani.map((b) => (
                  <li key={b.id} className="flex items-center gap-3 py-2">
                    {b.copertina ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={b.copertina} alt="" className="h-10 w-10 rounded" />
                    ) : (
                      <div className="h-10 w-10 rounded bg-neutral-800" />
                    )}
                    <div className="min-w-0 flex-1">
                      <a href={b.link} target="_blank" rel="noreferrer" className="block truncate hover:underline">
                        {b.titolo}
                      </a>
                      <p className="truncate text-sm text-neutral-400">{b.artisti}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${b.fonte === "aggiunta" ? "bg-sky-500/15 text-sky-300" : "bg-neutral-800 text-neutral-400"}`}>
                      {b.fonte === "aggiunta" ? "nuovo" : b.motivo ?? "tuo"}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </>
      )}
    </main>
  );
}
