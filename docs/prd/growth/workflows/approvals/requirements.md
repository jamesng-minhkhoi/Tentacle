# Approvals: requirements

Phase: **Later**

Lists of posts made with the `tentacle` command already ask first, in the Claude chat: see [Socials R5](../../../socials/requirements.md). This feature is for workflows.

## Problem
Automations that post, reply or deploy on their own can do damage. I want the last word. (`attributed`: founder, Dec 2026)

## Requirements

### R1
When a workflow is about to do something outward-facing, I want it to wait for me, so nothing goes out that I haven't seen.

- [ ] Steps that send, publish or deploy ask first by default
- [ ] The request shows exactly what will be sent and where
- [ ] I can approve, edit then approve, or reject
- [ ] An approval executes at most once, including after a daemon restart
- [ ] Turning off asking is per workflow and explicit

## Non-goals
- Multi-person approval chains

## Success metrics
Targets are proposed (`unverified`) until confirmed.

| Metric | Target | Instrument | Owner |
|---|---|---|---|
| Outward actions without approval or explicit opt-out | 0, always | run log audit | Founder |
