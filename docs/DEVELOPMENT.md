# Development guide

This guide describes the commands and workflow that exist in the repository today. It deliberately distinguishes available commands from planned tooling.

## Requirements

- A currently supported Node.js LTS release. **Node.js 26 LTS is recommended for a new setup**; the minimum supported version has not yet been pinned in `package.json`.
- Git.

See the [official Node.js release status](https://nodejs.org/en/about/previous-releases) when choosing or updating a runtime.

There are currently no external npm runtime or development dependencies, and no package lockfile. Do not use `npm ci` until a lockfile is introduced.

## Run locally

From the repository root:

```bash
npm start
```

The local server listens on `127.0.0.1:4173` by default. Open [http://127.0.0.1:4173](http://127.0.0.1:4173). The port can be changed through the `PORT` environment variable.

## Test

```bash
npm test
```

This runs Node's built-in test runner through `node --test`. Run it from the repository root before submitting changes.

## Research-only file inspection

The current utility scripts inspect metadata and do not extract file payloads:

```powershell
npm run inspect-drs -- "C:\path\to\gamedata.drs"
npm run inspect-dat -- "C:\path\to\EMPIRES2.DAT"
```

Treat parser output as a hypothesis until it is validated against version-specific evidence and fixtures. Do not add proprietary assets or executable code.

## Tooling not yet configured

The current `package.json` does **not** define these commands:

- `npm run typecheck`
- `npm run build`
- `npm run format` or `npm run lint`

There is no approved TypeScript/build pipeline or formatter yet. The future CI/type/build gates are tracked in [Issue #7](https://github.com/japiohopman/EoA/issues/7), and the renderer/toolchain decision is tracked in [Issue #12](https://github.com/japiohopman/EoA/issues/12). Do not document these commands as available until the scripts and their configuration are actually added.

## Current development boundaries

The initial roadmap is a proposal, not approval to begin a broad rewrite. Before gameplay implementation, resolve the blocking M0 decisions:

- [Issue #1 — reference ruleset and 0.1 scope](https://github.com/japiohopman/EoA/issues/1)
- [Issue #2 — reverse-engineering evidence ledger](https://github.com/japiohopman/EoA/issues/2)
- [Issue #5 — simulation, presentation and command boundaries](https://github.com/japiohopman/EoA/issues/5)
- [Issue #6 — clean-room licensing, provenance and asset policy](https://github.com/japiohopman/EoA/issues/6)

For the project workflow, see [CONTRIBUTING.md](../CONTRIBUTING.md).
