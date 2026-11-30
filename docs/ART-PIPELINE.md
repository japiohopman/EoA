# EoA Art Pipeline — first prototype

> Status: initial technical experiment, 2026-11-28. This is a preview contract, not a final renderer or production asset standard.

## Purpose

Use existing example assets to prove the visual workflow before creating original EoA art. The long-term art direction remains open. Example assets are references/placeholders and must remain replaceable without changing simulation rules.

## Art Lab

Open `/art-lab.html` while running the existing local server:

```bash
npm start
```

Then visit [http://127.0.0.1:4173/art-lab.html](http://127.0.0.1:4173/art-lab.html).

The Art Lab is deliberately isolated from the existing game and simulation. The unit preview loads the existing example assets directly from the repository's `public/assets/x180p_unit_hero/` directory. It does not upload, persist, duplicate or modify those files. A terrain reference image can still be selected locally in the browser.

## Observed unit asset layout

The owner identified the Body/Shadow naming convention and the repository folders were checked for the eleven clips currently exposed in the Art Lab:

| Clip | Repository folder | Grid | Frames |
|---|---|---:|---:|
| Idle · Unarmed | `Idle_Unarmed` | 4 × 4 | 16 |
| Walk Forward · Unarmed | `WalkForward_Unarmed` | 6 × 4 | 24 |
| Idle · Bow (ranged) | `Idle_Bow` | 4 × 4 | 16 |
| Walk Forward · Bow (ranged) | `WalkForward_Bow` | 6 × 4 | 24 |
| Idle · Sword | `Idle_Sword` | 4 × 4 | 16 |
| Walk Forward · Sword | `WalkForward_Sword` | 6 × 4 | 24 |
| Attack · Bow | `Attack_Bow` | 6 × 4 | 24 |
| Attack · Sword | `Attack_Sword` | 6 × 4 | 24 |
| Death · Bow | `Death_Bow` | 6 × 5 | 30 |
| Death · Sword | `Death_Sword` | 6 × 5 | 30 |
| Death · Unarmed (Gatherer / Villager) | `Death_Unarmed` | 6 × 5 | 30 |

Each clip has separate Body and Shadow PNGs for each direction. The filenames follow the pattern:

- `<Clip>_Body_<angle>.png`
- `<Clip>_Shadow_<angle>.png`

The Attack directories use 6×4 sheets (1080×720 pixels, 24 frames). The three Death directories use 6×5 sheets (1080×900 pixels, 30 frames). The 000° Body/Shadow pairs were checked for both Attack variants and all three Death variants. The Art Lab uses the explicit grid for each clip and validates that both layers have matching dimensions and are divisible by the grid.

The inspected asset filenames include 16 angles, in 22.5-degree steps:

| Angle | Direction | Angle | Direction |
|---:|---|---:|---|
| 000° | N | 180° | S |
| 022° | NNE | 202° | SSW |
| 045° | NE | 225° | SW |
| 067° | ENE | 247° | WSW |
| 090° | E | 270° | W |
| 112° | ESE | 292° | WNW |
| 135° | SE | 315° | NW |
| 157° | SSE | 337° | NNW |

The eight principal directions N, NE, E, SE, S, SW, W and NW are therefore available, as well as the eight intermediate directions. The Art Lab lets the user choose any of the 16 angles and any of the eleven clips above.

## Preview controls and limits

The preview supports:

- Choosing Idle or Walk Forward for Unarmed, Bow or Sword.
- Choosing Attack for Bow or Sword, and Death for Bow, Sword or Unarmed (Gatherer / Villager).
- Choosing one of 16 viewing directions.
- Scrubbing 16 Idle frames, 24 Walk/Attack frames, or 30 Death frames.
- Playing Idle, Walk and Attack loops continuously; Attack keeps looping while the game reports the unit as Attacking. Death plays once and holds on its last frame. Attack timing and damage remain simulation-owned, never animation-frame-owned.
- Toggling Body and Shadow independently.
- Inspecting the selected Body sheet with a highlighted frame.
- Loading a local terrain image into the separate terrain preview.

The current pivot guide is only a visual reference, not a measured foot anchor. The preview does not yet infer animation timing, transparent padding, hitboxes, pivots or production rendering rules. Animation playback is presentation-only and must never advance or mutate authoritative simulation state.

## Terrain example

The terrain manifest defines 64×32 tiles at its 192 size and 32×16 at its 96 size. Keep the manifest as the source of truth for tile names, transition masks and file paths; do not hardcode a parallel terrain catalogue in gameplay code.

## Next technical checks

1. Verify frame alignment across Body/Shadow pairs and all 16 directions in the browser.
2. Determine a stable per-animation pivot/foot anchor and whether it is shared by every frame.
3. Test terrain tile alignment and transition-mask ordering in a small map preview.
4. Define an asset provenance record (source, creator, license, attribution, modifications and checksum) before shipping third-party examples.

## Asset policy

No proprietary AoE2 assets are to be used. The existing third-party sampler/terrain files are examples only. Check issue #6 before redistributing, shipping, or adding any third-party files to the production bundle. The user's own original EoA assets can replace the examples later without changing the preview/import contract.

## Relationship to architecture

- Issue #12 owns the renderer and browser build-pipeline decision.
- Issue #19 owns the first controllable Villager slice.
- Issue #5 owns simulation/presentation/command boundaries.
- Issue #6 owns asset provenance and license policy.

This Art Lab is a small, reversible experiment. It does not select PixiJS, Vite, TypeScript or a final renderer.


## Work-action and resource UI art planning — 2026-11-30

### Current unit art readiness

The currently reviewed unit art provides:
- **Villager / Unarmed:** Idle and Walk Forward, plus the previously inspected Unarmed Death set.
- **Bow-equipped unit:** Idle, Walk Forward, Attack and Death.
- **Sword-equipped unit:** Idle, Walk Forward, Attack and Death.

These are visual asset families, not a final 0.1 gameplay roster. No Spearman-specific art family has been confirmed in the reviewed set. Issue #1 must decide which combat unit roles are actually in scope before unit definitions and production rules are frozen.

### Missing work-action and resource-world visuals

Dedicated Villager work animations and matching resource-world sprites are not yet available for:
- Woodcutting: chopping action and tree/resource visuals for the cut/felling interaction.
- Mining: mining action and mineable stone/ore visuals.
- Hunting: hunting action and huntable animal/resource visuals.

For each activity selected for 0.1, decide between creating original EoA art, using an explicitly temporary placeholder, or deferring the activity. Idle/Walk animations do not substitute for the missing work-action presentation.

### Resource/status UI sheet — owner-described, pending repository sync

Jaap described a local asset at `public/assets/UI/resorce-ui.webp` (filename spelling as supplied). Its layout is **2 columns × 3 rows**:

| Position | Cell content |
|---|---|
| Row 1, column 1 | Wood |
| Row 1, column 2 | Stone ore |
| Row 2, column 1 | Meat / Food |
| Row 2, column 2 | Units |
| Row 3, column 1 | Gold |
| Row 3, column 2 | UI window/panel overlay that can be placed over the other five cells |

Resource icons are aligned to the left, leaving space on the right for numeric quantities. The Units cell is a UI/status slot rather than a resource; the panel/window is an overlay element rather than another resource.

**Verification status:** the file was not found on GitHub `main` when this note was written. Its layout is recorded from the owner's description only; file dimensions, exact cell bounds, transparency and slicing still need to be verified after it is committed/pushed.

The UI's Stone and Gold cells do not change the approved 0.1 resource decision: Food and Wood are the only active 0.1 resources so far. The other cells may be reserved for a later profile or kept hidden/disabled in the first release. The Meat/Food image does not decide the Food-gathering mechanic by itself.


## Reference-guided paint-over workflow — 2026-11-30

The owner confirmed the intended art workflow for both units and terrain: use the existing sample assets as temporary visual underlays/reference guides, then redraw/paint over the complete visible artwork in the original EoA art style. This is a rotoscope-like reference-guided workflow, not recolouring, tinting, compositing or shipping the sample images.

### What may be carried forward
- Use unit sheets to study pose, silhouette, direction, timing, proportions, body/shadow separation and frame layout.
- Use terrain tiles to study the 2:1 diamond geometry, cell scale, adjacency, transition composition and nature-prop placement.
- Preserve the required *technical contract* where useful: logical grid dimensions, the documented corner-mask ordering for the map/terrain algorithm, deterministic transition selection, and explicit foot-anchor coordinates.
- Create new EoA pixel artwork for every final visible unit, terrain tile, transition and nature prop. The final images must be fully redrawn; no unchanged source pixels, source-image layers or source-image composites are to remain in shipped EoA art.

### Runtime and provenance separation
- Source sample images are reference material, not final runtime artwork. Do not make gameplay/rendering depend on their original PNG paths.
- The sample assets currently live below `public/assets/`; because public assets may be served or copied into a build, isolate or exclude reference-only source files from distributable builds before any public release.
- Record the source, creator, stated license, attribution and the fact that the files were used as paint-over references.
- A full redraw is the chosen artistic workflow, but is not by itself a legal clearance. Issue #6 must verify whether the source terms permit this reference/paint-over method and distribution of the resulting artwork. Do not claim rights have been cleared until that review is complete.


## Runtime sprite preview and larger exploration viewport — 2026-11-30

The first live renderer slice now uses the existing Idle/Walk sprite sheets rather than drawing a single frozen frame:
- Idle: 4×4, 16 frames; Walk Forward: 6×4, 24 frames.
- All Body/Shadow pairs and 16 direction suffixes are used for Unarmed, Bow and Sword.
- Animation is presentation-only at 12 FPS, matching the Art Lab's selected preview default; it does not advance or mutate simulation state.
- While a unit moves, its world-space target vector selects the nearest one of the 16 directional sheet files. The last facing is retained in client presentation state while idle.
- The legacy prototype's Villager uses Unarmed. Existing legacy `spearman` entities use Sword for the player's sample and Bow for the enemy sample **only as render-only stand-ins to inspect both art families**. This mapping does not approve Spearman, Bow or Sword as the 0.1 gameplay roster and does not change game rules.
- The renderer preview map is enlarged from 28×28 to 64×64 tiles. The initial viewport starts at the player Town Center with a 1.15 gameplay zoom; pressing `0` remains an explicit full-map overview. The complete map is not fitted into the viewport during normal startup.
- Terrain rendering culls off-screen tiles. Camera zoom is presentation state; later Fog of War visibility/exploration must be computed in logical world/map coordinates and must not change when zooming or panning.

This remains a prototype rendering slice. The 64×64 map is a smoke-test world size, not the final 0.1 scenario dimensions; the starting scenario, unit roster, vision radii and gameplay values remain separate decisions.


## Sprite-sheet availability versus live-game integration — 2026-11-30

**Important distinction:** the sprite sheets have not been deleted. They remain present in both `main` and the PR #33 feature branch. Each of the eleven reviewed clip folders contains 32 images: Body and Shadow for all 16 directions.

| Clip family | Grid / frames | Asset status | Live-game status on the PR #34 practice branch |
|---|---:|---|---|
| Idle Unarmed | 4×4 / 16 | Present, 16 directions, Body/Shadow | Wired and animated |
| Walk Forward Unarmed | 6×4 / 24 | Present, 16 directions, Body/Shadow | Wired and animated |
| Idle Bow | 4×4 / 16 | Present, 16 directions, Body/Shadow | Wired as a render-only visual family |
| Walk Forward Bow | 6×4 / 24 | Present, 16 directions, Body/Shadow | Wired as a render-only visual family |
| Idle Sword | 4×4 / 16 | Present, 16 directions, Body/Shadow | Wired as a render-only visual family |
| Walk Forward Sword | 6×4 / 24 | Present, 16 directions, Body/Shadow | Wired as a render-only visual family |
| Attack Bow | 6×4 / 24 | Present, 16 directions, Body/Shadow | Connected for manual practice attacks only; final combat rules remain open |
| Attack Sword (melee presentation) | 6×4 / 24 | Present, 16 directions, Body/Shadow | Connected for manual practice attacks only; final combat rules remain open |
| Death Bow | 6×5 / 30 | Present, 16 directions, Body/Shadow | Connected for practice-mode death previews only; final death rules remain open |
| Death Sword | 6×5 / 30 | Present, 16 directions, Body/Shadow | Connected for practice-mode death previews only; final death rules remain open |
| Death Unarmed / Villager | 6×5 / 30 | Present, 16 directions, Body/Shadow | Connected for practice-mode death previews only; final death rules remain open |

The Art Lab can preview Idle, Walk, Attack and Death independently, in all 16 directions. That proves the assets can be previewed; it does not mean the live game has those behavior states connected.

The merged PR #33 renderer initially selected only Idle and Walk. PR #34 adds a passive browser practice mode that can issue an explicit `AttackUnits` command for test-only Sword/Bow entities. The fixed-tick adapter selects the corresponding one-shot Attack clip, applies temporary test damage at a fixed-tick impact point, transitions a defeated target to `Dying`, selects the matching Death sheet and removes it after a tick-counted interval. The legacy automatic nearby-damage loop and enemy AI are disabled in this browser practice mode. This is a visual/command-flow harness only: it does not establish final combat balance, AI, projectile travel, attack classes or the approved 0.1 unit roster.

**Required next integration:** replace the test-only Sword/Bow profiles and contained adapter with the approved #1/#8 data definitions and the full #18 combat model. Keep the current authority rule: attack timing/damage and death cleanup remain simulation-owned; animation never causes damage or decides when a unit dies.
