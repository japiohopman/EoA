# EoA documentation

Start with the current project intent and implementation facts:

- [Project brief](PROJECT_BRIEF.md) — the personal game-jam goal, local-first constraints and priorities.
- [Project status](PROJECT_STATUS.md) — what is implemented, what is unfinished and what has actually been verified.
- [Current game-jam roadmap](ROADMAP.md) — active work, parked work and delivery order.
- [Development guide](DEVELOPMENT.md) — setup and exact local commands.
- [Delivery workflow](WORKFLOW.md) — GitHub Actions, issues, pull requests and playtesting.
- [Contribution guide](../CONTRIBUTING.md) and [canonical agent instructions](../AGENTS.md).

## Architecture

- [Architecture overview](architecture/overview.md) — target boundaries between core, commands, simulation, AI, client and rendering.
- [Unit state and animation](architecture/unit-state-and-animation.md) — authoritative behavior versus visual presentation.
- [State management and FSMs](architecture/state-management.md) — what exists today, finite state machines and whether Zustand is useful.
- [ADR 0002 — simulation and presentation boundaries](decisions/0002-simulation-boundaries.md).
- [Provisional resource-gathering profile](decisions/0003-provisional-resource-gathering-profile.md) — current first-match reserves, work rates, finite source layout and explicit outstanding economy/art decisions.
- [Combat acquisition radii, stances and production queue](decisions/0004-combat-acquisition-and-production-queue.md) — provisional Bow/Sword recognition and weapon ranges, Offence/Defence behavior and repeated production-queue rules.

## Product and decisions

- [Issue #1 — provisional game-jam ruleset](https://github.com/japiohopman/EoA/issues/1) — completed decision record; values remain revisitable after playtesting.
- [Issue #23 — complete and playtest one local match](https://github.com/japiohopman/EoA/issues/23) — master acceptance tracker.
- [Issue #6 — asset/research provenance release gate](https://github.com/japiohopman/EoA/issues/6).

## Active gameplay issues

[#9](https://github.com/japiohopman/EoA/issues/9), [#10](https://github.com/japiohopman/EoA/issues/10), [#11](https://github.com/japiohopman/EoA/issues/11), [#13](https://github.com/japiohopman/EoA/issues/13), [#14](https://github.com/japiohopman/EoA/issues/14), [#15](https://github.com/japiohopman/EoA/issues/15), [#16](https://github.com/japiohopman/EoA/issues/16), [#17](https://github.com/japiohopman/EoA/issues/17), [#18](https://github.com/japiohopman/EoA/issues/18), [#19](https://github.com/japiohopman/EoA/issues/19), [#21](https://github.com/japiohopman/EoA/issues/21) and [#26](https://github.com/japiohopman/EoA/issues/26).

## Parked future work

[#2](https://github.com/japiohopman/EoA/issues/2), [#3](https://github.com/japiohopman/EoA/issues/3), [#4](https://github.com/japiohopman/EoA/issues/4), [#8](https://github.com/japiohopman/EoA/issues/8), [#12](https://github.com/japiohopman/EoA/issues/12), [#20](https://github.com/japiohopman/EoA/issues/20), [#22](https://github.com/japiohopman/EoA/issues/22), [#24](https://github.com/japiohopman/EoA/issues/24) and [#36](https://github.com/japiohopman/EoA/issues/36) are explicitly out of the first game-jam delivery. [Issue #6](https://github.com/japiohopman/EoA/issues/6) remains a rights/provenance check before distributing third-party material.

## Gameplay prototypes and research

- [Timed production and construction](PRODUCTION-CONSTRUCTION-PROTOTYPE.md).
- [Navigation prototype](NAVIGATION-PROTOTYPE.md).
- [Formation prototype](FORMATIONS-PROTOTYPE.md).
- [UI and terrain prototype](UI-TERRAIN-PROTOTYPE.md).
- [Art, sprite and audio pipeline](ART-PIPELINE.md).
- [Unit-stat baseline review](research/unit-stat-baseline-review.md).

[Archived 2026-12-17 roadmap](archive/ROADMAP-2026-12-17.md) preserves the superseded planning detail for reference; it is not an active checklist.

Old issue bodies and decision notes are historical context. Check the current Project Brief, Project Status, current `main` and Jaap's latest direction before treating them as requirements.
