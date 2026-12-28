# The `tentacle` command

Approved 2026-12-29. Claude can do the everyday work in Tentacle, and I say yes once per list of posts.

## Decisions
- Approval happens in the Claude chat. No new screen, so the design canvas has no new board.
- A list holds the exact words, pictures, channels and time of each post. It goes out once, within 7 days, and only if none of that changed. A newer list with any of the same drafts replaces it.
- This stops mistakes. It is not a lock against another program on this Mac: that would need a yes inside the app.
- Not in the command: keys, passwords, deploys, removing a product, "post now".
- Later: preparing the week's list by itself, and turning off the question for Threads.

## How it works
- `src/cli` holds the command. It calls the same server code as the screens (`src/server/drafts.ts`, `knowledge.ts`, `place-use.ts`, `posts.ts`), never the database by itself. The one exception is finding a row by the start of its ID (`src/cli/find.ts`), which only reads.
- `src/server/batches.ts` makes, checks, sends and undoes a list. `sendDraft` in `posts.ts` is still the only way to Buffer, and it checks the words again just before sending.
- `src/server/lock.ts` keeps the app and the command from changing the same thing together. The lock is in the database, renews while work runs, and frees itself a minute after a crash.
- `bun run deploy` installs it at `~/.local/bin/tentacle`. It runs the deployed copy, so unfinished code never touches real data. To try the working copy, set `TENTACLE_DATA_DIR` to a test folder.
- In Claude Code's settings, an "ask" rule for `tentacle batch send` makes Claude Code ask me every time, in auto mode too:
  `"ask": ["Bash(tentacle batch send*)", "Bash(*tentacle*batch send*)"]`
- `skills/tentacle` teaches Claude when to use each command. `~/.claude/skills/tentacle` links to it.

## Buffer's unreadable answer
Buffer once answered with something that wasn't JSON, and Tentacle showed it as offline until the next check. Now a read is asked once more, a change never is, and the log keeps the status and type of the answer.
