import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { origineApp, urlAutorizzazione } from "@/lib/spotify";

export async function GET() {
  // Il cookie di stato deve nascere sullo stesso indirizzo del redirect URI (es. 127.0.0.1, non localhost),
  // altrimenti al ritorno da Spotify il browser non lo rimanda.
  const host = (await headers()).get("host"); // prima di tutto: rende la route dinamica
  const app = new URL(origineApp());
  if (host && host !== app.host) return NextResponse.redirect(new URL("/api/auth/login", app));

  const state = randomBytes(16).toString("hex");
  (await cookies()).set("spotiplay_state", state, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 600 });
  return NextResponse.redirect(urlAutorizzazione(state));
}
