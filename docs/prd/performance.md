# Performance requirements

Applies to every feature. Decided 2026-12-23.

**The rule: screens read our own database. Other services are read in the background, only when their numbers can have changed.**

## Requirements

### P1: Never wait for another service
- [x] A screen shows its saved numbers without calling another service while it renders
- [x] The only time I wait is the first read after connecting something, and the screen says so

### P2: Don't fetch what can't have changed
- [x] Each source has one interval, set in `src/server/freshness.ts` and matched to how often the source changes
- [x] Opening a screen, reloading or switching products inside that interval makes no request
- [x] While Tentacle runs, it checks every 10 minutes whether a source is due. After the Mac sleeps it catches up once, not once per missed interval
- [x] Two screens asking at once share one read

### P3: Keep what we read
- [x] Numbers are saved in the local database and survive a restart
- [x] A failed read keeps the last good numbers, says how old they are, and waits 10 minutes before asking again
- [x] Daily numbers for Search are saved as one row per product, source, metric and day, so later reads ask only for missing days and days that may still change
- [x] Days that the source calls final are never fetched again

### P4: Stay well inside each limit
- [x] Normal use stays inside what each source allows
- [x] No request spends agent usage or needs a paid plan

## How often each source is read

| Source | Read every | Why | What each read asks for | Status |
|---|---|---|---|---|
| Buffer | 1 hour, only when a screen opens | Post numbers change once a day, and the Free plan allows about 33 requests a day per channel | Posts and their numbers | Built |
| GitHub | 1 hour | Changes while I work, but the charts are per week | The last 12 weeks | Built |
| RevenueCat | 6 hours | Subscriptions change through the day; MRR and churn are judged by day and month | The last 190 days, 9 requests (limit: 25 a minute) | Built |
| Polar: sales | 6 hours, and at once after picking a product | The same as RevenueCat | The last 190 days, 1 request and 1 per picked product (limit: 500 a minute) | Built |
| Polar: list of products | 1 hour, only when a product's Settings open | Changes when I add one | Every product, 100 at a time | Built |
| Google Search Console | 24 hours | [Data arrives 2-3 days late](https://developers.google.com/webmaster-tools/v1/how-tos/all-your-data) | Final data for the missing days | Built |
| App Store Connect | 24 hours | [Reports are made once a day](https://developer.apple.com/documentation/appstoreconnectapi/downloading-analytics-reports), and [a request stops if nobody downloads it for long](https://developer.apple.com/documentation/appstoreconnectapi/downloading-analytics-reports) | New reports only. Apple may correct past days, so newer values replace older ones | Built |
| Google Play: installs | 24 hours | [Posted 3-7 days late, in monthly files](https://support.google.com/googleplay/android-developer/answer/6135870) | This month's file, and last month's until it stops changing | Built |
| Google Play: reviews | 24 hours | [Only the last 7 days can be read](https://developers.google.com/android-publisher/reply-to-reviews), so a week without a read loses reviews | Reviews since the last read | Later |
| Cloudflare and Vercel deploys | 1 hour | Changes when I deploy | The latest deploy | Built |
| Website pages, `robots.txt`, `llms.txt` | 24 hours | Pages change slowly | Up to 60 pages from the sitemap | Built |
| App Store pages by language | 24 hours (and when product languages change) | Store listings change only on release or metadata edits | One public App Store page per product language (plus English reference) | Built |
| Website is up | 15 minutes | One small request, and an outage is urgent | The home page's status | Built |

Search intervals come from the official docs, read 2026-12-23. The Google and App Store Connect reads haven't been tried with a real account yet.

## Budgets

| What | Budget | How it's checked |
|---|---|---|
| A screen with saved numbers, on this Mac | Ready within 500 ms | Browser timing before a release |
| Requests while the numbers are fresh | 0 | `tests/freshness.test.ts`, `tests/polar.test.ts`, `tests/search.test.ts` |
| Requests after a failed read, for 10 minutes | 0 | `tests/freshness.test.ts` |

Channel rules and imports use local data only. Asset import checks up to 200 files sequentially and hashes existing product media, including removed files. Draft manifests are limited to 1 MiB and 30 posts. Neither import refreshes accounts or invokes a model.
