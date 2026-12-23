/** A stand-in for Google, Apple, Cloudflare and a small website, all on this Mac. No test or demo ever talks to the real ones. */
export type SearchTrouble = "none" | "unauthorized" | "google-declined" | "google-ended" | "google-partly" | "no-site-access" | "site-down" | "apple-no-reviews" | "no-worker";
const day = 86_400_000;
const key = (at: number) => new Date(at).toISOString().slice(0, 10);
const site = "example.com";

const article = (title: string, first: string) => `<html><head><title>${title}</title><script>var x = "ignored words"</script></head><body><nav>Menu</nav><h1>${title}</h1><p>${first}</p><h2>More</h2><p>${"Useful words about this topic for people who read. ".repeat(12)}</p></body></html>`;
const files: Record<string, string> = {
  "/": article("Sample app", "Sample app keeps every note you write in one calm place, on all your devices."),
  "/robots.txt": "User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: https://www.example.com/sitemap.xml\n",
  "/llms.txt": "# Sample app\n\n> Notes in one place.\n\n## Key features\n\n- Shared notes\n- Reminders by text message\n",
  "/sitemap.xml": ["", "blog/take-notes", "blog/empty"].map((p) => `<loc>https://www.example.com/${p}</loc>`).join(""),
  "/blog/take-notes": article("How to take notes", "What makes a good note, and why do so many people give up?"),
  "/blog/empty": "<html><body><div id=root></div></body></html>",
};

function report(date: string) {
  const row = (type: string, units: number, app = "42") => ["APPLE", app, type, units].join("\t");
  return Bun.gzipSync(["Provider\tApple Identifier\tProduct Type Identifier\tUnits", row("1F", 2 + (Number(date.slice(-2)) % 3)), row("7F", 50), row("3F", 9), row("1F", 99, "77")].join("\n"));
}

export function startFakeSearch(port = 0) {
  const state = { trouble: "none" as SearchTrouble, asked: [] as { method: string; url: string; body: string }[] };
  const latest = () => Date.now() - 3 * day;

  function searchConsole(body: { startDate: string; endDate: string; dimensions: string[] }) {
    const [first, second] = body.dimensions;
    if (first === "date") {
      const rows = [];
      for (let at = Date.parse(body.startDate); at <= Math.min(Date.parse(body.endDate), latest()); at += day) {
        const n = Math.round((at - latest()) / day) + 200;
        if (n % 9 !== 0) rows.push({ keys: [key(at)], clicks: Math.round(n / 5), impressions: n * 10, ctr: 0.02, position: 8 });
      }
      return { rows };
    }
    const row = (keys: string[], clicks: number, impressions: number, position: number) => ({ keys, clicks, impressions, ctr: clicks / impressions, position });
    const page = "https://www.example.com/blog/take-notes";
    if (second) return { rows: [row([page, "how to take notes"], 25, 4100, 4.2), row([page, "best notes app"], 1, 600, 11.4), row(["https://www.example.com/", "sample app"], 160, 400, 1)] };
    return { rows: [row(["how to take notes"], 210, 4100, 4.2), row(["sample app"], 164, 400, 1), row(["best notes app"], 71, 600, 11.4)] };
  }

  function apple(url: URL): Response {
    const path = url.pathname;
    if (path.endsWith("/salesReports")) {
      const date = url.searchParams.get("filter[reportDate]")!;
      return Date.parse(date) > Date.now() - 2 * day || date < key(Date.now() - 100 * day) ? new Response("{}", { status: 404 }) : new Response(report(date));
    }
    if (path.endsWith("/customerReviews")) return state.trouble === "apple-no-reviews" ? new Response("{}", { status: 403 }) : Response.json({ data: [{ id: "r1", attributes: { rating: 5, createdDate: new Date(Date.now() - 2 * day).toISOString() } }] });
    if (path.endsWith("/appInfos")) return Response.json({ data: [], included: [{ id: "i", attributes: { locale: "en-GB", name: "Sample: Notes App", subtitle: "Write it down" } }] });
    if (path.endsWith("/appStoreVersions")) return Response.json({ data: [{ id: "next", attributes: { appStoreState: "PREPARE_FOR_SUBMISSION" } }, { id: "live", attributes: { appStoreState: "READY_FOR_SALE" } }] });
    if (path.endsWith("/live/appStoreVersionLocalizations")) return Response.json({ data: [{ id: "l", attributes: { locale: "en-GB", keywords: "notes,app,journal,write,memo,ideas,lists" } }] });
    return new Response("{}", { status: 404 });
  }

  /** Agrees at once, like an owner pressing Allow, and sends the browser back. */
  function googlePage(asked: URLSearchParams) {
    const back = new URL(asked.get("redirect_uri")!);
    back.searchParams.set("state", asked.get("state")!);
    if (state.trouble === "google-declined") back.searchParams.set("error", "access_denied");
    else back.searchParams.set("code", `${asked.get("code_challenge")}~${asked.get("scope")}`);
    return Response.redirect(back.href, 302);
  }

  function googleTokens(sent: URLSearchParams) {
    if (sent.get("grant_type") === "refresh_token") return sent.get("refresh_token") === "again" && state.trouble !== "google-ended" ? Response.json({ access_token: "stand-in" }) : new Response("{}", { status: 400 });
    const [challenge, scope] = (sent.get("code") ?? "").split("~");
    const mine = new Bun.CryptoHasher("sha256").update(sent.get("code_verifier") ?? "").digest("base64url") === challenge;
    return mine ? Response.json({ access_token: "stand-in", refresh_token: "again", scope: state.trouble === "google-partly" ? "" : scope }) : new Response("{}", { status: 400 });
  }

  function website(path: string) {
    if (state.trouble === "site-down") return new Response("Payment required", { status: 402 });
    const body = files[path];
    return body ? new Response(body, { headers: { "Content-Type": path.includes(".") ? "text/plain" : "text/html" } }) : new Response("<!doctype html>Not found", { status: 404 });
  }

  const onePixel = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkaPhfDwAEhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  function appStore(url: URL) {
    if (url.pathname !== "/search") return Response.json({ results: [{ trackId: 42, trackName: "Sample", averageUserRating: 4.7, userRatingCount: 86, trackViewUrl: "https://apps.apple.com/app/id42" }] });
    const word = url.searchParams.get("term") ?? "";
    const results = ["Notes", "Calendar", "Music", "Maps"].map((name, i) => ({ trackId: i + 1, trackName: `${name}: every day`, artistName: "Sample maker", artworkUrl512: `https://is1-ssl.mzstatic.com/${name}/512x512bb.png` }));
    return Response.json({ results: results.filter((r) => r.trackName.toLowerCase().includes(word)) });
  }

  function answer(url: URL, where: string, body: string): Response {
    if (where.endsWith(site)) return website(url.pathname);
    if (state.trouble === "unauthorized") return new Response("{}", { status: 401 });
    if (where === "accounts.google.com") return googlePage(url.searchParams);
    if (where === "oauth2.googleapis.com") return googleTokens(new URLSearchParams(body));
    if (url.pathname === "/webmasters/v3/sites") return Response.json({ siteEntry: state.trouble === "no-site-access" ? [] : [{ siteUrl: `sc-domain:${site}`, permissionLevel: "siteRestrictedUser" }] });
    if (where === "www.googleapis.com") return Response.json(searchConsole(JSON.parse(body)));
    if (where === "itunes.apple.com") return appStore(url);
    if (where.endsWith(".mzstatic.com")) return new Response(onePixel, { headers: { "Content-Type": "image/png" } });
    if (where === "api.appstoreconnect.apple.com") return apple(url);
    if (where === "api.cloudflare.com" && state.trouble === "no-worker" && url.pathname.endsWith("/deployments")) return new Response("{}", { status: 404 });
    if (where === "api.cloudflare.com") return Response.json({ result: { deployments: [{ created_on: new Date(Date.now() - 3_600_000).toISOString() }, { created_on: "2020-01-01T00:00:00Z" }] } });
    return new Response("{}", { status: 404 });
  }

  const server = Bun.serve({
    port, hostname: "127.0.0.1",
    async fetch(request) {
      const outer = new URL(request.url);
      const [, where = "", ...path] = outer.pathname.split("/");
      const url = new URL(`https://${where}/${path.join("/")}${outer.search}`);
      const body = await request.text();
      state.asked.push({ method: request.method, url: url.href, body });
      return answer(url, where, body);
    },
  });
  return { state, url: `http://127.0.0.1:${server.port}`, stop: () => server.stop(true) };
}

if (import.meta.main) startFakeSearch(Number(process.argv[2] ?? 4030));
