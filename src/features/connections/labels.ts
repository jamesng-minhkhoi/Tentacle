import type { StateOf } from "@/lib/ontology";
import type { SourceState } from "@/server/search";

export const sourceLabels: Record<SourceState, StateOf<"connection">> = { connected: "connected", "key-rejected": "key rejected", offline: "offline" };
