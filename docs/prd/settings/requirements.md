# Settings: requirements

Phase: **Now** (accounts and keys, and modules per product; the rest is Later)

Two screens (decided 2026-12-23): **a product's Settings** holds everything that belongs to that product. **The shared Settings** holds only what every product uses. A setting for one product never sits on the shared screen.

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
- [ ] The key is on the shared Settings, with a read-only list of accounts and the product each belongs to
- [ ] Refresh lists the channels connected in Buffer, with Threads channels first
- [ ] A product's Settings lists its own accounts and the free ones, to tick or untick. One account belongs to one product
- [ ] An invalid or revoked key shows as disconnected with a way to replace it

### R3: Connect Search sources (Now)
When I want Search numbers for a product, I want to sign in to Google and add its App Store and Cloudflare keys in that product's Settings, so each product reads its own accounts.

- [x] One row per source, under the module that uses it. A row shows its current state and opens to change it
- [x] A key is tried before it is kept. If it fails, the card says why and nothing changes
- [x] Keys are stored in macOS Keychain and never shown again
- [x] Google uses "Sign in with Google" and only asks to view. The client ID and secret are typed once on the shared Settings, for every product; after that it is one button per product
- [x] A sign-in that is refused, cancelled or can't read the website says why, and an earlier working sign-in stays

### R4: Modules per product (Now)
When a product isn't a website or an app, I want to switch off what it doesn't use, so its sidebar and settings only hold what matters.

- [x] Socials, Website, Mobile app, Development and Revenue each have a switch in the product's Settings
- [x] Off hides the module's pages, charts and settings, and stops reading its sources. Keys and data are kept, and Undo is offered
- [x] A module that is off keeps one line with its switch, always in the same place
- [x] An old link to a module that is off says so and links to the switch
- [x] Search shows for Website or Mobile app, with only the parts for the module that is on

### R5: Product details (Now)
- [x] Name, folder, website address and GitHub repo can be changed in the product's Settings. Each saves on its own, with Undo
- [x] Remove is at the bottom of the product's Settings, with Undo

### R6: An icon for each product (Now)
When I look at the sidebar, I want each product to have its own icon, so I find the right one without reading.

- [x] A product's icon can be a picture, a symbol from a fixed set, or its first letter
- [x] When a product is added, Tentacle uses the app icon or website icon in its folder. Products that already exist get theirs once. An icon I chose is never replaced
- [x] Blank icons and the placeholders that come with Expo and Next.js are skipped, and the first letter is used
- [x] It is changed in the Icon row, first in the product's Settings
- [x] Pictures found in the folder are offered to pick from. I can add my own as PNG, JPG or WebP; another kind of file is refused with the reason and the icon stays as it was
- [x] A picture is copied into Tentacle, cropped to a square. Nothing in the product's folder changes, and the icon stays if the file there is moved or deleted
- [x] The change saves at once, with Undo, and shows everywhere the product does: the sidebar, Home and the product's Settings
- [x] Every choice has a name for screen readers and works with the keyboard

Not included: emoji, and choosing a color for symbols or letters.

### R7: Where a product's settings open (Now)
When I work inside a product, I want its sidebar to hold only the pages I work in, so settings I rarely change stay out of the way.

- [x] A Settings button sits at the top right of the product's overview, in the same corner whichever modules are on
- [x] The sidebar has no Settings row inside a product. The shared Settings stays at the bottom
- [x] A product's Settings has a breadcrumb, the product then Settings. The product's name goes back to its overview
- [x] While its Settings are open, the product stays marked in the sidebar
- [x] Links from other screens still open the exact row

### R8: Open Tentacle away from my Mac (Now)
When I'm not at my Mac, I want to open Tentacle from any browser, so I can check and queue posts from anywhere.

- [ ] A private https address opens Tentacle while the Mac is on and online. If the Mac can't be reached, the page says so
- [ ] Outside the Mac nothing shows or changes until I sign in with my password. On the Mac itself there is no sign-in
- [ ] A sign-in lasts 30 days on that device. Settings has "Sign out" when opened from outside
- [ ] Choosing a new password signs out every device
- [ ] After 5 wrong passwords in 15 minutes, that address has to wait
- [ ] Tentacle starts by itself after I log in to the Mac, and again if it stops
- [ ] Google sign-in still has to be done on the Mac, and says so

## Non-goals
- User accounts and roles

## Success metrics
Targets are proposed (`unverified`) until confirmed.

| Metric | Target | Instrument | Owner |
|---|---|---|---|
| Runs failing from missing setup | 0 after week 2 | run log | Founder |

## v1 (2026-12-23)
- The shared Settings has Buffer, Google sign-in and a Writing panel that explains Claude Code. There is no live check of Claude Code yet
- Disconnecting asks first, because the key cannot be brought back with Undo
