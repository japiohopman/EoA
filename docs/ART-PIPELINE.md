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
| Attack · Bow | `Attack_Bow` | auto / manual | auto-detected |
| Attack · Sword | `Attack_Sword` | auto / manual | auto-detected |
| Death · Bow | `Death_Bow` | auto / manual | auto-detected |
| Death · Sword | `Death_Sword` | auto / manual | auto-detected |
| Death · Unarmed (Gatherer / Villager) | `Death_Unarmed` | auto / manual | auto-detected |

Each clip has separate Body and Shadow PNGs for each direction. The filenames follow the pattern:

- `<Clip>_Body_<angle>.png`
- `<Clip>_Shadow_<angle>.png`

The six initial Idle and Walk Forward clips use the explicitly defined grids above. Attack and Death directories contain the same 16 direction angles and separate Body/Shadow PNGs; their exact frame grid is not assumed. The Art Lab first attempts to identify 4×4 or 6×4 from the image aspect ratio, then validates both images against the selected grid and requires identical total dimensions. If automatic identification is ambiguous, the user can choose 4×4 or 6×4 manually in the preview.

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
- Scrubbing 16 Idle frames, 24 Walk Forward frames, or the automatically/manual detected Attack and Death frames.
- Playing Idle/Walk loops continuously; Attack and Death play once and stop on their last frame.
- Toggling Body and Shadow independently.
- Inspecting the selected Body sheet with a highlighted frame.
- Loading a local terrain image into the separate terrain preview.

The current pivot guide is only a visual reference, not a measured foot anchor. The preview does not yet infer animation timing, transparent padding, hitboxes, pivots or production rendering rules. Animation playback is presentation-only and must never advance or mutate authoritative simulation state.

## Terrain example

The terrain manifest defines 64×32 tiles at its 192 size and 32×16 at its 96 size. Keep the manifest as the source of truth for tile names, transition masks and file paths; do not hardcode a parallel terrain catalogue in gameplay code.

## Next technical checks

1. Verify pixel dimensions, the Attack/Death auto-detected grid and frame alignment across representative Body/Shadow pairs and all 16 directions.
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
