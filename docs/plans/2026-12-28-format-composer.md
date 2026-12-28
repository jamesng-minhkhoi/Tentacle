# Format composer (option A: workbench)

Approved 2026-12-28. Boards (the contract): HTML files in the folder named in the task brief
(`Main.dc.html` composer, `Scope.dc.html` adding a hook, `YouTube.dc.html`, `Library.dc.html` hooks and rules).

## In scope
1. Formats page becomes a workbench: format list (left), composer (middle), live preview (right).
   One column below 1100px wide, in that order. Only the chosen format is open.
2. A switch at the top: **Formats | Hooks & rules**, then the channel switch (icons; the chosen one shows its name).
   URL holds `channel`, `format` and `view`, so reload and back keep them.
3. YouTube is a channel. Order: Threads, Reddit, X, YouTube, LinkedIn.
4. A hook or rule belongs to **any format** or to **chosen formats** of its channel.
5. A format is made of ordered parts that I can add, edit, reorder and remove. I can make a new format and remove one.
6. Writing (Remix) for Threads uses the format's parts and only the hooks and rules that apply to that format.

## Not in scope
Writing for Reddit, X, YouTube or LinkedIn. Uploading or publishing video. "Write a post with this" is shown
only for Threads; other channels say "Tentacle writes for Threads today. Writing for <channel> comes next."
No deploy.

## Data (one new migration, appended; never edit shipped ones)
- `memory_item.scope TEXT`: null = any format; else JSON array of format ids. Only hooks and rules. An empty array is refused.
- `format.parts TEXT`: JSON `[{ id, place, label, hint, example }]`. `place` is "Part 1".."Part n" on post channels;
  YouTube uses "Video", "Title", "Description"; Reddit uses "Title", "Post". Null = defaults derived from the format.
- `format.edited INTEGER NOT NULL DEFAULT 0`: a starter I changed is never overwritten by `ensureStarterFormats`.
- Limits, checked on the server: name 1–60, up to 8 parts, label 1–60, hint ≤160, example ≤500, scope ≤50 ids,
  every id in a scope must be a live format on that item's channel.
- Formats stay shared by all products (as today). Hooks and rules stay per product.

## Behaviour
- Composer autosaves on blur or Enter and shows "Saved". Removing a format or a part, and every scope change, has Undo. No confirm dialogs.
- Adjacent parts can share a post number. Add a part starts a new post. The menu joins the post above or starts a new one.
  Keep post numbers contiguous from 1 after moving, removing or restoring parts. Preview and character counts group by post.
  Remix returns one item per post, following all its labels and hints. Examples use a single newline inside a post and a blank line between posts.
- Reorder parts by dragging the handle; keyboard and menu "Move up / Move down" do the same.
- "+ New format" adds "New format" with one empty part and opens it.
- Each part that takes a first line (first part, or Title) lists the hooks that apply, each with a chip:
  **This format**, **N formats**, or **Any format**. Rules that apply are listed under the parts with the same chips.
  Clicking a chip changes where it is used.
- "+ Hook" / "+ Rule" opens a dialog: the text, then "Use it on": Only <format> / Some formats (checkboxes) /
  Any format on <channel>. This replaces the old "tick channels" choice: an item is added to the channel on screen.
- Hooks & rules view: two tables (What it says | Used by | Why) with inline edit, remove with Undo, and the fixed platform
  rule read-only. Reddit also shows "Where to post" there. The ⋯ menu "Copy hooks and rules from <product>" lives there.
  No separate "Add a hook or rule" primary button; each table has its own "+ Hook" / "+ Rule".
- "Copy from Threads" (empty channel) stays. Copied scopes point at the copied or same-named formats; an item whose
  scope maps to nothing is not copied. Copying between products keeps scope, since formats are shared.
- A format removed later: it no longer counts in "N formats"; an item used by no live format shows "No format".

## Starters
- Thread with a list puts First line and Short list in Part 1. Last part is Part 2 with the hint "What the list leaves out, then the store link".
- YouTube starters all say "Not studied". The hook "What it does, in plain words" and rule "Every post needs a video" apply to any format. "One action per video" applies only to Show one thing.
- X: three formats, each "Not studied". YouTube: "Show one thing", "Before and after", "Answer a question", "Not studied",
  parts Video / Title / Description. Fixed rules: YouTube "Title up to 100 characters", X "280 characters".
- Threads starter hooks and rules get evidence and scope (update existing starter rows only while their evidence is still "Starter"):
  - hooks "Something you got wrong, said plainly" and "A narrow question people can answer in a line": any. "No result yet"
  - hook "A plain line that opens a short list": Thread with a list. "6.5× a normal post, but only 21 posts"
  - hook "A first part that makes people open part 2" (new): Thread with a list. "3× a normal post, on 31 of 41 accounts"
  - hook "A real number, then what happened behind it": any. "2.5× a normal post, on 4 of 5 accounts"
  - rule "Put the store link in part 2" (new): Thread with a list, Honest confession, Screenshot one line. "Keeps part 1 about the story"
  - rule "No quote cards" (new): any. "0.75× a normal post, better on only 2 of 11 accounts"
  - rule "Post between 6 and 9 pm" (new): any. "1.3× a normal post"

## Repo rules that apply
`AGENTS.md`: screens and features use only `@/components/ui` and `shared` (no HTML tags, `className` or `style`);
new shared/ui exports need an entry in `motion-contract.ts` and in `/design-system`; tokens only; 250 lines a file;
complexity ≤15; every server action goes through `act` as today. Read the Next.js docs in `node_modules/next/dist/docs/`
before using a routing API.

## Docs to update with the code
`docs/vision.md`, `docs/prd/README.md` (the top switch on Formats is a second exception to "no tabs"),
`docs/prd/socials/content-generation/{requirements,spec}.md` (R0, R9: scope, composer, YouTube),
`docs/design/deviations.md` for anything built differently from the boards.

## Done when
`bun run check` passes, with tests for: scope filtering in the writing prompt, scope validation, starter update not
touching edited rows, edited starter formats surviving `ensureStarterFormats`, copy-from-Threads scope mapping,
part limits.
