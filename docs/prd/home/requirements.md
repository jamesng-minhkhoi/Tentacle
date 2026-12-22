# Home: requirements

Phase: **Later**

## Problem
Approving and triaging is the most frequent job, and today nothing collects it in one place. (`attributed`: founder, Dec 2026)

## Requirements

### R1
When I open Tentacle, I want a list of what needs me, so I can clear it without hunting.

- [ ] "Needs you" list on the left, preview of the selected item on the right
- [ ] The preview has one primary action (Approve and queue)
- [ ] A strip below shows each product's status as glyph + word
- [ ] With nothing pending, an empty state says so

## Non-goals
- Customisable widget dashboards

## Success metrics
Targets are proposed (`unverified`) until confirmed.

| Metric | Target | Instrument | Owner |
|---|---|---|---|
| Time to clear inbox | Median under 5 min/day after 4 weeks | local event log | Founder |

## Overview charts (added 2026-12-17)
Question the page answers: **which product is growing?**
- [ ] Totals with trend: MRR, views, signups, posts
- [ ] MRR over time, one line per product
- [ ] One row per product with MRR, posts this week and a trend line

## v1 (2026-12-23)
Home shows the overview charts only. The "Needs you" inbox (R1) stays Later.
- MRR and signups have no source yet, so they keep their place and say "Not connected"
- With no products, Home shows one action: New product
- The trend line per product counts posts per week, until MRR is connected
