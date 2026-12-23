/** A stand-in for RevenueCat on this Mac. No test or demo ever talks to the real one. Run directly for a demo server. */
export type RevenueTrouble = "none" | "unauthorized" | "no-permission" | "busy" | "no-sales" | "two-projects" | "strange";
const day = 86_400_000;
const start = (at: number) => Math.floor(at / day) * day;
const monthStart = (at: number, back = 0) => { const d = new Date(at); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - back, 1); };

export function startFakeRevenueCat(port = 0, shape: "objects" | "lists" = "objects") {
  const state = { trouble: "none" as RevenueTrouble, paths: [] as string[], methods: new Set<string>() };
  const names = (list: string[]) => list.map((display_name) => ({ display_name }));
  const rows = (times: number[], cell: (at: number, measure: number) => number, measures: number) => times.flatMap((at): unknown[] => {
    const cells = Array.from({ length: measures }, (_, m) => cell(at, m));
    return shape === "lists" ? [[at / 1000, ...cells]] : cells.map((value, measure) => ({ cohort: at / 1000, measure, value, incomplete: false }));
  });
  const mrrAt = (at: number) => Math.round(1320 - ((Date.now() - at) / day) * 6);
  function chart(name: string, url: URL) {
    const days = Array.from({ length: 1 + Math.round((Date.parse(url.searchParams.get("end_date")!) - Date.parse(url.searchParams.get("start_date")!)) / day) }, (_, i) => start(Date.now()) - i * day).reverse();
    const months = [2, 1, 0].map((back) => monthStart(Date.now(), back));
    if (name === "revenue") {
      const parts = url.searchParams.get("segment") === "product_id" ? ["pro_monthly", "starter_monthly"] : ["Renewal", "New one-time purchase"];
      const cells = [[50, 30, 20], [3, 2, 1]]; // revenue then transactions, each as total, first, second
      return {
        resolution: "day", measures: state.trouble === "no-sales" ? names(["Something else", "Other"]) : names(["Revenue", "Transactions"]), segments: [{ display_name: "Total", is_total: true }, ...names(parts)],
        values: shape === "lists" ? days.map((at) => [at / 1000, ...[0, 1, 2].map((segment) => [cells[0][segment], cells[1][segment]])])
          : days.flatMap((at) => cells.flatMap((row, measure) => row.map((value, segment) => ({ cohort: at / 1000, segment, measure, value, incomplete: false })))),
      };
    }
    if (name === "mrr") return { resolution: "day", measures: names(["MRR"]), values: rows(days, mrrAt, 1) };
    if (name === "actives") return { resolution: "day", measures: names(["Actives"]), values: rows(days, (at) => Math.round(mrrAt(at) / 18), 1) };
    if (name === "actives_new") return { resolution: "day", measures: names(["New Actives"]), values: rows(days, () => 2, 1) };
    if (name === "churn") return { resolution: "month", measures: names(["Actives", "Churned Actives", "Churn Rate"]), values: rows(months, (at, m) => [50, at === months[1] ? 4 : 3, 99][m], 3) };
    return { resolution: "month", measures: names(["New MRR", "Resubscription MRR", "Expansion MRR", "Churned MRR", "Contraction MRR", "Movement"]), values: rows(months, (_, m) => [196, 0, 38, -92, 0, 142][m], 6) };
  }
  function answer(url: URL): unknown {
    const path = url.pathname.replace("/v2/projects", "");
    if (path === "") return { items: [{ id: "proj1", name: "Sample app" }, ...(state.trouble === "two-projects" ? [{ id: "proj2", name: "Other" }] : [])] };
    if (path.endsWith("/options")) return {
      resolutions: [{ id: "0", display_name: "day" }, { id: "2", display_name: "month" }],
    };
    if (path.endsWith("/metrics/overview")) return { metrics: [{ id: "mrr", name: "MRR", value: 1320 }, { id: "active_subscriptions", name: "Active Subscriptions", value: 73 }] };
    if (state.trouble === "strange") return { values: [["?"]] };
    return chart(path.split("/").at(-1)!, url);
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

if (import.meta.main) startFakeRevenueCat(Number(process.argv[2] ?? 4020));
