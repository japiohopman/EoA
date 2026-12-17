# Timed production and construction prototype

This note describes the first playable implementation slice. It is not a final
0.1 balance approval.

## Unit production

- The Town Center can queue Villagers. Unapproved military roster entries are
  intentionally not added to the Barracks queue.
- The historical Villager row in
  `reverse_engineering/unit_stats/unit_stats.md` records 25 HP, 50 Food and a
  25-second training time across the referenced tables.
- EoA's existing prototype choice of **17 seconds** is kept as an explicit
  provisional override. The runtime Villager uses 25 HP and costs 50 Food.
- A production building holds up to five queue items. Cost is deducted when an
  item is accepted and one population slot is reserved for each queued item.
- Training advances only during fixed simulation ticks. If no valid spawn tile
  is available when training completes, the completed item stays in the queue
  as blocked and spawns when a tile becomes free.
- Cancelling an item currently refunds its full cost. This is a prototype
  policy, not a final ruleset decision.

## Building construction

- House, Barracks and Mining Camp placement creates an unfinished construction
  site. The selected Villager or Villagers travel to adjacent work tiles and
  contribute work over simulation ticks.
- Existing prototype costs are retained: House 25 Wood, Barracks 175 Wood and
  Mining Camp 50 Wood. These are not established by the unit-stat table and
  remain provisional.
- Current EoA work requirements are 25 work-seconds for a House, 80 for a
  Barracks and 40 for a Mining Camp. One assigned Villager contributes one
  work-second per simulation-second; each additional builder currently adds
  the same amount. These values/scaling are explicit prototype tuning only.
- The reverse-engineering note in
  `reverse_engineering/game_mechanics/build_speed.md` proposes a diminishing
  return formula, but Issue #14 marks that observation as insufficiently
  verified to hard-code. The prototype therefore uses the simpler transparent
  EoA rule above until the balance/mechanics decision is reviewed.
- Placement charges the cost once. Stop/move/retask pauses construction without
  deleting site progress; Villagers can be assigned again. A site grants no
  population, drop-off or production benefit until complete.
- The current placement validator still uses the prototype's coarse occupied
  tile check. Footprints, terrain and full placement preview remain in Issue
  #13.

## Remaining integration

- The 0.1 military roster and Barracks production options remain subject to
  Issue #1; no Spearman definition has been inferred from the current sprite
  placeholders.
- AI construction/production must be moved to the same validated commands in
  Issue #21. The current playable browser sandbox has AI disabled.
- Final unit/building values, cancellation refunds, queue capacity, spawn/rally
  behavior and multiple-builder scaling remain open for the balance pass.
