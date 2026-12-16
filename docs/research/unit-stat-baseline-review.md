# Unit-stat baseline review

> Status: historical research comparison only — **not an approved EoA balance profile**
> Last reconciled: 2026-12-01
> Related decisions: [Issue #1](https://github.com/japiohopman/EoA/issues/1), [Issue #2](https://github.com/japiohopman/EoA/issues/2), [Issue #6](https://github.com/japiohopman/EoA/issues/6)

## 1. Sources inspected

The repository contains four AoE2-era unit tables:

- [Age of Kings CSV](../../reverse_engineering/unit_stats/unit_stats_aok.csv)
- [Age of Conquerors CSV](../../reverse_engineering/unit_stats/unit_stats_aoc.csv)
- [Forgotten Empires CSV](../../reverse_engineering/unit_stats/unit_stats_fe.csv)
- [African Kingdoms CSV](../../reverse_engineering/unit_stats/unit_stats_afr.csv)
- [Combined Markdown tables and source note](../../reverse_engineering/unit_stats/unit_stats.md)

The combined Markdown file attributes the tables to a post by Leif Ericson on [AoK Heaven](http://aok.heavengames.com/university/game-info/stat-tables/units-table/). These are historical edition snapshots, not a verified current Definitive Edition rules export.

The separate unit_stats_aoe.csv and unit_stats_aoe.txt files concern **Age of Empires I**. They are outside the AoE2 rules baseline and must not be used to set EoA 0.1 unit values.

## 2. Historical values observed in the four AoE2 tables

The following Villager and Spearman base rows were compared across the Age of Kings, Age of Conquerors, Forgotten Empires and African Kingdoms CSVs. Their listed base values are identical in all four files.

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

These are observed source-table values only. They do not approve EoA runtime values or prove parity with a current DE build.

### Attack bonuses vary by edition

The historical Spearman row does not carry exactly the same bonus categories in every source table:

- Age of Kings lists Cavalry, Elephant and Building bonuses.
- Age of Conquerors, Forgotten Empires and African Kingdoms list additional categories including Camel, Ship and Eagle.

This is a reason not to flatten different editions into one supposedly universal Spearman definition. No bonus classes should enter EoA runtime data merely because they appear in one historical table.

## 3. Owner-provided Villager targets for EoA

On 2026-12-01, the owner specified these targets for the Villager gameplay/UI direction:

| Property | EoA target | Source-table comparison |
|---|---:|---|
| Hit points | 25 HP | Historical Villager row: 25 HP |
| Attack | 3 | Historical Villager row: 3 |
| Town Center training duration | 17 seconds | Historical Villager row: 25 seconds |

The EoA values above are owner-provided design targets, not a claim that the historical tables define EoA. The HP and attack values happen to match the reviewed historical rows; the 17-second training target intentionally differs from the historical 25-second table value.

Scope boundary:
- These targets apply to the Villager only.
- They do not select the combat roster or approve Spearman.
- They do not specify attack class, attack interval, armour, movement, costs, population use, gathering rates or construction work rate.
- The training duration must be enforced by the authoritative simulation/production queue (Issue #17), with tests. A UI countdown alone is not implementation.
- The historical 25-second value must not overwrite the owner-specified 17-second EoA target.

See [Decision 0001](../decisions/0001-ruleset-and-0-1-scope.md) and the [Issue #1 owner clarification](https://github.com/japiohopman/EoA/issues/1#issuecomment-7305419354).

## 4. Candidate role notes — not a roster decision

### Villager

A suitable first-pass role is the core worker:
- gathers only the resources approved for the active rules profile;
- carries resources in an individual inventory;
- returns to a valid drop-off to deposit them;
- constructs buildings selected for the approved scope;
- receives movement and work commands through the shared command boundary.

The historical source row does not describe EoA's gather capacity, gather rate, carrying states, construction work rate or drop-off behavior. Those require separate EoA decisions and tests.

### Spearman — historical comparison candidate only

The source row is useful for understanding fields a melee combat definition may need, but this research note does **not** select Spearman for EoA 0.1. The reviewed current art inventory contains Bow and Sword attack presentation families and no confirmed Spearman-specific visual family. The final combat roster and roles must be decided in Issue #1.

No Spearman role, bonus, cost, training time or balance value should be carried into EoA runtime definitions on the basis of this comparison.

## 5. Recommended use in EoA

Use these tables only for:
1. **Comparison and sanity checking:** compare proposed EoA values with historical rows and record why EoA differs.
2. **Test design:** identify candidate fields for unit definitions and simulation tests.
3. **Research leads:** where a value matters, verify it independently against a named edition/build or choose a deliberate EoA design value.

Do not directly copy historical rows into the eoa-0.1 runtime profile. All values not explicitly approved by the owner remain open.

## 6. Provenance and licensing boundary

A repository comparison on 2026-11-28 found 57 matching files between EoA's reverse_engineering/ directory and OpenAge's doc/reverse_engineering/ directory. Fifty-three matching Git blobs are identical; the other four unit-stat CSVs differ only by LF/CRLF line endings and have identical text after normalizing line endings. The reviewed unit-stat material is therefore content-equivalent to the corresponding OpenAge material at the inspected refs.

This comparison does not establish who originally authored or copied the files, or when. OpenAge's repository identifies its applicable code/documentation license as GPL-3.0-or-later unless an exception or other license is stated. The status of this EoA material must be resolved under Issues #2 and #6 before it is treated as clean-room source material for redistribution or direct incorporation.

This is a repository-level provenance observation, not a blanket legal conclusion. Prefer independent verification from appropriately licensed/public sources for the final EoA rules profile.
