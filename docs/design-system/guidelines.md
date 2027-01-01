# Design guidelines

Rules have IDs so reviews can cite them. Values live in [tokens.css](../../src/styles/tokens.css).

## The feel
White page, near-black text, soft gray panels with large radii, pill controls, and one orange-red thing per screen that you're meant to press. Calm and roomy. Character comes from type and shape, not from decoration.

## Color
- **C1** The canvas is white. Group content with `bg-surface` panels before reaching for borders or shadows.
- **C2** `accent` is for the one primary action and nothing else on the screen. Not for icons, charts or emphasis.
- **C3** Status colors come from the tone table in the [ontology](ontology.md#states), always as a `-bg` / `-fg` pair.
- **C4** Status is never color alone: glyph or dot + word.
- **C5** Text under 24px uses `text-primary`, `text-secondary` or `text-accent`. `text-display-muted` is for large headlines only (3.19:1 on white).
- **C6** White on `accent` measures 3.34:1, under WCAG AA for small text. Accepted to keep the look, on primary buttons only. Never set other small text on orange.

## Type
- **T1** One sans family, plus Instrument Serif italic for the muted clause of a hero headline only. Hierarchy comes from size and tone, not boldness.
- **T2** Weight 400 for everything, including headlines. 500 only for labels, buttons and chips.
- **T3** Tracking tightens as size grows. Always pair a `--text-*` role with its `--tracking-*`.
- **T4** Signature: the two-tone headline. First clause in `text-primary`, second in `text-display-muted`. Page heroes and empty states only.
- **T5** App screens use `body` (15) and `small` (13) for most text, `heading` (26) for the page title. `display` is for onboarding and marketing.
- **T6** Numbers that update or align in columns (revenue, counts) use `font-variant-numeric: tabular-nums`.

## Shape and depth
- **S1** Anything you press or type into is a pill: buttons, inputs, chips, tabs.
- **S2** Panels use `radius-lg` (20). Large feature panels may use `radius-xl` (48). Small inner elements use `radius-sm` or `radius-md`.
- **S3** Product avatars are squircles at `product-icon-radius` (22%), like app icons. They show the product's picture in its own colors, a symbol in the neutral text tint, or the first letter.
- **S4** Three depths only: flat on `bg-surface`, `shadow-hairline` for controls, `shadow-float` for menus, popovers and toasts.
- **S5** `shadow-accent` (1px ring, soft drop, inner highlight) belongs to the primary button alone.

## Spacing
- **L1** 4px grid, from the `--space-*` scale.
- **L2** Gaps inside a group are at most half the gap between groups.
- **L3** Panel padding is 24. Page sections are 48 to 64 apart.
- **L4** The canvas sets control heights: 44px for the main buttons, 36px for product rows and pills, 32px for rows in the sidebar tree. No target is smaller than 24px (WCAG 2.2 AA). Decided 2026-12-23; replaces the old 44px minimum.
- **L5** On an overview, big cards sit in two equal columns (`DashboardRow split="cards"`). An odd one at the end takes both, and they stack when the window is narrow. Only the small numbers on top go four across. Decided 2026-12-23.

## Components
- **K1 Primary button**: pill, 44 high (52 for a hero action), accent fill, white label, `shadow-accent`. One per screen. Trailing arrow only when it moves you to another screen.
- **K1a Primary button, not ready**: solid `bg-muted` with `text-neutral`, no shadow. Never a faded orange. The line next to it says what is missing. Decided 2026-12-23.
- **K2 Secondary button**: pill, white, `shadow-hairline`, ink label.
- **K3 Quiet action**: text only in `text-secondary`, e.g. "see more details →".
- **K4 Input**: pill, white, `shadow-hairline`, leading icon optional. The primary button may sit inside the input's right end.
- **K5 Panel**: `bg-surface`, `radius-lg`, no border, no shadow. Split a panel internally with a 1px `border-default` line, don't nest panels.
- **K6 Status chip**: pill, 24 high, tone pair, glyph + word.
- **K7 List row**: product squircle or glyph, title in `body`, meta in `small` / `text-secondary`, status chip on the right. Separate rows with space or a hairline.
- **K8 Toast**: white, `radius-md`, `shadow-float`, avatar + one or two lines, top center.

## Icons
- **I1** Radix Icons first, Phosphor where Radix has no equivalent (the same two sets as reception.sh, both MIT).
- **I2** Icons come from `<Icon name>` in `@/components/ui`. Add new ones to its map.
- **I3** Every page in the sidebar and every settings group and row starts with an icon, in the neutral text tint and one column, so names line up. No colored icons and no circles behind them.

## Motion
- **M1** Animate state changes, overlays (open and close), and direct feedback (toggles, checks, errors, loading). Never animate static text, headings, panels, lists, layout primitives, nav, or initial data/error mount.
- **M2** Tokens and `t-*` transitions live in [motion.css](../../src/styles/motion.css) (from transitions.dev). Components reference `--duration-*`, `--ease-*`, `--distance-*`, `--scale-*`, and `--blur-*` instead of raw timings.
- **M3** Exits are faster than or equal to entrances (`--duration-quick` vs `--duration-fast` / `--duration-medium`).
- **M4** Nothing loops on an app screen except a real in-progress state (`Skeleton` pulse, `Spinner`).
- **M5** Every animation and transition ships a `prefers-reduced-motion: reduce` guard that removes movement while keeping instant state/opacity updates.

### Motion tokens
| Group | Tokens |
|---|---|
| Durations | `--duration-stagger` (`40ms`), `--duration-micro` (`80ms`), `--duration-quick` (`150ms`), `--duration-fast` (`250ms`), `--duration-medium` (`350ms`), `--duration-slow` (`400ms`), `--duration-very-slow` (`500ms`) |
| Easings | `--ease-smooth-out` (`cubic-bezier(0.22, 1, 0.36, 1)`), `--ease-in-out`, `--ease-out`, `--ease-linear`, `--ease-bounce` (`cubic-bezier(0.34, 1.36, 0.64, 1)`), `--ease-bounce-strong` (`cubic-bezier(0.34, 3.85, 0.64, 1)`) |
| Distances | `--distance-micro` (`4px`), `--distance-small` (`6px`), `--distance-base` (`8px`), `--distance-medium` (`12px`), `--distance-large` (`30px`) |
| Scales | `--scale-large` (`0.96`), `--scale-medium` (`0.97`), `--scale-small` (`0.98`), `--scale-tiny` (`0.99`) |
| Blur | `--blur-small` (`2px`), `--blur-medium` (`3px`), `--blur-large` (`8px`) |

### Component transitions
| Component | Transition (`transitions.dev`) | Behavior |
|---|---|---|
| `Menu`, `Select` | `menu-dropdown` | Origin-aware open and close via Radix transform-origin |
| `Dialog` | `modal` | Center-preserving scale + scrim fade on open and close |
| `Tooltip` | `tooltip` | Delayed/instant open and fast close |
| `Tabs` | `tabs-sliding` | Single sliding pill, directional panel reveal after first paint |
| `Toaster` | `toast` | Top-center enter from above and faster exit |
| `Checkbox` | `checkbox-check` | Box fill then stroke-draw (checked + indeterminate), `icon-swap` on loading |
| `Switch` | `toggle` | Overshoot thumb travel after first change, `icon-swap` on loading |
| `Field` | `error-state-shake`, `text-states-swap` | Shake once when `error` appears/changes; smooth hint/error message swap |
| `Button`, `IconButton`, `Input`, `Textarea`, `Select`, `Menu` (`loading`) | `icon-swap` | Cross-fade between idle icon/slot and `Spinner`; loading blocks repeat activation and exposes `aria-busy` |
| `Skeleton`, `SkeletonReveal` | `skeleton-reveal` | Pulse loop and cross-fade/blur transition from dimension-matched skeleton to content |
| `Notice`, `StaleNotice`, `ConfirmDialog` | `panel-reveal` | Smooth grid-row expand/collapse with fade and micro-blur for appearing/disappearing notices |
| `EmptyState` | `texts-reveal` | Staggered heading, description, action on mount |
| `Stat` | `number-subtle-change` | Digit cross-fade via `SubtleNumber` on `value` change only |
| `StatusChip` | `text-swap-soft` | Soft cross-blur and width ease via `SoftText` on `state` change only |
| `LanguagePicker`, `LanguageChip`, `HoursChip` | `menu-dropdown` | Origin-aware searchable language, scope, and posting-hours popovers |

### Enforcement
- [eslint.layers.mjs](../../eslint.layers.mjs) defines the reusable layered-architecture and universal React/TS rules (design tokens only — no hex/rgb or arbitrary/palette color classes, type-only imports, `eqeqeq`, no `console.log`, complexity <= 15, max-lines <= 250), plus blocking `framer-motion`, `motion`, `gsap`, `transition-all`, and ad-hoc `duration-*` / `delay-*` / `ease-[cubic-bezier...]` in `ui` and `shared`. [eslint.config.mjs](../../eslint.config.mjs) supplies Tentacle's paths, aliases, and vendor lists.
- `TooltipProvider` is mounted once in `RootDocument`; `Link` in `src/components/ui/link.tsx` is the single `next/link` wrapper.
- [motion-contract.ts](../../src/components/motion-contract.ts) maps every `ui` and `shared` barrel export to a transition slug or `"none"` with a reason; `tests/motion.test.ts` checks coverage and forbids raw `cubic-bezier(` or `NNNms` in CSS outside `src/styles/motion.css`.

## Copy
- **W1** Short and conversational. Sentence case; lowercase is allowed for hero headlines only.
- **W2** Object, state and verb names come from the [ontology](ontology.md).
- **W3** Errors say what happened and what to do next.
- **W4** Emoji may appear once in a hero or empty state. Never in navigation, buttons or status.

## States every screen owes
Loading, empty, typical, error with retry. Add stale (with last sync time) when the data comes from outside.

## Not this
- Bold headlines, gradients, colored sidebars, dark cards
- Borders around every card
- More than one orange element competing on a screen
- Color-only status dots
- New hex values or radii in components: add a token first

## Few actions per screen
Decided 2026-12-17. Too many buttons on one screen is cognitive load; the default answer to "where does this action go?" is "not on this screen yet".

1. **The card is the button.** If an item can be opened or picked, clicking it does that. No "Open", "Edit" or "Pick this" button on or under it, and no action repeated on every card in a list.
2. **One primary action per screen**, or none. Picking screens have none until there is something to confirm.
3. **Actions live where the object is open.** Retry is in the failed post's detail, "Add to queue" is in the draft, not on its card.
4. **Settings are rows that open.** Show the current value (Background: Photo) and reveal the options on click, instead of laying every option out. One row is open at a time.
5. **Save automatically.** No "Save draft" button.
6. **Rare actions go in a `⋯` menu.** Filters appear only once there is enough content to need them.
7. **Close is an `×`.** Going back in a stepped flow is clicking a completed step.
8. **A page the sidebar doesn't list has a breadcrumb** above its title (Petio › Settings). It is the way back, so there is no Back button next to it, and the sidebar keeps the row it belongs to marked.

## A new page is the last resort
Decided 2026-12-17. Before adding a page, route or sidebar item, find the screen or object that can already carry the feature.

1. **A new kind of thing we already list** goes in that list, or in a section at its top. A first sale is an asset under "Just happened", not a Moments page.
2. **An insight** is an indicator, banner or card on a screen I already open, with one action. "This post got 4× your usual · Write another like this", not a "Do more of this" screen.
3. **A new way to start something** enters the flow that exists. Clicking an asset opens the same post composer.
4. **One more part of something I already edit** is a field or section in that editor.

A new page needs a reason none of these works, usually its own collection of things I come back to and manage.

## Optimistic, with undo
Decided 2026-12-17. Do it immediately and let me take it back. We prevent mistakes with Undo, not with "Are you sure?".

1. **Update the UI first.** The result of an action shows at once, without waiting for the server or a spinner.
2. **Every action that changes something offers Undo**, in a toast that says what happened ("Added to queue · Goes out today at 9:00 · Undo"). `⌘Z` does the same.
3. **Undo restores exactly what was there**: same position, same time slot, same content.
4. **Deleting is soft** until the undo window has passed, so deleting needs no confirm dialog.
5. **If the save fails, roll back and say so**, with Retry. Never leave the UI showing something that didn't happen, and never lose what I typed.
6. **What can't be taken back gets a delay first.** "Post now" waits 10 seconds with Undo before it is sent, because a published post may already have been seen.
7. **`ConfirmDialog` is the exception**, only for actions where neither undo nor a delay is possible. If you reach for it, first try to make the action reversible.
