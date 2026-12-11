// Umori e attività, con i segnali usati per riconoscerli nella libreria dell'utente:
// - generi: confrontati con i generi degli artisti (sottostringhe, minuscole)
// - parole: cercate nei nomi e nelle descrizioni delle playlist dell'utente
// - ricerche: generi usati con la ricerca Spotify per trovare brani nuovi

export type Opzione = {
  id: string;
  etichetta: string;
  emoji: string;
  colore: string; // classi Tailwind del gradiente
  descrizione?: string;
  generi: string[];
  parole: string[];
  ricerche: string[];
};

export const UMORI: Opzione[] = [
  {
    id: "carico", descrizione: "energia a mille", etichetta: "Carico", emoji: "⚡", colore: "from-orange-500 to-red-600",
    generi: ["rock", "metal", "punk", "edm", "trap", "drill", "hardstyle", "hip hop", "rap", "electro", "dubstep", "drum and bass", "hard"],
    parole: ["hype", "carico", "energia", "energy", "pump", "beast", "power", "rage", "fuoco", "fire", "adrenalina", "motivation", "motivazione"],
    ricerche: ["hip hop", "edm", "hard rock"],
  },
  {
    id: "felice", descrizione: "leggero e solare", etichetta: "Felice", emoji: "😄", colore: "from-yellow-400 to-pink-500",
    generi: ["pop", "dance", "funk", "disco", "reggaeton", "afrobeat", "latin", "indie pop", "house", "tropical"],
    parole: ["happy", "felice", "good vibes", "vibes", "estate", "summer", "sole", "sun", "allegr", "feel good", "sorriso"],
    ricerche: ["dance pop", "funk", "disco"],
  },
  {
    id: "rilassato", descrizione: "calma e morbidezza", etichetta: "Rilassato", emoji: "🌿", colore: "from-emerald-400 to-teal-600",
    generi: ["chill", "lo-fi", "lofi", "acoustic", "ambient", "bossa nova", "soul", "jazz", "downtempo", "trip hop", "r&b"],
    parole: ["chill", "relax", "calm", "tranquill", "lofi", "lo-fi", "soft", "sunday", "domenica", "slow", "mood"],
    ricerche: ["chill", "lo-fi", "neo soul"],
  },
  {
    id: "malinconico", descrizione: "note più intime", etichetta: "Malinconico", emoji: "🌧️", colore: "from-slate-500 to-indigo-700",
    generi: ["indie", "folk", "singer-songwriter", "cantautor", "slowcore", "emo", "sad", "piano", "ballad", "blues"],
    parole: ["sad", "triste", "malinconi", "cry", "piangere", "rain", "pioggia", "notte", "night", "lonely", "solo", "heartbreak", "nostalgia"],
    ricerche: ["indie folk", "singer-songwriter", "sad"],
  },
  {
    id: "concentrato", descrizione: "niente distrazioni", etichetta: "Concentrato", emoji: "🎯", colore: "from-sky-500 to-blue-700",
    generi: ["classical", "ambient", "lo-fi", "lofi", "post-rock", "neoclassical", "instrumental", "minimal", "piano", "soundtrack", "jazz"],
    parole: ["focus", "study", "studio", "concentra", "deep work", "work", "lavoro", "lettura", "reading", "coding"],
    ricerche: ["lo-fi", "neoclassical", "ambient"],
  },
  {
    id: "romantico", descrizione: "atmosfera calda", etichetta: "Romantico", emoji: "💗", colore: "from-pink-500 to-rose-700",
    generi: ["r&b", "soul", "jazz", "neo soul", "ballad", "bolero", "love", "romantic", "slow"],
    parole: ["love", "amore", "romantic", "romantic", "date", "cena", "dinner", "lei", "lui", "heart", "cuore", "kiss"],
    ricerche: ["r&b", "soul", "love songs"],
  },
];

export const ATTIVITA: Opzione[] = [
  {
    id: "studio", descrizione: "testa sui libri", etichetta: "Studio", emoji: "📚", colore: "from-sky-500 to-indigo-600",
    generi: ["lo-fi", "lofi", "classical", "ambient", "instrumental", "jazz", "neoclassical", "piano", "post-rock"],
    parole: ["study", "studio", "studiare", "focus", "concentra", "lofi", "lo-fi", "esami", "exam", "homework", "reading"],
    ricerche: ["lo-fi", "classical", "piano"],
  },
  {
    id: "palestra", descrizione: "spingi forte", etichetta: "Palestra", emoji: "🏋️", colore: "from-red-500 to-orange-600",
    generi: ["hip hop", "rap", "trap", "drill", "edm", "metal", "rock", "phonk", "hardstyle", "dubstep"],
    parole: ["gym", "palestra", "workout", "allenamento", "training", "lift", "pump", "beast", "fitness", "crossfit", "pesi"],
    ricerche: ["hip hop", "phonk", "metal"],
  },
  {
    id: "corsa", descrizione: "ritmo costante", etichetta: "Corsa", emoji: "🏃", colore: "from-lime-400 to-emerald-600",
    generi: ["edm", "house", "dance", "pop", "drum and bass", "electro", "techno", "hip hop", "rap", "trance"],
    parole: ["run", "running", "corsa", "correre", "jog", "cardio", "km", "marathon", "maratona", "sprint", "tempo"],
    ricerche: ["house", "drum and bass", "hip hop"],
  },
  {
    id: "relax", descrizione: "stacca la spina", etichetta: "Relax", emoji: "🛋️", colore: "from-teal-400 to-cyan-700",
    generi: ["chill", "acoustic", "ambient", "soul", "lo-fi", "lofi", "jazz", "bossa nova", "downtempo"],
    parole: ["relax", "chill", "calm", "sleep", "dormire", "sonno", "divano", "sunday", "spa", "meditation", "meditazione"],
    ricerche: ["chill", "acoustic", "ambient"],
  },
  {
    id: "festa", descrizione: "si balla", etichetta: "Festa", emoji: "🎉", colore: "from-fuchsia-500 to-purple-700",
    generi: ["dance", "pop", "reggaeton", "house", "disco", "hip hop", "rap", "latin", "edm", "afrobeat", "tech house"],
    parole: ["party", "festa", "club", "disco", "pregame", "serata", "night out", "sabato", "saturday", "dance", "ballare", "hits"],
    ricerche: ["dance pop", "reggaeton", "house"],
  },
  {
    id: "viaggio", descrizione: "strada e finestrino", etichetta: "Viaggio", emoji: "🚗", colore: "from-amber-400 to-orange-600",
    generi: ["rock", "indie", "pop", "classic rock", "cantautor", "folk", "alternative", "hip hop"],
    parole: ["road", "trip", "viaggio", "car", "macchina", "auto", "drive", "driving", "guida", "vacanz", "travel", "treno"],
    ricerche: ["indie rock", "classic rock", "pop"],
  },
];

export function trovaOpzione(lista: Opzione[], id: string): Opzione | undefined {
  return lista.find((o) => o.id === id);
}

/** Unisce due umori in uno solo (es. "Carico + Felice"): valgono i segnali di entrambi. */
export function combina(opzioni: Opzione[]): Opzione | undefined {
  const [a, b] = opzioni;
  if (!a) return undefined;
  if (!b || a.id === b.id) return a;
  const unisci = (x: string[], y: string[]) => [...new Set([...x, ...y])];
  const alterna = (x: string[], y: string[]) => [...new Set(x.flatMap((v, k) => [v, y[k]]).filter(Boolean))];
  return {
    id: `${a.id}+${b.id}`,
    etichetta: `${a.etichetta} + ${b.etichetta}`,
    emoji: `${a.emoji}${b.emoji}`,
    colore: `${a.colore.split(" ")[0]} ${b.colore.split(" ")[1]}`,
    generi: unisci(a.generi, b.generi),
    parole: unisci(a.parole, b.parole),
    ricerche: alterna(a.ricerche, b.ricerche),
  };
}
