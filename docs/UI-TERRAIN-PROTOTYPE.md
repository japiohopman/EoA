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


## Resource UI sprite sheet and first-slice controls — owner clarification, 2026-11-30

### Resource/status strip

The top-left E / EOA wordmark is removed. The header uses five equal resource/status slots in this order: **Wood → Food → Gold → Stone → Units**. Each slot is built from two layers taken from the owner's `public/assets/ui/resorce-ui.webp` atlas:
1. The corresponding resource/status cell as the base layer.
2. The same sixth UI-window/frame cell placed over it as the decorative brown/gold overlay.

The atlas was described as 2 columns × 3 rows:
- Row 1: Wood (left), Stone ore (right).
- Row 2: Meat/Food (left), Units (right).
- Row 3: Gold (left), UI window/frame overlay (right).

The icon/art stays aligned left with the quantity on the right. Do not add a separate E/EOA badge, duplicate glyph icon or text label over the art. The owner gave sprite-cell notation examples: Wood uses `0_0` with frame `0_5`; Food uses `0_1` with frame `0_5`. Preserve these identifiers in atlas-slicing notes rather than guessing different cell IDs.

Use a readable classic serif UI-number style for the quantities (initial CSS stack: Palatino Linotype / Book Antiqua / Georgia) with tabular numerals so changing counts do not shift their alignment. Verify the final type size, weight, frame crop and cell aspect ratio against the actual WebP before calling the visual design final.

**Asset path verified:** the file exists in the PR branch at the case-sensitive path `public/assets/ui/resorce-ui.webp` (34,818 bytes). Use the lowercase `ui` directory in runtime URLs. The separate navigation SVGs live under `public/assets/UI/nav/`. The Node test suite checks that the exact resource atlas path exists.

### Unit selection and camera controls — first playable slice, not deferred

- A left-click selects one owned unit or building.
- Dragging a visible rectangle across the world selects all owned units whose screen positions fall inside it; enemy units are excluded.
- The rectangle is visibly drawn while dragging. The selected units can be commanded together with a right-click move order.
- Selection IDs remain client/presentation state; they are not stored in the simulation's authoritative state.
- Keyboard zoom is available without the mouse wheel: `+` / `=` or numpad `+` zoom in; `-` or numpad `-` zoom out; `0` resets the camera to fit the map. WASD/arrow keys pan. Mouse-wheel zoom may remain as an additional input.
- The interaction panel's command area and notification event log must remain scrollable/reachable at 1024×768 and shorter supported viewports.

This selection rectangle and keyboard zoom are part of the initial player-control foundation. They are not deferred to the later expanded RTS-controls milestone.


## Native-size top navigation and age indicator — owner clarification, 2026-11-30

- Resource atlas cells must render at their intrinsic pixel dimensions. Never stretch the 2×3 WebP atlas to fill a responsive resource card.
- On atlas load, validate that the source dimensions divide exactly into two columns and three rows. Use `naturalWidth / 2` and `naturalHeight / 3` as the source cell dimensions, then apply one shared scale factor (at most 1) based on the available left-column width and a compact 28px target height. This deliberately keeps the five resource counters visually small within the navigation row.
- Crop each resource by exact negative pixel offsets from the original atlas dimensions; overlay cell (column 1, row 2) on every resource cell. Scale the complete atlas and its crop offsets by the same factor to preserve the original aspect ratio.
- Resource order is Wood, Food, Gold, Stone ore, Units. The first source cells are (0,0), (0,1), (0,2), (1,0), (1,1) respectively; overlay is (1,2). Quantities sit right-aligned in the blank right side of each cell.
- The resource strip is left-aligned and content-sized, not stretched across the entire navigation width. Remove the E/EOA wordmark.
- Centre the current age display in the navigation. The starting age is **DARK AGE**.
- Put five matching SVG navigation icons on the right. From the right edge moving left: Menu, Diplomacy, Chat, Technology Tree, Objectives. Their SVG source files live in `public/assets/UI/nav/`.
- The navigation icons in this slice are visual menu anchors; their full panel behavior is tracked separately and is not implied complete by adding the icon artwork.
- The actual WebP atlas is present in the branch at `public/assets/ui/resorce-ui.webp`; the runtime loader must use this exact case-sensitive path and derive cell width/height from the image.


## Resource cell compositing correction — 2026-11-30

The checked-in WebP atlas is 1024×762 px: 512×254 px per cell. The resource slots are compactly scaled to a maximum 28 px cell height with the original 2:1-ish aspect ratio preserved.

Render each slot in one clipped canvas at device-pixel ratio:
1. Draw the resource's own atlas cell (Wood 0,0; Food 0,1; Gold 0,2; Stone 1,0; Units 1,1).
2. Draw atlas cell (1,2), the common brown/gold window frame, over the resource. The frame uses alpha transparency, so the icon remains visible through its window while the decorative border sits on top.
3. Render the quantity as live HTML text above the canvas, right-aligned in the blank part of the panel.

The canvas uses exact source rectangles and preserves image proportions. Keep this explicit order: resource → transparent frame → quantity.


## Resource atlas rendering fallback — 2026-11-30

The resource atlas is rendered using two native HTML image elements per resource slot rather than Canvas 2D:
- The source image element is positioned at the negative atlas-cell offset for the selected resource cell.
- The second source image element is positioned at cell 6 and layered above it as the decorative frame.
- The outer slot clips both full-atlas images to one compact, proportionally-scaled cell.
- Quantities remain normal HTML text above both layers.
- Runtime tries both case-sensitive paths `public/assets/UI/resorce-ui.webp` and `public/assets/ui/resorce-ui.webp` because Windows file lookup may hide case mismatches that Linux/Render exposes.
- On successful load the resource strip receives `data-atlas-status="loaded"`; on failure it receives `data-atlas-status="error"` and logs both attempted URLs.


## Resource UI restored as CSS sprite backgrounds — 2026-11-30

The five resource cells are now rendered directly by `src/style.css`, not generated in JavaScript:
- Two CSS background layers use the same atlas URL. The first/top layer is cell 6 at `100% 100%`; its transparent centre reveals the resource image from the second layer.
- `background-size: 200% 300%` scales the complete 2×3 atlas to exactly one cell's width and height, so the browser clips the selected cell in each `.resource-item`.
- Per-cell CSS positions map Wood (0%,0%), Food (0%,50%), Gold (0%,100%), Stone (100%,0%) and Units (100%,50%).
- Resource slots have `padding: 0`; live quantity text is absolutely positioned 5px from the right edge.
- Compact dimensions are 56.4×28 CSS px (matching the atlas cell aspect ratio), with the strip left-aligned and ending before the centered Age label.
- The runtime JavaScript atlas loader and its duplicate image/canvas layer approach have been removed.
- The CSS path is `../public/assets/ui/resorce-ui.webp`, relative to `src/style.css`; the static-server test requests `/public/assets/ui/resorce-ui.webp`.
