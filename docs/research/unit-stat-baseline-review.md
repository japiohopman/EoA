# Unit-stat baseline review

> Status: research comparison only — **not an approved EoA balance profile**
> Reviewed: 2026-11-28
> Related decisions: [Issue #1](https://github.com/japiohopman/EoA/issues/1), [Issue #2](https://github.com/japiohopman/EoA/issues/2), [Issue #6](https://github.com/japiohopman/EoA/issues/6)

## 1. Sources inspected

The existing repository already contains four AoE2-era unit tables:

- [Age of Kings CSV](../../reverse_engineering/unit_stats/unit_stats_aok.csv)
- [Age of Conquerors CSV](../../reverse_engineering/unit_stats/unit_stats_aoc.csv)
- [Forgotten Empires CSV](../../reverse_engineering/unit_stats/unit_stats_fe.csv)
- [African Kingdoms CSV](../../reverse_engineering/unit_stats/unit_stats_afr.csv)
- [Combined Markdown tables and source note](../../reverse_engineering/unit_stats/unit_stats.md)

The Markdown file attributes the combined tables to a post by Leif Ericson on [AoK Heaven](http://aok.heavengames.com/university/game-info/stat-tables/units-table/). The data represents historical edition snapshots, not a verified current Definitive Edition rules export.

The separate `unit_stats_aoe.csv` and `unit_stats_aoe.txt` files concern **Age of Empires I**. They are outside the AoE2 rules baseline and must not be used to set EoA 0.1 unit values.

## 2. Values observed in the four AoE2 tables

The following two rows were compared across the Age of Kings, Age of Conquerors, Forgotten Empires and African Kingdoms CSVs. Their listed base values are identical in all four files.

| Field | Villager | Spearman |
|---|---:|---:|
| Age in source table | I | II |
| Hit points | 25 | 45 |
| Attack | 3 | 3 |
| Attack type | Melee | Melee |
| Reload time (table value) | 2.0 | 3.0 |
| Melee armour | 0 | 0 |
| Pierce armour | 0 | 0 |
| Line of sight | 4 | 4 |
| Range | 0 | 0 |
| Movement speed (table value) | 0.8 | 1.0 |
| Training time (table value) | 25 | 22 |
| Cost in source table | 50 Food | 35 Food + 25 Wood |

These are **observed source-table values only**. This document does not approve them as EoA runtime values or claim that they match the current DE build.

### Attack bonuses vary by edition

The base Spearman row does not carry exactly the same bonus categories in every source table:

- Age of Kings lists Cavalry, Elephant and Building bonuses.
- Age of Conquerors, Forgotten Empires and African Kingdoms list additional categories including Camel, Ship and Eagle.

This is a concrete reason not to flatten different editions into one supposedly universal Spearman definition. For EoA 0.1, Cavalry, Elephants, Ships and Eagles are outside the proposed roster; their bonuses should not be implemented just because they appear in a historical table. The Building bonus also needs a deliberate EoA design decision and testing rather than automatic import.

## 3. Candidate role notes — not a roster decision

### Villager

A suitable first-pass role is the core worker:

- gathers Food and Wood;
- carries resources in an individual inventory;
- returns to a valid drop-off to deposit them;
- constructs Houses and Barracks;
- can be selected and given movement/work commands.

The historical source row gives us a useful comparison point for HP, movement, attack and production time. It does not describe EoA's gather capacity, gather rate, carrying states, construction work rate or drop-off behavior. Those need separate EoA rules and tests.

### Spearman — historical comparison candidate only

The source row is useful for understanding the fields a melee combat definition may need, but this research note does **not** select Spearman for EoA 0.1. The current reviewed unit art contains Bow and Sword attack families and no confirmed Spearman-specific visual family. The final combat roster and roles must be decided in Issue #1.

- receives movement and attack-target orders;
- fights enemy units at melee range;
- gives both sides a simple, symmetrical military option in the first scenario.

Because the 0.1 roster is still open, no conclusion about the Spearman's role, bonuses or balance should be carried into runtime definitions. If a Spearman is later selected, its art coverage and gameplay purpose must be decided explicitly.

## 4. Recommended use in EoA

Use these tables in three limited ways:

1. **Comparison and sanity checking:** compare proposed EoA values with the historical rows and record why EoA differs.
2. **Test-case design:** use the listed attributes to identify the minimum fields the unit definition and combat tests must cover.
3. **Research leads:** where a value matters, verify it independently against a named edition/build or choose a deliberate EoA value.

Do not directly copy the historical rows into the `eoa-0.1` runtime profile yet. All final costs, hit points, damage, reload intervals, movement speeds and training times remain unapproved until the project owner approves the rules profile and the provenance/licensing review is resolved.

## 5. Provenance and licensing boundary

A repository comparison on 2026-11-28 found 57 matching files between EoA's `reverse_engineering/` directory and OpenAge's `doc/reverse_engineering/` directory. Fifty-three matching Git blobs are identical; the other four unit-stat CSVs differ only by LF/CRLF line endings and have identical text after normalization. The unit-stat material reviewed here is therefore content-equivalent to the corresponding OpenAge material at the inspected refs.

This comparison does not establish who originally authored or copied the files, or when. OpenAge's repository identifies its applicable code/documentation license as GPL-3.0-or-later unless an exception or other license is stated. The status of this EoA material must be resolved under Issues #2 and #6 before it is treated as clean-room source material for redistribution or direct incorporation.

This review records what is already present in the EoA repository and how to assess it. It is not a blanket legal conclusion. Prefer independent verification from appropriately licensed/public sources for the final EoA rules profile.
