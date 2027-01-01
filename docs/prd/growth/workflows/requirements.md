# Workflows (Autopilots): requirements

Phase 0–2 approved 2027-01-02. The owner can configure daily or weekly jobs, simulate a run, inspect attempts, retry safely and cancel from the CLI. One worker wins each lease. Stale results cannot change state. Keep approvals specific to artifact bytes and block uncertain outward retries. Only synthetic fixtures may run. No credentials, external tools, cloud, publishing, Socials changes or canvas work.

The following describes the longer-term product.
Scope: **per product, inside Growth.** its data and settings belong to that product.

## Problem
Repeat growth work for a product is done by hand. I want n8n-style automations that run on the CLI agents I already subscribe to. (`attributed`: founder, Dec 2026)

## Requirements

### R1
When I notice I do something every week, I want to turn it into an autopilot, so I can stop doing it.

- [ ] A workflow has a trigger (schedule, event or manual) and ordered steps
- [ ] A step can run a CLI agent (Claude Code, Codex, Antigravity, OpenCode)
- [ ] Schedules are shown and edited in plain language
- [ ] Try it runs the workflow with all outward actions disabled and shows each step's output

### R2
When a run fails, I want to see which step and why, so I can fix or retry it.

- [ ] Every run has a log with per-step status, output and duration
- [ ] A failed run can be retried
- [ ] A failure appears in Home's Needs you list
- [ ] A retry does not repeat an outward action that already succeeded

## Non-goals
- Running while the Mac is off
- A connector marketplace

## Success metrics
Targets are proposed (`unverified`) until confirmed.

| Metric | Target | Instrument | Owner |
|---|---|---|---|
| Unattended weekly runs | At least 1 workflow succeeding 4 weeks in a row | run log | Founder |
