# EoA documentation

Start with the current project intent and implementation facts:

- [Project brief](PROJECT_BRIEF.md) — product goal, priorities, cost constraints and flexibility.
- [Project status](PROJECT_STATUS.md) — current code reality, verified behavior, known gaps and next foundation tasks.
- [Development guide](DEVELOPMENT.md) — setup and exact local commands.
- [Delivery workflow](WORKFLOW.md) — GitHub Actions, issues, pull requests and playtesting.
- [Contribution guide](../CONTRIBUTING.md) and [agent instructions](../AGENTS.md).

## Architecture

- [Architecture overview](architecture/overview.md) — target boundaries between core, commands, simulation, AI, client and rendering.
- [Unit state and animation](architecture/unit-state-and-animation.md) — authoritative behavior versus visual presentation.
- [State management and FSMs](architecture/state-management.md) — actual state implementation, finite state machines and whether Zustand is useful.
- [ADR 0002 — simulation and presentation boundaries](decisions/0002-simulation-boundaries.md).

## Product and decisions

- [Decision 0001 — ruleset and 0.1 scope](decisions/0001-ruleset-and-0-1-scope.md). Treat it as historical owner-approved context; the current game-jam brief takes priority where older assumptions no longer match the project.
- [Project roadmap](ROADMAP.md).
- [Issue #23 — first playable vertical slice](https://github.com/japiohopman/EoA/issues/23).
- [Issue #7 — CI and verification](https://github.com/japiohopman/EoA/issues/7).
- [Issue #25 — project docs and workflow](https://github.com/japiohopman/EoA/issues/25).

## Gameplay prototypes and research

- [Timed production and construction](PRODUCTION-CONSTRUCTION-PROTOTYPE.md).
- [Navigation prototype](NAVIGATION-PROTOTYPE.md).
- [Formation prototype](FORMATIONS-PROTOTYPE.md).
- [UI and terrain prototype](UI-TERRAIN-PROTOTYPE.md).
- [Art, sprite and audio pipeline](ART-PIPELINE.md).
- [Unit-stat baseline review](research/unit-stat-baseline-review.md).

Older issue descriptions, milestone numbering and prototype notes may contain superseded assumptions. Check [current project status](PROJECT_STATUS.md), current `main` and the latest owner direction before treating them as requirements.
