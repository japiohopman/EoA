# Contributing to EoA

EoA is an early-stage game project. Small, reviewable changes and traceable decisions are more useful than large speculative rewrites.

## Before starting

1. Check the [open issues](https://github.com/japiohopman/EoA/issues) and use an existing issue where possible.
2. Confirm that the proposed change fits the agreed milestone. Gameplay implementation remains gated by the open M0 decisions in Issues #1, #2, #5 and #6.
3. For research changes, record the source, game edition/version, method, confidence and limitations. Do not present an unverified hypothesis as a confirmed game rule.

## Branch and pull request workflow

1. Start from an up-to-date `main`.
2. Create a focused branch, for example `docs/evidence-ledger`, `fix/drs-bounds-checks` or `feat/deterministic-command-queue`.
3. Keep the change limited to one coherent issue or closely related task.
4. Run the relevant tests and list the exact commands and results in the pull request description.
5. Open a pull request targeting `main`, link the issue, summarize the behavior/change and note any limitations or follow-up work.
6. Review the diff for accidental files, unsupported claims, secrets, proprietary assets and unrelated formatting changes before merging.

## Verification

Run the checks that are actually available:

```bash
npm test
```

The project does not yet have configured type-check, build, format or CI commands. See [the development guide](docs/DEVELOPMENT.md) and [Issue #7](https://github.com/japiohopman/EoA/issues/7). Add new verification commands to the guide when they are implemented and verified.

## Code, research and assets

- Keep the simulation independent of browser presentation as the architecture is established under Issue #5.
- Human and AI gameplay actions should eventually share the same validated command path; do not bypass the architecture decision.
- Do not copy source code from OpenAge or other projects into EoA. Study published architecture concepts and implement EoA's own design.
- Do not commit proprietary game assets, executable code, extracted payloads, or unlicensed third-party content.
- Record provenance and license information for any external dependency, document, image, sound or other asset.
- Existing reverse-engineering material is under provenance/licensing review. Consult Issues #2 and #6 before relying on or redistributing it.

## Review and merge

A pull request should be merged only after its scope is understood, relevant checks pass, and review comments are resolved or explicitly accepted. Keep issues current and close them only when their acceptance criteria are met.
