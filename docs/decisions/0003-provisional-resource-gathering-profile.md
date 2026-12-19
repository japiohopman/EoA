# Provisional EoA resource-gathering profile

- **Status:** Implemented provisionally for first-match playtesting; final balance is not approved.
- **Date:** 2026-12-19
- **Related issues:** [#15 — four-resource gathering and logistics](https://github.com/japiohopman/EoA/issues/15), [#21 — opponent economy and combat AI](https://github.com/japiohopman/EoA/issues/21), [#23 — full local match acceptance](https://github.com/japiohopman/EoA/issues/23)
- **Implementation:** [PR #88](https://github.com/japiohopman/EoA/pull/88)

## Purpose

Replace the earlier near-instant, single-marker gathering prototype with a finite, readable and deliberately time-based first-match economy. The figures below are **EoA prototype tuning choices**. They are not extracted from, or claims about, a particular Age of Empires II release.

The values exist to give the first browser playtest a consistent baseline. They must be tuned from actual play, costs, map distances and opponent pacing before the ruleset can be called final.

## Mirrored first-match source fields

Each side receives the same mirrored field of 20 independently depletable source nodes:

| Source | Resource | Nodes per side | Reserve per node | Total reserve per side |
|---|---:|---:|---:|---:|
| Berry bush | Food | 4 | 90 | 360 |
| Tree | Wood | 8 | 70 | 560 |
| Gold vein | Gold | 4 | 180 | 720 |
| Stone deposit | Stone | 4 | 180 | 720 |

The source IDs and coordinates are mirrored between the player and opponent. Each source stores its current amount and initial maximum amount. Exhausted sources leave the active economy and navigation/building occupancy, while a visible stump, withered bush or depleted ore remnant remains at the location. Nature decoration placements are also authored in the scenario rather than hidden in the renderer; the first-match layout regression enforces at least three tiles between each decoration and every active source on both sides (PR #90).

The first-match profile does not currently regrow or respawn depleted sources. Whether Food bushes should regrow or be replaced is deliberately left open for playtesting and a later rules decision.

## Gathering and carrying

The fixed-tick simulation uses a 10-unit personal carry capacity and separate work rates:

| Work action | Resource | Units per second | Time for a full 10-unit load |
|---|---:|---:|---:|
| Picking berries | Food | 0.80 | 12.5 seconds |
| Chopping a tree | Wood | 0.55 | ~18.2 seconds |
| Mining gold | Gold | 0.45 | ~22.2 seconds |
| Mining stone | Stone | 0.40 | 25 seconds |

These times cover only gathering at the source. Walking to the source, walking back and unloading add more time. The work rates advance on the authoritative 20 Hz simulation ticks; animation/render frequency does not create resources.

Gold and Stone still require a completed same-team Mining Camp before a gather order can be accepted. The Town Center remains the universal drop-off. Cargo stays in the Villager's inventory until it is deposited; it is not credited directly to the shared stockpile while the Villager is working or travelling.

## Presentation

PR #88 adds temporary procedural EoA Canvas source silhouettes, a remaining-reserve gauge, resource-specific work labels, and small picking/chopping/mining action overlays. Exhausted sources leave visible remnants.

These visuals are not final art. Dedicated original resource sprites and true directional Villager work animations remain an art task. An automated scenario test now guards a minimum three-tile centre-distance between decorative props and all active resource nodes. Browser verification is still required to check rendered sprite bounds, marker hit targets and whether the sources/action feedback remain visually clear at normal zoom.

## Opponent targets

The opponent's provisional stockpile targets were aligned to the available mirrored reserves: Food 550, Wood 550, Gold 450 and Stone 450. Worker allocation and strategic priorities remain simple and require full-match playtesting. The AI does not receive resource grants or use a faster simulation rate.

## Known gaps — not solved by this profile

- The rates, carry capacity, reserves, source counts and field spacing are not final balance; they need manual browser playtesting.
- Berry regrowth/replacement is not implemented.
- Stone can be gathered, but it does not yet have a meaningful spending use in the current production/construction cost definitions.
- Dedicated source sprites and complete chopping/foraging/mining animations are not yet integrated.
- The full economy still needs a cost/progression pass so every resource has a meaningful acquisition and spending role through a complete match.
- Opponent worker allocation, strategic priorities and repeated-trip pacing need real-match tuning.

## Verification

PR #88 and its post-merge `main` run passed **208/208 automated tests**. Tests verify mirrored finite source fields, fixed-tick full-load gathering durations for each resource, depletion/remnant handling and the existing cargo/deposit safety rules. PR #90 and its post-merge `main` run passed **209/209 tests**, including the three-tile decorative-prop clearance check.

A green Node test suite does not prove that the browser visuals read well, that the gathering pace feels good, or that the game economy is balanced. Those remain open manual acceptance checks under Issues #15 and #23.
