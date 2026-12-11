# Spotiplay

Musica scelta in base al contesto: scegli **come ti senti** e **cosa stai facendo**, e Spotiplay
prepara una lista partendo dai tuoi ascolti Spotify, con qualche brano nuovo da scoprire.
La lista si può salvare come playlist privata sul tuo account.

## Come funziona

1. Login con Spotify (OAuth, token in un cookie httpOnly, rinnovo automatico).
2. **Analisi della libreria** (`src/lib/libreria.ts`): brani più ascoltati (4 settimane, 6 mesi, sempre),
   fino a 500 brani salvati, i brani delle tue playlist (create da te o collaborative) e i generi degli
   artisti. Il risultato resta in memoria 30 minuti; il tasto "Aggiorna" lo rifà.
3. **Scelta** (`src/lib/selezione.ts`), per ogni brano:
   - il nome delle playlist che lo contengono (una playlist "Gym" conta per Palestra, "Running" per Corsa…);
   - i generi dei suoi artisti, confrontati con quelli di umore e attività (`src/lib/contesto.ts`);
   - la nota libera (`src/lib/nota.ts`): genere, provenienza ("americano" esclude i generi di altri paesi),
     epoca ("anni 90", "old school", "uscite recenti") e parole libere (artisti, titoli);
   - quanto lo ascolti. Massimo 2 brani per artista, niente doppioni (stesso brano in versioni diverse).
4. **Brani nuovi**: la percentuale scelta è rispettata. Con 0% non entra nessun brano nuovo.
   I nuovi arrivano dalla ricerca Spotify per genere e passano gli stessi filtri della nota.
5. Anteprima dei brani con il lettore di Spotify, possibilità di togliere brani e di rinominare la playlist,
   poi salvataggio come playlist privata.

Spotify non offre più ai nuovi sviluppatori raccomandazioni, audio features e popolarità, e i generi
degli artisti sono deprecati (a volte mancano). Per questo i nomi delle tue playlist contano molto.

## Scelta con Gemini (facoltativa)

Con una chiave Gemini gratuita, Gemini sceglie i brani tra i tuoi (quelli che le regole non scartano)
e propone i brani nuovi, che vengono poi cercati su Spotify. Conosce gli artisti, quindi capisce bene
richieste come "hip hop americano". Se la chiave manca, il limite gratuito è finito o la risposta non va,
l'app usa la scelta automatica. Codice in `src/lib/gemini.ts` e `src/lib/scelta-gemini.ts`.

1. Vai su <https://aistudio.google.com/apikey>, accedi con il tuo account Google e crea una chiave.
2. In `.env.local` aggiungi `GEMINI_API_KEY=la-tua-chiave` e riavvia `npm run dev`.

Nel piano gratuito Google può usare i dati inviati (titoli e artisti dei tuoi brani) per migliorare i suoi prodotti.

## Avvio in locale

1. Crea un'app su <https://developer.spotify.com/dashboard> (serve un account Premium in modalità sviluppo).
   Aggiungi il Redirect URI `http://127.0.0.1:3000/api/auth/callback/spotify` e, se richiesto, il tuo
   account tra gli utenti autorizzati.
2. `cp .env.example .env.local` e inserisci Client ID e Client Secret.
3. `npm install` e poi `npm run dev -- -H 127.0.0.1`
4. Apri <http://127.0.0.1:3000> (non `localhost`: Spotify accetta solo l'indirizzo di loopback).

## Comandi

- `npm run dev`: server di sviluppo
- `npm run build`: build di produzione
- `npm test`: test della logica di selezione e della nota
- `npm run lint`: controllo del codice
