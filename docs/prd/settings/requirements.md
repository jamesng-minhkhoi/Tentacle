# Settings: requirements

Phase: **Now** (Connections only; the rest is Later)

## Problem
Agents, keys and the background assistant need one place to be configured, out of the way of daily work. (`attributed`: founder, Dec 2026)

## Requirements

### R1
When something can't run, I want to see what is connected, so I can fix it.

- [ ] Shows whether the assistant (daemon) is on and lets me start or stop it
- [ ] Lists each CLI agent as found, signed out or missing
- [ ] Secrets are stored in macOS Keychain and never written to the repo or logs
- [ ] Saver / Balanced / Best each map to an agent + model, editable under Advanced

### R2: Connect Buffer (Now)
When I set up Tentacle, I want to connect Buffer and assign its channels to my products, so each product posts from the right accounts.

- [ ] I can add or replace a Buffer API key; it is stored in macOS Keychain and never shown again
- [ ] Refresh lists the channels connected in Buffer, with Threads channels first
- [ ] Each channel can be assigned to one product or left unassigned
- [ ] An invalid or revoked key shows as disconnected with a way to replace it

### R3: Connect Search sources (Now)
When I want Search numbers for a product, I want to sign in to Google and add its App Store and Cloudflare keys here, so each product reads its own accounts.

- [x] One card per source and product. The boxes stay closed until I press Set up
- [x] A key is tried before it is kept. If it fails, the card says why and nothing changes
- [x] Keys are stored in macOS Keychain and never shown again
- [x] Google uses "Sign in with Google" and only asks to view. The client ID and secret are typed once; after that it is one button
- [x] A sign-in that is refused, cancelled or can't read the website says why, and an earlier working sign-in stays

## Non-goals
- User accounts and roles

## Success metrics
Targets are proposed (`unverified`) until confirmed.

| Metric | Target | Instrument | Owner |
|---|---|---|---|
| Runs failing from missing setup | 0 after week 2 | run log | Founder |

## v1 (2026-12-23)
- Connections has a Buffer card, channel assignment and a Writing card that explains Claude Code. There is no live check of Claude Code yet
- Disconnecting asks first, because the key cannot be brought back with Undo
