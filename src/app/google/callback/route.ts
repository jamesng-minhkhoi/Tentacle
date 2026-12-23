import type { NextRequest } from "next/server";
import { isOn, settingsOf } from "@/lib/modules";
import { answerGoogle } from "@/server/search";

/** Google sends the owner back here after signing in. The answer is checked against the sign-in Tentacle started. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const product = await answerGoogle(searchParams.get("state") ?? "", searchParams.get("code"));
  const back = product ? settingsOf(product.slug, isOn(product, "website") ? "Google Search" : "Google Play") : "/settings";
  return new Response(null, { status: 303, headers: { Location: back, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
