========================================================================
THIS IS A FREE SAMPLE - thank you for downloading it!
The full version: Stone Kingdom - Medieval Castle Pixel Buildings ($5.99)
  https://antahonist.itch.io/stone-kingdom-medieval-castle-pixel-buildings
Bundle: Pixel City Builders Bundle - 36 isometric packs, $17.99
  https://itch.io/s/204451
Everything: Greatest Bundle of All (everything in the store, $39.99)
  https://itch.io/s/202099
Double-click "Get the full pack.url" in this folder to open the page.
A short rating or comment on the itch page helps a lot.
========================================================================

FREE ISOMETRIC TERRAIN & NATURE - by Antahonist
==============================================

Seamless isometric ground tiles, corner autotiles and nature props on the same 2:1 grid as Neon City, Soviet City,
Spooky Town, Arcane Quarter, Edo Town and Stone Kingdom (one 3.3 m cell = 64 x 32 px diamond, small size 32 x 16).

WHAT IS IN THE BOX
------------------
tiles_192/, tiles_96/              12 ground tiles: grass, dry grass, dirt, mud, sand, snow, cobble, flagstone, gravel,
                                   water, farmland, wooden floor. Grass, dry grass, dirt, mud, sand and snow: 4 variants.
transitions_192/, transitions_96/  14 corner autotile sets x 16 tiles: grass/dirt, grass/cobble, grass/sand, grass/gravel,
                                   grass/flagstone, grass/farmland, grass/mud, grass/water, sand/water, dirt/cobble,
                                   dry grass/dirt, snow/dirt, snow/cobble, snow/water
nature_192/, nature_96/            10 props (small and large rock, boulders, pebbles, bush, large bush, grass tuft, flowers,
                                   log, stump) x 4 turns (_r0.._r3) x 3 seasons (summer, autumn, winter)
manifest.json                      every file, plus the foot pivot of every nature prop
preview/                           the store images

TILES
-----
Every tile is a 64 x 32 PNG (32 x 16 small). Place tile (col, row) at screen (32 * (col - row), 16 * (col + row)).
Tiles share edges exactly - no gaps, no seams.

AUTOTILES (corner / Wang)
-------------------------
File <a>__<b>_NN.png: NN = NW*8 + NE*4 + SE*2 + SW*1, where a corner is 1 if it is terrain <b>, 0 if <a>.
NN = 0 is all <a>, NN = 15 is all <b>. Keep a corner map one larger than the tile map and pick each tile from its
four corners. Works with Godot / Tiled corner terrain sets.

NATURE PROPS
------------
Place by the foot pivot in manifest.json; Y-sort by the foot. Winter props carry snow, autumn bushes turn orange.

FULL TOWNS ON THE SAME GRID
---------------------------
Pixel City Builders Bundle: https://itch.io/s/204451
All free tools: https://itch.io/c/8172397/tools

TESTED
------
A map assembled only from these files is in preview/ (no gaps, clean transitions). Not tested inside Godot, Unity,
GameMaker or Tiled (standard PNG on a 2:1 isometric grid).

LICENSE
-------
See LICENSE.txt - free for commercial and non-commercial games.
If the pack helped your game, a rating on the itch.io page helps a lot.
