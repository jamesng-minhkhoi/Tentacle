# Facebook Group research (content only)

Use a separate language-labeled format for each observed writing pattern. Research is
not a publishing permission. Recheck group-specific constraints before distributing:
a public group or an example post does not prove self-promotion is allowed. Reaction
and comment counts are observations, not installs or conversion. Do not infer missing
media count, engagement, or group rules. Never invent a source.

```sh
tentacle research import <product> --file research.json --json
tentacle research import <product> --file research.json --apply --json
tentacle formats <product> --channel facebook --language vi --json
tentacle formats <product> --channel facebook --language en --json
```

Preview is read-only; apply is atomic and explicit. Identical IDs and records replay
unchanged. IDs are immutable for this import; conflicts (including deleted records)
abort the entire operation. Use a new research ID for a revised observation. Formats
are global; rules are scoped to the chosen product. Copy a verified manifest across
products only when the rule is actually relevant.

Manifest version 1, illustrated with synthetic placeholders only (not actual evidence):

```json
{
  "version": 1,
  "formats": [{
    "id": "fb-research-demo-vi",
    "name": "Demo pattern",
    "type": "screenshot",
    "language": "vi",
    "why": "Observed structure; conversion not established.",
    "visual": "screenshots",
    "parts": [
      {"label":"Hook","hint":"Relate to a concrete need","example":"A fresh original example"},
      {"label":"Proof","hint":"Show actual app flow","example":"3–5 current screenshots"},
      {"label":"CTA","hint":"Store link only where permitted","example":"Disclose your connection to the app"}
    ],
    "sources": [{
      "kind":"post","url":"https://www.facebook.com/groups/fixture/posts/123/",
      "checked":"2026-01-01","note":"Synthetic example; replace with real source."
    }]
  }],
  "rules": [{
    "id": "fb-research-demo-rule-vi",
    "language": "vi",
    "text": "Group-specific rule with source; do not treat as a universal permission.",
    "sources": [{
      "kind":"group-rule","url":"https://www.facebook.com/groups/fixture/about/",
      "checked":"2026-01-01","note":"Synthetic example; replace with verified rule."
    }]
  }]
}
```

Accepted type: thread, apps, question, confession, build-in-public, screenshot, opinion.
Visual: screenshots, video, either. Canonical BCP-47 language, exactly one per entry.
Evidence uses clean direct Facebook group permalinks or group/About/rules URLs, a
valid observation date and descriptive note. Each format must cite at least one post.
The command validates evidence structure, not the existence or truth of the source;
a researcher must actually inspect it. Evidence stays readable as JSON in the format
source and rule evidence fields. CLI JSON exposes both filtered by language. No changes
to connected accounts, Buffer, scheduler, provider calls, or publishing. The Facebook
channel label is for content research, not a new automated distribution integration.
