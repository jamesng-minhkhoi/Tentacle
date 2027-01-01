# Tentacle

One place to run every product I own. See [docs/vision.md](docs/vision.md).

```sh
bun install
bun run dev     # http://localhost:3000, components at /design-system
bun run check   # typecheck + lint + tests + build
tentacle help   # after `bun run deploy`: use Tentacle from Terminal or Claude
```

- [PRD](docs/prd/README.md)
- [Design system](docs/design-system/README.md)
- [UI rules for code](AGENTS.md)

## Draft from the CLI

Use `tentacle channels <product>` and `tentacle assets <product>` to find local accounts and media. Preview with `tentacle assets import <product> <folder> --dry-run` or `tentacle drafts import <product> --file posts.json --dry-run`. Omit `--dry-run` to save. Imports run locally and never publish. See the [agent guide and JSON example](skills/tentacle/SKILL.md) for attachment IDs, retries and approval.
