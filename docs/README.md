# EoA documentation

This directory contains the durable project notes. GitHub Issues remain the implementation queue and the place to approve unresolved product decisions; this index links to the current source-of-truth documents.

## Start here

- [Project roadmap and proposed 0.1 scope](ROADMAP.md) — current implementation state, milestone order and remaining release gates.
- [Development guide](DEVELOPMENT.md) — local setup and commands.
- [Art, sprite and audio pipeline](ART-PIPELINE.md) — reviewed unit animation assets, terrain, resource UI, SVG conventions and audio integration status.
- [Contribution workflow](../CONTRIBUTING.md) — branch, PR, verification and asset provenance.

## Accepted architecture notes

- [Unit state and animation architecture](architecture/unit-state-and-animation.md) — authoritative gameplay activity/life state is separate from read-only animation presentation; architecture issue #5 is complete, while runtime systems continue in their implementation issues.
- [Architecture overview](architecture/overview.md) — accepted module boundaries, state ownership, command flow, tick contract and incremental migration.
- [ADR 0002 — simulation, command and presentation boundaries](decisions/0002-simulation-boundaries.md) — accepted in PR #32; this is an architecture decision, not approval of the roster, balance values or renderer choice.

## Decision and evidence records

- [Decision 0001 — ruleset reference and 0.1 scope](decisions/0001-ruleset-and-0-1-scope.md) — partial owner approvals, unresolved rules and the proposed first visual civilization theme.
- [Unit-stat baseline review](research/unit-stat-baseline-review.md) — historical Villager/Spearman data compared across four AoE2-era tables. This is not an approved runtime balance database.
- [Issue #1 — reference edition and 0.1 ruleset](https://github.com/japiohopman/EoA/issues/1) — final roster, rules profile and remaining scope approval.
- [Issue #2 — evidence ledger and reverse-engineering provenance](https://github.com/japiohopman/EoA/issues/2)
- [Issue #6 — clean-room license, provenance and asset policy](https://github.com/japiohopman/EoA/issues/6)
- [Issue #7 — automated test, type-check and build gates](https://github.com/japiohopman/EoA/issues/7)
- [Issue #8 — typed, data-driven game content definitions](https://github.com/japiohopman/EoA/issues/8)
- [Issue #12 — isometric renderer and browser build pipeline](https://github.com/japiohopman/EoA/issues/12)
- [Issue #19 — first controllable Villager slice](https://github.com/japiohopman/EoA/issues/19)
- [Issue #25 — documentation structure and contributor workflow](https://github.com/japiohopman/EoA/issues/25)
- [Issue #26 — extended RTS selection and contextual commands](https://github.com/japiohopman/EoA/issues/26)
- [Issue #36 — scalable sprite asset catalog and loading pipeline](https://github.com/japiohopman/EoA/issues/36)

## Current GitHub state — 2026-12-16

- [PR #39](https://github.com/japiohopman/EoA/pull/39) merged the compact contextual HUD and closed Issue #38. The PR's manual browser-review checklist remains a follow-up validation task; merging the shell did not complete Issue #26.
- [PR #37](https://github.com/japiohopman/EoA/pull/37) is the active documentation review. Its branch has been rebased onto current `main` so it no longer carries an outdated pre-HUD base.
- Issue #19 remains open: the first complete, pathfinding-backed Villager control slice is not yet finished.
- Issues #1, #2, #6, #8, #12 and #36 remain important content, provenance, renderer and asset-pipeline gates.

## Documentation and asset rules

- Keep product requirements separate from reverse-engineering notes.
- Mark observed facts, derived conclusions, external assumptions, EoA decisions and unknowns distinctly.
- Keep immutable gameplay definitions (JSON) separate from the sprite/audio asset manifests and from mutable simulation state.
- Record origin, creator/generation method, applicable license or service terms, attribution and modifications for every asset that may ship.
- Do not promote a proposal into an accepted rule until the owner approves it in the relevant issue.

## Gameplay implementation notes

- [Prototype formation movement](FORMATIONS-PROTOTYPE.md) — Line/Marching formation behavior, independent Villager movement and practice-only metadata.
- [Navigation prototype](NAVIGATION-PROTOTYPE.md) — deterministic A* path planning, terrain/occupancy assumptions and known limitations.
- [Timed production and construction prototype](PRODUCTION-CONSTRUCTION-PROTOTYPE.md) — fixed-tick Villager training queues, construction sites, costs and provisional tuning.
- [UI and terrain prototype](UI-TERRAIN-PROTOTYPE.md) — browser controls, practice combat and compact HUD behavior.
