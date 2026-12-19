# EoA

**A personal Age of Empires II-style RTS game project.**

EoA is Jaap's non-commercial hobby and game-jam project. The goal is to make a local, replayable RTS that feels like the classic AoE2 loop: gather, build, train, command armies and defeat an opponent. The game should not require paid mobile services, accounts, cloud infrastructure or subscriptions to play.

## Current status

The browser prototype contains an isometric Canvas 2D world with keyboard, minimap and mouse-edge camera navigation, unit selection and group movement with collision-safe side-steps, a four-resource economy, worker-driven construction, timed Town Center/Barracks production, prototype Bow/Sword combat and a fixed-tick opponent. The first-match scenario now gives each side 4 berry bushes, 8 trees, 4 Gold veins and 4 Stone deposits. Each source is finite, shows its remaining reserve, and leaves a visible stump, withered bush or depleted-ore remnant when exhausted. The 28 nature decorations are scenario-authored and kept at least three tiles from every active source by an automated layout test. Gathering uses separate provisional EoA work rates: a full 10-unit load takes 12.5 seconds for Food, ~18.2 for Wood, ~22.2 for Gold and 25 for Stone, before travel and unloading. Procedural source silhouettes and picking/chopping/mining feedback are in place as temporary art. Building placement uses full logical footprints with terrain/occupancy checks and a matching green/red preview. The HUD includes a three-row group-selection grid, original AoE-inspired CUR pointers, contextual right-click attacks and clear blocked-command feedback. Bow/Sword units automatically counterattack when targeted, while Villagers do not. Sword units have a provisional 5.5-tile recognition / 1.25-tile weapon range; Bow units have 8 / 4.5 tiles. Selected units display the recognition and weapon-range circles, and Offence/Defence controls determine autonomous target acquisition and bounded retaliation. Selected Town Centers/Barracks show a five-item production queue with progress and per-unit cancellation; repeated clicks queue further units while resources and population allow. Individual and group movement, Villager gather/build route recovery, safe cargo delivery and construction lifecycle regressions are covered by automated tests. The full browser match and the new resource pace/layout still need manual playtesting.

**It is not yet a complete or balanced match.** The starting roster and numerical values remain provisional, the buildings still use simple Canvas geometry rather than dedicated sprite sheets, and the complete browser match, placement presentation and new movement pacing still need manual playtesting. See [the verified project status](docs/PROJECT_STATUS.md).

## Start here

- [Project brief](docs/PROJECT_BRIEF.md) — what we are trying to build and what matters most.
- [Current project status](docs/PROJECT_STATUS.md) — what actually works, what is unfinished and what has been verified.
- [Agent instructions](AGENTS.md) — canonical guidance for ChatGPT/Codex, Gemini CLI, GitHub Copilot and contributors.
- [Gemini CLI context](GEMINI.md) — imports the shared agent guide.
- [Architecture overview](docs/architecture/overview.md) — simulation/client/rendering boundaries.
- [State management](docs/architecture/state-management.md) — what exists today, FSM recommendation and Zustand decision.
- [Development guide](docs/DEVELOPMENT.md) — requirements and commands.
- [GitHub workflow](docs/WORKFLOW.md) — branches, PRs, CI and manual playtesting.
- [Roadmap](docs/ROADMAP.md) — historical plan plus current delivery direction.
- [Documentation index](docs/README.md).

## Run locally

Requirements: Git and Node.js 22 or newer (Node.js 26 LTS is the CI version).

```bash
git clone https://github.com/japiohopman/EoA.git
cd EoA
npm start
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173).

## Verify changes

```bash
npm run verify
```

This checks JavaScript syntax throughout the repository and runs the Node.js test suite. Passing tests do not replace manual browser/gameplay testing.

## Project principles

- Local-first and free to play; no paid backend or mobile service is required.
- Prefer small, working game improvements over framework rewrites and speculative architecture.
- Keep authoritative gameplay state separate from UI, camera and animation state.
- Revisit older decisions when they no longer serve the current goal.
- Use original or appropriately licensed assets in anything committed or distributed. A non-commercial hobby project does not automatically grant redistribution rights to commercial game assets.

Research-only tools for local metadata inspection:

```powershell
npm run inspect-drs -- "C:\path\to\gamedata.drs"
npm run inspect-dat -- "C:\path\to\EMPIRES2.DAT"
```

These tools do not extract or decode proprietary game payloads.
