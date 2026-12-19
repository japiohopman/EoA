import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";

const [html, css, main, game, controls] = await Promise.all([
  readFile(new URL("../index.html", import.meta.url), "utf8"),
  readFile(new URL("../src/style.css", import.meta.url), "utf8"),
  readFile(new URL("../src/main.js", import.meta.url), "utf8"),
  readFile(new URL("../src/game.js", import.meta.url), "utf8"),
  readFile(new URL("../src/controls.js", import.meta.url), "utf8")
]);

test("HUD contains only the contextual action, selection and minimap surfaces", () => {
  assert.match(html, /id="hover-info"/);
  assert.match(html, /id="command-grid"/);
  assert.match(html, /id="selection-panel"/);
  assert.match(html, /id="minimap"/);
  assert.match(html, /id="command-feedback"[^>]*role="status"/);
  assert.match(html, /id="match-result"[^>]*role="status"[^>]*aria-live="assertive"[^>]*hidden/);
  assert.match(html, /id="restart-match"[^>]*type="button"/);
  assert.match(html, /id="game-help"[^>]*aria-label="Quick match controls"/);
  assert.match(html, /Destroy the enemy Town Center\./);
  assert.match(html, /id="dismiss-game-help"[^>]*type="button"/);

  for (const obsolete of [
    "INTERACTION",
    "COMMAND",
    "STATUS &amp; NOTIFICATIONS",
    "EVENT LOG",
    "CLICK TO MOVE",
    "minimap-legend",
    "event-log",
    "scenario-status",
    "map-hint",
    "world-loading"
  ]) {
    assert.ok(!html.includes(obsolete), `obsolete HUD content remains: ${obsolete}`);
  }
});

test("HUD uses a compact top bar and derives bottom height from three square action rows", () => {
  assert.match(css, /grid-template-rows:\s*42px minmax\(0, 1fr\) calc\(14\.43vw \+ 42px\)/);
  assert.match(css, /grid-template-rows:\s*42px minmax\(0, 1fr\) calc\(16\.22vw \+ 31px\)/);
  assert.match(css, /@media \(max-width: 1050px\) and \(max-height: 620px\)[\s\S]*?grid-template-rows:\s*38px minmax\(0, 1fr\) calc\(16\.22vw \+ 31px\)/);
  assert.match(css, /grid-template-columns:\s*repeat\(5, minmax\(0, 1fr\)\)/);
  assert.match(css, /grid-template-rows:\s*repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(css, /\.command-grid\s*\{[^}]*grid-template-columns:\s*repeat\(5, minmax\(0, 1fr\)\);[^}]*grid-template-rows:\s*repeat\(3, minmax\(0, 1fr\)\)/s);
  assert.match(css, /\.action-slot\s*\{[^}]*width:\s*100%;[^}]*height:\s*auto;[^}]*aspect-ratio:\s*1\s*\/\s*1;/s);
  assert.match(css, /\.action-slot-empty\s*\{[^}]*aspect-ratio:\s*1\s*\/\s*1;/s);
  assert.ok(!css.includes("17vh"));
  assert.ok(!css.includes("minmax(0, 1fr) 112px"));
  const desktopSide = (220 + (1280 - 758) * (0.95 / 3.95) - 30) / 5;
  const desktopHudHeight = 0.1443 * 1280 + 42;
  assert.ok(Math.abs(desktopHudHeight - (3 * desktopSide + 37)) < 1);

  const narrowSide = (210 + (800 - 680) / 3.7 - 24) / 5;
  const narrowHudHeight = 0.1622 * 800 + 31;
  assert.ok(Math.abs(narrowHudHeight - (3 * narrowSide + 29)) < 1);
  assert.match(css, /\.nav-tool img\s*\{[^}]*width:\s*23px;[^}]*height:\s*23px;/s);
  assert.match(css, /--wood-dark:\s*#392719/);
});

test("world hover identifies units, buildings and resource nodes", () => {
  assert.match(main, /function updateHover\(pointer\)/);
  assert.match(main, /function entityLabel\(entity\)/);
  assert.match(main, /function resourceNodeLabel\(node\)/);
  assert.match(main, /hoverInfo\.classList\.toggle\("is-visible", Boolean\(label\)\)/);
});

test("the resource world shows finite reserves, depleted-source remnants and work-action tools", () => {
  assert.match(main, /function drawResourceRemnant\(remnant\)/);
  assert.match(main, /function drawResourceWorkAction\(unit, point\)/);
  assert.match(main, /RESOURCE_GATHERING_DEFINITIONS\[task\?\.resourceType\]/);
  assert.match(main, /node\.maxAmount \?\? node\.amount/);
  assert.match(main, /game\.resourceRemnants/);
  assert.match(main, /withered-bush/);
  assert.match(main, /depleted-gold-vein/);
});

test("selected Villagers send a fixed-tick GatherResources order from a visible resource marker", () => {
  assert.match(main, /const selectedVillagers = state\.selectedIds\.filter/);
  assert.match(main, /dispatchPlayerCommand\("GatherResources", \{[\s\S]*?unitIds: selectedVillagers,[\s\S]*?nodeId: node\.id/);
  assert.match(main, /function findResourceNodeAt\(pointer\)/);
  assert.match(main, /const hitRadius = Math\.max\(15, 13 \* state\.zoom\)/);
  assert.match(main, /berries: "Berry Bush"/);
  assert.match(main, /tree: "Tree"/);
  assert.match(main, /gold: "Gold Ore"/);
  assert.match(main, /stone: "Stone Ore"/);
  assert.ok(!main.includes("game.assignResource("));
  assert.ok(!main.includes("Voedsel verzamelen"));
  assert.ok(!main.includes("Hout verzamelen"));
});


test("production rejections show the specific reason without a generic command prefix", () => {
  assert.match(main, /commandResult\.type === "QueueUnit"/);
  assert.match(main, /addEvent\(commandResult\.type === "QueueUnit"\s*\?\s*commandResult\.reason/);
});

test("a selected unit shows an explicit reason when its individual move route is blocked", () => {
  assert.match(main, /entity\.order\?\.blockedReason/);
  assert.match(main, /Movement blocked · \$\{entity\.order\.blockedReason\}/);
});

test("rejected actions show a short-lived status cue without restoring an event log", () => {
  assert.match(main, /function addEvent\(message\)[\s\S]*?feedback\.classList\.add\("is-visible"\)/);
  assert.match(main, /window\.setTimeout\([\s\S]*?2600/);
  assert.match(css, /#command-feedback\.is-visible\s*\{\s*display:\s*block;\s*\}/);
});

test("camera and zoom changes refresh the build preview from the last pointer position", () => {
  assert.match(main, /lastPointer:\s*null/);
  assert.match(main, /function refreshHoverFromLastPointer\(\)/);
  assert.match(main, /refreshHoverFromLastPointer\(\);/);
  assert.match(main, /function handleMinimapClick\(event\)[\s\S]*?refreshHoverFromLastPointer\(\);/);
});

test("world camera edge-scrolls smoothly on all four viewport edges", () => {
  assert.match(main, /getEdgeScrollCameraDelta/);
  assert.match(main, /function updateEdgeScroll\(elapsedMs\)/);
  assert.match(main, /updateEdgeScroll\(elapsedMs\);/);
  assert.match(main, /Math\.min\(Math\.max\(0, elapsedMs\), 50\) \/ 1000/);
  assert.match(main, /if \(!state\.lastPointer \|\| state\.pointerDown\) return;/);
  assert.match(main, /camera\.x = Math\.max\(0, Math\.min\(MAP_SIZE, camera\.x \+ delta\.x\)\);/);
  assert.match(main, /camera\.y = Math\.max\(0, Math\.min\(MAP_SIZE, camera\.y \+ delta\.y\)\);/);
  assert.match(main, /window\.addEventListener\("blur"/);
  assert.match(controls, /export function getEdgeScrollCameraDelta/);
  assert.match(controls, /screenShiftX/);
  assert.match(controls, /screenShiftY/);
});

test("combat HUD exposes distinct Offence/Defence stances and per-unit recognition/weapon range rings", () => {
  assert.match(main, /SetCombatStance/);
  assert.match(main, /offenceButton\?\.setAttribute\("aria-pressed"/);
  assert.match(main, /defenceButton\?\.setAttribute\("aria-pressed"/);
  assert.match(main, /label: "Offence"/);
  assert.match(main, /label: "Defence"/);
  assert.match(main, /drawUnitCombatRadii/);
  assert.match(main, /recognitionRadius/);
  assert.match(main, /attackRange/);
  assert.match(css, /\.action-slot\[aria-pressed="true"\]/);
});

test("selected production buildings show an editable five-slot queue with per-item cancellation", () => {
  assert.match(main, /function updateProductionQueueDisplay\(entity\)/);
  assert.match(main, /production-queue-items/);
  assert.match(main, /Production queue · \$\{queue\.length\}\/5/);
  assert.match(main, /Cancel \$\{name\} in production queue/);
  assert.match(css, /\.production-queue-items/);
  assert.match(css, /\.production-queue-item\[data-status="training"\]/);
});

test("selected Villagers send a GatherResources command from a visible resource marker", () => {
  const clickHandler = main.slice(main.indexOf("function handleWorldClick(event)"), main.indexOf("function pointerPosition(event)"));
  const resourceHit = clickHandler.indexOf("const node = selectedVillagers.length ? findResourceNodeAt(pointer) : null;");
  const command = clickHandler.indexOf('dispatchPlayerCommand("GatherResources"');
  const entityHit = clickHandler.indexOf("const nearest = findEntityAtPointer(pointer);");
  assert.ok(resourceHit >= 0 && command > resourceHit && entityHit > command);
  assert.match(main, /function findResourceNodeAt\(pointer\)/);
  assert.match(main, /const hitRadius = Math\.max\(15, 13 \* state\.zoom\)/);
});

test("voice feedback uses Web Audio and accepted fixed-tick commands", () => {
  assert.match(main, /soundController\.play\("villager\.selected", \{ entityId: nearest\.id \}\)/);
  assert.match(main, /pendingMoveAcknowledgements\.set\(result\.command\.sequence/);
  assert.match(main, /pendingGatherAcknowledgements\.set\(result\.command\.sequence/);
  assert.match(main, /soundController\.play\("villager\.move\.accepted"\)/);
  assert.match(main, /soundController\.play\("villager\.gather\.accepted"\)/);
  assert.match(main, /soundController\.unlock\(\)/);
  assert.match(main, /await soundController\.configure\(await response\.json\(\)\)/);
});


test("the browser game enables fixed-tick opponent combat and renders a persistent win/loss result", () => {
  assert.match(main, /opponentAiEnabled:\s*true/);
  assert.match(main, /aiDecisionIntervalTicks:\s*20/);
  assert.match(main, /state\.matchStatus = game\.status/);
  assert.match(main, /matchResult\.dataset\.outcome = game\.status/);
  assert.match(css, /#match-result\[hidden\]\s*\{\s*display:\s*none;/);
  assert.match(css, /\.match-result-card/);
});


test("the match result screen can restart a fresh browser session", () => {
  assert.match(main, /querySelector\("#restart-match"\)[\s\S]*?window\.location\.reload\(\)/);
  assert.match(css, /\.match-result-card button\s*\{/);
  assert.match(css, /\.match-result-card button:focus-visible\s*\{/);
});


test("the first-match controls hint can be dismissed without mutating match state", () => {
  assert.match(main, /querySelector\("#dismiss-game-help"\)[\s\S]*?help\.hidden = true/);
  assert.match(css, /#game-help\[hidden\]\s*\{\s*display:\s*none;/);
  assert.match(css, /\.game-help-heading button:focus-visible/);
});


test("Barracks expose contextual Bow and Sword production actions", () => {
  assert.match(main, /entity\.type === "barracks" && !entity\.construction/);
  assert.match(main, /label: "Train Sword Unit"/);
  assert.match(main, /unitType: "swordsman"/);
  assert.match(main, /label: "Train Bow Unit"/);
  assert.match(main, /unitType: "archer"/);
  assert.match(main, /Training \$\{unitName\}/);
});


test("group selection uses three fixed rows with per-unit HP overlays inside each portrait", () => {
  assert.match(css, /\.selection-units\s*\{[^}]*grid-auto-flow:\s*column;[^}]*grid-template-rows:\s*repeat\(3,\s*40px\)/s);
  assert.match(css, /\.unit-portrait\s*\{[^}]*position:\s*relative;[^}]*overflow:\s*hidden;/s);
  assert.match(css, /\.unit-health-track\s*\{[^}]*position:\s*absolute;[^}]*bottom:\s*3px;/s);
  assert.match(main, /function appendUnitHealthMeter\(portrait, unit\)/);
  assert.match(main, /portrait\.dataset\.unitId = String\(unit\.id\)/);
  assert.match(main, /appendUnitHealthMeter\(portrait, unit\)/);
  assert.match(main, /for \(const portrait of document\.querySelectorAll\("#selection-panel \.unit-portrait\[data-unit-id\]"\)\)/);
  assert.match(main, /updateUnitHealthMeter\(document\.querySelector\("#selection-panel \.entity-portrait"\), entity\)/);
});

test("building preview draws every footprint tile and reflects placement validity", () => {
  assert.ok(main.includes("getBuildingFootprintTiles(state.buildMode, anchor.x, anchor.y)"));
  assert.ok(main.includes("for (const tile of tiles)"));
  assert.ok(main.includes('const fill = canPlace ? "rgba(111, 190, 105, .22)" : "rgba(210, 77, 65, .25)"'));
  assert.ok(game.includes("getBuildingFootprintTiles(type, x, y, footprint)"));
  assert.ok(game.includes("isBuildableTerrainTile(tile.x, tile.y)"));
});

test("construction renderer reveals a foundation, rising walls, doorway and roof from build progress", () => {
  assert.match(main, /getBuildingConstructionVisual\(progress\)/);
  assert.match(main, /const wallHeight = height \* stage\.wallProgress/);
  assert.match(main, /const roofHeight = 18 \* stage\.roofProgress/);
  assert.match(main, /Temporary scaffolding remains visible/);
  assert.match(main, /building\.construction\.progressSeconds \/ building\.construction\.workRequiredSeconds/);
});

test("right-clicking an enemy with a combat-only group attacks; ground right-click still moves", () => {
  assert.match(main, /createAutomaticAttackCommand/);
  const clickHandler = main.slice(main.indexOf("function handleWorldClick(event)"), main.indexOf("function pointerPosition(event)"));
  const rightClick = clickHandler.indexOf("if (event.button === 2)");
  const attack = clickHandler.indexOf("dispatchPlayerCommand(attackCommand.type, attackCommand.fields)");
  const move = clickHandler.indexOf('dispatchPlayerCommand("MoveUnits"');
  assert.ok(rightClick >= 0 && attack > rightClick && move > attack);
  assert.match(main, /selectedCombatUnits/);
  assert.match(main, /selectionSize: state\.selectedIds\.length/);
  assert.match(html, /right-click the ground to move or an enemy to attack/);
});

test("game pointer uses original CUR assets and targets enemies contextually", async () => {
  assert.ok(css.includes('cursor: url("../public/assets/cursor/Cursor.cur"), default;'));
  assert.ok(css.includes('cursor: url("../public/assets/cursor/Hand.cur"), pointer;'));
  assert.ok(css.includes('cursor: url("../public/assets/cursor/Hammer.cur"), crosshair;'));
  assert.ok(css.includes('cursor: url("../public/assets/cursor/Sword.cur"), crosshair;'));
  assert.ok(css.includes('cursor: url("../public/assets/cursor/Axe.cur"), crosshair;'));
  assert.ok(css.includes('cursor: url("../public/assets/cursor/Unavailable.cur"), not-allowed;'));
  assert.ok(main.includes('function setGameCursorMode(mode = "select")'));
  assert.ok(main.includes('canBuildHere ? "build" : "unavailable"'));
  assert.ok(main.includes('showResource && selectedVillager ? "gather"'));
  assert.ok(main.includes("canAttackWithSelection"));
  assert.match(main, /isAutomaticAttackTargetEligible\(entity, hoveredEntityKind\)/);
  assert.match(main, /canAttackHoveredTarget && canAttackWithSelection/);
  assert.match(main, /: state\.attackMode \? "attack"/);
  assert.ok(main.includes("getPrototypeVisualFamily(unit)"));
  assert.doesNotMatch(main, /gameCanvas\.style\.cursor\s*=/);

  const expected = [
    ["Cursor.cur", 0, 0],
    ["Hand.cur", 0, 0],
    ["Hammer.cur", 0, 16],
    ["Sword.cur", 0, 0],
    ["Axe.cur", 3, 6],
    ["Unavailable.cur", 0, 6]
  ];
  for (const [filename, hotspotX, hotspotY] of expected) {
    const file = await readFile(new URL(`../public/assets/cursor/${filename}`, import.meta.url));
    assert.equal(file.readUInt16LE(0), 0, `${filename} reserved header`);
    assert.equal(file.readUInt16LE(2), 2, `${filename} cursor file type`);
    assert.equal(file.readUInt16LE(4), 1, `${filename} image count`);
    assert.equal(file.readUInt16LE(10), hotspotX, `${filename} hotspot X`);
    assert.equal(file.readUInt16LE(12), hotspotY, `${filename} hotspot Y`);
    assert.equal(file[6], 32, `${filename} image width`);
    assert.equal(file[7], 32, `${filename} image height`);
  }
});
