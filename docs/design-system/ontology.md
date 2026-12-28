# Ontology

The shared model behind the UI, the docs and (later) the code. One concept gets one name and one visual treatment.
Workflow, Run, Step and QualityCheck are **Later**. Now: Product, Asset, Format, Remix, Product memory, Draft, Post, Place, plus Channel (a Buffer-connected account assigned to one product).
Only covers what is in the PRD today. Add an object when a feature that needs it moves to Now.

## Objects

```mermaid
erDiagram
    Product ||--o| Socials : has
    Product ||--o| Growth : has
    Product ||--o| Development : has
    Product ||--o| Revenue : has
    Socials ||--o{ Draft : contains
    Socials ||--o{ Asset : contains
    Socials ||--o{ Format : contains
    Socials ||--|| ProductMemory : has
    Format ||--o{ Remix : "is used by"
    Remix |o--o| Draft : produces
    Growth ||--o{ Topic : contains
    Growth ||--o{ Workflow : contains
    Topic |o--o{ Draft : "inspires"
    Draft ||--o| Post : "becomes, when scheduled"
    Workflow ||--o{ Run : produces
    Workflow ||--o{ QualityCheck : "is tested by"
    Run ||--o{ Step : contains
    Step ||--o| Approval : "may require"
```

| Object | Is | Belongs to | UI name |
|---|---|---|---|
| Product | Something I own and run. The top-level container | App | Product |
| Socials | A product's posts area: making them and publishing them | Product | Socials |
| Growth | How people find a product: search, app stores and AI answers | Product | Growth |
| Development | A product's code status area | Product | Development |
| Revenue | A product's earnings and costs area | Product | Revenue |
| Asset | Something real that posts are made from: logo, art, screenshot, photo or recording | Socials | Asset |
| Format | A reusable shape for a post: layout, slots, why it works, and the channel it is for | Socials | Format |
| Remix | One session of turning a format into a post by picking 1 of 3, in rounds | Socials | Remix |
| Product memory | What Tentacle knows for writing this product's posts: facts by topic, limits and saved quotes across channels. Tone can apply to all channels or just one | Socials | Knowledge and Formats › Writing rules |
| Hook | A first line that fits one channel | Socials | Hook |
| Rule | How this product posts on one channel | Socials | Rule |
| Topic | A search subject worth writing about | Growth | Topic |
| Draft | Generated or written content, not yet scheduled: social post or SEO article | Socials | Draft |
| Post | Approved content with a channel and a time | Socials | Post |
| Workflow | A trigger plus ordered steps | Growth | Autopilot |
| Run | One execution of a workflow | Workflow | Run |
| Step | One action inside a run | Run | Step |
| Approval | A pause until I decide on an outward action | Step | Needs you |
| QualityCheck | A comparison of a candidate model against the live one | Workflow | Quality check |
| Place | Somewhere a product can be promoted. Its state is per product | App | Place |

Home and Settings are views, not objects. Home is a query: every Approval and failed Run or Post, across products.

## States
Every state maps to one of five status tones. UI never picks a status color directly.

| Object | State | Tone |
|---|---|---|
| Draft | draft | neutral |
| Draft | generating | info |
| Draft | generation failed | danger |
| Post | awaiting approval | waiting |
| Post | sending | info |
| Post | scheduled | info |
| Post | published | success |
| Post | failed | danger |
| Post | cancelled | neutral |
| Connection | not connected | neutral |
| Connection | checking | info |
| Connection | connected | success |
| Connection | key rejected | danger |
| Connection | offline | danger |
| Channel | connected | success |
| Channel | disconnected | danger |
| Workflow | on | success |
| Workflow | paused | neutral |
| Run | running | info |
| Run | waiting for you | waiting |
| Run | succeeded | success |
| Run | failed | danger |
| Approval | pending | waiting |
| Approval | approved | success |
| Approval | rejected | neutral |
| QualityCheck | running | info |
| QualityCheck | passed | success |
| QualityCheck | below the bar | danger |
| Place | to do | waiting |
| Place | later | neutral |
| Place | posted | success |

The tones mean:
- **neutral**: nothing is happening
- **info**: the system is working or will act later
- **waiting**: it is my turn
- **success**: finished as intended
- **danger**: it went wrong and may need me

## Actions
| Verb | On | Outward-facing? | Needs approval |
|---|---|---|---|
| Generate, Regenerate | Draft | No | No |
| Edit, Discard | Draft | No | No |
| Schedule | Draft → Post | Yes, later | Yes |
| Publish | Post | Yes | Yes |
| Cancel | Post | No | No |
| Try it | Workflow | No, nothing is sent | No |
| Run now | Workflow | Depends on its steps | Per step |
| Approve, Reject | Approval | Approve releases the action | n/a |
| Retry | Run, Post | Same as the original | Never repeats what already went out |
| Promote | QualityCheck | No | It is itself the decision |

## Naming rules
- Use the UI name in anything a person reads. "Autopilot", never "workflow job" or "cron".
- Buttons are the verbs above. No synonyms: it is always "Approve", never "Confirm" or "Accept".
- Time is plain language: "Every Friday at 9:00".
- Model choice is Saver / Balanced / Best. Model IDs appear only under Advanced.
