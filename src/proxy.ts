import { NextResponse, type NextRequest } from "next/server";
import { isLocalRequest } from "@/lib/local-request";

export function proxy(request: NextRequest) {
  const write = request.method !== "GET" && request.method !== "HEAD";
  const local = isLocalRequest({ host: request.headers.get("host"), origin: request.headers.get("origin"), write });
  return local ? NextResponse.next() : new NextResponse("Tentacle only answers this Mac.", { status: 403 });
}

export const config = { matcher: ["/((?!_next/static|favicon.ico).*)"] };
