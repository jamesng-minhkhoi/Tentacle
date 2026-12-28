<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Tentacle UI rules

Screens and features are built only from our components. ESLint enforces this via [eslint.layers.mjs](eslint.layers.mjs) and [eslint.config.mjs](eslint.config.mjs); `eslint-disable` does nothing in screens/features.

| Layer | Path | May use |
|---|---|---|
| Primitives | `src/components/ui` | Radix, Phosphor, sonner, Tailwind, tokens |
| Shared | `src/components/shared` | `@/components/ui`, Tailwind, tokens |
| Screens and features | everything else in `src` (`app`, `features`, ...) | `@/components/ui`, `@/components/shared`. No HTML tags, no `className`, no `style` |

- Nothing fits? Add a variant or a component to `ui` or `shared`, add it to `/design-system`, then use it.
- Values come from `src/styles/tokens.css`. New color or radius: add a token first; ESLint forbids raw hex/rgb or arbitrary/palette color classes in components.
- Universal lint rules apply everywhere: type-only imports, `eqeqeq`, no `console.log`, complexity <= 15, and max 250 non-blank/non-comment lines per file.
- `Link` in `src/components/ui/link.tsx` is the single `next/link` wrapper; `TooltipProvider` is mounted once in `RootDocument`.
- Motion tokens, `t-*` transitions, and `prefers-reduced-motion` guards live in `src/styles/motion.css`; motion primitives (`IconSwap`, `SkeletonReveal`, `Notice`, `TextSwap`, `SoftText`, `SubtleNumber`) live in `src/components/ui`, and shared components only compose them. Components use `duration-(--duration-*)` / `ease-(--ease-*)` utilities, never ad-hoc `ms`, `cubic-bezier`, or external motion libraries (`framer-motion`, `motion`, `gsap`).
- Every component exported from `ui` or `shared` must have an entry in `src/components/motion-contract.ts` (`tests/motion.test.ts` enforces it).
- Few actions per screen, optimistic updates with Undo instead of confirm dialogs, and no new page or route when an existing screen can carry the feature: see `docs/design-system/guidelines.md`.
- Object states render through `StatusChip`; states and tones live in `src/lib/ontology.ts`.
- Read `docs/design-system/` before UI work and `docs/prd/` before feature work.
- Before finishing: `bun run check`.

# How we work

- Outside services are read only through `readIfDue` in `src/server/freshness.ts`, never while rendering a screen. Intervals and budgets: [docs/prd/performance.md](docs/prd/performance.md).
- Work on `main` only: commit and push straight to it. No branches, no worktrees, no pull requests.
- The [design canvas](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp) is the contract. A screen that does not match it is not done. Approved exceptions go in `docs/design/deviations.md`.
- Where the canvas and older written rules disagree, the canvas wins.
- Runs only on the owner's Mac, on `127.0.0.1`. Outside requests come only through the Worker in `remote/` and need the owner's session: every request and every server action goes through `isAllowed` in `src/server/access.ts`. Going live: [docs/remote.md](docs/remote.md). Writing goes through the installed Claude Code CLI on the owner's subscription, never a paid API key.
- The `tentacle` command (`src/cli`) and the screens share server code: put checks in `src/server`, not in an action or a command. When a command changes, update `skills/tentacle`. `sendDraft` stays the only way to Buffer.
- Any product or scope decision updates `docs/vision.md`, the affected `docs/prd/**` requirements and spec, and the design canvas in the same pass.
