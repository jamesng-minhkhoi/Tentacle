# Formats by channel, and Knowledge

Grouping approved 2026-12-27. Design: [Tentacle: easier first post, page Grouping](https://claude.ai/artifact/WjGpqT594yKjZT6gsdAkLN#page-grouping). Requirements: R0, R3, R4, R6, R7 and R9 in [content generation](../prd/socials/content-generation/requirements.md).

What is true about a product is separate from how to write for a channel. Knowledge replaces Taste in the menu. Formats holds the formats, hooks and rules of one channel at a time.

## Data
One appended migration in `src/server/db/schema.ts`. Never edit an older entry.

1. `memory_item` gets `channel TEXT` (null means every channel). `format` gets `channel TEXT NOT NULL DEFAULT 'threads'`.
2. `MemoryPart` becomes `context | never | voice | voice-example | hook | rule | place`. `taste`, `pick` and `pass` are gone. `MemoryItem` gets `channel: ChannelName | null`, `Format` gets `channel: ChannelName`.
3. `ChannelName = "threads" | "reddit" | "linkedin" | "x"`, in a new `src/lib/channels.ts` with labels and `isChannelName`.
4. Existing rows, removed ones included, in this order:
   - `taste` starting with `Never use:` or `Sounds like` becomes `voice`
   - other `taste` starting with `Never ` becomes `never`
   - all other `taste` becomes `rule` on `threads`
   - `pick` becomes `hook` on `threads`. `pass` rows stay in the table and are not read: no product has one
   - `context` starting with `Not released` or containing `. Never say ` becomes `never`
5. `Learned.part` becomes `context | rule`. `toRemix` in `db/create.ts` reads an old `taste` lesson as `rule`. `saveLessons` saves a rule on the format's channel, and a context with channel null.

`hook`, `rule` and `place` always have a channel. The other parts never do. Server actions enforce this.

## Starters
`src/lib/starter-writing.ts` holds the starters below. They are added per product with fixed ids (`starter:<product id>:<channel>:<slug>`) by an insert that ignores an existing id, so an edited or removed starter stays that way. They are added when Formats loads and before a prompt is built. Evidence line: `Starter` unless given.

- **Threads hooks:** "Something you got wrong, said plainly", "A real number, then what happened behind it", "A narrow question people can answer in a line", "A plain line that opens a short list"
- **Threads rules:** none added. The card ends with one fixed line that can't be edited: "500 characters and 5 links at most", caption "Threads limit"
- **Reddit hooks:** "A real question about the problem <product> solves" (Likely helps, 94 posts), "One plain, odd or useful thing, said in a sentence" (From titles that won, not tested), "A real number, and the one thing that got you there" (Not tested)
- **Reddit rules:** "Read the subreddit’s rules the same day" (Many remove promo posts), "Say you make the app", "No “feedback wanted” or “thoughts?” in the title" (Did slightly worse for apps)
- **Reddit places:** r/iosapps, r/ProductivityApps, r/buildinpublic. Their numbers are a constant in the same file, looked up by name: good score 20 / 6 / 4, posts removed 50% / 18% / 11%. From `reddit-research`, December 2026

Reddit starter formats go in `starter-formats.ts`, evidence in `format-evidence.ts`:

| Name | Type | Example | Reason |
|---|---|---|---|
| Real question | question | [a question people can answer from experience] | Likely helps |
| Show it in a video | screenshot | [a short clip of one thing the app does] | Likely helps |
| Show a result | build-in-public | [a real number, and what got you there] | Weak evidence |

Their card label is "Yours to fill in", not "Example".

## Step 1: the pages (built 2026-12-27)
**Menu** (`features/shell`): Formats, Drafts, Knowledge (book icon), Assets, Queue. `/socials/taste` and `/socials/taste/voice` redirect to `/socials/knowledge` in `next.config.ts`, and so do their old `/growth/...` addresses. Delete the Taste and Voice pages and views.

**Formats** (`/socials/formats?channel=reddit`, Threads when missing or unknown):
- Title, `<product> · Socials`, primary button "+  Add posts you love", which saves to the channel on screen.
- A row of four channel pills with their icons. They replace All, Text, Slideshows, Video, Memes and Saved, and the "Not in this version" screens. The channel is in the URL, so reload and back keep it.
- That channel's format cards, in the existing grid. Saved posts are in the same grid.
- Below: a Hooks card ("First lines that fit Threads", on Reddit "Titles that fit Reddit") and a Rules card ("How <product> posts on Threads"), side by side. Each has "+ Add" at the top right. Entries are the existing `MemoryEntry`: click to fix, hover to remove, Undo.
- Reddit has a third card, "Where to post" ("Only Reddit needs this"): a table of Subreddit, A good score, Posts removed. "+ Add" takes a name like r/cats, which shows "Not studied" in place of numbers. A removal rate of 50% or more is in the danger color. Rows can be removed, with Undo.
- "+ Add" opens "Add a hook" or "Add a rule": one text box and "Use it on", four checkboxes, with the channel on screen ticked. One item is saved per ticked channel. One Undo removes them all.
- A channel with no formats, where this product has no hooks or rules: one empty state, "Nothing for LinkedIn yet", "Copy the formats, hooks and rules from Threads, then change what doesn’t fit.", button "Copy from Threads". Copying skips what is already there and has one Undo. If formats are there but this product has no hooks or rules, the cards show and the same button sits under them. Copied items say "From Threads, not tested on LinkedIn".
- A `⋯` menu next to the primary button: "Copy hooks and rules from <other product>", for the channel on screen. It replaces "Copy taste from".

**Knowledge** (`/socials/knowledge`), two columns of `MemoryCard`:
- "What’s true", "Facts posts can use": `context`, with "+ Add" at the top right
- "Never say", "On any channel": `never`, with "+ Add"
- "How <product> sounds", "On every channel": `voice`. "+ Add" is a small menu: "How it sounds" and "A post you wrote". Posts you wrote (`voice-example`) are listed under the habits when there are any. "Learn my voice" shows from 5 posts on, as on the old Voice page
- "What’s new", "Releases people would notice": the `moment` assets that are new features or releases. Fixes are left out and counted in one line, "7 small fixes left out". The folder scan that Assets runs moves here. Clicking one starts a post from it, the way Assets does today
- "What people said", "Reviews and messages you saved": the `quote` assets, with "+ Add" opening the paste dialog that Assets has today

**Assets** keeps pictures and recordings. "Just happened", moments and quotes leave the page and its Add menu. Nothing is deleted from the table.

**Writing:** `formatMemory(items, channel)` always gives facts, never say, voice and posts the owner wrote. It adds the hooks and rules of that channel only, and none when the channel is null. `place` is never sent. The total stays under 6,000 characters. Growth › Search calls it with null. Remix passes the format's channel. Prompt, reply schema and checks use `rule` where they said `taste`. Lessons on screen are "Saved to <product>’s rules for Threads when you finish."

**Until step 2**, format cards outside Threads don't open anything, and one quiet line under that channel's cards says "Tentacle writes for Threads today. Writing for Reddit comes next."

## Step 2: writing for the other channels
Remix writes for the format's channel. Reddit gives a title and a body, with no Buffer step: the result has "Copy title" and "Copy post", and the page says "Tentacle can’t post to Reddit. It writes the post, and you copy it over." LinkedIn and X use their own limits and go through the composer as today. Planned in detail after step 1 is in use.

## Checks
- Migration test: a database at the previous version with one row of each kind above ends up as described.
- `formatMemory`: Threads rules never reach a Reddit prompt, null gives no hooks or rules, `place` is never sent, the size limit holds.
- Starters: added once; a removed or edited one is not brought back.
- Actions: a rule without a channel, or a fact with one, is refused.
- `bun run check` passes. Old addresses open Knowledge.
- Tests and manual runs use `TENTACLE_DATA_DIR` set to a throwaway folder, never the real one.
