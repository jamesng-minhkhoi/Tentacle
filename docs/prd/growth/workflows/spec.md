# Autopilot local contract

[Requirements](requirements.md) · [CLI](../../../../skills/tentacle/SKILL.md)

Phases 0–2 use the app SQLite migration ledger. One paused-by-default configuration per product and recipe. Only fake previews exist for PR hygiene, ASO, SEO and marketing. No prompt execution or tool permissions. The UI and design canvas stay unchanged.

A one-shot runner ticks enabled jobs. Keep the latest intended UTC slot within 18 hours daily or 72 hours weekly, including the boundary. Skip DST gaps and choose the first instant in a fold. No backfill before enable or edit. Scheduled keys are job plus UTC milliseconds. Manual trials have independent IDs and can run while paused. Pause stops new scheduling. Cancel invalidates active work.

One active run per job. A claim starts a synthetic step attempt and increments its fence. Renew every 60 seconds for long work. SQLite time controls the 300 second lease. Expired attempts count toward the configured 1–5 call budget (default 3). Failed and blocked attempts require explicit retry within budget. No automatic provider fallback. Successful previews keep a SHA-256 digest. Approval requires matching bytes. Outward reservations default to UNKNOWN until verified and cannot be replayed. All local runs are dry.

Future phases require separate approval for real recipes, account verification, a dedicated authenticated Worker with D1 and a Mac LaunchAgent, or any publication adapter. No Socials queue integration.
