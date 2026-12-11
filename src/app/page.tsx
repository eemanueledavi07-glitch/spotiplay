"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ATTIVITA,
  UMORI,
  combina,
  trovaOpzione,
  type Opzione,
} from "@/lib/contesto";
import { Card, Chip, Passo } from "@/components/Scelte";
import type { Riassunto } from "@/lib/libreria";
import { Profilo, ProfiloSkeleton } from "@/components/Profilo";
import { Risultati, type DatiRisultato } from "@/components/Risultati";

type Utente = {
  collegato: boolean;
  nome?: string;
  immagine?: string;
  errore?: string;
};

function messaggioErrore(codice: string): string {
  const testi: Record<string, string> = {
    "spotify-403":
      "Spotify ha rifiutato l'accesso. Controlla nella dashboard Spotify (User Management) che il tuo account sia tra gli utenti dell'app, e che il proprietario dell'app abbia Premium.",
    "spotify-access_denied": "Hai annullato l'accesso su Spotify.",
    "nuovi-permessi":
      "Spotiplay ora legge anche le tue playlist: accedi di nuovo per dare il permesso.",
    "stato-mancante":
      "Il login è partito da un indirizzo diverso. Apri l'app da http://127.0.0.1:3000 e riprova.",
    "stato-diverso": "Il login è scaduto o è stato aperto due volte. Riprova.",
    token:
      "Spotify non ha accettato le credenziali. Controlla Client ID, Client Secret e redirect URI in .env.local.",
  };
  return testi[codice] ?? `Accesso a Spotify non riuscito (${codice}).`;
}

export default function Home() {
  const [utente, setUtente] = useState<Utente | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [profilo, setProfilo] = useState<Riassunto | null>(null);
  const [caricoProfilo, setCaricoProfilo] = useState(false);

  const [umori, setUmori] = useState<string[]>([]);
  const [attivita, setAttivita] = useState("");
  const [rifiniture, setRifiniture] = useState<string[]>([]);
  const [nota, setNota] = useState("");
  const [quota, setQuota] = useState(20);
  const [lunghezza, setLunghezza] = useState(30);

  const [risultato, setRisultato] = useState<DatiRisultato | null>(null);
  const [generando, setGenerando] = useState(false);
  const [secondi, setSecondi] = useState(0);
  const annulla = useRef<AbortController | null>(null);
  const ultimaRichiesta = useRef({ chiave: "", variante: 0 });
  const [nomePlaylist, setNomePlaylist] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [urlPlaylist, setUrlPlaylist] = useState<string | null>(null);
  const [inAscolto, setInAscolto] = useState<string | null>(null);

  const caricaProfilo = useCallback(async (aggiorna = false) => {
    setCaricoProfilo(true);
    try {
      const r = await fetch(`/api/profilo${aggiorna ? "?aggiorna" : ""}`);
      const j = await r.json();
      if (!r.ok) throw new Error(j.errore);
      setProfilo(j);
    } catch (e) {
      setErrore(e instanceof Error ? e.message : "Errore");
    } finally {
      setCaricoProfilo(false);
    }
  }, []);

  useEffect(() => {
    const e = new URLSearchParams(window.location.search).get("errore");
    fetch("/api/me")
      .then((r) => r.json())
      .catch(() => ({ collegato: false }))
      .then((u: Utente) => {
        setUtente(u);
        const motivo = u.errore ?? e;
        if (motivo) setErrore(messaggioErrore(motivo));
        if (u.collegato) caricaProfilo();
      });
  }, [caricaProfilo]);

  const u = combina(
    umori.map((id) => trovaOpzione(UMORI, id)).filter((o): o is Opzione => !!o),
  );
  const pronto = umori.length > 0 && !!attivita;
  const extra = [...rifiniture, nota.trim()].filter(Boolean);
  const a = trovaOpzione(ATTIVITA, attivita);

  async function genera() {
    setGenerando(true);
    setErrore(null);
    setUrlPlaylist(null);
    setInAscolto(null);
    setSecondi(0);
    // Stesse scelte = stessa playlist; premendo di nuovo "Rigenera" si chiede una variante diversa.
    const chiave = [
      umori.join("+"),
      attivita,
      rifiniture.join("+"),
      nota.trim().toLowerCase(),
      quota,
      lunghezza,
    ].join("|");
    const variante =
      chiave === ultimaRichiesta.current.chiave
        ? ultimaRichiesta.current.variante + 1
        : 0;
    ultimaRichiesta.current = { chiave, variante };
    const controllo = new AbortController();
    annulla.current = controllo;
    const orologio = setInterval(() => setSecondi((x) => x + 1), 1000);
    const limite = setTimeout(() => controllo.abort("tempo"), 90_000);
    try {
      const r = await fetch("/api/genera", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          umori,
          attivita,
          rifiniture,
          nota,
          quotaNuovi: quota / 100,
          lunghezza,
          variante,
        }),
        signal: controllo.signal,
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.errore);
      setRisultato(j);
      setNomePlaylist(
        [u?.etichetta, a?.etichetta, extra.join(" + ")]
          .filter(Boolean)
          .join(" · "),
      );
      setTimeout(
        () =>
          document
            .getElementById("risultati")
            ?.scrollIntoView({ behavior: "smooth" }),
        50,
      );
    } catch (e) {
      if (controllo.signal.aborted)
        setErrore(
          controllo.signal.reason === "tempo"
            ? "Ci sta mettendo troppo. Riprova tra poco, oppure togli i brani nuovi per fare prima."
            : "Annullato.",
        );
      else setErrore(e instanceof Error ? e.message : "Errore");
    } finally {
      clearInterval(orologio);
      clearTimeout(limite);
      annulla.current = null;
      setGenerando(false);
    }
  }

  const fase =
    secondi < 3
      ? "Leggo la tua libreria…"
      : secondi < 8
        ? "Capisco i generi dei tuoi artisti…"
        : secondi < 14
          ? "Cerco i brani giusti…"
          : secondi < 30
            ? "Scelgo e metto in ordine i brani…"
            : "Ci vuole un po' più del solito…";

  async function salva() {
    if (!risultato?.brani.length) return;
    setSalvando(true);
    try {
      const r = await fetch("/api/playlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: nomePlaylist,
          uris: risultato.brani.map((b) => b.uri),
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.errore);
      setUrlPlaylist(j.url);
    } catch (e) {
      setErrore(e instanceof Error ? e.message : "Errore");
    } finally {
      setSalvando(false);
    }
  }

  const sfondo = u?.colore ?? a?.colore ?? "from-green-500 to-emerald-700";

  return (
    <div className="relative min-h-screen overflow-x-hidden text-neutral-100">
      <div
        className={`pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[900px] -translate-x-1/2 rounded-full bg-gradient-to-br ${sfondo} opacity-25 blur-3xl transition-all duration-700`}
      />

      <main
        className={`relative mx-auto w-full max-w-6xl px-5 py-8 ${inAscolto ? "pb-32" : ""}`}
      >
        <header className="mb-10 flex items-center justify-between">
          <h1 className="flex items-center gap-2.5 text-2xl font-black tracking-tight">
            <span
              className={`grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br ${sfondo} text-lg shadow-lg transition-all duration-700`}
            >
              ♫
            </span>
            <span>
              Spoti<span className="text-green-400">play</span>
            </span>
          </h1>
          {utente?.collegato && (
            <form
              action="/api/auth/logout"
              method="post"
              className="flex items-center gap-3 text-sm text-neutral-400"
            >
              {utente.immagine && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={utente.immagine}
                  alt=""
                  className="h-8 w-8 rounded-full object-cover"
                />
              )}
              <span className="hidden sm:inline">{utente.nome}</span>
              <button className="rounded-full border border-white/15 px-3 py-1 hover:bg-white/10">
                Esci
              </button>
            </form>
          )}
        </header>

        {errore && (
          <div className="mb-6 flex items-start justify-between gap-4 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            <span>{errore}</span>
            <button onClick={() => setErrore(null)} aria-label="Chiudi">
              ✕
            </button>
          </div>
        )}

        {utente === null ? (
          <p className="text-neutral-400">Caricamento…</p>
        ) : !utente.collegato ? (
          <section className="mx-auto max-w-2xl py-16 text-center">
            <h2 className="text-4xl font-black leading-tight sm:text-6xl">
              La musica giusta
              <br />
              <span className="bg-gradient-to-r from-green-300 to-emerald-500 bg-clip-text text-transparent">
                per questo momento.
              </span>
            </h2>
            <p className="mx-auto mt-5 max-w-lg text-lg text-neutral-400">
              Dimmi come ti senti e cosa stai facendo. Spotiplay legge i tuoi
              ascolti e le tue playlist e prepara la lista giusta, con qualche
              scoperta se vuoi.
            </p>
            <a
              href="/api/auth/login"
              className="mt-8 inline-block rounded-full bg-green-500 px-8 py-4 text-lg font-bold text-black shadow-lg shadow-green-500/20 hover:bg-green-400"
            >
              Accedi con Spotify
            </a>
          </section>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
            <div className="space-y-8">
              <section className="space-y-9 rounded-[2rem] bg-white/[0.03] p-5 shadow-2xl shadow-black/30 ring-1 ring-white/10 backdrop-blur sm:p-8">
                <Passo
                  numero={1}
                  titolo="Come ti senti?"
                  nota="fino a 2, si mescolano"
                >
                  <Card
                    opzioni={UMORI}
                    scelte={umori}
                    onChange={setUmori}
                    max={2}
                  />
                </Passo>
                <Passo numero={2} titolo="Cosa stai facendo?">
                  <Card
                    opzioni={ATTIVITA}
                    scelte={attivita ? [attivita] : []}
                    onChange={(s) => setAttivita(s[0] ?? "")}
                  />
                </Passo>

                <Passo
                  numero={3}
                  titolo="Rifinisci"
                  nota="facoltativo · fino a 2"
                >
                  <Chip scelte={rifiniture} onChange={setRifiniture} max={2} />
                  <input
                    value={nota}
                    onChange={(e) => setNota(e.target.value)}
                    placeholder="Oppure scrivi tu: artista, genere, epoca… es. Travis Scott, trap anni 2010"
                    className="mt-3 w-full rounded-2xl bg-black/30 px-4 py-3 outline-none ring-1 ring-white/10 placeholder:text-neutral-600 focus:ring-2 focus:ring-green-500/60"
                  />
                  {rifiniture.length === 2 && (
                    <p className="mt-2 text-xs text-neutral-500">
                      Due generi diversi si alternano nella playlist; un genere
                      più un&apos;epoca (es. rap italiano + anni 90) valgono
                      insieme.
                    </p>
                  )}
                  <div className="mt-6 grid gap-6 sm:grid-cols-2">
                    <label className="block text-sm">
                      <span className="flex justify-between text-neutral-400">
                        <span>Brani nuovi da scoprire</span>
                        <span className="font-semibold tabular-nums text-neutral-200">
                          {quota}%
                        </span>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={10}
                        value={quota}
                        onChange={(e) => setQuota(+e.target.value)}
                        className="mt-2 w-full accent-green-500"
                      />
                      <span className="text-xs text-neutral-500">
                        {quota === 0
                          ? "Solo brani della tua libreria"
                          : quota === 100
                            ? "Solo brani che non hai mai salvato"
                            : "Il resto arriva dai tuoi ascolti"}
                      </span>
                    </label>
                    <div className="text-sm">
                      <span className="text-neutral-400">Lunghezza</span>
                      <div className="mt-2 inline-flex rounded-full bg-black/30 p-1">
                        {[15, 30, 50].map((n) => (
                          <button
                            key={n}
                            onClick={() => setLunghezza(n)}
                            className={`rounded-full px-4 py-1.5 ${lunghezza === n ? "bg-white text-black" : "text-neutral-400 hover:text-white"}`}
                          >
                            {n} brani
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </Passo>

                {pronto && (
                  <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-black/25 px-4 py-3 text-sm text-neutral-300 ring-1 ring-white/5">
                    <span className="text-neutral-500">La tua playlist:</span>
                    <span
                      className={`rounded-full bg-gradient-to-r ${u?.colore} px-3 py-1 font-semibold text-white`}
                    >
                      {u?.emoji} {u?.etichetta}
                    </span>
                    <span className="rounded-full bg-white/10 px-3 py-1 font-semibold">
                      {a?.emoji} {a?.etichetta}
                    </span>
                    {extra.map((x) => (
                      <span
                        key={x}
                        className="rounded-full bg-white/10 px-3 py-1"
                      >
                        {x}
                      </span>
                    ))}
                    <span className="ml-auto text-xs text-neutral-500">
                      {lunghezza} brani · {quota}% nuovi
                    </span>
                  </div>
                )}

                {generando ? (
                  <div className="flex items-center gap-3 rounded-full border border-green-500/40 bg-green-500/10 py-3 pl-5 pr-3">
                    <span className="h-5 w-5 animate-spin rounded-full border-2 border-green-400 border-t-transparent" />
                    <span className="flex-1 text-sm text-green-100">
                      {fase}{" "}
                      <span className="tabular-nums text-green-300/70">
                        {secondi} s
                      </span>
                    </span>
                    <button
                      onClick={() => annulla.current?.abort("utente")}
                      className="rounded-full px-4 py-1.5 text-sm text-neutral-300 hover:bg-white/10"
                    >
                      Annulla
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={genera}
                    disabled={!pronto}
                    className={`w-full rounded-full py-4 text-lg font-bold shadow-xl transition enabled:hover:scale-[1.01] enabled:hover:brightness-110 disabled:opacity-40 ${pronto ? `bg-gradient-to-r ${u?.colore ?? "from-green-400 to-emerald-600"} text-white shadow-black/40` : "bg-white/10 text-neutral-300"}`}
                  >
                    {!pronto
                      ? "Scegli umore e attività"
                      : risultato
                        ? "Rigenera"
                        : "Crea la mia playlist"}
                  </button>
                )}
              </section>

              <div id="risultati">
                {risultato && (
                  <Risultati
                    r={risultato}
                    colore={sfondo}
                    nome={nomePlaylist}
                    setNome={setNomePlaylist}
                    onRimuovi={(id) =>
                      setRisultato({
                        ...risultato,
                        brani: risultato.brani.filter((b) => b.id !== id),
                      })
                    }
                    onAscolta={setInAscolto}
                    inAscolto={inAscolto}
                    onSalva={salva}
                    salvando={salvando}
                    urlPlaylist={urlPlaylist}
                  />
                )}
              </div>
            </div>

            <div className="lg:sticky lg:top-6 lg:self-start">
              {profilo ? (
                <Profilo
                  p={profilo}
                  onAggiorna={() => caricaProfilo(true)}
                  aggiornando={caricoProfilo}
                />
              ) : (
                <ProfiloSkeleton />
              )}
            </div>
          </div>
        )}
      </main>

      {inAscolto && (
        <div className="fixed inset-x-0 bottom-0 z-10 border-t border-white/10 bg-neutral-950/95 p-2 backdrop-blur">
          <div className="mx-auto flex max-w-3xl items-center gap-2">
            <iframe
              key={inAscolto}
              src={`https://open.spotify.com/embed/track/${inAscolto}?utm_source=generator&theme=0`}
              className="h-20 flex-1 rounded-xl"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"
              title="Anteprima"
            />
            <button
              onClick={() => setInAscolto(null)}
              className="rounded-full p-2 text-neutral-400 hover:bg-white/10"
              aria-label="Chiudi lettore"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
