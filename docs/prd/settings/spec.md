# Settings: spec

Status: **READY_WITH_CONDITIONS**: built and in use with a real Buffer account

[Requirements](requirements.md) · [PRD index](../README.md) · [Vision](../../vision.md)

## Interface states (described, not designed)
loading, empty, typical, error with retry. Add stale (with last sync time) wherever data comes from outside.

## Technical spec
- Routes: `/settings` (shared) and `/p/<product>/settings`. `?open=<row name>` opens one row, so other screens link straight to what is missing.
- Modules live in `src/lib/modules.ts` and are saved per product. `ModuleGate` stands in front of every module's screens, and the background reader skips modules that are off.
- The Google client is stored once in Keychain; each product keeps its own sign-in.

## Open questions
- Where the icon is changed ([R6](requirements.md#r6-an-icon-for-each-product-now-not-built-waiting-for-the-owner-to-pick-a-design)): a row in the product's Settings (recommended) or a click on the icon in the sidebar. [Options](https://claude.ai/artifact/CVdma2Sr3oBofoc3VurXA8#artboard-IconSettings)

## Design
- [Settings, shared and per product](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Connections)
