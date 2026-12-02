# EoA documentation

This directory contains project-level documentation. GitHub Issues remain the active work queue and decision discussion; this index points to the durable documents and open decisions.

## Start here

- [Project roadmap and proposed 0.1 scope](ROADMAP.md) — milestones, current prototype assessment, architecture direction and dependencies.
- [Development guide](DEVELOPMENT.md) — setup, commands that currently exist and tooling that is not yet configured.
- [Art pipeline and Art Lab](ART-PIPELINE.md) — 16-direction Idle, Walk, Attack and Death Body/Shadow preview for Unarmed, Bow and Sword, plus local terrain preview.
- [Contribution workflow](../CONTRIBUTING.md) — issues, branches, pull requests, verification and source provenance.

## Accepted architecture notes

- [Unit state and animation architecture](architecture/unit-state-and-animation.md) — separates authoritative gameplay activity/life state from read-only animation presentation. This settles the unit behavior/presentation direction only; the wider simulation, command and module-boundary decision in issue #5 remains open.
- [Architecture overview](architecture/overview.md) — accepted module boundaries, state ownership, command flow, tick contract and incremental migration plan.
- [ADR 0002 — simulation, command and presentation boundaries](decisions/0002-simulation-boundaries.md) — accepted in PR #32; records architecture direction only, not the unit roster, balance values or renderer choice.


## Decision and evidence records

The following records separate confirmed partial owner decisions from proposals that still need approval:

- [Decision 0001 — ruleset reference and 0.1 scope](decisions/0001-ruleset-and-0-1-scope.md) — proposed DE-inspired product reference and original, edition-neutral eoa-0.1 profile. All four resources (Food, Wood, Gold and Stone), the offline scenario, Villager targets and all six round-2 starting/world design rules are owner-approved; the five round-3 collection, mining, delivery and carrying principles are owner-approved; exact values, costs, art and edge cases remain open.
- [Unit-stat baseline review](research/unit-stat-baseline-review.md) — historical Villager/Spearman data compared across four AoE2-era tables, with the owner's separate Villager targets distinguished from historical values. Not an approved balance database.
- [Issue #1 — reference edition and 0.1 ruleset](https://github.com/japiohopman/EoA/issues/1) — owner approval and remaining scope questions.
- [Issue #2 — evidence ledger and reverse-engineering provenance](https://github.com/japiohopman/EoA/issues/2)
- [Issue #5 — simulation, presentation and command boundaries](https://github.com/japiohopman/EoA/issues/5)
- [Issue #6 — clean-room license, provenance and asset policy](https://github.com/japiohopman/EoA/issues/6)
- [Issue #7 — automated test, type-check and build gates](https://github.com/japiohopman/EoA/issues/7)
- [Issue #8 — typed, data-driven game content definitions](https://github.com/japiohopman/EoA/issues/8)
- [Issue #12 — isometric renderer and browser build pipeline](https://github.com/japiohopman/EoA/issues/12)
- [Issue #19 — first controllable Villager slice](https://github.com/japiohopman/EoA/issues/19)
- [Issue #25 — documentation structure and contributor workflow](https://github.com/japiohopman/EoA/issues/25)
- [Issue #36 — scalable sprite asset catalog and loading pipeline](https://github.com/japiohopman/EoA/issues/36)
- [Issue #38 — compact RTS HUD and contextual UI shell](https://github.com/japiohopman/EoA/issues/38) — UI-first layout, selected-entity panel and action palette before economy/gameplay expansion.

Proposals are not accepted requirements until the owner approves them in the relevant issue. Record final decisions under `docs/decisions/`, architecture notes under `docs/architecture/`, and evidence reviews under `docs/research/`.

## Documentation rules

- Keep product requirements separate from reverse-engineering notes.
- Mark observed facts, derived conclusions, external assumptions, EoA decisions and unknowns distinctly.
- Include source/version/context for external research and asset origin/license information for every proposed asset.
- Update the roadmap when milestone scope or dependencies change; do not duplicate full issue acceptance criteria in the roadmap.


## Gameplay implementation notes

- [Prototype formation movement](FORMATIONS-PROTOTYPE.md) — source-grounded notes on Line/Marching formation behavior, independent Villager movement, temporary practice metadata and implementation gaps.
- [Navigation prototype](NAVIGATION-PROTOTYPE.md) — deterministic A* path planning, terrain/occupancy assumptions, formation clearance and known collision/re-pathing limitations.
- [UI and terrain prototype](UI-TERRAIN-PROTOTYPE.md) — browser controls, passive combat practice mode and formation-aware movement preview.
