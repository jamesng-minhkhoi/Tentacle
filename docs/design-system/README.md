# Tentacle design system

Adapted from [reception.sh](https://reception.sh/): white, quiet, big soft shapes, one orange-red accent.

| File | Answers |
|---|---|
| [ontology.md](ontology.md) | What things exist in Tentacle, how they relate, what states they can be in, what we call them |
| [guidelines.md](guidelines.md) | How those things look and behave |
| [tokens.css](../../src/styles/tokens.css) | The values, in three layers: primitive, semantic, component |

Read order for any new screen: ontology (what am I showing?) → guidelines (how?) → tokens (with what values?).

## Provenance
- **Measured** from reception.sh computed styles on 2026-12-16: ink, grays, accent, type scale, tracking, radii, shadows, motion timings.
- **Adapted** for Tentacle: the type scale is rounded into named roles, `gray-500` and the `-700` colors are added for text contrast, status pairs and component tokens are ours.
- **Not taken**: their logo, name, illustrations, copy or font files. Suisse Int'l is a commercial typeface; Inter Tight (OFL) is the working fallback until we license it.
- **Implementation**: `src/components/ui` and `src/components/shared`, rendered at `/design-system`.
