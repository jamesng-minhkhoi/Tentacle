# Places: spec

Status: built 2026-12-28.

## Screen
`/places`, directly under Home in the sidebar. The address holds the view, search, filters, open place and page (`view`, `q`, `kind`, `region`, `cost`, `open`, `for`, `n`).

| State | Shows |
|---|---|
| Table | 60 places a page, "Show more" for the next |
| Place open | Narrow list beside the facts, the chosen product's post, and the other products |
| My lists empty | "Nothing on your lists yet" |
| No match | "No place matches" |
| Skip | Name and reason |
| Writing | The write button is busy until the draft arrives; a rewrite offers Undo |

## Data
- `place`, `place_skip`, `place_use` (one row per place and product: state, post date, link, result, text), `product.fits`.
- Order: my own additions, then priority, how well it was checked, how hard it is to get in, name.
- `bun run import-places <folder>` reads `places.json` and `avoid.json`. It never overwrites a row that exists.

## Writing
The installed Claude Code gets the product, its Knowledge and the place's rules. Same rules as other writing: subscription only, no invented facts.
