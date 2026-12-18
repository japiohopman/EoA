# EoA — project brief

**Owner:** Jaap  
**Purpose:** personal hobby project and game-jam game  
**Primary goal:** build a game Jaap genuinely wants to play.

## The game we are making

EoA is an Age of Empires II-style real-time strategy game. The intended feel is a recognizable classic RTS: an isometric world, workers, four resources, building placement and construction, unit production, armies, tactical combat and a credible opponent.

This is allowed to be a fan-style clone in gameplay feel and loop. It is not a commercial product plan. We do not need a marketplace, mobile client, account system, online services or a commercial-scale architecture.

The first useful delivery is one complete, replayable local match against an AI on one map. The target is fun and recognizably AoE-like, not exhaustive parity with every AoE2 edition or feature.

## Product priorities

1. **Playability first:** the player can start a match, understand the goal, gather, build, train, fight, win or lose and replay.
2. **Good game feel:** responsive selection/orders, clear feedback, readable units and buildings, satisfying animation/audio, sensible pacing and a useful camera.
3. **A credible opponent:** progressively improve from the current combat responder to an opponent that gathers, builds, trains and fights without hidden resource cheats.
4. **Practical delivery:** run locally from a fresh clone, keep automated regression coverage and make game-jam packaging possible.
5. **Architecture that supports iteration:** clear ownership boundaries and explicit state transitions, without building a complex framework before it is needed.

## Current scope baseline

The current delivery target is one offline human-versus-AI scenario, with a Town Center-based win/loss condition. The player-facing prototype already includes:
- an isometric Canvas 2D world and compact HUD;
- Villagers, provisional Bow/Sword combat presentations and unit movement/selection;
- Food, Wood, Gold and Stone gathering with carrying/depositing;
- worker-driven construction and a Town Center Villager queue;
- target-based prototype combat, a combat-only opponent and a replayable result screen.

These are implementation facts, not proof that every feature is balanced or manually accepted. See `PROJECT_STATUS.md`.

## Flexibility: decisions can change

Earlier rules, milestone plans, issues, architecture notes and technical choices were made while we were still discovering what we wanted. They are useful history, not permanent constraints.

Reassess them whenever:
- the current game is more complex than the value it delivers;
- an implementation choice slows down the game-jam target;
- a different approach clearly makes the game more fun or easier to maintain;
- a new tool such as Gemini CLI/REA or a better local workflow becomes available;
- Jaap changes the product direction.

Record important changes and update stale issues/docs. Do not silently leave old requirements in place.

## Cost and platform constraints

- The core game must be playable locally in a desktop browser without network access beyond loading the local app.
- Do not require paid mobile APIs, mobile builds, hosting, accounts, databases, telemetry or subscriptions.
- Prefer local tools and free/open-source software. Optional hosting may be useful for sharing, but must never be required to play.
- Do not incur paid agent/API/service costs or buy assets without Jaap's approval.

## Assets and rights

The project may use visual references and locally available game files for private research where the owner is entitled to access them. Do not commit commercial game executables or proprietary extracted assets, or include third-party material in public builds, unless the applicable terms allow that exact use. Non-commercial intent alone does not grant redistribution rights. For public/game-jam distribution, use original or appropriately licensed assets and record provenance.

## What is deliberately not a priority right now

Multiplayer, ranked play, matchmaking, accounts, online persistence, mobile apps, campaigns, multiple civilizations, exhaustive technology trees, random-map generation and large-scale modding are not game-jam blockers. Revisit only when the core match justifies them.

## Success test

A person who loves classic AoE2 can launch EoA locally, understand the objective without a long manual, make meaningful economic and military choices, play a complete match against an opponent, and want to play again.
