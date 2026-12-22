# Revenue: spec

Status: **READY_WITH_CONDITIONS**: built and connected to a real RevenueCat project on 2026-12-23. MRR and paying users match its dashboard; churn and plans not compared yet

[Requirements](requirements.md) · [PRD index](../README.md) · [Vision](../../vision.md)

## Interface states (described, not designed)
loading, empty, typical, error with retry. Add stale (with last sync time) wherever data comes from outside.

## Technical spec
- **Source:** RevenueCat REST API v2, `GET` only (`src/server/revenuecat.ts`). Eight requests per read; the limit is 25 a minute.
- **Key:** one V2 secret key per product, because a key opens one RevenueCat project. Stored in macOS Keychain. Needs read access to overview metrics, charts and projects.
- **Saved:** the last good numbers, as JSON in `setting` under `revenue:<product id>`. Read again once they are over 6 hours old ([performance rules](../performance.md)).
- **Unknown is never zero:** a chart RevenueCat can't give is left out and says so. A bad key or no connection keeps the last good numbers and marks them as old.
- **Row format:** RevenueCat documents chart rows loosely. Both shapes it describes are read; anything else is refused, not guessed.
- **Definitions:** days and months are UTC. "vs last month" compares with 30 days ago. Churn is the last whole month. "Other changes" is what RevenueCat's parts don't explain.
- **Tests:** `tests/fake-revenuecat.ts` stands in (`TENTACLE_FAKE_REVENUECAT_URL`). No test calls RevenueCat.

## Open questions
- Costs: where do they come from?
- Other currencies than US dollars?

## Overview design
- [Revenue overview](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Revenue)
