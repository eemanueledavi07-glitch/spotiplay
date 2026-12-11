// Mappa umore e attività verso generi e parole chiave usati per scegliere i brani.

export type Opzione = {
  id: string;
  etichetta: string;
  emoji: string;
  generi: string[]; // confrontati con i generi degli artisti dell'utente
  ricerche: string[]; // generi cercati su Spotify (filtro genre:) per le "aggiunte"
};

export const UMORI: Opzione[] = [
  { id: "carico", etichetta: "Carico", emoji: "⚡", generi: ["rock", "metal", "punk", "edm", "trap", "drill", "hardstyle"], ricerche: ["edm", "hard rock", "trap"] },
  { id: "felice", etichetta: "Felice", emoji: "😄", generi: ["pop", "dance", "funk", "disco", "reggaeton", "indie pop"], ricerche: ["pop", "dance pop", "funk"] },
  { id: "rilassato", etichetta: "Rilassato", emoji: "🌿", generi: ["chill", "lo-fi", "acoustic", "ambient", "bossa nova", "soul"], ricerche: ["chill", "acoustic", "bossa nova"] },
  { id: "malinconico", etichetta: "Malinconico", emoji: "🌧️", generi: ["indie", "folk", "singer-songwriter", "cantautorato", "slowcore", "sad"], ricerche: ["indie folk", "singer-songwriter", "cantautorato"] },
  { id: "concentrato", etichetta: "Concentrato", emoji: "🎯", generi: ["classical", "ambient", "lo-fi", "post-rock", "neoclassical", "instrumental"], ricerche: ["classical", "ambient", "lo-fi"] },
  { id: "romantico", etichetta: "Romantico", emoji: "💗", generi: ["r&b", "soul", "jazz", "neo soul", "ballad"], ricerche: ["r&b", "soul", "jazz"] },
];

export const ATTIVITA: Opzione[] = [
  { id: "studio", etichetta: "Studio", emoji: "📚", generi: ["lo-fi", "classical", "ambient", "instrumental", "jazz"], ricerche: ["lo-fi", "piano", "classical"] },
  { id: "palestra", etichetta: "Palestra", emoji: "🏋️", generi: ["hip hop", "rap", "trap", "edm", "metal", "rock"], ricerche: ["hip hop", "edm", "metal"] },
  { id: "corsa", etichetta: "Corsa", emoji: "🏃", generi: ["edm", "house", "dance", "pop", "drum and bass"], ricerche: ["house", "drum and bass", "dance"] },
  { id: "relax", etichetta: "Relax", emoji: "🛋️", generi: ["chill", "acoustic", "ambient", "soul", "lo-fi"], ricerche: ["chill", "acoustic", "ambient"] },
  { id: "festa", etichetta: "Festa", emoji: "🎉", generi: ["dance", "pop", "reggaeton", "house", "disco", "hip hop"], ricerche: ["reggaeton", "disco", "dance pop"] },
  { id: "viaggio", etichetta: "Viaggio", emoji: "🚗", generi: ["rock", "indie", "pop", "classic rock", "cantautorato"], ricerche: ["indie rock", "classic rock", "pop"] },
];

export function trovaOpzione(lista: Opzione[], id: string): Opzione | undefined {
  return lista.find((o) => o.id === id);
}
