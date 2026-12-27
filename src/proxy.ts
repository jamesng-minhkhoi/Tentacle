import { NextResponse, type NextRequest } from "next/server";
import { cameThrough, isAllowed, isOwnPage, readAccess, SESSION_COOKIE } from "@/server/access";

function withRemoteHeaders(response: NextResponse, { isMedia, keepCache }: { isMedia: boolean; keepCache: boolean }) {
  if (!isMedia && !keepCache) response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "same-origin");
  response.headers.set("X-Robots-Tag", "noindex");
  response.headers.set("Strict-Transport-Security", "max-age=31536000");
  return response;
}

function shouldRedirectToSignIn(request: NextRequest, write: boolean): boolean {
  if (write || request.headers.has("rsc")) return false;
  return (request.headers.get("accept") ?? "").toLowerCase().includes("text/html");
}

function finish(response: NextResponse, remote: boolean, isMedia: boolean, keepCache = false) {
  return remote ? withRemoteHeaders(response, { isMedia, keepCache }) : response;
}

export async function proxy(request: NextRequest) {
  const remote = cameThrough(request.headers);
  const { pathname } = request.nextUrl;
  const isMedia = pathname === "/media" || pathname.startsWith("/media/");
  const write = request.method !== "GET" && request.method !== "HEAD";
  const cookie = remote ? request.cookies.get(SESSION_COOKIE)?.value ?? null : null;

  if (await isAllowed({ headers: request.headers, cookie, write })) {
    return finish(NextResponse.next(), remote, isMedia);
  }

  const access = remote ? readAccess() : null;
  if (access && isOwnPage(request.headers, write, access)) {
    if (pathname === "/sign-in") return finish(NextResponse.next(), remote, isMedia);
    if (shouldRedirectToSignIn(request, write)) {
      // Next needs a full address here. The saved host is used, so the inner address never leaks.
      const redirect = NextResponse.redirect(`https://${access.host}/sign-in`, { status: 307, headers: { "Cache-Control": "no-store" } });
      return finish(redirect, remote, isMedia, true);
    }
  }

  const denied = new NextResponse("Tentacle only answers its owner.", { status: 403, headers: { "Cache-Control": "no-store" } });
  return finish(denied, remote, isMedia, true);
}

export const config = { matcher: ["/((?!_next/static|favicon.ico).*)"] };
