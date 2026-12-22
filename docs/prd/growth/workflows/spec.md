# Workflows (Autopilots): spec

Status: **NOT_READY: builder design (B2 step list is recommended) and run log are unconfirmed**

[Requirements](requirements.md) · [PRD index](../../README.md) · [Vision](../../../vision.md)

## Interface states (described, not designed)
loading, empty, typical, error with retry. Add stale (with last sync time) wherever data comes from outside.

## Technical spec
_Not written yet. Data model, API and integration details get filled in when this feature is picked up for build._

## Open questions
- Step list vs node canvas (current thinking: step list)
- What happens to schedules missed while the Mac slept?
