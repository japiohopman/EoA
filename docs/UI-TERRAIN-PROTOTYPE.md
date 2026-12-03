# EoA UI and terrain prototype — first implementation slice

## Implemented

- Top navigation with resource/status slots in this order: Wood → Food → Gold → Stone → Units.
- The current age is centred in the navigation; the starting display is **DARK AGE**.
- Five SVG menu icons on the right, ordered from the right edge leftwards: Menu, Diplomacy, Chat, Technology Tree, Objectives.
- Initial three-panel HUD prototype (left interaction/commands, centre status/event log, right minimap); this original presentation was simplified in the UI cleanup on 2026-12-02 and is no longer the target layout.
- Isometric world viewport between the top navigation and bottom HUD.
- Runtime terrain manifest loading from `public/assets/isometric-terrain-nature-tiles/manifest.json`.
- 64×32 (`size_192`) ground tiles with manifest-backed base variants and the declared 16-mask grass/dirt and grass/water transitions.
- A 64×64 renderer smoke-test map with a dirt path/clearing and pond; this is not the approved 0.1 scenario.
- Nature props placed by manifest `foot` pivots and depth-sorted with world objects.
- Player-start camera focus at zoom 1.15, explicit full-map overview with `0`, WASD/arrow-key pan, mouse-wheel/keyboard zoom (`+` / `=`, `-`) and minimap click-to-pan. Off-screen terrain tiles are culled.
- Click selection of one owned unit/building and drag-box selection of multiple owned units; enemy units are excluded. Selected groups can receive right-click move orders.
- Existing Unarmed, Bow and Sword Idle/Walk Body/Shadow sheets use 12 FPS for Idle and 16 FPS for Walk, using all 16 direction variants. Legacy Spearman prototype entities use Sword/Bow art only as temporary visual stand-ins; this is not the final 0.1 roster.
- Unit movement uses a shared prototype speed of 0.40 world tiles per second, down from 2.2. Formation assembly and travel use the same speed. The Walk cycle plays at 16 FPS while Idle, Attack and Death remain at 12 FPS; movement speed is unchanged.
- Sprite facing is calculated from the 2:1 isometric screen projection before selecting a directional sheet; screen-east and screen-west clicks therefore select east/west-facing sprites rather than logical-grid diagonals.
- While moving, the unit's facing vector is refreshed from its actual position delta every simulation tick. Formation assembly and attack approach therefore cannot keep an outdated direction; attack-facing only takes over after the unit reaches range and enters Attacking.
- A new Move command cancels the previous attack state and resets its approach/timing fields; after reaching the destination, the unit returns to Idle. Stop also clears the active intent.
- The legacy generic unit figure is removed. If a valid Body/Shadow sprite pair is not loaded, the renderer does not draw the old placeholder figure.
- Contextual prototype commands for Villager move, Food/Wood gathering, stop and house placement; Town Center can train Villagers.
- Automated Node tests and a GitHub Actions workflow for JavaScript syntax checks and `npm test`.

## Resource atlas — canonical implementation

The owner-provided sprite sheet is `public/assets/ui/resorce-ui.webp` (the repository directory is lowercase `ui`). Its intrinsic dimensions are 1024×762 px, giving six 512×254 px cells arranged as two columns by three rows.

| Resource/status | Atlas cell |
|---|---:|
| Wood | (0, 0) |
| Food / meat | (0, 1) |
| Gold | (0, 2) |
| Stone ore | (1, 0) |
| Units | (1, 1) |
| Shared decorative frame | (1, 2) |

The five resource cells are rendered directly by `src/style.css` as two CSS sprite-sheet background layers using the same atlas:
- `background-size: 200% 300%` scales the complete 2×3 atlas to a single cell-sized viewport.
- The first background layer is the shared frame at `100% 100%`; CSS paints the first background layer on top.
- The second background layer selects the resource cell using its per-slot `--resource-cell-position`.
- The frame's transparent centre reveals the resource image beneath it.
- Resource slots use `padding: 0` and `overflow: hidden`. The amount is live HTML text, positioned 5 px from the right edge.
- Compact slot dimensions are 56.4×28 CSS px, preserving the atlas cell's 512:254 aspect ratio.
- The strip is left-aligned and ends before the centred Age display. It does not stretch across the navigation.
- The CSS URL is relative to `src/style.css`: `../public/assets/ui/resorce-ui.webp`.

Do not recreate the sprite using JavaScript, canvas, or separately positioned full-atlas image elements. The CSS sprite backgrounds above are the working implementation confirmed by the owner.

## Controls

- Left click: select an owned unit or building.
- Drag with the left mouse button: select all owned units inside the visible rectangle.
- Right click: move the selected unit/group.
- Select a Villager and left-click a resource node directly to assign the matching current prototype gather target; there is no intermediate text gather button. The current compatibility simulation still credits resources through its legacy path and does not yet implement the approved carrying/deposit economy.
- Mouse wheel and keyboard: zoom.
- `+` / `=`: zoom in; `-`: zoom out; `0`: fit the map.
- WASD or arrow keys: pan.
- Click the minimap: move the camera to that location.

## Boundaries and pending work

- This is a presentation/input slice, not a finished RTS simulation or approved 0.1 ruleset.
- The existing `SimGame` remains a temporary compatibility simulation behind the fixed-tick adapter. The browser uses explicit passive practice-mode options; this does not approve a final AI profile, unit roster, combat rules or victory logic.
- Selection IDs are presentation state. Movement/formation orders remain authoritative commands in the fixed-tick simulation; selection itself remains client state.
- The current 64×64 terrain map is a larger renderer/exploration smoke-test fixture, not the final scenario or approved 0.1 map size.
- Fog of War is not implemented by this slice.  Later visibility/exploration must be stored in logical world/tile coordinates; zooming and panning cannot reveal hidden terrain or entities.
- The Sword/Bow practice entities are explicitly test fixtures. They do not approve Spearman/Bow/Sword gameplay roles or the final 0.1 roster.
- Terrain and unit images remain temporary visual references for the later EoA paint-over workflow; provenance and distribution review remains in issue #6.
- Building art and unsupported unit art remain prototype placeholders.
- The five SVGs are navigation visual anchors; their full menu/panel behavior is not yet implemented.
- Renderer selection (Canvas 2D versus a dedicated renderer), browser build pipeline and browser-level automated smoke tests remain tracked in issue #12.

## Verification

Run `npm test`. The GitHub Actions workflow runs syntax checks for the browser modules and the full Node test suite on pull requests and pushes to `main`.


## Passive combat practice mode — PR #34

The browser prototype starts in **OEFENSTAND · vijand passief**:
- Enemy AI production/raids are disabled for this browser scenario.
- Legacy ambient proximity damage is disabled; enemies and buildings cannot automatically damage the player base.
- The initial lineup contains temporary Sword and Bow practice units for the player, plus passive Sword and Bow target units for the enemy. These are test fixtures only; they do not decide the 0.1 unit roster.
- Select a Sword or Bow practice unit, press **Aanvallen**, then left-click an enemy practice unit. The selected unit approaches until it reaches its temporary attack range, then plays its matching Attack sheet.
- Sword and Bow have separate temporary test profiles (damage, range, impact delay and repeat interval). Those values exist only to make the current animations and command flow testable; they are not approved gameplay balance.
- A hit is applied by the fixed-tick combat adapter, never by animation completion. At zero HP the target enters `Dying`, plays the matching one-shot Death sheet and is removed after a tick-counted presentation/lifecycle interval.
- A new Move or Stop command cancels an active test attack.
- The sandbox contains no enemy retaliation, no building damage, no final projectiles and no final combat rules.

Controls:
1. Select the **Sword test unit** or **Bow test unit**.
2. Click **Aanvallen** in the left interaction panel.
3. Left-click one of the enemy units to designate the target.
4. The attacker approaches, attacks on fixed ticks and repeats while the target remains alive.
5. Use **Verplaatsen** or **Stop** to replace/cancel the attack order.

This is a manual combat-animation and command-flow test harness, not the finished combat system.


## Group movement and formation preview — PR #34

The reverse-engineering basis is `reverse_engineering/game_mechanics/formations.md`; implementation caveats are recorded in `docs/FORMATIONS-PROTOTYPE.md`.

- A multi-unit right-click no longer assigns the clicked coordinate to every selected unit.
- Eligible Sword/Bow practice units temporarily use Line Formation: Sword (subformation 2, melee test classification) is in front of Bow (subformation 3, ranged test classification).
- A move farther than 10 tiles switches to a narrow marching column.
- Military members assemble, then travel as one group along a shared straight-line path and arrive on the same tick.
- Villagers stay out of military formations and move independently to separate approach points.
- Multiple units attacking one target receive separate approach positions.
- Training searches a free spawn position instead of stacking new units at the Town Center.

The source uses verified `GroupID`/`LineID`, unit dimensions and a row-count algorithm. The current Bow/Sword metadata and 0.9-tile spacing are practice-only placeholders, one row per subformation is used, and obstacle-aware group pathfinding is not implemented. Do not treat this as full AoE2 formation parity or the approved 0.1 formation rules.


## Compact contextual HUD cleanup — 2026-12-02

The first HUD's permanent explanatory copy was removed:
- no INTERACTION/COMMAND, STATUS & NOTIFICATIONS/EVENT LOG, or MINIMAP/CLICK TO MOVE headings;
- no event-log list, practice-mode headline, initial terrain/map messages, minimap legend or permanent camera/selection instruction;
- empty selection leaves both the action area and selection panel empty;
- multiple selected units show square portraits only; one selected entity shows relevant identity, role and health;
- the minimap uses the full right panel canvas without a heading or text legend;
- the previous map instruction area is now a compact hover label for the object beneath the pointer;
- selecting a Villager and clicking a berry/tree/Gold/Stone resource node directly assigns the matching existing prototype resource task;
- the 5×3 action palette uses square image buttons with the agreed first-row positions and Stop at row 2 column 5. Actions without a supported prototype behavior remain disabled rather than pretending to work.
- the top bar is 42 px high on the baseline layout (38 px on short viewports), and menu SVGs are constrained to fixed 23 px boxes; UI colors now use a warmer wood/leather/parchment/bronze direction.

This is still a UI/prototype interaction slice. The direct resource assignment uses the existing legacy SimGame.assignResource() path; it is not the final deterministic carrying/deposit implementation tracked by economy issues #14/#15. Repair and Enter Building icons are shown disabled until their actual commands exist. The final renderer choice remains open in Issue #12.


## Square action-grid height rule — 2026-12-02

The previous 15–18% screen-height target is superseded. The bottom HUD must now be sized from the actual width of the left action panel: five equal square columns by three equal square rows, plus the necessary gaps, inner/outer padding and panel borders. The centre selection panel receives the same height and uses its remaining space for entity identity and the HP/status display. At narrow viewports, recalculate from the narrow layout's column proportions instead of shrinking the grid into rectangular buttons. The short-viewport rule must not reintroduce a fixed 112 px HUD row.


## Review follow-ups — 2026-12-03

- Rejected training, placement and simulation commands show a short-lived status cue only when an action fails; no persistent event log is restored.
- Build-preview hover coordinates are recomputed from the last pointer position after camera pans, zoom changes, minimap navigation and viewport resizing, so the preview follows the same pointer position used by placement.
- A hit on a unit or building takes priority over a nearby resource node when a Villager is selected. Clicking the resource itself still assigns the existing prototype gather target.
- Each populated and empty action-grid slot explicitly uses a 1:1 aspect ratio; the 5×3 positions remain unchanged.
