import type { NextRequest } from "next/server";
import { answerGoogle } from "@/server/search";

/** Google sends the owner back here after signing in. The answer is checked against the sign-in Tentacle started. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  await answerGoogle(searchParams.get("state") ?? "", searchParams.get("code"));
  return new Response(null, { status: 303, headers: { Location: "/settings", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
