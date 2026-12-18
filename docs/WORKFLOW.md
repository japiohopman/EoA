# EoA delivery workflow

## What GitHub Actions does

GitHub Actions is the automated verification gate for code changes. It does not deploy the game, run Gemini CLI, start REA or play the game automatically.

Current intended pipeline:
1. Pull request opened/updated → syntax check and full Node test suite.
2. Push/merge to `main` → same checks run again on the exact main commit.
3. A PR is ready to merge only after its CI is green and its diff/review have been checked.
4. After merge, verify the post-merge run. There is no automatic production deployment requirement; local play remains the primary target.

Keep CI proportionate. The current app has no npm dependencies, TypeScript project, bundler or production build step, so CI must not pretend to run `npm ci`, type checking, linting or a bundler build. Add those gates only when the corresponding technology is actually introduced.

## A normal task

1. Inspect current `main`, open PRs and Issues.
2. Select or repair the one issue that describes the work. If old issue wording conflicts with the current game-jam goal, update it first.
3. Create one focused branch from latest `main`.
4. Implement a small vertical slice and tests.
5. Run `npm run verify`.
6. Open one PR with a plain-English summary, issue link, actual test evidence and remaining manual checks.
7. Review changed files and comments; wait for required CI only, not for artificial process.
8. Merge when CI is green, the diff is understood and there are no unresolved blockers.
9. Confirm `main` and its post-merge CI, then update the project status and issue.

## Concurrent agents

ChatGPT and Gemini CLI may work together, but only one agent should own a given implementation branch/file set at a time. Use Gemini for local inspection, implementation or REA research when useful; ChatGPT should integrate/review and keep GitHub state/docs aligned. Do not run parallel agents on the same files and hope to merge later.

## Manual playtest

A UI change is not manually verified by Node tests. Use the local build and record:
- browser and viewport;
- starting scenario;
- actions attempted;
- observed result;
- console/runtime errors;
- whether the check was completed or blocked.

Jaap is the product playtester. Agents should make the test steps short and specific; do not ask him to inspect source code.

## Costs

The default path is free local development plus GitHub Actions. Hosting, mobile tooling, remote databases, paid APIs and paid agent credits are optional. Never add a required paid service to the core game without explicit approval.
