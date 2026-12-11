import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes } from "node:crypto";
import { urlAutorizzazione } from "@/lib/spotify";

export async function GET() {
  const state = randomBytes(16).toString("hex");
  (await cookies()).set("spotiplay_state", state, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 600 });
  redirect(urlAutorizzazione(state));
}
