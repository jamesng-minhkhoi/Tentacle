# Quality checks (Evals): requirements

Phase: **Later**

## Problem
I swap models often to cut cost and have no reliable way to tell whether the cheaper one is still good enough. (`attributed`: founder, Dec 2026)

## Requirements

### R1
When I consider a cheaper model for a workflow, I want to compare it with the live one, so I can switch without losing quality.

- [ ] The eval set is built from pinned real runs
- [ ] Graders are rules, an AI judge and my own rating
- [ ] Candidates are compared with live on pass rate, steadiness, cost and time
- [ ] Promote is disabled until pass rate >= 95% and steadiness >= 90%
- [ ] Changing the model or prompt re-runs the checks

## Non-goals
- Public benchmarks

## Success metrics
Targets are proposed (`unverified`) until confirmed.

| Metric | Target | Instrument | Owner |
|---|---|---|---|
| Model swaps reverted for quality | Fewer than 1 in 5 | version history | Founder |
