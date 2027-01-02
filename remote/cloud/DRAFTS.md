# Explicit cloud draft workflow

Use the existing authorized, short-lived cloud handoff. Default local CLI commands stay unchanged. Server still requires an editor grant and `CLOUD_WRITE_ENABLED=1`. No scheduling, send, provider or queue route is used.

```sh
tentacle cloud formats petio --channel threads --language vi --json
tentacle cloud drafts petio --json
tentacle cloud drafts petio --id example-draft --json
tentacle cloud drafts petio --action create --id example-draft --title 'Example' --caption 'Actual draft text' --language vi --format saved-format-id --hook 'Opening' --json
tentacle cloud drafts petio --action create --id example-draft --title 'Example' --caption 'Actual draft text' --language vi --format saved-format-id --hook 'Opening' --request-key example-create-1 --apply --json
```

Updates use `--action update` with title/caption and optional format (exact saved catalog ID/name), language and hook. Omitted metadata is preserved. Delete uses `--action delete --id ...`; both default preview, deliberately require `--apply --request-key <stable unique key>` to save. Keep the same ID and request key when retrying an uncertain response; a changed payload requires a new request key and explicit intent. The server binds idempotency to product, actor, method, path and content. Published/queued/other non-cancelled posts block draft reads/edits/deletes; a removed draft cannot be silently reopened. Nothing is published here.

Existing attachment and thread fields stay intact on text edits. For new multipart drafts with real assets, use version-1 JSON import:
```json
{"version":1,"posts":[{"key":"petio-example-1","language":"vi","format":"saved-format-id","parts":[{"text":"Actual copy","assets":[{"id":"exact-cloud-asset-id","alt":"Real screenshot"}]},{"text":"Follow-up","assets":[]}]}]}
```
```sh
tentacle cloud drafts petio --action import --file posts.json --json
tentacle cloud drafts petio --action import --file posts.json --request-key import-2027-01-02 --apply --json
```
The cloud manifest omits channels or uses an empty array; joined/publishing channels are rejected. Each entry has a deterministic draft ID; one stable request key yields per-entry idempotency keys. Preview validates the whole manifest, exact catalog formats, placeholders and attachment scope, then verifies private media with HEAD. The Worker resolves IDs to actual existing schema basenames and MIME, requires a verified product-scoped D1/R2 mapping, validates R2 metadata, and fences mapping identity before insert. Callers cannot supply filenames, paths, new asset bytes or publish instructions. Existing multipart data is not overwritten. Since network batches may be interrupted, apply reports confirmed IDs on failure; retry the identical manifest and request key. A preview is not publication readiness. No hidden local fallback.

## Reproduce (Node 24 + pinned Bun, generated fixtures only)
The cloud proof package has its own committed npm lockfile and TypeScript project. Root Next.js type checking covers the application and excludes only this separate proof package. Run both gates from repo root: `bun run typecheck` and `(cd remote/cloud/tests && npm ci && npm run typecheck)`. Keep this cloud proof gate required when changing cloud functionality. Then, from repo root:
```sh
bun build remote/cloud/tests/drafts-proof.ts --target=node --format=esm --external miniflare --external 'next/*' --external server-only --external sharp --conditions react-server --outfile remote/cloud/tests/.drafts-proof.generated.mjs
# Node ESM requires the Next package's extension-bearing subpath.
python3 -c 'from pathlib import Path; p=Path("remote/cloud/tests/.drafts-proof.generated.mjs"); p.write_text(p.read_text().replace("next/cache"+chr(34),"next/cache.js"+chr(34)).replace("next/headers"+chr(34),"next/headers.js"+chr(34)))'
node --conditions=react-server remote/cloud/tests/.drafts-proof.generated.mjs
rm remote/cloud/tests/.drafts-proof.generated.mjs
```
