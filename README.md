# Spotiplay

Musica scelta in base al contesto: scegli **come ti senti** e **cosa stai facendo**, e Spotiplay
prepara una lista partendo dai tuoi ascolti Spotify, con qualche brano nuovo da scoprire.
La lista si può salvare come playlist privata sul tuo account.

## Come funziona

1. Login con Spotify (OAuth, token in un cookie httpOnly, rinnovo automatico).
2. Legge i tuoi artisti e brani più ascoltati (ultime 4 settimane e ultimi 6 mesi) e i brani salvati.
3. Dà un punteggio a ogni artista confrontando i suoi generi con quelli associati a umore e attività
   (`src/lib/contesto.ts`), poi sceglie i brani in tema (massimo 2 per artista).
4. Le "aggiunte" arrivano dalla ricerca Spotify filtrata per genere (più la nota libera, se presente)
   e vengono distribuite lungo la lista. La percentuale si regola con lo slider.

La logica di scelta è in `src/lib/selezione.ts` ed è una funzione pura, testata con `npm test`.

Spotify non offre più ai nuovi sviluppatori gli endpoint di raccomandazione e audio features,
quindi la scelta si basa sui generi degli artisti. L'app segue le regole della modalità sviluppo
di febbraio 2026 (`POST /me/playlists`, `/playlists/{id}/items`, ricerca con `limit` massimo 10).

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
- `npm test`: test della logica di selezione
- `npm run lint`: controllo del codice
