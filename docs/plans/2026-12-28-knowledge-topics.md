# Knowledge by topic, tone in Formats

Approved 2026-12-28. Boards: `KB1` to `KB5` and `KnowTone` on the [composer canvas](https://claude.ai/artifact/8fWCU8EsbuZtuviCtMfwDb). Knowledge holds what is true about a product. Formats holds how to write.

## Knowledge screen (KB1 to KB5)

- Three columns: topic list, one topic, "Still missing". On a narrow screen: topic list, then one topic with Back. The open topic is in the address.
- Header: product kind picker and a search over every line of the product.
- Topic row: icon, name, one-line preview, count. An empty topic is marked and shows a short question.
- Topics by kind (stored per product, default `app`):
  - `app` "App or website, for people": About, What it does, Price and where, Who it's for, Don't claim, What people said.
  - `business` "Business software, for companies": About, Problem it solves, Who buys and uses, What it does, Proof, Price and where, Don't claim, What people said.
  - `game` "Game, for players": About, How you play, Story and world, What's in it, Who it's for, Price and where, Don't claim, What people said.
- "Add a topic" makes a topic of my own for this product (name only). It can be removed with Undo; its lines move to About.
- A topic: heading, one line of help, add field (Enter adds; pasting several lines adds each, with one Undo), then the lines in one list.
- A line on hover or focus (always visible on touch): Write a post, Edit, Move to, Remove with Undo. Editing is in place with Save and Cancel.
- Changing the product kind never loses a line: a line whose topic the new kind lacks shows under About.
- Releases are offered under "New in your releases" in What it does, with Add and Skip. Add makes a line in that topic; Skip hides the suggestion. Nothing is added by itself. Both have Undo.
- What people said: the saved quotes, as today.
- Don't claim: ends with a locked line naming the two built-in rules.
- "Still missing": one question for one empty topic, with Answer (opens that topic and focuses the add field). Under it, how many lines the writer reads, and "See what the writer reads".
- Empty topic: the question, and "Find it in the product folder". It runs only on click, on the owner's subscription through the existing Claude CLI wrapper. The server collects the text itself (README and Markdown under `docs/`, size-capped, inside the product folder only, no symlinks out, no dot files) and gives the CLI no tools. Results are suggestions with Add and Skip.

## Formats: "Writing rules" (KnowTone)

- The view "Hooks & rules" is renamed "Writing rules". Its address does not change.
- Order: Tone, Rules, Hooks.
- Tone: "Sounds like" (lines), "Words to avoid" (chips), "Posts you wrote" (with "Learn my voice" as today). Each line applies to every channel by default and can be limited to the current channel.
- Saved `voice` lines that start with "Never use:" are shown as words to avoid. Keep them readable and editable; splitting them into one record per word is fine.
- Rules list ends with the two locked built-in rules.
- Knowledge no longer shows voice or "how it sounds".

## Writer

- Every writing prompt always holds the two built-in rules: never invent a person, story, quote or number; never claim to be the only, first or best.
- Facts go in grouped by topic name.
- No line is dropped silently: raise the caps (facts at least 6,000 characters), and if something still doesn't fit, the screen says "The writer reads N of M lines".
- "Write a post" on a line opens writing with that line as the subject.

## Data

New migration only; existing rows stay readable. Lines keep their ids. A fact with no topic shows under About. Saved "Never say" lines appear under Don't claim. Do not rewrite or delete the owner's text in a migration.

## Also update

`docs/vision.md`, `docs/prd/**` requirements and spec, `docs/design/deviations.md` for any difference from the boards, `/design-system` and `motion-contract.ts` for new shared or ui parts, tests.

## Not in this round

Sorting existing lines into topics on the live data (done once after deploy, separately). Deploy. Writing for more channels.
