"use client";

import type { Riassunto } from "@/lib/libreria";

export function ProfiloSkeleton() {
  return (
    <div className="space-y-4 rounded-3xl border border-white/10 bg-white/[0.03] p-5">
      <p className="text-sm text-neutral-300">Sto analizzando la tua libreria: brani, playlist e artisti. La prima volta può volerci un po&apos;…</p>
      {[...Array(4)].map((_, i) => (
        <div key={i} className="h-10 animate-pulse rounded-xl bg-white/5" />
      ))}
    </div>
  );
}

export function Profilo({ p, onAggiorna, aggiornando }: { p: Riassunto; onAggiorna: () => void; aggiornando: boolean }) {
  const maxGenere = Math.max(1, ...p.generi.map((g) => g.peso));
  const maxDec = Math.max(1, ...p.decenni.map((d) => d.brani));
  return (
    <aside className="space-y-6 rounded-3xl border border-white/10 bg-white/[0.03] p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Il tuo profilo musicale</h2>
          <p className="text-xs text-neutral-500">Aggiornato alle {new Date(p.aggiornata).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })}</p>
        </div>
        <button onClick={onAggiorna} disabled={aggiornando} className="rounded-full border border-white/15 px-3 py-1 text-xs text-neutral-300 hover:bg-white/10 disabled:opacity-50">
          {aggiornando ? "Analizzo…" : "Aggiorna"}
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          ["brani", p.numeri.brani],
          ["artisti", p.numeri.artisti],
          ["playlist", p.numeri.playlist],
        ].map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-white/5 py-3">
            <div className="text-xl font-bold tabular-nums">{v}</div>
            <div className="text-xs text-neutral-400">{k}</div>
          </div>
        ))}
      </div>

      {p.artisti.length > 0 && (
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-neutral-500">Più ascoltati</h3>
          <div className="flex flex-wrap gap-2">
            {p.artisti.map((a) => (
              <div key={a.nome} className="flex items-center gap-2 rounded-full bg-white/5 py-1 pl-1 pr-3 text-sm" title={a.generi.join(", ")}>
                {a.immagine ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={a.immagine} alt="" className="h-6 w-6 rounded-full object-cover" />
                ) : (
                  <span className="h-6 w-6 rounded-full bg-white/10" />
                )}
                {a.nome}
              </div>
            ))}
          </div>
        </section>
      )}

      {p.numeri.artistiConGeneri < p.numeri.artisti && (
        <p className="rounded-xl bg-white/5 p-3 text-xs text-neutral-400">
          Spotify non dà più i generi degli artisti alle app nuove: li ho ricavati per {p.numeri.artistiConGeneri} artisti su {p.numeri.artisti}, da un elenco di artisti noti e dalle tue playlist.
        </p>
      )}

      {p.generi.length > 0 ? (
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-neutral-500">I tuoi generi</h3>
          <ul className="space-y-1.5">
            {p.generi.slice(0, 8).map((g) => (
              <li key={g.nome} className="flex items-center gap-2 text-sm">
                <span className="w-32 shrink-0 truncate capitalize text-neutral-300">{g.nome}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-white/5">
                  <span className="block h-full rounded-full bg-gradient-to-r from-green-400 to-emerald-600" style={{ width: `${(g.peso / maxGenere) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="rounded-xl bg-amber-500/10 p-3 text-xs text-amber-200">
          Spotify non mi ha dato i generi dei tuoi artisti: per la scelta conteranno soprattutto i nomi delle tue playlist.
        </p>
      )}

      {p.decenni.length > 1 && (
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-neutral-500">Epoche</h3>
          <div className="flex h-20 items-end gap-1.5">
            {p.decenni.map((d) => (
              <div key={d.decennio} className="flex flex-1 flex-col items-center gap-1">
                <div className="w-full rounded-t-md bg-white/20" style={{ height: `${Math.max(6, (d.brani / maxDec) * 64)}px` }} title={`${d.brani} brani`} />
                <span className="text-[10px] text-neutral-500">{String(d.decennio).slice(2)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {p.playlist.length > 0 && (
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-neutral-500">Playlist analizzate</h3>
          <ul className="max-h-56 space-y-1 overflow-y-auto pr-1 text-sm">
            {p.playlist.map((pl) => (
              <li key={pl.nome} className="flex items-center gap-2">
                {pl.immagine ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={pl.immagine} alt="" className="h-7 w-7 rounded object-cover" />
                ) : (
                  <span className="h-7 w-7 rounded bg-white/10" />
                )}
                <span className="flex-1 truncate text-neutral-300">{pl.nome}</span>
                <span className="text-xs tabular-nums text-neutral-500">{pl.brani}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-neutral-500">Il nome delle playlist aiuta: una playlist &quot;Gym&quot; o &quot;Running&quot; insegna a Spotiplay cosa ascolti in palestra o di corsa.</p>
        </section>
      )}
    </aside>
  );
}
