// Scelta dei brani con Gemini (piano gratuito di Google AI Studio). Facoltativa: si attiva solo
// se in .env.local c'è GEMINI_API_KEY. In caso di errore l'app torna alle regole automatiche.
import {
  ApiError,
  GoogleGenAI,
  ThinkingLevel,
  type ThinkingConfig,
} from "@google/genai";
import type { Opzione } from "./contesto";
import type { Candidato } from "./selezione";

export const geminiAttivo = () => !!process.env.GEMINI_API_KEY;

// Modelli in ordine di preferenza (nomi dalla documentazione ufficiale, dicembre 2026). Se la chiave
// permette di leggere l'elenco dei modelli, usiamo solo quelli che esistono davvero per lei.
const PREFERITI = [
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.6-flash",
  "gemini-3.1-flash-lite",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
];
let disponibili: { modelli: string[]; quando: number } | null = null;

async function modelliDaProvare(ai: GoogleGenAI): Promise<string[]> {
  const scelto = process.env.GEMINI_MODEL ? [process.env.GEMINI_MODEL] : [];
  if (!disponibili || Date.now() - disponibili.quando > 3_600_000) {
    try {
      const nomi: string[] = [];
      const pager = await ai.models.list({
        config: { pageSize: 100, abortSignal: AbortSignal.timeout(5000) },
      });
      for await (const m of pager) {
        if (
          m.name &&
          (!m.supportedActions ||
            m.supportedActions.includes("generateContent"))
        )
          nomi.push(m.name.replace(/^models\//, ""));
      }
      disponibili = { modelli: nomi, quando: Date.now() };
      console.log(
        `[gemini] modelli disponibili per la chiave: ${nomi.filter((n) => n.includes("flash")).join(", ")}`,
      );
    } catch (e) {
      console.warn(
        "[gemini] elenco dei modelli non disponibile:",
        e instanceof ApiError ? e.status : (e as Error)?.message,
      );
      disponibili = { modelli: [], quando: Date.now() };
    }
  }
  const esistenti = disponibili.modelli;
  if (!esistenti.length) return [...new Set([...scelto, ...PREFERITI])];
  const noti = PREFERITI.filter((m) => esistenti.includes(m));
  // Se nessun preferito esiste, prendiamo i "flash" di testo che ci sono (i più recenti prima).
  const altri = esistenti
    .filter(
      (m) =>
        /flash/.test(m) &&
        !/(tts|image|live|audio|transcribe|embedding|omni)/.test(m),
    )
    .sort()
    .reverse();
  return [...new Set([...scelto, ...noti, ...altri])].slice(0, 4);
}

const ATTESA_MS = 1000; // un solo nuovo tentativo sullo stesso modello per errori temporanei
const TEMPO_MAX_MS = Number(process.env.GEMINI_TEMPO_MAX_MS ?? 28_000); // oltre: scelta automatica
const TEMPO_PRIMO_MS = 14_000; // il modello migliore ha questo tempo, poi si passa a uno "lite" più veloce

/** Ragionamento ridotto al minimo: per scegliere brani basta, e la risposta arriva molto prima. */
function ragionamento(model: string): ThinkingConfig | undefined {
  if (/gemini-2\.5/.test(model))
    return { thinkingBudget: model.includes("pro") ? 128 : 0 };
  if (/gemini-3/.test(model))
    return {
      thinkingLevel: model.includes("lite")
        ? ThinkingLevel.MINIMAL
        : ThinkingLevel.LOW,
    };
  return undefined;
}
const attendi = (ms: number) => new Promise((r) => setTimeout(r, ms));
const temporaneo = (e: unknown) =>
  e instanceof ApiError && [429, 500, 502, 503, 504].includes(e.status);

export type PropostaGemini = {
  spiegazione: string;
  lista: {
    tipo: "libreria" | "nuovo";
    n?: number;
    id?: string;
    titolo?: string;
    artista?: string;
    motivo: string;
  }[];
};

const SCHEMA = {
  type: "object",
  properties: {
    spiegazione: {
      type: "string",
      description: "Una frase in italiano su come hai costruito la playlist.",
    },
    lista: {
      type: "array",
      description: "La playlist in ordine di ascolto.",
      items: {
        type: "object",
        properties: {
          tipo: { type: "string", enum: ["libreria", "nuovo"] },
          n: {
            type: "integer",
            description:
              "Solo per tipo libreria: il numero del brano nella lista dell'utente.",
          },
          titolo: {
            type: "string",
            description: "Solo per tipo nuovo: titolo del brano.",
          },
          artista: {
            type: "string",
            description: "Solo per tipo nuovo: artista principale.",
          },
          motivo: {
            type: "string",
            description: "Massimo 3 parole in italiano, es. 'trap di Atlanta'.",
          },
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
    httpOptions: {
      apiVersion: "v1beta",
      ...(process.env.GEMINI_BASE_URL
        ? { baseUrl: process.env.GEMINI_BASE_URL }
        : {}),
    },
  });

  // Formato compatto: numero | titolo | artisti | anno | una playlist. Meno testo = risposta più veloce.
  const righe = o.candidati.map((c, k) => {
    const extra = [c.anno, c.playlist[0]].filter(Boolean).join(" | ");
    return `${k + 1} | ${c.brano.name.slice(0, 60)} | ${c.brano.artists
      .slice(0, 2)
      .map((a) => a.name)
      .join(", ")}${extra ? ` | ${extra}` : ""}`;
  });

  const prompt = `Sei un DJ esperto. Prepara una playlist per questo momento.

Umore: ${o.umore.etichetta}
Attività: ${o.attivita.etichetta}
Richiesta dell'utente: ${o.nota.trim() || "(nessuna)"}

Regole:
- Esattamente ${o.quantiLibreria} brani di tipo "libreria", scelti SOLO dalla lista qui sotto, indicando il numero (campo n).
- Esattamente ${o.quantiNuovi} brani di tipo "nuovo": brani reali, esistenti su Spotify, che NON sono nella lista, adatti al momento e ai gusti dell'utente.
- Rispetta la richiesta dell'utente alla lettera (genere, provenienza degli artisti, epoca). Usa ciò che sai degli artisti:
  se chiede "americano", solo artisti statunitensi (o canadesi molto legati alla scena USA, come Drake); niente artisti di altri paesi.
- I brani nuovi devono essere famosi o comunque coerenti con gli artisti preferiti dell'utente, mai brani sconosciuti a caso.
- Scegli in base all'energia e all'atmosfera adatte a umore e attività.
- Varietà: al massimo 2 brani dello stesso artista principale. Niente doppioni (stesso brano in versioni diverse).
- Ordina la lista per un buon flusso di ascolto.

Artisti preferiti dell'utente: ${o.esempiArtisti.slice(0, 20).join(", ")}

Brani dell'utente (numero | titolo | artisti | anno | playlist):
${righe.join("\n")}`;

  let ultimoErrore: unknown = new Error("Gemini non ha risposto in tempo");
  const scadenza = Date.now() + TEMPO_MAX_MS;
  const errori: unknown[] = [];
  const modelli = await modelliDaProvare(ai);
  for (const [indice, model] of modelli.entries()) {
    let conRagionamento = true;
    for (let tentativo = 0; tentativo < 2; tentativo++) {
      const resta = scadenza - Date.now();
      if (resta < 3000) throw new TempoScaduto();
      const inizio = Date.now();
      const tempoMax = indice === 0 ? Math.min(TEMPO_PRIMO_MS, resta) : resta;
      try {
        const thinkingConfig = conRagionamento
          ? ragionamento(model)
          : undefined;
        const r = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseJsonSchema: SCHEMA,
            temperature: 0.4,
            ...(thinkingConfig ? { thinkingConfig } : {}),
            abortSignal: AbortSignal.timeout(tempoMax),
          },
        });
        const testo = r.text;
        if (!testo) throw new Error("Risposta vuota da Gemini");
        const j = JSON.parse(testo) as PropostaGemini;
        if (!Array.isArray(j.lista))
          throw new Error("Risposta di Gemini non valida");
        const u = r.usageMetadata;
        console.log(
          `[gemini] ${model} ha risposto in ${((Date.now() - inizio) / 1000).toFixed(1)} s (token: ${u?.promptTokenCount ?? "?"} in, ${u?.candidatesTokenCount ?? "?"} out, ${u?.thoughtsTokenCount ?? 0} ragionamento)`,
        );
        // Numeri della lista -> id Spotify.
        for (const x of j.lista)
          if (x.tipo === "libreria" && typeof x.n === "number")
            x.id = o.candidati[x.n - 1]?.brano.id;
        return j;
      } catch (e) {
        ultimoErrore = e;
        errori.push(e);
        console.warn(
          `[gemini] ${model}, tentativo ${tentativo + 1} dopo ${((Date.now() - inizio) / 1000).toFixed(1)} s:`,
          e instanceof ApiError
            ? `${e.status} ${e.message.slice(0, 200)}`
            : ((e as Error)?.name ?? e),
        );
        // Chiave non valida o senza permessi: inutile insistere.
        if (
          e instanceof ApiError &&
          (e.status === 401 || e.status === 403 || /api key/i.test(e.message))
        )
          throw e;
        // Il modello non accetta l'impostazione del ragionamento: riprova senza.
        if (
          e instanceof ApiError &&
          e.status === 400 &&
          conRagionamento &&
          /think/i.test(e.message)
        ) {
          conRagionamento = false;
          continue;
        }
        // Sovraccarico: un nuovo tentativo dopo una breve attesa, poi il modello successivo.
        if (
          temporaneo(e) &&
          (e as ApiError).status !== 429 &&
          tentativo === 0
        ) {
          await attendi(ATTESA_MS);
          continue;
        }
        break;
      }
    }
  }
  // L'errore più utile da mostrare: limite, sovraccarico o tempo prima di "modello non trovato".
  const peso = (e: unknown) =>
    e instanceof ApiError
      ? (({ 429: 5, 503: 4, 500: 3, 502: 3, 504: 3 } as Record<number, number>)[
          e.status
        ] ?? 1)
      : e instanceof Error && /Timeout|Abort/.test(e.name)
        ? 2
        : 0;
  throw errori.sort((a, b) => peso(b) - peso(a))[0] ?? ultimoErrore;
}

export class TempoScaduto extends Error {
  constructor() {
    super("Gemini ci mette troppo");
  }
}

export function descriviErroreGemini(e: unknown): string {
  if (
    e instanceof TempoScaduto ||
    (e instanceof Error &&
      (e.name === "TimeoutError" || e.name === "AbortError"))
  )
    return "Gemini ci metteva troppo";
  if (e instanceof ApiError) {
    if (e.status === 429)
      return "Gemini ha raggiunto il limite gratuito per ora";
    if (
      e.status === 503 ||
      e.status === 500 ||
      e.status === 502 ||
      e.status === 504
    )
      return "Gemini è sovraccarico in questo momento (riprovato più volte, anche con un modello più leggero)";
    if (e.status === 401 || e.status === 403 || /api key/i.test(e.message))
      return "Gemini ha rifiutato la chiave API: controlla GEMINI_API_KEY in .env.local";
    if (e.status === 404)
      return "Nessun modello Gemini disponibile per la tua chiave";
    return `Gemini ha risposto con un errore ${e.status}`;
  }
  return "Gemini non ha risposto in modo valido";
}
