# Development: spec

Status: **READY_WITH_CONDITIONS**: the overview is built and reads real repos. Starting agent tasks and last deploy are not designed

[Requirements](requirements.md) · [PRD index](../README.md) · [Vision](../../vision.md)

## Interface states (described, not designed)
loading, empty, typical, error with retry. Add stale (with last sync time) wherever data comes from outside.

## Technical spec
- Reads GitHub through the `gh` command line app, with the login it already has. Tentacle never sees a token, and every query only reads.
- The repo comes from the product's repo address. Only github.com repos work.
- One read covers 92 days of merged PRs and issues, and 14 days of checks. The result is one JSON row in `setting` (`development:<product id>`).
- Opening the page shows the saved numbers right away and reads GitHub behind them when they are over an hour old ([performance rules](../performance.md)). If that fails, the saved numbers stay and say when they are from.
- Work is sorted by the `feat:` / `fix:` / `chore:` at the start of PR titles. Titles without one show as "Not labelled", never guessed.
- Repos without GitHub releases count version bumps ("bump version to 2.5.10") instead, labelled "New versions".
- A failed check with no steps never started. It is not a failure of the code, so it is left out of the pass rate.

## Open questions
- Which deploy providers first?

## Overview design
- [Development overview](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Development)
