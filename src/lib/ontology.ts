/** Source of truth for object states and their tone. Mirrors docs/design-system/ontology.md. */
export type Tone = "neutral" | "info" | "waiting" | "success" | "danger";

export const states = {
  draft: { draft: "neutral", generating: "info", "generation failed": "danger" },
  post: {
    "awaiting approval": "waiting",
    sending: "info",
    scheduled: "info",
    published: "success",
    failed: "danger",
    cancelled: "neutral",
  },
  connection: { "not connected": "neutral", checking: "info", connected: "success", "key rejected": "danger", offline: "danger" },
  channel: { connected: "success", disconnected: "danger" },
  autopilot: { on: "success", paused: "neutral" },
  run: { running: "info", "waiting for you": "waiting", succeeded: "success", failed: "danger" },
  approval: { pending: "waiting", approved: "success", rejected: "neutral" },
  place: { "to do": "waiting", later: "neutral", posted: "success" },
  qualityCheck: { running: "info", passed: "success", "below the bar": "danger" },
} as const satisfies Record<string, Record<string, Tone>>;

export type StatefulObject = keyof typeof states;
export type StateOf<O extends StatefulObject> = keyof (typeof states)[O] & string;
