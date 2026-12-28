# Growth: spec

Status: **READY_WITH_CONDITIONS**: Search is built. Google and Cloudflare are connected for one product, App Store is not. Posts are in [Socials](../socials/spec.md)

[Requirements](requirements.md) · [PRD index](../README.md) · [Vision](../../vision.md) · [Design](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp)

## Screens
| Screen | Design |
|---|---|
| Search | [artboard](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Search) |

## Search
Code: `src/server/search/` (reading and drafts), `src/features/search/` (screen). Tests use a stand-in, `tests/fake-search.ts`.

| Source | Signs in with | Reads |
|---|---|---|
| Google Search Console | The owner signs in with Google, view-only, through their own Desktop app client | Clicks per day, searches, pages with their searches |
| Google Play | The same sign-in, plus the Play Console bucket name | Monthly install files |
| App Store Connect | Team key: issuer ID, key ID, `.p8` text, and the vendor number | Daily sales reports, new reviews, keywords per language |
| App Store rating | No key, Apple's public lookup | US rating and number of ratings |
| App Store pages by language | No key, `apps.apple.com/<country>/app/id<id>?l=<lang>` | Store name, description, locale and iPhone screenshots per product language |
| Vercel | No key: its deploys are recorded on GitHub, read through `gh` | Last production deploy |
| Cloudflare | API token with Workers Scripts: Read, plus the account ID | Last deploy of the site's Worker |
| The website | No key | Whether it answers, `robots.txt`, `llms.txt`, up to 60 pages from the sitemap |

- Keys are kept per product in macOS Keychain. Nothing is ever written to these services.
- **Installs** count first downloads only, not updates or downloads again. With two stores connected, only days both have reported are added up.
- **Fix next**, most useful first: website down, AI crawlers blocked, untrue `llms.txt` lines, then titles people see but don't click, searches just after page one, and keywords that repeat the app's name.
- **"Pages that answer a question first"** is a rule, not an AI's opinion: the first paragraph under the title is a statement of useful length, not another question or a greeting. See `src/server/search/read-page.ts`.
- **llms.txt** is compared with the product's own files only when I press Compare, because it uses my Claude subscription. Each finding must quote a line that is really in the file.
- **A draft** changes one passage in one file of the site's folder, only after I approve it. If the file changed since, nothing is written. Undo puts the passage back. Tentacle doesn't commit or deploy the site.
- Store text is copied, never sent to a store.

## Open questions
- Search: which single App Store Connect role can read sales, reviews and app information? Not confirmed. Try it with the real account first.
- Decided 2026-12-23: Google uses the owner's sign-in, not a service account. Search Console refused the service account with "email not found", [a Google bug reported since April 2026](https://support.google.com/webmasters/thread/428766086/service-account-email-not-found-when-adding-to-search-console). Making the service account an owner would have given it more than viewing.
