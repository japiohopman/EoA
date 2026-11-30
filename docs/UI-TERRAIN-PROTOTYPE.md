# EoA UI and terrain prototype — first implementation slice

## What this slice implements

- A top resource/status bar in the agreed order: Wood → Food → Gold → Stone → Units.
- A bottom HUD divided into three panels: left interaction/commands, centre status and notifications, right minimap.
- An isometric play area between the top bar and bottom HUD.
- Runtime loading of `public/assets/isometric-terrain-nature-tiles/manifest.json`.
- 64×32 (`size_192`) ground tiles, using the manifest's base variants and the declared 16-mask transitions.
- A small reproducible sample map with grass, dirt paths/clearing and a pond.
- Manifest-backed nature props, placed using their `foot` pivots and depth-sorted with world objects.
- Camera fit, keyboard pan, wheel zoom and minimap click-to-pan.
- A first contextual command panel for the currently implemented prototype entities. Villager commands expose Food/Wood gathering, movement, stop and house placement; Town Center exposes Villager training.

## Important boundaries

- This is a presentation/map vertical slice, not a final 0.1 ruleset or finished RTS simulation.
- The current `SimGame` remains the prototype simulation. This change does not approve its inherited Spearman role, prices, combat, AI or victory logic.
- The unit Body/Shadow preview is used for the existing Villager Idle art; unsupported unit art remains visibly a prototype fallback.
- The terrain source PNGs remain reference/sample assets pending issue #6. This first rendering step uses them to validate scale, manifest paths and transition logic; the final EoA painted-over artwork will replace these paths.
- The 28×28 map is a renderer smoke-test map, not the approved 0.1 scenario dimensions.

## Controls

- Left click: select an owned unit/building.
- Right click: move selected units.
- Use the interaction panel to choose a Villager command, then click a resource or map location as prompted.
- Mouse wheel: zoom.
- WASD or arrow keys: pan.
- Click the minimap: move camera to that location.

## Validation

Run `npm test`. The terrain tests check all 16 corner masks, supported transition resolution, the demo map's terrain-pair coverage, isometric world projection and minimap projection.
