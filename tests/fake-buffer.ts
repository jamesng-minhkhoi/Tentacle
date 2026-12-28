/** A stand-in for Buffer on this Mac. No test or demo ever talks to the real one. Run directly for a demo server. */
type FakePost = Record<string, unknown> & { id: string; channelId: string; text: string; status: string; dueAt: string | null };
export type Trouble = "none" | "reject" | "lose-answer" | "unauthorized" | "rate-limit" | "validation" | "drop-part" | "error-page" | "error-page-once";

const slots = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((day) => ({ day, times: ["09:00", "13:00", "18:00"], paused: false }));
/** The same place Buffer keeps a thread, with the words it reads back. */
function threadOf(input: Record<string, unknown>) {
  const network = Object.values((input.metadata ?? {}) as Record<string, { thread?: { text: string; assets: unknown[] }[] }>).find((m) => m.thread);
  return network?.thread ? { thread: network.thread.map((t) => ({ text: t.text })) } : null;
}
const channel = (id: string, service: string, name: string) => ({
  id, name, displayName: name, service, avatar: "", timezone: "Europe/London", isDisconnected: false, isLocked: false, isQueuePaused: false, postingSchedule: slots,
});

export function startFakeBuffer(port = 0) {
  const state = { trouble: "none" as Trouble, posts: [] as FakePost[], creates: 0, uploads: 0, calls: 0 };
  let next = 1;
  const typed = (post: FakePost) => ({ post });
  const make = (input: Record<string, unknown>): FakePost => ({
    id: `fake-${next++}`, channelId: String(input.channelId), text: String(input.text ?? ""), status: input.mode === "shareNow" ? "sent" : "scheduled",
    dueAt: String(input.dueAt ?? new Date(Date.now() + next * 3_600_000).toISOString()), sentAt: input.mode === "shareNow" ? new Date().toISOString() : null,
    metadata: threadOf(input), createdAt: new Date().toISOString(), externalLink: null, error: null, assets: ((input.assets as unknown[]) ?? []).map(() => ({ mimeType: "image/png" })), metrics: null, metricsUpdatedAt: null,
  });

  function create(input: Record<string, unknown>) {
    state.creates++;
    if (state.trouble === "reject") return { createPost: { message: "Buffer says no" } };
    const post = make(input);
    if (state.trouble === "drop-part" && post.metadata) post.metadata = { thread: (post.metadata as { thread: unknown[] }).thread.slice(0, 1) };
    state.posts.push(post);
    return { createPost: typed(post) };
  }
  function edit(input: Record<string, unknown>) {
    const post = state.posts.find((p) => p.id === input.id);
    if (!post) return { editPost: { message: "Not found" } };
    if (typeof input.text === "string") post.text = input.text;
    if (Array.isArray(input.assets)) post.assets = input.assets.map(() => ({ mimeType: "image/png" }));
    if (input.metadata) post.metadata = threadOf(input);
    if (typeof input.dueAt === "string") post.dueAt = input.dueAt;
    return { editPost: typed(post) };
  }
  function page(input: { filter: { status: string[]; channelIds: string[] } }) {
    const nodes = state.posts.filter((p) => input.filter.status.includes(p.status) && input.filter.channelIds.includes(p.channelId));
    return { edges: nodes.map((node) => ({ node })), pageInfo: { hasNextPage: false } };
  }
  function answer(query: string, v: Record<string, never>): Record<string, unknown> {
    if (query.includes("createPost(")) return create(v.input);
    if (query.includes("editPost(")) return edit(v.input);
    if (query.includes("deletePost(")) { state.posts = state.posts.filter((p) => p.id !== (v.input as { id: string }).id); return { deletePost: { id: (v.input as { id: string }).id } }; }
    if (query.includes("account")) return { account: { organizations: [{ id: "org" }] } };
    if (query.includes("channels(")) return { channels: [channel("ch-threads", "threads", "yourproduct"), channel("ch-x", "twitter", "yourproduct"), channel("ch-linkedin", "linkedin", "yourproduct")] };
    if (query.includes("waiting:")) return { waiting: page(v.waiting), sent: page(v.sent) };
    return { post: state.posts.find((p) => p.id === (v.input as { id: string }).id) ?? null };
  }
  const failure = (code: string) => Response.json({ data: null, errors: [{ message: code, extensions: { code } }] });

  const server = Bun.serve({
    port, hostname: "127.0.0.1",
    async fetch(request) {
      state.calls++;
      if (new URL(request.url).pathname === "/uploads") { state.uploads++; await request.arrayBuffer(); return Response.json({ id: `asset-${state.uploads}`, status: "ready" }, { status: 201 }); }
      const { query, variables } = await request.json() as { query: string; variables: Record<string, never> };
      if (state.trouble === "unauthorized") return failure("UNAUTHORIZED");
      if (state.trouble === "validation") return failure("GRAPHQL_VALIDATION_FAILED");
      if (state.trouble === "rate-limit") return new Response("", { status: 429, headers: { "Retry-After": "60" } });
      if (state.trouble === "error-page" || state.trouble === "error-page-once") {
        if (state.trouble === "error-page-once") state.trouble = "none";
        return new Response("<html>Bad gateway</html>", { status: 502, headers: { "Content-Type": "text/html" } });
      }
      const data = answer(query, variables);
      // The post was created, but the answer never arrives.
      if (state.trouble === "lose-answer" && query.includes("createPost(")) return new Response("", { status: 502 });
      return Response.json({ data });
    },
  });
  return { state, url: `http://127.0.0.1:${server.port}`, stop: () => server.stop(true) };
}

if (import.meta.main) startFakeBuffer(Number(process.env.PORT ?? 4999));
