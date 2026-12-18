import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [html, css, main] = await Promise.all([
  readFile(new URL("../index.html", import.meta.url), "utf8"),
  readFile(new URL("../src/style.css", import.meta.url), "utf8"),
  readFile(new URL("../src/main.js", import.meta.url), "utf8")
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

test("selected Villagers send a GatherResources command from a visible resource marker", () => {
  const clickHandler = main.slice(main.indexOf("function handleWorldClick(event)"), main.indexOf("function pointerPosition(event)"));
  const resourceHit = clickHandler.indexOf("const node = selectedVillagers.length ? findResourceNodeAt(pointer) : null;");
  const command = clickHandler.indexOf('dispatchPlayerCommand("GatherResources"');
  const entityHit = clickHandler.indexOf("const nearest = findEntityAtPointer(pointer, world);");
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
