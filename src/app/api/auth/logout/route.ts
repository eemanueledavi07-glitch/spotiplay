import { NextResponse } from "next/server";
import { cancellaToken } from "@/lib/sessione";
import { origineApp } from "@/lib/spotify";

export async function POST() {
  await cancellaToken();
  return NextResponse.redirect(new URL("/", origineApp()), 303);
}
