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

The Art Lab is deliberately isolated from the existing game and simulation. It loads local image files in the browser; it does not upload them, persist them, or add dependencies. It previews a Body sheet, an optional matching Shadow sheet, and an optional terrain image.

## Initial sprite-sheet convention

The owner-provided example sheets use this layout:

- 6 columns × 4 rows.
- 24 frames per sheet.
- Body and Shadow are separate image layers and must use the same frame index and dimensions/layout.
- A frame sequence is presentation data; animation playback must never advance or mutate authoritative simulation state.
- The hero asset collection contains separate directional/animation assets; do not assume that the 4 rows are four directions. The Art Lab treats one loaded image as one 24-frame sequence.

The preview currently supports choosing a frame, looping at a selectable FPS, toggling Body/Shadow and inspecting the 24-cell grid. It does not yet infer animation names, direction angles, pivots, foot anchors, transparent padding or per-clip timing.

## Terrain example

The terrain manifest defines 64×32 tiles at its 192 size and 32×16 at its 96 size. Keep the manifest as the source of truth for tile names, transition masks and file paths; do not hardcode a parallel terrain catalogue in gameplay code.

## Next technical checks

1. Verify the actual pixel dimensions and frame alignment of representative Body/Shadow pairs.
2. Determine a stable per-animation pivot/foot anchor and whether it is shared by every frame.
3. Inspect the asset collection's direction naming and animation naming, then define a machine-readable manifest from observed files rather than guessing.
4. Test terrain tile alignment and transition-mask ordering in a small map preview.
5. Define an asset provenance record (source, creator, license, attribution, modifications and checksum) before shipping third-party examples.

## Asset policy

No proprietary AoE2 assets are to be used. The existing third-party sampler/terrain files are examples only. Check issue #6 before redistributing, shipping, or adding any third-party files to the production bundle. The user's own original EoA assets can replace the examples later without changing the preview/import contract.

## Relationship to architecture

- Issue #12 owns the renderer and browser build-pipeline decision.
- Issue #19 owns the first controllable Villager slice.
- Issue #5 owns simulation/presentation/command boundaries.
- Issue #6 owns asset provenance and license policy.

This Art Lab is a small, reversible experiment. It does not select PixiJS, Vite, TypeScript or a final renderer.
