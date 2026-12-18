# Contributing to EoA

Read the root [AGENTS.md](AGENTS.md) first. It is the canonical working agreement for humans and coding agents.

## Before changing code

1. Inspect current `main`, open PRs and relevant Issues.
2. Read [the project brief](docs/PROJECT_BRIEF.md) and [current status](docs/PROJECT_STATUS.md).
3. Select or update an issue that reflects the current game-jam goal. Older issues may be stale; do not treat them as permanent scope constraints.
4. Work on one focused branch from current `main`. Do not implement overlapping changes in parallel branches.

## Pull request workflow

- Keep one active implementation PR at a time where practical.
- Explain the player/developer outcome, issue link, tests run and any manual check not performed.
- Review the full diff for regressions, unrelated changes, secrets, accidental assets and dependency/license implications.
- Update project status and the affected issue when the change lands.
- Merge only after CI passes and blocking review comments are resolved or explicitly addressed. Jaap has delegated safe merges to ChatGPT.

## Verification

Run the same command as GitHub Actions:

```bash
npm run verify
```

For browser, audio, visual and gameplay changes, automated Node tests are not sufficient. Record manual checks separately and never claim they happened unless they did.

## Assets, dependencies and costs

- Prefer original, generated, public-domain or explicitly compatible assets for committed/distributed builds.
- Keep proprietary local references and game payloads out of public commits and builds unless the terms permit that exact use.
- Evaluate dependency necessity, maintenance, security, license and bundle size before adding packages. Commit a lockfile whenever npm dependencies are introduced.
- The core game must remain playable locally without paid hosting, mobile services, online accounts or a backend.
- Do not incur paid tools/services/agent credits without Jaap's explicit approval.
