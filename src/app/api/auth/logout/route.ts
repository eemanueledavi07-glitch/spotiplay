import { NextResponse, type NextRequest } from "next/server";
import { cancellaToken } from "@/lib/sessione";

export async function POST(req: NextRequest) {
  await cancellaToken();
  return NextResponse.redirect(new URL("/", req.nextUrl.origin), 303);
}
