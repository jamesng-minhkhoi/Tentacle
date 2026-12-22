# Plan: foundation hardening

Requested 2026-12-17. Scope: the existing component layer, its motion, and lint. No product screens or features.

## 1. SOLID / DRY refactor
- [x] One reduced-motion helper and one duration-token reader. Today Field, Stat and StatusChip each re-implement them.
- [x] Stat and StatusChip each hand-roll timers and imperative DOM swapping. Move that into motion primitives or hooks in `components/ui`; shared components only compose.
- [x] Input, Textarea and Select share one field-surface style definition.
- [x] Select and Menu share one popover-surface and one option-row style definition.
- [x] Button and IconButton share one base variant definition. Button's spinner reuses `Spinner`'s implementation.
- [x] Switch and Checkbox share their labelled-control layout.
- [x] One place wraps `next/link`. Button and AppShell go through it.
- [x] One `TooltipProvider` mounted in `RootDocument`, not one per Tooltip.
- [x] Fix any other real duplication or mixed responsibility found. No speculative abstractions.

## 2. Missing states
| Component | Add |
|---|---|
| IconButton | loading |
| Input, Textarea | loading, visible read-only |
| Select | loading, no options |
| Switch | loading (pending save) |
| Checkbox | loading, indeterminate, invalid inside Field |
| Menu | no items, item loading |
| Tabs | disabled tab |
| ProductAvatar | skeleton |
| StatusChip | skeleton |
| ListRow / List | skeleton row, empty |
| Stat | skeleton, unavailable |
| PageHeader, Section | skeleton |
| AppShell | products loading, no products |
| ConfirmDialog | async confirm: pending, stays open with a message on failure |
| ErrorState | retrying |

Loading controls must block repeat activation and expose `aria-busy`. Skeletons keep the loaded component's dimensions so nothing shifts.

## 3. Motion on state changes
- [x] Skeleton to content cross-fade, as one reusable primitive
- [x] Spinner in/out uses the icon swap everywhere there is a loading state
- [x] Field hint to error message swap
- [x] Tab panel content change
- [x] Appearing/disappearing notices (StaleNotice, ConfirmDialog failure message)
- [x] Only existing motion tokens and transitions.dev patterns. Every new animation has a reduced-motion path. `motion-contract.ts` stays complete.

## 4. Lint rules
- [x] Move the layered-architecture rules into a reusable config factory in its own file. Paths, layer names, aliases and vendor lists are arguments; `eslint.config.mjs` holds only this project's values.
- [x] Add rules that hold in any React/TypeScript project: design tokens only (no hex/rgb or arbitrary color classes in components), type-only imports, `eqeqeq`, no `console.log`, complexity and file-size ceilings.
- [x] Every new rule has a passing and a failing test, and at least one test runs the factory with a different project layout to prove it isn't tied to Tentacle.
- [x] No new dependencies.

## 5. Show it
- [x] `/design-system` gallery gets a States tab with every state above, live.
- [x] `AGENTS.md` and `docs/design-system/guidelines.md` updated for anything that changed.

## Done when
`bun run check` passes, no existing test or lint rule was weakened, and the States tab has been checked in a real browser.
