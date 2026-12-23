# Revenue: spec

Status: **READY_WITH_CONDITIONS**: built and connected to a real RevenueCat project on 2026-12-23. MRR and paying users match its dashboard; churn, revenue and best sellers not compared yet. Polar is built and tested against a stand-in only, with no real token yet

[Requirements](requirements.md) · [PRD index](../README.md) · [Vision](../../vision.md)

## Interface states (described, not designed)
loading, empty, typical, error with retry. Add stale (with last sync time) wherever data comes from outside.

## Technical spec
- **RevenueCat:** REST API v2, `GET` only (`src/server/revenuecat.ts`). Nine requests per read; the limit is 25 a minute.
- **Polar:** [REST API](https://polar.sh/docs/api-reference), `GET` only (`src/server/polar.ts`), pinned to version `2026-10`. One request per read plus one for each picked product; the limit is 500 a minute. Webhooks aren't used: they need a public address.
- **Polar token:** one organization access token for every product, in macOS Keychain. Needs `metrics:read`, `products:read` and `organizations:read`. Which Polar product belongs to which product is in `setting` under `polar-owners`; disconnecting keeps it.
- **Adding up:** `src/lib/books.ts`. Both sources count in US dollars and UTC days. Revenue is before store fees. RevenueCat's is after refunds; whether Polar's is too is `unverified`.
- **RevenueCat key:** one V2 secret key per product, because a key opens one RevenueCat project. Stored in macOS Keychain. Needs read access to overview metrics, charts and projects.
- **Saved:** the last good numbers, as JSON in `setting` under `revenue:<product id>` and `polar:<product id>`. Read again once they are over 6 hours old ([performance rules](../performance.md)).
- **Unknown is never zero:** a chart RevenueCat can't give is left out and says so. A bad key or no connection keeps the last good numbers and marks them as old.
- **Row format:** RevenueCat documents chart rows loosely. Both shapes it describes are read; anything else is refused, not guessed.
- **Definitions:** days and months are UTC. "vs last month" compares with 30 days ago. Churn is the last whole month: who left, out of who was paying when it started. A running month's revenue is compared with the same days of the month before. Polar gives no parts for its MRR, so its change is one row. "Other changes" is what RevenueCat's parts don't explain.
- **Tests:** `tests/fake-revenuecat.ts` and `tests/fake-polar.ts` stand in (`TENTACLE_FAKE_REVENUECAT_URL`, `TENTACLE_FAKE_POLAR_URL`). No test calls either service.

## Open questions
- Do Polar's totals match its dashboard? To compare once a real token is connected.
- Polar keeps each API version about nine months, so `2026-10` must be moved on by mid-2027.
- Costs: where do they come from?
- Other currencies than US dollars?

## Overview design
- [Revenue overview](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Revenue)
