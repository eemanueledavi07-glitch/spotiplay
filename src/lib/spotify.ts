// Client minimale per la Spotify Web API (regole della modalità sviluppo da febbraio 2026:
// POST /me/playlists, /playlists/{id}/items, ricerca con limit massimo 10, niente popularity).

const ACCOUNTS = "https://accounts.spotify.com";
const API = "https://api.spotify.com/v1";

export const SCOPES = [
  "user-top-read",
  "user-library-read",
  "playlist-modify-private",
  "playlist-modify-public",
].join(" ");

export type Token = {
  access_token: string;
  refresh_token: string;
  expires_at: number; // ms epoch
};

export type Artista = { id: string; name: string; genres?: string[] };
export type Brano = {
  id: string;
  name: string;
  uri: string;
  artists: { id: string; name: string }[];
  album?: { name: string; images?: { url: string; width?: number }[] };
  external_urls?: { spotify?: string };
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

async function richiestaToken(body: URLSearchParams): Promise<Record<string, unknown>> {
  const basic = Buffer.from(`${env("SPOTIFY_CLIENT_ID")}:${env("SPOTIFY_CLIENT_SECRET")}`).toString("base64");
  const res = await fetch(`${ACCOUNTS}/api/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
    body,
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Token Spotify: ${res.status} ${await res.text()}`);
  return res.json();
}

export async function scambiaCodice(code: string): Promise<Token> {
  const j = await richiestaToken(
    new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: env("SPOTIFY_REDIRECT_URI") }),
  );
  return {
    access_token: j.access_token as string,
    refresh_token: j.refresh_token as string,
    expires_at: Date.now() + (j.expires_in as number) * 1000,
  };
}

export async function rinnovaToken(t: Token): Promise<Token> {
  const j = await richiestaToken(new URLSearchParams({ grant_type: "refresh_token", refresh_token: t.refresh_token }));
  return {
    access_token: j.access_token as string,
    // Spotify può restituire un nuovo refresh token oppure no.
    refresh_token: (j.refresh_token as string | undefined) ?? t.refresh_token,
    expires_at: Date.now() + (j.expires_in as number) * 1000,
  };
}

export class ErroreSpotify extends Error {
  constructor(public status: number, msg: string) {
    super(msg);
  }
}

export async function api<T>(token: string, path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...init.headers },
    cache: "no-store",
  });
  if (!res.ok) throw new ErroreSpotify(res.status, `Spotify ${path}: ${res.status} ${await res.text()}`);
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

type Pagina<T> = { items: T[] };

export const spotify = {
  me: (t: string) => api<{ id: string; display_name: string | null; images?: { url: string }[] }>(t, "/me"),
  topArtisti: (t: string, range = "medium_term") =>
    api<Pagina<Artista>>(t, `/me/top/artists?limit=50&time_range=${range}`).then((p) => p.items),
  topBrani: (t: string, range = "medium_term") =>
    api<Pagina<Brano>>(t, `/me/top/tracks?limit=50&time_range=${range}`).then((p) => p.items),
  braniSalvati: (t: string) =>
    api<Pagina<{ track: Brano }>>(t, "/me/tracks?limit=50").then((p) => p.items.map((i) => i.track)),
  cercaBrani: (t: string, q: string, offset = 0) =>
    api<{ tracks: Pagina<Brano> }>(t, `/search?type=track&limit=10&offset=${offset}&q=${encodeURIComponent(q)}`).then(
      (r) => r.tracks.items,
    ),
  creaPlaylist: (t: string, name: string, description: string) =>
    api<{ id: string; external_urls: { spotify: string } }>(t, "/me/playlists", {
      method: "POST",
      body: JSON.stringify({ name, description, public: false }),
    }),
  aggiungiBrani: (t: string, playlistId: string, uris: string[]) =>
    api<{ snapshot_id: string }>(t, `/playlists/${playlistId}/items`, {
      method: "POST",
      body: JSON.stringify({ uris: uris.slice(0, 100) }),
    }),
};
