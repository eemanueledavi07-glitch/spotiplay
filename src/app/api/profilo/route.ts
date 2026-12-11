import { NextResponse, type NextRequest } from "next/server";
import { accessToken } from "@/lib/sessione";
import { ErroreSpotify } from "@/lib/spotify";
import { analizzaLibreria, riassunto } from "@/lib/libreria";

export async function GET(req: NextRequest) {
  const t = await accessToken();
  if (!t) return NextResponse.json({ errore: "Non sei collegato a Spotify" }, { status: 401 });
  try {
    const lib = await analizzaLibreria(t, req.nextUrl.searchParams.has("aggiorna"));
    return NextResponse.json(riassunto(lib));
  } catch (e) {
    console.error("[profilo]", e);
    const status = e instanceof ErroreSpotify ? e.status : 500;
    return NextResponse.json({ errore: "Non sono riuscito a leggere la tua libreria Spotify" }, { status });
  }
}
