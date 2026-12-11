// Client minimale per la Spotify Web API, con le regole della modalità sviluppo da febbraio 2026:
// niente chiamate batch, POST /me/playlists, /playlists/{id}/items, ricerca con limit massimo 10,
// niente popularity. I generi degli artisti sono "deprecati": li usiamo quando ci sono.

const ACCOUNTS = "https://accounts.spotify.com";
// SPOTIFY_API_URL serve solo per i test con un finto server Spotify.
const API = process.env.SPOTIFY_API_URL ?? "https://api.spotify.com/v1";

export const SCOPES = [
  "user-top-read",
  "user-library-read",
  "playlist-read-private",
  "playlist-read-collaborative",
  "playlist-modify-private",
  "playlist-modify-public",
].join(" ");

export type Token = {
  access_token: string;
  refresh_token: string;
  expires_at: number; // ms epoch
  scope?: string;
};

export type Immagine = {
  url: string;
  width?: number | null;
  height?: number | null;
};
export type Artista = {
  id: string;
  name: string;
  genres?: string[];
  images?: Immagine[];
};
export type Brano = {
  id: string;
  name: string;
  uri: string;
  type?: string;
  is_local?: boolean;
  duration_ms?: number;
  explicit?: boolean;
  artists: { id: string; name: string }[];
  album?: { name: string; release_date?: string; images?: Immagine[] };
  external_urls?: { spotify?: string };
};
export type PlaylistBreve = {
  id: string;
  name: string;
  description?: string | null;
  collaborative?: boolean;
  owner?: { id: string; display_name?: string | null };
  images?: Immagine[] | null;
  items?: { total: number };
  tracks?: { total: number };
};

function env(nome: string): string {
  const v = process.env[nome];
  if (!v) throw new Error(`Variabile d'ambiente mancante: ${nome}`);
  return v;
}

/** Origine dell'app (es. http://127.0.0.1:3000), presa dal redirect URI registrato su Spotify.
 * Non usiamo l'host della richiesta: in sviluppo Next.js può riportare "localhost" anche se
 * il browser è su 127.0.0.1, e i cookie dei due indirizzi sono separati. */
export function origineApp(): string {
  return new URL(env("SPOTIFY_REDIRECT_URI")).origin;
}

export function urlAutorizzazione(state: string): string {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: env("SPOTIFY_CLIENT_ID"),
    scope: SCOPES,
    redirect_uri: env("SPOTIFY_REDIRECT_URI"),
    state,
  });
  return `${ACCOUNTS}/authorize?${params}`;
}

async function richiestaToken(
  body: URLSearchParams,
): Promise<Record<string, unknown>> {
  const basic = Buffer.from(
    `${env("SPOTIFY_CLIENT_ID")}:${env("SPOTIFY_CLIENT_SECRET")}`,
  ).toString("base64");
  const res = await fetch(`${ACCOUNTS}/api/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
    cache: "no-store",
  });
  if (!res.ok)
    throw new Error(`Token Spotify: ${res.status} ${await res.text()}`);
  return res.json();
}

export async function scambiaCodice(code: string): Promise<Token> {
  const j = await richiestaToken(
    new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: env("SPOTIFY_REDIRECT_URI"),
    }),
  );
  return {
    access_token: j.access_token as string,
    refresh_token: j.refresh_token as string,
    expires_at: Date.now() + (j.expires_in as number) * 1000,
    scope: j.scope as string | undefined,
  };
}

export async function rinnovaToken(t: Token): Promise<Token> {
  const j = await richiestaToken(
    new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: t.refresh_token,
    }),
  );
  return {
    access_token: j.access_token as string,
    // Spotify può restituire un nuovo refresh token oppure no.
    refresh_token: (j.refresh_token as string | undefined) ?? t.refresh_token,
    expires_at: Date.now() + (j.expires_in as number) * 1000,
    scope: (j.scope as string | undefined) ?? t.scope,
  };
}

export class ErroreSpotify extends Error {
  constructor(
    public status: number,
    msg: string,
  ) {
    super(msg);
  }
}

const attendi = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Chiamata alla Web API, con un tempo massimo. Su 429 riprova solo se l'attesa chiesta è breve. */
export async function api<T>(
  token: string,
  path: string,
  init: RequestInit = {},
  tentativo = 0,
): Promise<T> {
  const res = await fetch(path.startsWith("http") ? path : `${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
    cache: "no-store",
    signal: init.signal ?? AbortSignal.timeout(10_000), // nessuna chiamata può restare appesa
  });
  if (res.status === 429) {
    // Aspettiamo solo se Spotify chiede poco (max 3 s, 2 volte); altrimenti l'errore arriva subito.
    const sec = Number(res.headers.get("retry-after") ?? "1");
    if (tentativo < 2 && sec <= 3) {
      await attendi(Math.max(sec, 1) * 1000);
      return api<T>(token, path, init, tentativo + 1);
    }
    console.warn(
      `[spotify] limite di richieste raggiunto, Spotify chiede di aspettare ${sec} s`,
    );
  }
  if (!res.ok)
    throw new ErroreSpotify(
      res.status,
      `Spotify ${path}: ${res.status} ${await res.text()}`,
    );
  if (res.status === 204) return undefined as T;
  const testo = await res.text();
  return (testo ? JSON.parse(testo) : undefined) as T;
}

/** Esegue `fn` su ogni elemento con al massimo `n` chiamate in parallelo. */
export async function inParallelo<I, O>(
  lista: I[],
  n: number,
  fn: (x: I) => Promise<O>,
): Promise<O[]> {
  const out: O[] = new Array(lista.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, lista.length) }, async () => {
      while (i < lista.length) {
        const k = i++;
        out[k] = await fn(lista[k]);
      }
    }),
  );
  return out;
}

type Pagina<T> = { items: T[]; next: string | null; total: number };

/** Legge una lista paginata fino a `max` elementi. */
async function tutte<T>(
  token: string,
  path: string,
  max: number,
): Promise<T[]> {
  const out: T[] = [];
  let url: string | null = path;
  while (url && out.length < max) {
    const p: Pagina<T> = await api<Pagina<T>>(token, url);
    out.push(...p.items);
    url = p.next;
  }
  return out.slice(0, max);
}

/** Un elemento di playlist può avere il brano in `item` (nuovo formato) o in `track` (vecchio). */
type ElementoPlaylist = { item?: Brano | null; track?: Brano | null };

export const spotify = {
  me: (t: string) =>
    api<{ id: string; display_name: string | null; images?: Immagine[] }>(
      t,
      "/me",
    ),
  topArtisti: (t: string, range: string) =>
    api<Pagina<Artista>>(
      t,
      `/me/top/artists?limit=50&time_range=${range}`,
    ).then((p) => p.items),
  topBrani: (t: string, range: string) =>
    api<Pagina<Brano>>(t, `/me/top/tracks?limit=50&time_range=${range}`).then(
      (p) => p.items,
    ),
  braniSalvati: (t: string, max = 500) =>
    tutte<{ track: Brano }>(t, "/me/tracks?limit=50", max).then((l) =>
      l.map((i) => i.track).filter(Boolean),
    ),
  playlist: (t: string, max = 100) =>
    tutte<PlaylistBreve>(t, "/me/playlists?limit=50", max).then((l) =>
      l.filter(Boolean),
    ),
  braniPlaylist: (t: string, id: string, max = 200) =>
    tutte<ElementoPlaylist>(t, `/playlists/${id}/items?limit=50`, max).then(
      (l) =>
        l
          .map((e) => e?.item ?? e?.track)
          .filter(
            (b): b is Brano =>
              !!b && !!b.id && b.type !== "episode" && !b.is_local,
          ),
    ),
  artista: (t: string, id: string) => api<Artista>(t, `/artists/${id}`),
  cercaBrani: (t: string, q: string, offset = 0) =>
    api<{ tracks: Pagina<Brano> }>(
      t,
      `/search?type=track&limit=10&offset=${offset}&q=${encodeURIComponent(q)}`,
    ).then((r) => r.tracks.items.filter(Boolean)),
  creaPlaylist: (t: string, name: string, description: string) =>
    api<{ id: string; external_urls: { spotify: string } }>(
      t,
      "/me/playlists",
      {
        method: "POST",
        body: JSON.stringify({ name, description, public: false }),
      },
    ),
  aggiungiBrani: (t: string, playlistId: string, uris: string[]) =>
    api<{ snapshot_id: string }>(t, `/playlists/${playlistId}/items`, {
      method: "POST",
      body: JSON.stringify({ uris: uris.slice(0, 100) }),
    }),
};

/** Restituisce il risultato di `p`, oppure `riserva` se ci mette più di `ms`. */
export function entro<T>(p: Promise<T>, ms: number, riserva: T): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((r) => setTimeout(() => r(riserva), ms)),
  ]);
}
