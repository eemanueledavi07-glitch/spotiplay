// Scelta dei brani con Gemini (piano gratuito di Google AI Studio). Facoltativa: si attiva solo
// se in .env.local c'è GEMINI_API_KEY. In caso di errore l'app torna alle regole automatiche.
import { ApiError, GoogleGenAI } from "@google/genai";
import type { Opzione } from "./contesto";
import type { Candidato } from "./selezione";

export const geminiAttivo = () => !!process.env.GEMINI_API_KEY;

// In ordine: il modello scelto (se c'è), poi Flash, poi le versioni più leggere se le altre sono sovraccariche.
const MODELLI = [...new Set([process.env.GEMINI_MODEL, "gemini-3.8-flash", "gemini-flash-latest", "gemini-flash-lite-latest"].filter(Boolean))] as string[];
const ATTESA_MS = 1000; // un solo nuovo tentativo sullo stesso modello per errori temporanei
const TEMPO_MAX_MS = Number(process.env.GEMINI_TEMPO_MAX_MS ?? 28_000); // oltre: scelta automatica
const TEMPO_CHIAMATA_MS = 20_000; // una singola richiesta non può durare di più
const attendi = (ms: number) => new Promise((r) => setTimeout(r, ms));
const temporaneo = (e: unknown) => e instanceof ApiError && [429, 500, 502, 503, 504].includes(e.status);

export type PropostaGemini = {
  spiegazione: string;
  lista: { tipo: "libreria" | "nuovo"; id?: string; titolo?: string; artista?: string; motivo: string }[];
};

const SCHEMA = {
  type: "object",
  properties: {
    spiegazione: { type: "string", description: "Una o due frasi in italiano su come hai costruito la playlist." },
    lista: {
      type: "array",
      description: "La playlist in ordine di ascolto.",
      items: {
        type: "object",
        properties: {
          tipo: { type: "string", enum: ["libreria", "nuovo"] },
          id: { type: "string", description: "Solo per tipo libreria: l'id esatto dalla lista dei brani dell'utente." },
          titolo: { type: "string", description: "Solo per tipo nuovo: titolo del brano." },
          artista: { type: "string", description: "Solo per tipo nuovo: artista principale." },
          motivo: { type: "string", description: "Massimo 4 parole in italiano, es. 'trap di Atlanta', 'energia alta'." },
        },
        required: ["tipo", "motivo"],
      },
    },
  },
  required: ["spiegazione", "lista"],
};

export async function proponiConGemini(o: {
  umore: Opzione;
  attivita: Opzione;
  nota: string;
  quantiLibreria: number;
  quantiNuovi: number;
  candidati: Candidato[]; // brani dell'utente, già ordinati dal più promettente
  esempiArtisti: string[]; // i suoi artisti preferiti, per orientare i brani nuovi
}): Promise<PropostaGemini> {
  // GEMINI_BASE_URL serve solo per i test con un finto server.
  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    ...(process.env.GEMINI_BASE_URL ? { httpOptions: { baseUrl: process.env.GEMINI_BASE_URL } } : {}),
  });

  const righe = o.candidati.map((c) => {
    const extra = [c.anno, c.playlist.slice(0, 2).map((p) => `playlist: ${p}`).join("; ")].filter(Boolean).join(" | ");
    return `${c.brano.id} | ${c.brano.name} | ${c.brano.artists.map((a) => a.name).join(", ")}${extra ? ` | ${extra}` : ""}`;
  });

  const prompt = `Sei un DJ esperto. Prepara una playlist per questo momento.

Umore: ${o.umore.etichetta}
Attività: ${o.attivita.etichetta}
Richiesta dell'utente: ${o.nota.trim() || "(nessuna)"}

Regole:
- Esattamente ${o.quantiLibreria} brani di tipo "libreria", scelti SOLO dalla lista qui sotto, indicando l'id esatto.
- Esattamente ${o.quantiNuovi} brani di tipo "nuovo": brani reali, esistenti su Spotify, che NON sono nella lista, adatti al momento e ai gusti dell'utente.
- Rispetta la richiesta dell'utente alla lettera (genere, provenienza degli artisti, epoca). Usa ciò che sai degli artisti.
- Scegli in base all'energia e all'atmosfera adatte a umore e attività.
- Varietà: al massimo 2 brani dello stesso artista principale. Niente doppioni (stesso brano in versioni diverse).
- Ordina la lista per un buon flusso di ascolto.

Artisti preferiti dell'utente: ${o.esempiArtisti.slice(0, 20).join(", ")}

Brani dell'utente (id | titolo | artisti | anno | playlist):
${righe.join("\n")}`;

  let ultimoErrore: unknown = new Error("Gemini non ha risposto in tempo");
  const scadenza = Date.now() + TEMPO_MAX_MS;
  for (const model of MODELLI) {
    for (let tentativo = 0; tentativo < 2; tentativo++) {
      const resta = scadenza - Date.now();
      if (resta < 3000) throw new TempoScaduto();
      const inizio = Date.now();
      try {
        const r = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseJsonSchema: SCHEMA,
            temperature: 0.8,
            abortSignal: AbortSignal.timeout(Math.min(TEMPO_CHIAMATA_MS, resta)),
          },
        });
        const testo = r.text;
        if (!testo) throw new Error("Risposta vuota da Gemini");
        const j = JSON.parse(testo) as PropostaGemini;
        if (!Array.isArray(j.lista)) throw new Error("Risposta di Gemini non valida");
        console.log(`[gemini] ${model} ha risposto in ${((Date.now() - inizio) / 1000).toFixed(1)} s`);
        return j;
      } catch (e) {
        ultimoErrore = e;
        console.warn(`[gemini] ${model}, tentativo ${tentativo + 1} dopo ${((Date.now() - inizio) / 1000).toFixed(1)} s:`, e instanceof ApiError ? e.status : (e as Error)?.name ?? e);
        // Chiave non valida o senza permessi: inutile insistere.
        if (e instanceof ApiError && (e.status === 401 || e.status === 403)) throw e;
        // Sovraccarico: un nuovo tentativo dopo una breve attesa, poi il modello successivo.
        if (temporaneo(e) && (e as ApiError).status !== 429 && tentativo === 0) {
          await attendi(ATTESA_MS);
          continue;
        }
        break;
      }
    }
  }
  throw ultimoErrore;
}

export class TempoScaduto extends Error {
  constructor() {
    super("Gemini ci mette troppo");
  }
}

export function descriviErroreGemini(e: unknown): string {
  if (e instanceof TempoScaduto || (e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError")))
    return "Gemini ci metteva troppo";
  if (e instanceof ApiError) {
    if (e.status === 429) return "Gemini ha raggiunto il limite gratuito per ora";
    if (e.status === 503 || e.status === 500 || e.status === 502 || e.status === 504) return "Gemini è sovraccarico in questo momento (riprovato più volte, anche con un modello più leggero)";
    if (e.status === 400 || e.status === 403) return "Gemini ha rifiutato la chiave API";
    return `Gemini ha risposto con un errore ${e.status}`;
  }
  return "Gemini non ha risposto in modo valido";
}
