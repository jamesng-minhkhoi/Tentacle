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
- None yet

## Design
- [Settings, shared and per product](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Connections)
