# EoA — agent and contributor instructions

This is the canonical working guide for ChatGPT/Codex, Gemini CLI, GitHub Copilot and human contributors. Tool-specific files should point here rather than maintain competing rules.

## 1. Product intent

EoA is Jaap's personal, non-commercial hobby game: a browser-playable Age of Empires II-style RTS made primarily because he wants to play it himself and enter a game jam. The target is a satisfying, recognizable AoE2-like match loop—not a commercial service, mobile app, marketplace or online platform.

Current delivery priority:
1. Make one local, replayable human-versus-AI match genuinely fun.
2. Keep the game easy to run from a fresh clone and free of required paid services.
3. Improve architecture only when it reduces actual development risk or makes gameplay easier to extend.
4. Defer long-horizon parity, multiplayer, accounts, cloud saves, campaign systems and broad platform support unless Jaap changes the goal.

The project can evolve. This brief is not a permanent feature freeze.

## 2. Source of truth and context refresh

At the start of every task:
1. Inspect the current GitHub `main`, open PRs, relevant Issues and latest GitHub Actions runs. Do not rely on an old chat summary or an old issue body as proof of current state.
2. Read `README.md`, `docs/PROJECT_BRIEF.md`, `docs/PROJECT_STATUS.md`, `docs/architecture/overview.md` and the relevant decision/issue.
3. Inspect the actual source and tests that the requested change touches.

Priority when information conflicts:
1. Jaap's latest explicit direction in the current conversation.
2. The latest owner-approved decision recorded in the repository.
3. Current project brief and status.
4. Issue descriptions, older roadmap text, old chat summaries and historical notes.

**Old agreements are revisitable.** Do not refuse or hold back a useful change merely because an earlier conversation, issue or ADR said something different. Point out the conflict, explain the consequence briefly, recommend the current best path and update the affected issue/docs as part of the work. Do not make Jaap repeat information already given. Ask only when a genuinely material product choice cannot be reasonably inferred.

Issues organize work; they are not unquestionable contracts. When an issue is stale, rewrite or supersede it. Never preserve obsolete requirements just to keep an old checklist green.

## 3. Collaboration and tool use

- ChatGPT is allowed to inspect and modify the repository, create branches/PRs, review code, update Issues and merge a safe PR. Do not delegate every coding decision to Jaap.
- Gemini CLI and REA are optional local assistants/research tools. Use them when they add value; do not make EoA depend on them to build or run.
- Agents may collaborate, but do not let two agents implement overlapping changes on separate branches without coordinating the same file ownership and integration order.
- Use GitHub Issues/PRs and these repository docs as durable shared memory. Update them when product direction, implementation status, architecture or workflow changes.
- Keep Jaap out of routine source-code review. He should mainly play the game, judge the feel and choose product direction. Agents must perform the technical diff review and report what was actually verified.

## 4. Working agreement

- Work in a focused branch from current `main`; never commit implementation changes directly to `main`.
- Normally keep one active implementation PR at a time to avoid overlapping changes and review drift.
- Make the smallest coherent vertical slice. Do not split trivial related changes into issue/PR sprawl, and do not bundle unrelated refactors.
- PRs must state purpose, linked issue(s), important design choices, verification performed, manual checks not performed and remaining risk.
- Update `docs/PROJECT_STATUS.md` and the relevant issue when material work lands.
- Before merge, inspect the complete diff, verify the PR head is the one tested, confirm CI is green, and resolve or explicitly address every blocking review comment.
- Jaap has delegated safe merges to ChatGPT: merge when those checks pass and the change matches the current goal. Do not ask for routine merge confirmation.
- After merge, verify that `main` points to the merge commit and that the post-merge workflow passes.

## 5. Architecture boundaries

The current application is a plain JavaScript browser game using Canvas 2D and Node.js. Do not introduce React, TypeScript, Vite, Pixi, Zustand, XState or another framework just because it is fashionable. Assess the actual need and total migration cost first.

Preserve these boundaries while migrating incrementally:
- **Simulation:** authoritative match state, fixed ticks, accepted commands and gameplay outcomes.
- **Content/scenarios:** data definitions and starting match setup; no DOM or rendering state.
- **Client/input:** mouse, keyboard, selection, hover, camera and contextual interaction.
- **UI:** HUD, panels, notifications and result presentation.
- **Renderer/animation:** consumes game state/snapshots and draws; never awards resources or applies damage.
- **AI:** observes permitted match information and uses the same validated gameplay commands as the human.

Never put authoritative simulation state in a UI state store. UI frameworks/stores may manage presentation state only. Explicit finite-state transitions are separate from a state-store library; see `docs/architecture/state-management.md`.

Avoid broad architecture rewrites while the match loop is unfinished. Refactor in measured steps with tests proving old behavior still works.

## 6. Verification and honesty

Run the repo's current verification command before opening a PR:

```bash
npm run verify
```

Also run any task-specific tests. Do not claim a browser, audio, graphics, hosting or local-device behavior was manually tested unless it actually was. A green Node test suite is not proof that the game is fun or that the browser experience works.

Where possible add automated coverage for regressions so Jaap does not need to inspect implementation details. When manual playtesting is the only meaningful verification, state exactly what Jaap should try and what observation is needed.

Do not add non-existent commands to documentation. If a command is introduced, implement it and verify it before documenting it.

## 7. Cost, services and dependencies

- The game must remain playable locally without an account, backend, paid API, mobile service, hosted database or subscription.
- Prefer free local tooling and GitHub's available CI. Hosted preview/deployment is optional, not part of the core game.
- Do not create paid infrastructure, incur usage-based fees, purchase assets or spend paid agent credits without Jaap's explicit approval.
- Avoid dependencies. Before adding one, explain the concrete problem it solves, its maintenance/security/license cost and whether a small native implementation would be simpler.
- When adding npm dependencies, commit the lockfile and use `npm ci` in CI. Keep the local setup instructions aligned.
- No network, telemetry, account or analytics requirement should enter the runtime without an explicit product reason.

## 8. Assets and research

- The game can imitate familiar RTS mechanics and feel. Distinguish gameplay ideas from copyrighted source code, artwork, audio, trademarks and proprietary data.
- A personal, non-commercial project is not automatically licensed to redistribute commercial game assets. Keep locally sourced commercial assets out of the public repository and distributable build unless their terms permit the exact use.
- Prefer original, generated, public-domain or explicitly compatible assets for material intended to be committed or shipped. Record source, creator/generation method, terms, attribution and modifications.
- Do not copy OpenAge or another project's source code. Study architecture and implement EoA's own code.
- Research statements must distinguish observed fact, derived conclusion, public assumption, EoA design choice and unknown/unverified.

## 9. Definition of done

A task is done only when:
- the implementation matches the current product goal;
- automated tests/checks pass and the exact result is recorded;
- the diff has been reviewed for regressions, accidental files, secrets, dependency/license issues and unrelated changes;
- relevant Issues and docs reflect reality;
- remaining manual/environmental verification is explicitly stated.

A task is not done merely because code was committed, an agent says it finished or an issue checkbox was ticked.
