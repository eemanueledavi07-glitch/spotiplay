import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { scambiaCodice } from "@/lib/spotify";
import { salvaToken } from "@/lib/sessione";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const jar = await cookies();
  const atteso = jar.get("spotiplay_state")?.value;
  jar.delete("spotiplay_state");

  const home = new URL("/", req.nextUrl.origin);
  if (!code || !state || state !== atteso) {
    home.searchParams.set("errore", req.nextUrl.searchParams.get("error") ?? "login");
    return NextResponse.redirect(home);
  }
  try {
    await salvaToken(await scambiaCodice(code));
  } catch (e) {
    console.error(e);
    home.searchParams.set("errore", "token");
  }
  return NextResponse.redirect(home);
}
