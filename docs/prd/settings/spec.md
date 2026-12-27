# Settings: spec

Status: **READY_WITH_CONDITIONS**: built and in use with a real Buffer account

[Requirements](requirements.md) · [PRD index](../README.md) · [Vision](../../vision.md)

## Interface states (described, not designed)
loading, empty, typical, error with retry. Add stale (with last sync time) wherever data comes from outside.

## Technical spec
- Routes: `/settings` (shared) and `/p/<product>/settings`. `?open=<row name>` opens one row, so other screens link straight to what is missing. A product's Settings opens from its overview and is not in the sidebar.
- Modules live in `src/lib/modules.ts` and are saved per product. `ModuleGate` stands in front of every module's screens, and the background reader skips modules that are off.
- A product's icon is one value in `product.icon`: `letter`, `symbol:<id>` or `file:<name>` (`src/lib/product-icon.ts`). Empty means nothing was chosen, so `src/server/icons.ts` may fill it from the folder when Tentacle starts. Pictures are 256 px square copies in the media folder, and never show up in Assets.
- The Google client is stored once in Keychain; each product keeps its own sign-in.

- Remote access: `src/server/access.ts` decides who is let in, for both `src/proxy.ts` and `act()`. The password is kept as a scrypt hash in `access.json` in the data folder, and sessions are signed cookies. [Setup and design](../../remote.md).

## Open questions
- None yet

## Design
- [Settings, shared and per product](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Connections)
