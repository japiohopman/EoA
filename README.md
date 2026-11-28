# EoA

EoA is an original, browser-based isometric real-time strategy game project inspired by the core experience of **Age of Empires II**. The goal is to build a modern, playable RTS with the familiar economy, unit commands, construction, production and combat loop — not to emulate a specific commercial executable or promise exact compatibility with an unspecified edition.

The current code is an **early vertical-slice prototype**, not yet a complete RTS. The proposed 0.1 scope is documented in [the roadmap](docs/ROADMAP.md) and still needs the explicit ruleset and architecture decisions tracked in Issues [#1](https://github.com/japiohopman/EoA/issues/1) and [#5](https://github.com/japiohopman/EoA/issues/5).

## Current status

- Browser-based prototype using a small Node.js static server and Canvas rendering.
- Basic map, units and experimental gameplay actions are present.
- The prototype still has important shortcuts: for example, gathering is not yet a complete carry-and-deposit loop, buildings do not yet have a full construction process, and combat is not yet driven by an approved deterministic ruleset.
- The game rules, engine architecture, reference edition and release scope are still being formalized. See [the project roadmap](docs/ROADMAP.md).
- There is not yet a configured production build, TypeScript check, formatter or GitHub Actions CI workflow.

EoA follows a clean-room direction. Do not add proprietary executable code or game assets. The provenance and licensing status of existing reverse-engineering material is still being reviewed under [Issue #2](https://github.com/japiohopman/EoA/issues/2) and [Issue #6](https://github.com/japiohopman/EoA/issues/6); that material must not be assumed to be cleared for reuse.

## Get started

### Requirements

- A currently supported Node.js LTS release. **Node.js 26 LTS is the recommended version for a new setup**; the minimum supported version has not yet been pinned in `package.json`.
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

The test suite covers the current prototype and the small DRS/DAT inspection utilities. Passing these tests does not establish full RTS gameplay correctness.

## Research utilities

The inspection tools report metadata about local files; they do not extract, decode or redistribute proprietary game payloads.

```powershell
npm run inspect-drs -- "C:\path\to\gamedata.drs"
npm run inspect-dat -- "C:\path\to\EMPIRES2.DAT"
```

Only run these against files you are authorized to inspect. Their output is research evidence, not proof that a file format has been fully identified.

## Documentation

Start at [docs/README.md](docs/README.md) for the documentation index, development instructions, roadmap and open decision records. See [CONTRIBUTING.md](CONTRIBUTING.md) before opening a change.
