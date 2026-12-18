# Development guide

## Requirements

- Git.
- Node.js 22 or newer. CI currently verifies on Node.js 26 LTS.
- No external npm dependencies are currently required.

The Node.js version is recorded in `package.json` under `engines`. See the [official Node.js release schedule](https://nodejs.org/en/about/previous-releases) when updating your local runtime.

There is currently no package lockfile because the project has no npm dependencies. Do not use `npm ci` until dependencies and a lockfile are introduced. When a dependency is added, commit the generated lockfile and switch CI to `npm ci`.

## Run locally

From the repository root:

```bash
npm start
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173). The local server listens on `127.0.0.1:4173` by default; set `PORT` to use another port.

## Verify

Run the exact local verification gate used by CI:

```bash
npm run verify
```

The command runs:
- `npm run check` — `node --check` over JavaScript files in `src/`, `test/`, `tools/` and `server.js`;
- `npm test` — Node's built-in `node:test` suite.

You can also run either command separately. Run relevant task-specific tests as well.

## Research-only utilities

```powershell
npm run inspect-drs -- "C:\path\to\gamedata.drs"
npm run inspect-dat -- "C:\path\to\EMPIRES2.DAT"
```

These scripts inspect file metadata and structural hypotheses; they do not extract or decode proprietary payloads. Treat their output as research evidence, not proof of a complete file-format interpretation.

## Tooling intentionally not installed yet

The current project is a plain JavaScript Canvas 2D app. It has no TypeScript project, bundler, formatter, linter, React runtime, Zustand store or browser E2E runner. Therefore these commands do **not** exist yet:

- `npm run typecheck`
- `npm run build`
- `npm run lint`
- `npm run format`

Do not add those commands to CI as empty placeholders. Add a tool only when a concrete game or maintenance need justifies its cost. Browser-level automated testing is a planned improvement and should be introduced when it can reliably launch and exercise the real app.
