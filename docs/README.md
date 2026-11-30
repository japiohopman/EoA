# EoA documentation

This directory contains project-level documentation. GitHub Issues remain the active work queue and decision discussion; this index points to the durable documents and open decisions.

## Start here

- [Project roadmap and proposed 0.1 scope](ROADMAP.md) — milestones, current prototype assessment, architecture direction and dependencies.
- [Development guide](DEVELOPMENT.md) — setup, commands that currently exist and tooling that is not yet configured.
- [Art pipeline and Art Lab](ART-PIPELINE.md) — 16-direction Idle, Walk, Attack and Death Body/Shadow preview for Unarmed, Bow and Sword, plus local terrain preview.
- [Contribution workflow](../CONTRIBUTING.md) — issues, branches, pull requests, verification and source provenance.

## Accepted architecture notes

- [Unit state and animation architecture](architecture/unit-state-and-animation.md) — separates authoritative gameplay activity/life state from read-only animation presentation. This settles the unit behavior/presentation direction only; the wider simulation, command and module-boundary decision in issue #5 remains open.

## Decision and evidence records

The following broader decisions remain open. Do not treat proposals as accepted requirements:

- [Decision 0001 — ruleset reference and 0.1 scope](decisions/0001-ruleset-and-0-1-scope.md) — proposed DE-inspired product direction and original, edition-neutral `eoa-0.1` rules profile. Food/Wood and the offline one-human-versus-one-AI fixed-scenario format are approved partial decisions; the remainder awaits owner review in Issue #1.
- [Unit-stat baseline review](research/unit-stat-baseline-review.md) — historical Villager/Spearman data compared across four AoE2-era tables; not an approved EoA balance profile.
- [Issue #1 — reference edition and 0.1 ruleset](https://github.com/japiohopman/EoA/issues/1) — approval and remaining scope questions.
- [Issue #2 — evidence ledger and reverse-engineering provenance](https://github.com/japiohopman/EoA/issues/2)
- [Issue #5 — simulation, presentation and command boundaries](https://github.com/japiohopman/EoA/issues/5)
- [Issue #6 — clean-room license, provenance and asset policy](https://github.com/japiohopman/EoA/issues/6)
- [Issue #7 — automated test, type-check and build gates](https://github.com/japiohopman/EoA/issues/7)
- [Issue #12 — isometric renderer and browser build pipeline](https://github.com/japiohopman/EoA/issues/12)
- [Issue #19 — first controllable Villager slice](https://github.com/japiohopman/EoA/issues/19)
- [Issue #25 — documentation structure and contributor workflow](https://github.com/japiohopman/EoA/issues/25)

As decisions are approved, record their final form in dedicated documents under `docs/decisions/`, `docs/architecture/` or `docs/research/` and link them here. Do not treat proposals as accepted requirements.

## Documentation rules

- Keep product requirements separate from reverse-engineering notes.
- Mark observed facts, derived conclusions, external assumptions, EoA decisions and unknowns distinctly.
- Include source/version/context for external research and asset origin/license information for every proposed asset.
- Update the roadmap when milestone scope or dependencies change; do not duplicate full issue acceptance criteria in the roadmap.
