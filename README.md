# EoA

EoA is an original, browser-based isometric real-time strategy game inspired by the core experience of **Age of Empires II**. The goal is a modern, polished RTS with familiar economy, unit commands, construction, production and combat — not an emulator or a promise of exact compatibility with a particular commercial edition.

The project has moved beyond the first static prototype into a working browser vertical slice, but it is **not yet a complete or balanced RTS**. The proposed 0.1 rules and unresolved decisions are tracked in [Issue #1](https://github.com/japiohopman/EoA/issues/1) and the [project roadmap](docs/ROADMAP.md).

## Current status

- A Canvas 2D browser shell renders an isometric 64×64 smoke-test world, terrain, a minimap and a compact contextual HUD.
- Unarmed/Villager, Bow and Sword visual families use directional Idle/Walk sprite sheets with Body/Shadow layers. The current renderer selects between 16 directions.
- Basic unit selection, hover information, drag selection, movement commands and direct Villager resource-target clicks are present. These are still a prototype path, not the finished command/economy model.
- The compact 5×3 action HUD from [PR #39](https://github.com/japiohopman/EoA/pull/39) is merged. Full contextual RTS command behavior remains in [Issue #26](https://github.com/japiohopman/EoA/issues/26).
- Practice-only Bow/Sword attack and death presentation exists. It does not establish the final 0.1 roster, combat rules or balance.
- A first fixed-tick resource loop now covers Villager travel, carried inventory, return and Town Center deposit. Gold/Stone mining requires a Mining Camp; its current 50 Wood cost and instant placement are prototype scaffolding, not final balance or construction rules. Population, builder-driven construction, production queues, complete combat, fair AI, Fog of War and save/load remain unfinished.
- The repository contains 32 SVG files and 4,088 audio files. Voice feedback now uses Web Audio: the AudioContext is resumed by the first game interaction, sound files are fetched/decoded from a manifest, and acknowledgements can play after simulation-confirmed selection/move/gather events. Browser playback still requires a manual speaker check; the broader audio library and per-asset provenance audit remain unfinished. See [the art and audio pipeline](docs/ART-PIPELINE.md).
- GitHub Actions runs JavaScript syntax checks and the Node test suite. A production build, TypeScript check and formatter are not configured yet.

EoA follows a clean-room direction. Do not add proprietary executable code or game assets. The provenance and licensing status of imported reverse-engineering material and all distributable assets remain under review in [Issue #2](https://github.com/japiohopman/EoA/issues/2) and [Issue #6](https://github.com/japiohopman/EoA/issues/6). The owner has described the sound library as generated with ElevenLabs from prompts; record the applicable generation terms and per-asset provenance before release.

## Get started

### Requirements

- A currently supported Node.js LTS release. The minimum supported version has not yet been pinned in `package.json`.
- Git.

See the [official Node.js release status](https://nodejs.org/en/about/previous-releases) when choosing or updating a runtime.

### Clone and run

```bash
git clone https://github.com/japiohopman/EoA.git
cd EoA
npm start
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173).

To stop the local server, press `Ctrl+C` in the terminal.

## Tests

Run the existing Node.js test suite from the repository root:

```bash
npm test
```

The test suite covers the current prototype, simulation/command helpers, renderer-facing utilities and DRS/DAT inspection tools. Passing tests do not establish full RTS gameplay correctness.

## Research utilities

The inspection tools report metadata about local files; they do not extract, decode or redistribute proprietary game payloads.

```powershell
npm run inspect-drs -- "C:\path\to\gamedata.drs"
npm run inspect-dat -- "C:\path\to\EMPIRES2.DAT"
```

Only run these against files you are authorized to inspect. Their output is research evidence, not proof that a file format has been fully identified.

## Documentation

Start at [docs/README.md](docs/README.md) for the documentation index, development instructions, roadmap and open decision records. See [CONTRIBUTING.md](CONTRIBUTING.md) before opening a change.
