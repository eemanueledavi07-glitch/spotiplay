"use client";

import type { BranoScelto } from "@/lib/selezione";

export type DatiRisultato = {
  brani: BranoScelto[];
  statistiche: { libreria: number; nuovi: number; richiesti: number };
  avvisi: string[];
  nota: string[];
  motore?: "gemini" | "regole";
  spiegazione?: string;
};

export function Risultati({
  r,
  colore,
  nome,
  setNome,
  onRimuovi,
  onAscolta,
  inAscolto,
  onSalva,
  salvando,
  urlPlaylist,
}: {
  r: DatiRisultato;
  colore: string;
  nome: string;
  setNome: (s: string) => void;
  onRimuovi: (id: string) => void;
  onAscolta: (id: string) => void;
  inAscolto: string | null;
  onSalva: () => void;
  salvando: boolean;
  urlPlaylist: string | null;
}) {
  const minuti = Math.round(r.brani.length * 3.4);
  const copertine = [
    ...new Set(r.brani.map((b) => b.copertina).filter((x): x is string => !!x)),
  ].slice(0, 4);
  const idSalvata = urlPlaylist?.match(/playlist\/([A-Za-z0-9]+)/)?.[1];
  return (
    <section className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03]">
      <div className={`relative bg-gradient-to-br ${colore} p-6`}>
        <div className="flex items-end gap-5">
          {copertine.length >= 4 && (
            <div className="hidden h-28 w-28 shrink-0 grid-cols-2 overflow-hidden rounded-xl shadow-2xl shadow-black/40 sm:grid">
              {copertine.map((src) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={src}
                  src={src}
                  alt=""
                  className="h-14 w-14 object-cover"
                />
              ))}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-widest text-white/80">
              La tua playlist
            </p>
            <input
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className="mt-1 w-full bg-transparent text-2xl font-black sm:text-3xl text-white outline-none placeholder:text-white/60"
              aria-label="Nome della playlist"
            />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-xs text-white/90">
          <span className="rounded-full bg-black/25 px-3 py-1">
            {r.brani.length} brani · circa {minuti} min
          </span>
          <span className="rounded-full bg-black/25 px-3 py-1">
            {r.statistiche.libreria} dai tuoi ascolti
          </span>
          {r.statistiche.nuovi > 0 && (
            <span className="rounded-full bg-black/25 px-3 py-1">
              {r.statistiche.nuovi} da scoprire
            </span>
          )}
          {r.nota.length > 0 && (
            <span className="rounded-full bg-black/25 px-3 py-1">
              Ho capito: {r.nota.join(", ")}
            </span>
          )}
          <span className="rounded-full bg-black/25 px-3 py-1">
            {r.motore === "gemini"
              ? "✨ Scelta con Gemini"
              : "Scelta automatica"}
          </span>
        </div>
        {r.spiegazione && (
          <p className="mt-3 max-w-2xl text-sm text-white/90">
            {r.spiegazione}
          </p>
        )}
        <div className="mt-5">
          {urlPlaylist ? (
            <a
              href={urlPlaylist}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-black px-5 py-2.5 text-sm font-semibold text-white hover:bg-black/80"
            >
              ✓ Salvata · Apri su Spotify
            </a>
          ) : (
            <button
              onClick={onSalva}
              disabled={salvando || !r.brani.length}
              className="rounded-full bg-black px-5 py-2.5 text-sm font-semibold text-white hover:bg-black/80 disabled:opacity-50"
            >
              {salvando ? "Salvo…" : "Salva su Spotify"}
            </button>
          )}
        </div>
      </div>

      {idSalvata && (
        <iframe
          src={`https://open.spotify.com/embed/playlist/${idSalvata}?utm_source=generator&theme=0`}
          className="block h-[352px] w-full border-b border-white/5"
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          loading="lazy"
          title="Playlist salvata"
        />
      )}

      {r.avvisi.map((a) => (
        <p
          key={a}
          className="border-b border-white/5 bg-amber-500/10 px-6 py-3 text-sm text-amber-200"
        >
          {a}
        </p>
      ))}

      <ol className="divide-y divide-white/5">
        {r.brani.map((b, i) => (
          <li
            key={b.id}
            className={`group flex items-center gap-3 px-4 py-2.5 hover:bg-white/5 sm:px-6 ${inAscolto === b.id ? "bg-white/5" : ""}`}
          >
            <span className="w-5 text-right text-xs tabular-nums text-neutral-500">
              {i + 1}
            </span>
            <button
              onClick={() => onAscolta(b.id)}
              className="relative shrink-0"
              aria-label={`Ascolta ${b.titolo}`}
            >
              {b.copertina ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={b.copertina}
                  alt=""
                  className="h-11 w-11 rounded-md object-cover"
                />
              ) : (
                <span className="block h-11 w-11 rounded-md bg-white/10" />
              )}
              <span className="absolute inset-0 grid place-items-center rounded-md bg-black/50 text-white opacity-0 transition group-hover:opacity-100">
                ▶
              </span>
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{b.titolo}</p>
              <p className="truncate text-sm text-neutral-400">
                {b.artisti}
                {b.anno ? ` · ${b.anno}` : ""}
              </p>
            </div>
            <div className="hidden max-w-[40%] flex-wrap justify-end gap-1 sm:flex">
              {b.motivi.map((m) => (
                <span
                  key={m}
                  className={`truncate rounded-full px-2 py-0.5 text-[11px] ${m === "nuovo" ? "bg-sky-500/20 text-sky-200" : "bg-white/10 text-neutral-300"}`}
                >
                  {m}
                </span>
              ))}
            </div>
            <button
              onClick={() => onRimuovi(b.id)}
              className="rounded-full p-1.5 text-neutral-500 opacity-0 hover:bg-white/10 hover:text-white group-hover:opacity-100"
              aria-label="Togli dalla lista"
            >
              ✕
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
