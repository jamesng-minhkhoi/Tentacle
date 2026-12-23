# Approved differences from the design canvas

The [canvas](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp) wins, except for these.

| Screen | Difference | Why |
|---|---|---|
| All | Below 1024px the sidebar folds into a top bar with a menu button | Half-screen windows; not drawn on the canvas |
| New post | Character count and a preview per channel | Owner's decision, 2026-12-23 |
| Overview, Socials | Charts with no data keep their place and say "Not connected" | Owner's decision, 2026-12-23: never show an invented zero |
| Socials | "Best posts" below the charts, only once there are views. Posts compare with last week instead of a goal | Asked for in v1; there is no posting goal |
| Settings | A `⋯` menu on Buffer for refreshing accounts and disconnecting, and on Polar for disconnecting. Disconnect asks first, because the key can't be brought back with Undo | Not drawn on the canvas |
| Home | A product's trend line shows posts per week until its revenue is connected. With only one-time sales, it shows revenue per month and "$414 this month" | Each product connects its own stores; one-time sales have no MRR |
| Overview | A product with only one-time sales shows Revenue this month and Sales this month instead of MRR and Paying users | MRR and paying users would be zero |
| Taste | Voice opens from the `⋯` menu, English only, with "Learn my voice". Picks and passes are text cards | English posts only; formats are text |
| Assets | Add files opens a small menu, which also holds the product's own images | Not drawn on the canvas |
| Sent | One extra line with views and likes | Asked for in v1 |
| Formats | Previews are white text cards. "Add posts you love" takes one post at a time | Threads formats are text |
| Formats, Remix | Five text formats for Threads. No slideshow or video | Owner's decision, 2026-12-23 |
| Development | "New versions" instead of "Releases" when a repo has no GitHub releases, and a "Not labelled" row when PR titles don't say what they are | Real repos differ from the sample; nothing is guessed |
| Revenue | Churn names the month it covers. Extra rows (Came back, Downgrades, Other changes) appear only when they aren't zero. App store best sellers use RevenueCat's product names | A running month looks better than it is; the steps must add up |
| Search | A Compare button next to the `llms.txt` check | Comparing uses the Claude subscription, so it only runs when asked |
