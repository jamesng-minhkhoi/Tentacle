# Remote access

Decided 2026-12-27. Tentacle runs on the owner's Mac. Cloudflare only passes requests through.

```
browser ── https ──> Worker (workers.dev) ── Workers VPC, private tunnel ──> cloudflared on the Mac ──> 127.0.0.1:4310
```

- The tunnel has no public hostname, so the Worker is the only way in.
- The Worker doesn't check who you are. The app does, for every request and every server action (`src/server/access.ts`).
- A request that came through Cloudflare never counts as local, whatever its `Host` says.
- Free: Workers Free plan (100,000 requests a day) and Workers VPC, which is free while in beta. No domain and no Zero Trust plan.

## Everyday use

```sh
bun run deploy      # puts the latest commit live on this Mac
tentacle help       # what Claude, or you, can do from Terminal. deploy installs it
bun run password    # sets a new password and signs out every device
```

`deploy` builds a separate copy in `~/Library/Application Support/Tentacle-app`, so `bun run dev` and `bun run check` never disturb the live app. If the new copy doesn't answer, the previous one comes back. Logs are in `~/Library/Logs/Tentacle`.

If the current immutable release has identical package.json and bun.lock, deploy may seed its new isolated node_modules using a macOS copy-on-write clone, after checking installed direct package versions and refusing links outside that tree. The normal frozen dependency install and build still run; a mismatch or copy error falls back to the standard install. Neither release shares a writable dependency tree.

## First setup

1. Create a tunnel and save its token in `~/Library/Application Support/Tentacle-app/tunnel-token`, readable only by you.
2. Create a Workers VPC service of type HTTP on that tunnel, for IPv4 `127.0.0.1`, port 4310.
3. Put the service's ID in `remote/wrangler.jsonc` and run `bunx wrangler deploy -c remote/wrangler.jsonc`.
4. Run `bun run password --host <the workers.dev host>`, then `bun run deploy`.

## Limits

- It is offline when the Mac is off, asleep or without internet. After a restart, FileVault needs the Mac's password before anything runs.
- Google sign-in for Search has to be done on the Mac.
- To close remote access at once, delete the Worker in Cloudflare, or delete `access.json` in the data folder.
