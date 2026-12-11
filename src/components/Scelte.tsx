"use client";

import type { Opzione } from "@/lib/contesto";

export function Passo({ numero, titolo, nota, children }: { numero: number; titolo: string; nota?: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="flex items-center gap-2.5 text-base font-bold">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-white text-sm font-black text-black">{numero}</span>
          {titolo}
        </h2>
        {nota && <span className="text-xs text-neutral-500">{nota}</span>}
      </div>
      {children}
    </section>
  );
}

/** Griglia di card. Con `max` = 2 si possono scegliere due opzioni: la terza sostituisce la più vecchia. */
export function Card({ opzioni, scelte, onChange, max = 1 }: { opzioni: Opzione[]; scelte: string[]; onChange: (s: string[]) => void; max?: number }) {
  function tocca(id: string) {
    if (scelte.includes(id)) onChange(scelte.filter((x) => x !== id));
    else if (max === 1) onChange([id]);
    else onChange([...scelte, id].slice(-max));
  }
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
      {opzioni.map((o) => {
        const posizione = scelte.indexOf(o.id);
        const attivo = posizione >= 0;
        return (
          <button
            key={o.id}
            type="button"
            onClick={() => tocca(o.id)}
            aria-pressed={attivo}
            className={`group relative overflow-hidden rounded-2xl p-4 text-left transition duration-200 ${
              attivo ? "scale-[1.02] text-white shadow-xl shadow-black/40 ring-2 ring-white/70" : "bg-white/[0.04] ring-1 ring-white/10 hover:-translate-y-0.5 hover:bg-white/[0.07] hover:ring-white/20"
            }`}
          >
            <span className={`absolute inset-0 bg-gradient-to-br ${o.colore} transition-opacity duration-300 ${attivo ? "opacity-100" : "opacity-0 group-hover:opacity-15"}`} />
            {attivo && max > 1 && (
              <span className="absolute right-2.5 top-2.5 grid h-6 w-6 place-items-center rounded-full bg-white text-xs font-black text-black">{posizione + 1}</span>
            )}
            {attivo && max === 1 && <span className="absolute right-2.5 top-2.5 grid h-6 w-6 place-items-center rounded-full bg-white text-xs font-black text-black">✓</span>}
            <span className="relative block text-3xl drop-shadow">{o.emoji}</span>
            <span className="relative mt-2 block text-[15px] font-bold">{o.etichetta}</span>
            {o.descrizione && <span className={`relative block text-xs ${attivo ? "text-white/85" : "text-neutral-500"}`}>{o.descrizione}</span>}
          </button>
        );
      })}
    </div>
  );
}

export const RIFINITURE = [
  { testo: "hip hop americano", emoji: "🇺🇸" },
  { testo: "rap italiano", emoji: "🇮🇹" },
  { testo: "r&b", emoji: "🎙️" },
  { testo: "rock", emoji: "🎸" },
  { testo: "elettronica", emoji: "🎛️" },
  { testo: "reggaeton", emoji: "🌴" },
  { testo: "lo-fi", emoji: "☕" },
  { testo: "anni 90", emoji: "📼" },
  { testo: "anni 2000", emoji: "💿" },
  { testo: "old school", emoji: "📻" },
  { testo: "uscite recenti", emoji: "🆕" },
];

export function Chip({ scelte, onChange, max = 2 }: { scelte: string[]; onChange: (s: string[]) => void; max?: number }) {
  return (
    <div className="flex flex-wrap gap-2">
      {RIFINITURE.map((r) => {
        const attivo = scelte.includes(r.testo);
        return (
          <button
            key={r.testo}
            type="button"
            aria-pressed={attivo}
            onClick={() => onChange(attivo ? scelte.filter((x) => x !== r.testo) : [...scelte, r.testo].slice(-max))}
            className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition ${
              attivo ? "bg-white text-black shadow-lg shadow-white/10" : "bg-white/[0.05] text-neutral-300 ring-1 ring-white/10 hover:bg-white/10 hover:text-white"
            }`}
          >
            <span>{r.emoji}</span>
            {r.testo}
            {attivo && <span className="ml-0.5 text-xs opacity-60">✕</span>}
          </button>
        );
      })}
    </div>
  );
}
