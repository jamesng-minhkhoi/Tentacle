/** A stand-in for Polar on this Mac. No test or demo ever talks to the real one. Run directly for a demo server. */
export type PolarTrouble = "none" | "unauthorized" | "no-permission" | "busy" | "strange";
const day = 86_400_000;
const price = (price_amount: number, more = {}) => [{ amount_type: "fixed", price_amount, price_currency: "usd", is_archived: false, ...more }];
const catalog = [
  { id: "life", name: "Lifetime license", is_recurring: false, is_archived: false, prices: price(6900) },
  { id: "three", name: "Three devices", is_recurring: false, is_archived: false, prices: price(13800) },
  { id: "yearly", name: "Pro, yearly", is_recurring: true, is_archived: false, recurring_interval: "year", recurring_interval_count: 1, prices: price(14500) },
  { id: "old", name: "Old license", is_recurring: false, is_archived: true, prices: price(1200) },
];

export function startFakePolar(port = 0) {
  const state = { trouble: "none" as PolarTrouble, paths: [] as string[], methods: new Set<string>(), products: [...catalog] };
  /** Lifetime sells every 5th day, Three devices every 20th, Pro yearly every 10th, counted by calendar day. */
  function numbers(at: number, ids: string[]) {
    const n = Math.floor(at / day);
    const has = (id: string, every: number) => (ids.includes(id) && n % every === 0 ? 1 : 0);
    const [life, three, yearly] = [has("life", 5), has("three", 20), has("yearly", 10)];
    const once = life * 6900 + three * 13800;
    const revenue = once + yearly * 14500;
    const orders = life + three + yearly;
    return {
      revenue, net_revenue: Math.round(revenue * 0.95) - orders * 50, one_time_products_revenue: once, one_time_products: life + three, orders, monthly_recurring_revenue: ids.includes("yearly") ? 12000 : 0,
      active_subscriptions: ids.includes("yearly") ? 10 : 0, new_subscriptions: yearly, churned_subscriptions: 0, checkouts: 4, succeeded_checkouts: orders,
    };
  }
  function answer(url: URL): unknown {
    if (url.pathname === "/v1/organizations/") return { items: [{ id: "org", name: "Sample org", slug: "sample" }], pagination: { total_count: 1, max_page: 1 } };
    if (url.pathname === "/v1/metrics/limits") return { min_date: "2023-01-01", intervals: {} };
    if (url.pathname === "/v1/products/") {
      const page = Number(url.searchParams.get("page"));
      return { items: state.products.slice((page - 1) * 3, page * 3), pagination: { total_count: state.products.length, max_page: Math.ceil(state.products.length / 3) } };
    }
    if (state.trouble === "strange") return { periods: [{ timestamp: "2026-12-01T00:00:00Z", revenue: null }] };
    const [from, to] = [Date.parse(url.searchParams.get("start_date")!), Date.parse(url.searchParams.get("end_date")!)];
    const asked = url.searchParams.getAll("metrics");
    return { periods: Array.from({ length: 1 + (to - from) / day }, (_, i) => {
      const all = numbers(from + i * day, url.searchParams.getAll("product_id")) as Record<string, number>;
      return { timestamp: new Date(from + i * day).toISOString(), ...Object.fromEntries(Object.entries(all).map(([name, value]) => [name, asked.includes(name) ? value : null])) };
    }) };
  }
  const server = Bun.serve({
    port, hostname: "127.0.0.1",
    fetch(request) {
      const url = new URL(request.url);
      state.paths.push(url.pathname + url.search);
      state.methods.add(request.method);
      const status = { unauthorized: 401, "no-permission": 403, busy: 429 }[state.trouble as string];
      return status ? Response.json({ type: "error" }, { status }) : Response.json(answer(url));
    },
  });
  return { state, url: `http://127.0.0.1:${server.port}`, stop: () => server.stop(true) };
}

if (import.meta.main) startFakePolar(Number(process.argv[2] ?? 4021));
