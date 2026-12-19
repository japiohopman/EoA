import { SimGame } from "./game.js";
import { createAutomaticAttackCommand, isAutomaticAttackTargetEligible } from "./client/attack-targeting.js";
import { findEntityAtScreenPoint } from "./client/entity-targeting.js";
import { getBuildingConstructionVisual } from "./building-visuals.js";
import { getBuildingFootprintTiles } from "./building-footprints.js";
import { UNIT_PRODUCTION_DEFINITIONS } from "./content/production-definitions.js";
import { COMBAT_STANCES, getUnitCombatDefinition } from "./content/combat-definitions.js";
import { RESOURCE_CARRY_CAPACITY, RESOURCE_GATHERING_DEFINITIONS } from "./content/resource-definitions.js";
import { FIRST_MATCH_SCENARIO } from "./content/scenarios/first-match.js";
import { createLegacySimulation } from "./legacy-simulation.js";
import { createFixedTickAccumulator } from "./client/fixed-tick-accumulator.js";
import {
  buildTerrainCells,
  createDemoCornerMap,
  miniMapToWorld,
  screenToWorld,
  worldToMiniMap,
  worldToScreen
} from "./terrain.js";
import { createSelectionRect, selectOwnedUnitsInRect } from "./selection.js";
import { createSoundController } from "./client/audio/sound-controller.js";
import { getEdgeScrollCameraDelta, getZoomKeyboardAction } from "./controls.js";
import {
  getIsometricFacingSuffix,
  getPrototypeVisualFamily,
  getSpriteAnimationFps,
  getSpriteFrameIndex,
  getSpriteSourceRect,
  getUnitSpriteClip,
  getSpriteSheetLayout
} from "./unit-sprites.js";

const gameCanvas = document.querySelector("#game");
const gameContext = gameCanvas.getContext("2d");
const miniCanvas = document.querySelector("#minimap");
const miniContext = miniCanvas.getContext("2d");
const game = new SimGame({ aiEnabled: false, ambientCombatEnabled: false, initialState: FIRST_MATCH_SCENARIO });
const soundController = createSoundController({
  onError: (error, context) => {
    console.warn("[EoA audio]", context, error);
    addEvent(`Audio unavailable: ${error.message}`);
  }
});


const TERRAIN_ROOT = "./public/assets/isometric-terrain-nature-tiles/";
const UNIT_ROOT = "./public/assets/x180p_unit_hero/";
const MAP_SIZE = FIRST_MATCH_SCENARIO.mapSize;
const DEFAULT_GAMEPLAY_ZOOM = 1.15;
const START_CAMERA = FIRST_MATCH_SCENARIO.camera;
const simulation = createLegacySimulation(game, {
  tickRate: 20,
  mapSize: MAP_SIZE,
  opponentAiEnabled: true,
  aiDecisionIntervalTicks: 20
});
const pendingMoveAcknowledgements = new Map();
const pendingGatherAcknowledgements = new Map();
const tickAccumulator = createFixedTickAccumulator(() => {
  const result = simulation.step();
  for (const commandResult of result.commandResults) {
    const pendingMove = pendingMoveAcknowledgements.get(commandResult.sequence);
    if (pendingMove) {
      pendingMoveAcknowledgements.delete(commandResult.sequence);
      const includesVillager = pendingMove.unitIds.some((id) =>
        game.units.some((unit) => unit.id === id && unit.type === "villager" && unit.team === "player")
      );
      if (commandResult.accepted && includesVillager) void soundController.play("villager.move.accepted");
    }
    const pendingGather = pendingGatherAcknowledgements.get(commandResult.sequence);
    if (pendingGather) {
      pendingGatherAcknowledgements.delete(commandResult.sequence);
      if (commandResult.accepted && pendingGather.unitIds.length) {
        void soundController.play("villager.gather.accepted");
      }
    }
    if (!commandResult.accepted) {
      addEvent(commandResult.type === "QueueUnit"
        ? commandResult.reason
        : `Opdracht ${commandResult.type} afgewezen: ${commandResult.reason}`);
    }
  }
  if (game.status !== state.matchStatus) {
    state.matchStatus = game.status;
    if (game.status !== "playing") {
      const matchResult = document.querySelector("#match-result");
      if (matchResult) {
        matchResult.dataset.outcome = game.status;
        matchResult.hidden = false;
        matchResult.querySelector("strong").textContent = game.status === "victory" ? "VICTORY" : "DEFEAT";
        matchResult.querySelector("span").textContent = game.status === "victory"
          ? "Enemy Town Center destroyed"
          : "Your Town Center was destroyed";
      }
    }
  }
}, { tickRate: simulation.tickRate, maxFrameDeltaMs: 250, maxTicksPerFrame: 5 });
const cornerMap = createDemoCornerMap(MAP_SIZE);
const camera = { ...START_CAMERA };
const state = {
  manifest: null,
  cells: [],
  zoom: DEFAULT_GAMEPLAY_ZOOM,
  buildMode: null,
  gatherMode: null,
  attackMode: false,
  hoveredTarget: null,
  hoverWorld: null,
  lastPointer: null,
  manualCamera: false,
  cameraInitialized: false,
  presentationTime: 0,
  unitFacing: new Map(),
  selectedIds: [],
  pointerDown: null,
  lastTime: performance.now(),
  lastSelectionKey: "",
  imageCache: new Map(),
  matchStatus: game.status,
};

let feedbackTimer = null;

const naturePlacements = FIRST_MATCH_SCENARIO.decorations.map(({ name, x, y }) => [name, x, y]);

function imageAt(url) {
  if (state.imageCache.has(url)) return state.imageCache.get(url);
  const image = new Image();
  state.imageCache.set(url, image);
  image.onload = () => { image.dataset.loaded = "true"; };
  image.onerror = () => { image.dataset.failed = "true"; };
  image.src = url;
  return image;
}

function assetUrl(path) {
  return TERRAIN_ROOT + path.replace(/^\//, "");
}

async function loadTerrain() {
  try {
    const response = await fetch(TERRAIN_ROOT + "manifest.json");
    if (!response.ok) throw new Error(`Manifest request failed (${response.status}).`);
    state.manifest = await response.json();
    state.cells = buildTerrainCells(state.manifest, cornerMap, MAP_SIZE, "size_192");
  } catch (error) {
    console.error("Terrain manifest could not be loaded.", error);
  }
}

async function loadSoundManifest() {
  try {
    const response = await fetch("./public/assets/sounds/sound-manifest.json");
    if (!response.ok) throw new Error(`Sound manifest request failed (${response.status}).`);
    await soundController.configure(await response.json());
  } catch (error) {
    console.warn("Sound manifest could not be loaded; voice feedback stays muted.", error);
  }
}

function resizeCanvas(canvas, context) {
  const rect = canvas.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.round(rect.width * ratio));
  canvas.height = Math.max(1, Math.round(rect.height * ratio));
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function focusStartingArea() {
  state.zoom = DEFAULT_GAMEPLAY_ZOOM;
  camera.x = START_CAMERA.x;
  camera.y = START_CAMERA.y;
  state.manualCamera = false;
  state.cameraInitialized = true;
}

function fitCamera() {
  const viewport = { width: gameCanvas.clientWidth, height: gameCanvas.clientHeight };
  if (!viewport.width || !viewport.height) return;
  state.zoom = Math.min(
    viewport.width / (MAP_SIZE * 64 * 1.03),
    viewport.height / (MAP_SIZE * 32 * 1.06)
  );
  camera.x = MAP_SIZE / 2;
  camera.y = MAP_SIZE / 2;
  state.manualCamera = true;
  state.cameraInitialized = true;
  refreshHoverFromLastPointer();
}

function resize() {
  resizeCanvas(gameCanvas, gameContext);
  resizeCanvas(miniCanvas, miniContext);
  if (!state.cameraInitialized) focusStartingArea();
  refreshHoverFromLastPointer();
}

function updateEdgeScroll(elapsedMs) {
  // Keep selection rectangles stable while the player is dragging the mouse.
  if (!state.lastPointer || state.pointerDown) return;
  const delta = getEdgeScrollCameraDelta(
    state.lastPointer,
    { width: gameCanvas.clientWidth, height: gameCanvas.clientHeight },
    state.zoom,
    Math.min(Math.max(0, elapsedMs), 50) / 1000
  );
  if (Math.abs(delta.x) + Math.abs(delta.y) <= 1e-10) return;

  camera.x = Math.max(0, Math.min(MAP_SIZE, camera.x + delta.x));
  camera.y = Math.max(0, Math.min(MAP_SIZE, camera.y + delta.y));
  state.manualCamera = true;
  refreshHoverFromLastPointer();
}

function worldPoint(col, row) {
  return worldToScreen(
    col,
    row,
    camera,
    { width: gameCanvas.clientWidth, height: gameCanvas.clientHeight },
    state.zoom
  );
}

function drawDiamond(context, x, y, width, height, fill, stroke = null) {
  context.beginPath();
  context.moveTo(x, y - height / 2);
  context.lineTo(x + width / 2, y);
  context.lineTo(x, y + height / 2);
  context.lineTo(x - width / 2, y);
  context.closePath();
  context.fillStyle = fill;
  context.fill();
  if (stroke) {
    context.strokeStyle = stroke;
    context.stroke();
  }
}

function fallbackTerrain(col, row, descriptor) {
  if (descriptor.kind === "transition") {
    return descriptor.terrain === "water" ? "#648f91" : descriptor.terrain === "dirt" ? "#92734f" : "#8da95b";
  }
  return descriptor.terrain === "water" ? "#648f91" : descriptor.terrain === "dirt" ? "#92734f" : "#8da95b";
}

function drawTerrain() {
  const width = gameCanvas.clientWidth;
  const height = gameCanvas.clientHeight;
  gameContext.clearRect(0, 0, width, height);
  gameContext.fillStyle = "#1c2b1d";
  gameContext.fillRect(0, 0, width, height);

  if (!state.manifest) return;

  for (const cell of state.cells) {
    const point = worldPoint(cell.col, cell.row);
    const left = point.x - 32 * state.zoom;
    const top = point.y;
    const right = left + 64 * state.zoom;
    const bottom = top + 32 * state.zoom;
    if (right < 0 || bottom < 0 || left > width || top > height) continue;

    const tile = imageAt(assetUrl(cell.file));
    if (tile.complete && tile.naturalWidth > 0) {
      gameContext.drawImage(tile, left, top, 64 * state.zoom, 32 * state.zoom);
    } else {
      drawDiamond(
        gameContext,
        point.x,
        point.y + 16 * state.zoom,
        64 * state.zoom,
        32 * state.zoom,
        fallbackTerrain(cell.col, cell.row, cell),
        "rgba(25,35,22,.24)"
      );
    }
  }
}

function drawNatureProp(name, col, row) {
  const entry = state.manifest?.size_192?.nature?.summer?.[name];
  if (!entry) return;
  const image = imageAt(assetUrl(entry.file));
  if (!image.complete || !image.naturalWidth) return;

  const point = worldPoint(col, row);
  const scale = state.zoom;
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  gameContext.drawImage(
    image,
    point.x - entry.foot.x * scale,
    point.y - entry.foot.y * scale,
    width,
    height
  );
}

function drawResourceNode(node) {
  const point = worldPoint(node.x, node.y);
  const color = {
    berries: "#9b6b42",
    tree: "#71874c",
    gold: "#d5ad4c",
    stone: "#a6aaa6"
  }[node.type];
  if (!color || node.amount <= 1e-8) return;

  const zoom = state.zoom;
  const hovered = state.hoveredTarget?.kind === "resource"
    && state.hoveredTarget.id === node.id;
  const reserve = Math.max(0, node.maxAmount ?? node.amount);
  const remaining = reserve > 0 ? Math.max(0, Math.min(1, node.amount / reserve)) : 0;

  gameContext.save();
  gameContext.translate(point.x, point.y);

  // Procedural EoA source silhouettes are deliberate temporary art, not generic UI markers.
  if (node.type === "tree") {
    gameContext.fillStyle = "#60452b";
    gameContext.fillRect(-3.2 * zoom, -13 * zoom, 6.4 * zoom, 19 * zoom);
    gameContext.fillStyle = "#354b2c";
    gameContext.beginPath();
    gameContext.ellipse(0, -23 * zoom, 13 * zoom, 14 * zoom, 0, 0, Math.PI * 2);
    gameContext.fill();
    gameContext.fillStyle = "#536b37";
    gameContext.beginPath();
    gameContext.ellipse(-5 * zoom, -28 * zoom, 8 * zoom, 8 * zoom, -0.3, 0, Math.PI * 2);
    gameContext.ellipse(5 * zoom, -22 * zoom, 8 * zoom, 9 * zoom, 0.2, 0, Math.PI * 2);
    gameContext.fill();
  } else if (node.type === "berries") {
    gameContext.fillStyle = "#486137";
    for (const [x, y, rx, ry] of [[-8, -4, 8, 6], [0, -7, 9, 7], [8, -3, 7, 6]]) {
      gameContext.beginPath();
      gameContext.ellipse(x * zoom, y * zoom, rx * zoom, ry * zoom, 0, 0, Math.PI * 2);
      gameContext.fill();
    }
    gameContext.fillStyle = "#b94c43";
    for (const [x, y] of [[-6, -7], [0, -11], [5, -5], [2, -2], [-10, -2]]) {
      gameContext.beginPath();
      gameContext.arc(x * zoom, y * zoom, 2.1 * zoom, 0, Math.PI * 2);
      gameContext.fill();
    }
  } else {
    gameContext.fillStyle = "#5b5e5a";
    gameContext.beginPath();
    gameContext.moveTo(-12 * zoom, 2 * zoom);
    gameContext.lineTo(-8 * zoom, -9 * zoom);
    gameContext.lineTo(1 * zoom, -13 * zoom);
    gameContext.lineTo(12 * zoom, -5 * zoom);
    gameContext.lineTo(10 * zoom, 4 * zoom);
    gameContext.closePath();
    gameContext.fill();
    gameContext.fillStyle = node.type === "gold" ? "#d9b84e" : "#a8aca8";
    gameContext.beginPath();
    gameContext.moveTo(-5 * zoom, -7 * zoom);
    gameContext.lineTo(1 * zoom, -11 * zoom);
    gameContext.lineTo(5 * zoom, -4 * zoom);
    gameContext.closePath();
    gameContext.fill();
    if (node.type === "gold") {
      gameContext.fillStyle = "#f4d875";
      gameContext.fillRect(-2 * zoom, -5 * zoom, 2 * zoom, 2 * zoom);
      gameContext.fillRect(5 * zoom, -2 * zoom, 2 * zoom, 2 * zoom);
    }
  }

  // Reserve gauge: a player can read at a glance how close this source is to depletion.
  const gaugeWidth = 22 * zoom;
  gameContext.fillStyle = "#211a13";
  gameContext.fillRect(-gaugeWidth / 2, 8 * zoom, gaugeWidth, 3 * zoom);
  gameContext.fillStyle = remaining <= 0.2 ? "#c86b45" : "#b7ba72";
  gameContext.fillRect(-gaugeWidth / 2, 8 * zoom, gaugeWidth * remaining, 3 * zoom);

  const markerY = 19 * zoom;
  const radius = Math.max(8, 8 * zoom);
  const letters = { berries: "F", tree: "W", gold: "G", stone: "S" };
  gameContext.fillStyle = hovered ? "#3c291dee" : "#241b13ee";
  gameContext.strokeStyle = hovered ? "#f5d79d" : color;
  gameContext.lineWidth = hovered ? 2.2 : 1.5;
  gameContext.beginPath();
  gameContext.arc(0, markerY, radius, 0, Math.PI * 2);
  gameContext.fill();
  gameContext.stroke();
  gameContext.fillStyle = "#f3e5c7";
  gameContext.font = `bold ${Math.max(10, 11 * zoom)}px Georgia, serif`;
  gameContext.textAlign = "center";
  gameContext.textBaseline = "middle";
  gameContext.fillText(letters[node.type] ?? "?", 0, markerY + 0.5);
  gameContext.restore();
}

function drawResourceRemnant(remnant) {
  const point = worldPoint(remnant.x, remnant.y);
  const zoom = state.zoom;
  gameContext.save();
  gameContext.translate(point.x, point.y);

  if (remnant.remnantType === "stump") {
    gameContext.fillStyle = "#59402b";
    gameContext.beginPath();
    gameContext.ellipse(0, 1 * zoom, 7 * zoom, 4 * zoom, 0, 0, Math.PI * 2);
    gameContext.fill();
    gameContext.strokeStyle = "#ba9460";
    gameContext.lineWidth = 1.2 * zoom;
    gameContext.beginPath();
    gameContext.ellipse(0, 0, 4.5 * zoom, 2.4 * zoom, 0, 0, Math.PI * 2);
    gameContext.stroke();
  } else if (remnant.remnantType === "withered-bush") {
    gameContext.strokeStyle = "#69563e";
    gameContext.lineWidth = 2 * zoom;
    gameContext.beginPath();
    gameContext.moveTo(-8 * zoom, 2 * zoom);
    gameContext.lineTo(-3 * zoom, -6 * zoom);
    gameContext.lineTo(2 * zoom, 1 * zoom);
    gameContext.lineTo(7 * zoom, -5 * zoom);
    gameContext.stroke();
  } else if (remnant.remnantType === "depleted-gold-vein") {
    gameContext.fillStyle = "#655c42";
    gameContext.beginPath();
    gameContext.moveTo(-10 * zoom, 3 * zoom);
    gameContext.lineTo(-7 * zoom, -5 * zoom);
    gameContext.lineTo(2 * zoom, -8 * zoom);
    gameContext.lineTo(10 * zoom, -2 * zoom);
    gameContext.lineTo(8 * zoom, 4 * zoom);
    gameContext.closePath();
    gameContext.fill();
    gameContext.strokeStyle = "#96845a";
    gameContext.lineWidth = 1 * zoom;
    gameContext.beginPath();
    gameContext.moveTo(-4 * zoom, -4 * zoom);
    gameContext.lineTo(2 * zoom, -7 * zoom);
    gameContext.stroke();
  } else {
    gameContext.fillStyle = "#555753";
    gameContext.beginPath();
    gameContext.moveTo(-10 * zoom, 3 * zoom);
    gameContext.lineTo(-7 * zoom, -5 * zoom);
    gameContext.lineTo(2 * zoom, -8 * zoom);
    gameContext.lineTo(10 * zoom, -2 * zoom);
    gameContext.lineTo(8 * zoom, 4 * zoom);
    gameContext.closePath();
    gameContext.fill();
    gameContext.strokeStyle = "#898d88";
    gameContext.lineWidth = 1 * zoom;
    gameContext.beginPath();
    gameContext.moveTo(-4 * zoom, -4 * zoom);
    gameContext.lineTo(2 * zoom, -7 * zoom);
    gameContext.stroke();
  }
  gameContext.restore();
}

function drawResourceWorkAction(unit, point) {
  const task = unit.resourceTask;
  const definition = RESOURCE_GATHERING_DEFINITIONS[task?.resourceType];
  if (!definition) return;

  const zoom = state.zoom;
  const swing = Math.sin(state.presentationTime * 0.012) * 0.42;
  gameContext.save();
  gameContext.translate(point.x + 10 * zoom, point.y - 20 * zoom);
  gameContext.rotate(swing);
  gameContext.lineCap = "round";

  if (definition.workAction === "forage") {
    gameContext.strokeStyle = "#d9b985";
    gameContext.lineWidth = 2.1 * zoom;
    gameContext.beginPath();
    gameContext.moveTo(0, 8 * zoom);
    gameContext.lineTo(-3 * zoom, 1 * zoom);
    gameContext.stroke();
    gameContext.fillStyle = "#b94c43";
    gameContext.beginPath();
    gameContext.arc(-3 * zoom, 0, 2.4 * zoom, 0, Math.PI * 2);
    gameContext.fill();
  } else {
    const isChopping = definition.workAction === "chop";
    gameContext.strokeStyle = "#704c2d";
    gameContext.lineWidth = 2.5 * zoom;
    gameContext.beginPath();
    gameContext.moveTo(-5 * zoom, 8 * zoom);
    gameContext.lineTo(4 * zoom, -7 * zoom);
    gameContext.stroke();
    gameContext.strokeStyle = isChopping ? "#b9b8a4" : "#858b8a";
    gameContext.lineWidth = 3.2 * zoom;
    gameContext.beginPath();
    gameContext.moveTo(1 * zoom, -5 * zoom);
    gameContext.lineTo(8 * zoom, -9 * zoom);
    gameContext.stroke();
  }
  gameContext.restore();
}

function drawWorldHealthBar(centerX, topY, width, hp, maxHp, team) {
  if (!Number.isFinite(hp) || !Number.isFinite(maxHp) || maxHp <= 0) return;
  const height = 4 * state.zoom, x = centerX - width / 2;
  gameContext.save();
  gameContext.fillStyle = "rgba(25, 16, 11, .92)";
  gameContext.fillRect(x - state.zoom, topY - state.zoom, width + 2 * state.zoom, height + 2 * state.zoom);
  gameContext.fillStyle = "#2b1714";
  gameContext.fillRect(x, topY, width, height);
  gameContext.fillStyle = team === "enemy" ? "#d96b61" : "#83bd69";
  gameContext.fillRect(x, topY, width * Math.max(0, Math.min(1, hp / maxHp)), height);
  gameContext.strokeStyle = "rgba(18, 12, 8, .95)";
  gameContext.lineWidth = Math.max(0.7, state.zoom * 0.7);
  gameContext.strokeRect(x, topY, width, height);
  gameContext.restore();
}

function drawBuilding(building) {
  const point = worldPoint(building.x, building.y);
  const s = state.zoom;
  const size = building.type === "town-center" ? 48 : building.type === "barracks" ? 39 : 30;
  const height = building.type === "town-center" ? 46 : 32;
  const progress = building.construction
    ? Math.max(0, Math.min(1,
      building.construction.progressSeconds / building.construction.workRequiredSeconds))
    : 1;
  const stage = getBuildingConstructionVisual(progress);
  const playerOwned = building.team === "player";
  const wallColor = playerOwned ? "#b8945e" : "#98594c";
  const wallShadow = playerOwned ? "#78603c" : "#653d35";
  const timberColor = "#493522";

  gameContext.save();
  gameContext.translate(point.x, point.y);
  gameContext.scale(s, s);

  // The foundation is visible from the first construction tick.
  drawDiamond(gameContext, 0, 3, size + 22, 18,
    building.construction ? "#6d5638" : "#4c5f3c", "rgba(16,25,16,.55)");
  drawDiamond(gameContext, 0, 1, size * 0.82, 12,
    building.construction ? "#9a7950" : "#8a764d", "#33271b");

  // Early timber beams make the first stage read as a foundation, not a finished house.
  if (progress < 0.34) {
    gameContext.strokeStyle = timberColor;
    gameContext.lineWidth = 3;
    gameContext.beginPath();
    gameContext.moveTo(-size * 0.36, -2);
    gameContext.lineTo(size * 0.36, -2);
    gameContext.moveTo(-size * 0.28, -5);
    gameContext.lineTo(size * 0.28, -5);
    gameContext.stroke();
  }

  // Walls rise from the foundation in proportion to the existing simulation build timer.
  const wallHeight = height * stage.wallProgress;
  if (wallHeight > 0.5) {
    gameContext.fillStyle = wallShadow;
    gameContext.fillRect(-size / 2, -wallHeight, size, wallHeight);
    gameContext.fillStyle = wallColor;
    gameContext.fillRect(-size / 2, -wallHeight, size - 5, wallHeight);

    gameContext.fillStyle = playerOwned ? "#d0b078" : "#b87968";
    gameContext.fillRect(-size / 2 + 3, -wallHeight, 3, wallHeight);
    gameContext.fillStyle = wallShadow;
    gameContext.fillRect(size / 2 - 7, -wallHeight, 5, wallHeight);

    gameContext.strokeStyle = playerOwned ? "#7a603d" : "#603a33";
    gameContext.lineWidth = 1;
    for (let course = 1; course <= 3; course += 1) {
      if (course / 4 >= stage.wallProgress) continue;
      const courseY = -wallHeight + wallHeight * course / 4;
      gameContext.beginPath();
      gameContext.moveTo(-size / 2 + 2, courseY);
      gameContext.lineTo(size / 2 - 7, courseY);
      gameContext.stroke();
    }

    // A doorway only appears after enough wall height has been built.
    if (stage.doorwayProgress > 0) {
      const doorHeight = Math.min(height * 0.48, wallHeight * stage.doorwayProgress);
      gameContext.fillStyle = "#302217";
      gameContext.fillRect(-4, -doorHeight, 8, doorHeight);
      gameContext.strokeStyle = "#c5a16b";
      gameContext.lineWidth = 1;
      gameContext.strokeRect(-4, -doorHeight, 8, doorHeight);
    }
  }

  // Roof members are the final stage; the roof grows upward instead of appearing at once.
  const roofHeight = 18 * stage.roofProgress;
  if (roofHeight > 0.5) {
    const roofBase = -wallHeight;
    gameContext.fillStyle = playerOwned ? "#8c6237" : "#623a32";
    gameContext.beginPath();
    gameContext.moveTo(-size / 2 - 5, roofBase + 2);
    gameContext.lineTo(0, roofBase - roofHeight);
    gameContext.lineTo(size / 2 + 5, roofBase + 2);
    gameContext.closePath();
    gameContext.fill();
    gameContext.strokeStyle = "#322419";
    gameContext.lineWidth = 1.4;
    gameContext.stroke();
  }

  // Temporary scaffolding remains visible until the roof is nearly complete.
  if (building.construction && stage.scaffolding) {
    const scaffoldHeight = Math.max(8, wallHeight + roofHeight);
    gameContext.strokeStyle = "#57412a";
    gameContext.lineWidth = 2;
    for (const side of [-1, 1]) {
      const x = side * (size / 2 + 6);
      gameContext.beginPath();
      gameContext.moveTo(x, 2);
      gameContext.lineTo(x, -scaffoldHeight - 3);
      gameContext.moveTo(x - 3, -scaffoldHeight * 0.52);
      gameContext.lineTo(x + 3, -scaffoldHeight * 0.52);
      gameContext.stroke();
    }
  }

  if (building.construction) {
    const barWidth = size;
    gameContext.fillStyle = "#21170f";
    gameContext.fillRect(-barWidth / 2, -height - 26, barWidth, 5);
    gameContext.fillStyle = "#d7b86d";
    gameContext.fillRect(-barWidth / 2, -height - 26, barWidth * progress, 5);
    gameContext.strokeStyle = "#e9d29b";
    gameContext.lineWidth = 0.7;
    gameContext.strokeRect(-barWidth / 2, -height - 26, barWidth, 5);
  }
  gameContext.restore();

  const selected = state.selectedIds.includes(building.id);
  if (selected) {
    gameContext.save();
    gameContext.strokeStyle = playerOwned ? "#f2dc83" : "#e07869";
    gameContext.lineWidth = 2;
    gameContext.beginPath();
    gameContext.ellipse(point.x, point.y + 5 * s, (size / 2 + 13) * s, 13 * s, 0, 0, Math.PI * 2);
    gameContext.stroke();
    gameContext.restore();
  }
  if (building.team === "enemy" || selected || building.hp < building.maxHp) {
    drawWorldHealthBar(point.x, point.y - (height + 27) * s, (size + 10) * s,
      building.hp, building.maxHp, building.team);
  }
}

function drawProjectedWorldRadius(x, y, radius, strokeStyle, dashed = false) {
  if (!Number.isFinite(radius) || radius <= 0) return;
  const segments = 72;
  gameContext.save();
  gameContext.strokeStyle = strokeStyle;
  gameContext.lineWidth = Math.max(1, 1.15 * state.zoom);
  gameContext.setLineDash(dashed ? [4 * state.zoom, 3 * state.zoom] : []);
  gameContext.beginPath();
  for (let index = 0; index <= segments; index += 1) {
    const angle = (index / segments) * Math.PI * 2;
    const point = worldPoint(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
    if (index === 0) gameContext.moveTo(point.x, point.y);
    else gameContext.lineTo(point.x, point.y);
  }
  gameContext.closePath();
  gameContext.stroke();
  gameContext.restore();
}

function drawUnitCombatRadii(unit) {
  if (unit.team !== "player" || !state.selectedIds.includes(unit.id)) return;
  const profile = getUnitCombatDefinition(unit);
  if (!profile) return;
  // Dashed outer ring: acquisition/recognition radius. Solid inner ring:
  // real weapon reach, where simulation damage can actually be applied.
  drawProjectedWorldRadius(unit.x, unit.y, profile.recognitionRadius, "rgba(110, 211, 205, .88)", true);
  drawProjectedWorldRadius(unit.x, unit.y, profile.attackRange, "rgba(244, 202, 112, .95)", false);
}

function drawUnit(unit) {
  const point = worldPoint(unit.x, unit.y);
  const selected = state.selectedIds.includes(unit.id);
  if (selected) drawUnitCombatRadii(unit);
  const family = getPrototypeVisualFamily(unit);
  const moving = unit.activity === "Moving";
  const lifeState = unit.lifeState ?? "Alive";
  const activity = lifeState === "Dying" ? "Dying" : (unit.activity ?? (moving ? "Moving" : "Idle"));
  const clip = family ? getUnitSpriteClip(family, activity) : null;

  if (clip) {
    if (unit.facing && Number.isFinite(unit.facing.x) && Number.isFinite(unit.facing.y)) {
      state.unitFacing.set(unit.id, getIsometricFacingSuffix(unit.facing.x, unit.facing.y));
    } else if (moving && unit.target) {
      state.unitFacing.set(unit.id, getIsometricFacingSuffix(unit.target.x - unit.x, unit.target.y - unit.y));
    } else if (unit.attackTargetId || unit.attackTargetBuildingId) {
      const target = unit.attackTargetBuildingId
        ? game.buildings.find((candidate) => candidate.id === unit.attackTargetBuildingId)
        : game.units.find((candidate) => candidate.id === unit.attackTargetId);
      if (target) state.unitFacing.set(unit.id, getIsometricFacingSuffix(target.x - unit.x, target.y - unit.y));
    }

    const direction = state.unitFacing.get(unit.id) ?? "000";
    const body = imageAt(`${UNIT_ROOT}${clip}/${clip}_Body_${direction}.png`);
    const shadow = imageAt(`${UNIT_ROOT}${clip}/${clip}_Shadow_${direction}.png`);
    const layout = getSpriteSheetLayout(clip);
    const { columns, rows, looping } = layout;
    const fps = getSpriteAnimationFps(clip);

    if (body.complete && body.naturalWidth && shadow.complete && shadow.naturalWidth
      && body.naturalWidth % columns === 0 && body.naturalHeight % rows === 0
      && shadow.naturalWidth === body.naturalWidth && shadow.naturalHeight === body.naturalHeight) {
      const startTick = clip.startsWith("Attack_") ? unit.attackStartedTick
        : clip.startsWith("Death_") ? unit.deathStartedTick : null;
      const elapsedMs = startTick === null || startTick === undefined
        ? state.presentationTime
        : Math.max(0, simulation.tick - startTick) * (1000 / simulation.tickRate);
      const frameIndex = getSpriteFrameIndex(elapsedMs, fps, columns, rows, looping);
      const source = getSpriteSourceRect(body.naturalWidth, body.naturalHeight, columns, rows, frameIndex);
      const targetHeight = 1.75 * 32 * state.zoom;
      const targetScale = targetHeight / source.height;
      const drawWidth = source.width * targetScale;
      const drawHeight = source.height * targetScale;
      const x = point.x - drawWidth / 2;
      const y = point.y - drawHeight * 0.90;

      gameContext.drawImage(
        shadow, source.x, source.y, source.width, source.height,
        x, y, drawWidth, drawHeight
      );
      gameContext.drawImage(
        body, source.x, source.y, source.width, source.height,
        x, y, drawWidth, drawHeight
      );
    }
  }

  if (unit.activity === "Gathering" && unit.resourceTask) {
    drawResourceWorkAction(unit, point);
  }

  if (selected) {
    gameContext.strokeStyle = unit.team === "enemy" ? "#e07869" : "#f2dc83";
    gameContext.lineWidth = 1.8;
    gameContext.beginPath();
    gameContext.ellipse(point.x, point.y - 6 * state.zoom, 17 * state.zoom, 7 * state.zoom, 0, 0, Math.PI * 2);
    gameContext.stroke();
  }
  if (unit.team === "enemy" || selected || unit.hp < unit.maxHp) {
    drawWorldHealthBar(point.x, point.y - 57 * state.zoom, 32 * state.zoom,
      unit.hp, unit.maxHp, unit.team);
  }
}
function drawWorldObjects() {
  const objects = [
    ...naturePlacements.map(([name, x, y]) => ({ kind: "nature", name, x, y })),
    ...game.resourceNodes.map((node) => ({ kind: "resource", entity: node, x: node.x, y: node.y })),
    ...(game.resourceRemnants ?? []).map((remnant) => ({ kind: "resource-remnant", entity: remnant, x: remnant.x, y: remnant.y })),
    ...game.buildings.map((building) => ({ kind: "building", entity: building, x: building.x, y: building.y })),
    ...game.units.map((unit) => ({ kind: "unit", entity: unit, x: unit.x, y: unit.y }))
  ].sort((a, b) => (a.x + a.y) - (b.x + b.y));

  for (const object of objects) {
    if (object.kind === "nature") drawNatureProp(object.name, object.x, object.y);
    if (object.kind === "resource") drawResourceNode(object.entity);
    if (object.kind === "resource-remnant") drawResourceRemnant(object.entity);
    if (object.kind === "building") drawBuilding(object.entity);
    if (object.kind === "unit") drawUnit(object.entity);
  }
}

function drawBuildPreview() {
  if (!state.buildMode || !state.hoverWorld) return;
  const anchor = { x: Math.round(state.hoverWorld.x), y: Math.round(state.hoverWorld.y) };
  const canPlace = game.canPlaceBuilding(state.buildMode, anchor.x, anchor.y, "player");
  const tiles = getBuildingFootprintTiles(state.buildMode, anchor.x, anchor.y);
  gameContext.save();
  gameContext.lineWidth = 1.5;
  gameContext.setLineDash([4, 2]);
  for (const tile of tiles) {
    const point = worldPoint(tile.x, tile.y);
    const fill = canPlace ? "rgba(111, 190, 105, .22)" : "rgba(210, 77, 65, .25)";
    const stroke = canPlace ? "#8fcb78" : "#e47e6f";
    drawDiamond(
      gameContext,
      point.x,
      point.y + 16 * state.zoom,
      64 * state.zoom,
      32 * state.zoom,
      fill,
      stroke
    );
  }
  gameContext.restore();
}

function drawSelectionRectangle() {
  const drag = state.pointerDown;
  if (!drag?.dragging) return;

  const rect = createSelectionRect(drag.start, drag.current);
  gameContext.save();
  gameContext.fillStyle = "rgba(231, 205, 124, .16)";
  gameContext.strokeStyle = "#f4df9b";
  gameContext.lineWidth = 1.4;
  gameContext.setLineDash([6, 4]);
  gameContext.fillRect(rect.left, rect.top, rect.width, rect.height);
  gameContext.strokeRect(rect.left, rect.top, rect.width, rect.height);
  gameContext.restore();
}

function drawWorld() {
  drawTerrain();
  drawWorldObjects();
  drawSelectionRectangle();
  drawBuildPreview();
}

function miniPoint(col, row, rect) {
  return worldToMiniMap(col, row, MAP_SIZE, rect);
}

function drawMinimap() {
  const width = miniCanvas.clientWidth;
  const height = miniCanvas.clientHeight;
  miniContext.clearRect(0, 0, width, height);
  miniContext.fillStyle = "#35271b";
  miniContext.fillRect(0, 0, width, height);

  if (!state.cells.length) return;

  const rect = { left: 0, top: 0, width, height };
  for (const cell of state.cells) {
    const points = [
      miniPoint(cell.col, cell.row, rect),
      miniPoint(cell.col + 1, cell.row, rect),
      miniPoint(cell.col + 1, cell.row + 1, rect),
      miniPoint(cell.col, cell.row + 1, rect)
    ];
    const color = cell.terrain === "water" ? "#557f85"
      : cell.terrain === "dirt" ? "#92734f"
      : "#78964f";
    miniContext.beginPath();
    miniContext.moveTo(points[0].x, points[0].y);
    for (const point of points.slice(1)) miniContext.lineTo(point.x, point.y);
    miniContext.closePath();
    miniContext.fillStyle = color;
    miniContext.fill();
    miniContext.strokeStyle = "#263322";
    miniContext.lineWidth = 0.35;
    miniContext.stroke();
  }

  for (const building of game.buildings) {
    const point = miniPoint(building.x + 0.5, building.y + 0.5, rect);
    miniContext.fillStyle = building.team === "player" ? "#e8d59b" : "#cf7664";
    miniContext.fillRect(point.x - 2, point.y - 2, 4, 4);
  }
  for (const unit of game.units) {
    const point = miniPoint(unit.x + 0.5, unit.y + 0.5, rect);
    miniContext.fillStyle = unit.team === "player" ? "#73c5ed" : "#e07865";
    miniContext.beginPath();
    miniContext.arc(point.x, point.y, 2.2, 0, Math.PI * 2);
    miniContext.fill();
  }

  const viewport = { width: gameCanvas.clientWidth, height: gameCanvas.clientHeight };
  const corners = [
    screenToWorld(0, 0, camera, viewport, state.zoom),
    screenToWorld(viewport.width, 0, camera, viewport, state.zoom),
    screenToWorld(viewport.width, viewport.height, camera, viewport, state.zoom),
    screenToWorld(0, viewport.height, camera, viewport, state.zoom)
  ].map((point) => miniPoint(point.x, point.y, rect));

  miniContext.beginPath();
  miniContext.moveTo(corners[0].x, corners[0].y);
  for (const point of corners.slice(1)) miniContext.lineTo(point.x, point.y);
  miniContext.closePath();
  miniContext.strokeStyle = "#f5e4ad";
  miniContext.lineWidth = 1.2;
  miniContext.stroke();
}

function addEvent(message) {
  // Actual rejected actions get a short-lived cue; there is no permanent event log.
  console.debug("[EoA]", message);
  const feedback = document.querySelector("#command-feedback");
  if (!feedback) return;

  feedback.textContent = message;
  feedback.classList.add("is-visible");
  window.clearTimeout(feedbackTimer);
  feedbackTimer = window.setTimeout(() => {
    feedback.textContent = "";
    feedback.classList.remove("is-visible");
    feedbackTimer = null;
  }, 2600);
}

function dispatchPlayerCommand(type, fields) {
  const result = simulation.enqueuePlayerCommand(type, fields);
  if (!result.accepted) addEvent(`Command ${type} rejected: ${result.reason}`);
  if (result.accepted && Number.isSafeInteger(result.command?.sequence)) {
    const pending = { unitIds: Array.isArray(fields.unitIds) ? [...fields.unitIds] : [] };
    if (type === "MoveUnits") pendingMoveAcknowledgements.set(result.command.sequence, pending);
    if (type === "GatherResources") pendingGatherAcknowledgements.set(result.command.sequence, pending);
  }
  return result.accepted;
}

function entityLabel(entity) {
  if (entity.type === "villager") return "Villager";
  if (entity.type === "town-center") return "Town Center";
  if (entity.type === "house") return "House";
  if (entity.type === "barracks") return "Barracks";
  if (entity.type === "mining-camp") return "Mining Camp";
  const family = getPrototypeVisualFamily(entity);
  if (family === "Bow") return "Bow";
  if (family === "Sword") return "Sword";
  return entity.type.charAt(0).toUpperCase() + entity.type.slice(1);
}

function entityRole(entity) {
  const attackTarget = entity.attackTargetId
    ? game.units.find((unit) => unit.id === entity.attackTargetId)
    : entity.attackTargetBuildingId
      ? game.buildings.find((building) => building.id === entity.attackTargetBuildingId)
      : null;
  if (attackTarget) {
    return `${entity.activity === "Attacking" ? "Attacking" : "Moving to attack"} · ${entityLabel(attackTarget)}`;
  }
  if (game.units.some((unit) => unit.id === entity.id) && entity.order?.blockedReason) {
    return `Movement blocked · ${entity.order.blockedReason}`;
  }
  if (entity.type === "villager") {
    const construction = entity.constructionTask;
    if (construction) {
      const site = game.buildings.find((building) => building.id === construction.buildingId);
      const progress = site?.construction
        ? Math.floor(100 * site.construction.progressSeconds / site.construction.workRequiredSeconds)
        : 0;
      const label = construction.state === "Building" ? "Constructing"
        : construction.state === "Blocked" ? "Build blocked" : "Walking to construction";
      return `${label} · ${progress}%`;
    }
    const task = entity.resourceTask;
    const inventory = entity.inventory ?? {
      resourceType: null,
      amount: 0,
      capacity: RESOURCE_CARRY_CAPACITY
    };
    if (task) {
      const gatheringLabel = RESOURCE_GATHERING_DEFINITIONS[task.resourceType]?.activityLabel ?? "Gathering";
      const labels = {
        MovingToResource: "Walking to resource",
        Gathering: gatheringLabel,
        Returning: "Returning to drop-off",
        Blocked: `Blocked: ${task.blockedReason ?? "no route"}`
      };
      const carried = inventory.amount > 0 || task.state === "Gathering"
        ? ` · ${inventory.amount.toFixed(1)}/${inventory.capacity}`
        : "";
      return `${labels[task.state] ?? "Working"}${carried}`;
    }
    if (inventory.amount > 0) return `Carrying ${inventory.resourceType} ${inventory.amount.toFixed(1)}/${inventory.capacity}`;
    return entity.activity && entity.activity !== "Idle" ? entity.activity : "Idle";
  }
  if (game.units.some((unit) => unit.id === entity.id)) {
    const profile = getUnitCombatDefinition(entity);
    if (profile) {
      const stance = entity.combatStance ?? (entity.team === "enemy" ? COMBAT_STANCES.OFFENCE : COMBAT_STANCES.DEFENCE);
      const stanceLabel = stance === COMBAT_STANCES.OFFENCE ? "Offence" : "Defence";
      const familyLabel = profile.family === "Bow" ? "Ranged unit" : "Melee unit";
      return `${familyLabel} · ${stanceLabel} · Detect ${profile.recognitionRadius} · Attack ${profile.attackRange}`;
    }
    return "Unit";
  }
  if (entity.construction) {
    const progress = Math.floor(100 * entity.construction.progressSeconds / entity.construction.workRequiredSeconds);
    return `Under construction · ${progress}%`;
  }
  if (entity.type === "town-center" || entity.type === "barracks") {
    const queue = entity.productionQueue ?? [];
    const current = queue[0];
    if (!current) return "Production idle";
    const progress = Math.floor(100 * current.progressSeconds / current.durationSeconds);
    const unitName = UNIT_PRODUCTION_DEFINITIONS[current.unitType]?.displayName ?? current.unitType;
    const status = current.status === "blocked" ? "Spawn blocked" : `Training ${unitName}`;
    return `${status} · ${progress}% · ${queue.length}/5`;
  }
  return "";
}

function entityProgressPercent(entity) {
  if (entity.construction) {
    return Math.max(0, Math.min(100,
      100 * entity.construction.progressSeconds / entity.construction.workRequiredSeconds));
  }
  const item = entity.productionQueue?.[0];
  if (item) return Math.max(0, Math.min(100, 100 * item.progressSeconds / item.durationSeconds));
  return null;
}

function entityIcon(entity) {
  if (entity.type === "villager") return "./public/assets/icons/units/villager.svg";
  const family = getPrototypeVisualFamily(entity);
  if (family === "Bow") return "./public/assets/icons/units/bow.svg";
  if (family === "Sword") return "./public/assets/icons/units/sword.svg";
  return "./public/assets/UI/actions/buildings.svg";
}

function productionQueueIcon(unitType) {
  return ({
    villager: "./public/assets/icons/units/villager.svg",
    swordsman: "./public/assets/icons/units/sword.svg",
    archer: "./public/assets/icons/units/bow.svg"
  })[unitType] ?? "./public/assets/UI/actions/attack.svg";
}

function updateProductionQueueDisplay(entity) {
  const selectionPanel = document.querySelector("#selection-panel");
  let panel = selectionPanel.querySelector(".production-queue");
  const isProductionBuilding = entity?.team === "player"
    && ["town-center", "barracks"].includes(entity.type);
  const queue = isProductionBuilding ? (entity.productionQueue ?? []) : [];
  if (!queue.length) {
    panel?.remove();
    selectionPanel.classList.remove("has-production-queue");
    return;
  }

  if (!panel) {
    panel = document.createElement("div");
    panel.className = "production-queue";
    const heading = document.createElement("div");
    heading.className = "production-queue-heading";
    const items = document.createElement("div");
    items.className = "production-queue-items";
    panel.append(heading, items);
    selectionPanel.append(panel);
  }
  selectionPanel.classList.add("has-production-queue");
  panel.querySelector(".production-queue-heading").textContent = `Production queue · ${queue.length}/5`;

  const items = panel.querySelector(".production-queue-items");
  const queueKey = queue.map((item) => item.id).join(",");
  if (items.dataset.queueKey !== queueKey) {
    items.replaceChildren();
    for (const [index, item] of queue.entries()) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "production-queue-item";
      button.dataset.itemId = String(item.id);
      const image = document.createElement("img");
      image.src = productionQueueIcon(item.unitType);
      image.alt = "";
      image.draggable = false;
      const number = document.createElement("span");
      number.className = "production-queue-number";
      number.textContent = String(index + 1);
      const progressTrack = document.createElement("span");
      progressTrack.className = "production-queue-progress";
      const progressFill = document.createElement("span");
      progressFill.className = "production-queue-progress-fill";
      progressTrack.append(progressFill);
      button.append(image, number, progressTrack);
      button.addEventListener("click", () => dispatchPlayerCommand("CancelProduction", {
        buildingId: entity.id,
        itemId: item.id
      }));
      items.append(button);
    }
    items.dataset.queueKey = queueKey;
  }

  for (const [index, item] of queue.entries()) {
    const button = items.children[index];
    if (!button) continue;
    const name = UNIT_PRODUCTION_DEFINITIONS[item.unitType]?.displayName ?? item.unitType;
    const status = item.status === "blocked" ? "Blocked" : index === 0 ? "Training" : "Queued";
    button.dataset.status = item.status ?? (index === 0 ? "training" : "queued");
    button.title = `Cancel ${name} · ${status} (refund cost)`;
    button.setAttribute("aria-label", `Cancel ${name} in production queue`);
    const progress = index === 0
      ? Math.max(0, Math.min(100, 100 * item.progressSeconds / item.durationSeconds))
      : 0;
    const fill = button.querySelector(".production-queue-progress-fill");
    if (fill) fill.style.width = `${progress}%`;
  }
}

function appendUnitHealthMeter(portrait, unit) {
  const track = document.createElement("span");
  track.className = "unit-health-track";
  track.setAttribute("aria-hidden", "true");
  const fill = document.createElement("span");
  fill.className = "unit-health-fill";
  fill.style.width = `${Math.max(0, Math.min(100, 100 * unit.hp / unit.maxHp))}%`;
  track.append(fill);
  portrait.append(track);
}

function updateUnitHealthMeter(portrait, unit) {
  const fill = portrait?.querySelector(".unit-health-fill");
  if (fill) fill.style.width = `${Math.max(0, Math.min(100, 100 * unit.hp / unit.maxHp))}%`;
}

function makeActionButton(label, icon, callback, disabled = false, active = false) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "action-slot";
  button.title = label;
  button.setAttribute("aria-label", label);
  button.setAttribute("aria-pressed", active ? "true" : "false");
  button.disabled = disabled;

  const image = document.createElement("img");
  image.src = icon;
  image.alt = "";
  image.draggable = false;
  button.append(image);
  if (callback && !disabled) button.addEventListener("click", callback);
  return button;
}

function renderActionGrid(commands, actions) {
  commands.replaceChildren();
  commands.hidden = !actions.some(Boolean);
  if (commands.hidden) return;

  for (let slot = 0; slot < 15; slot += 1) {
    const action = actions[slot];
    if (!action) {
      const empty = document.createElement("span");
      empty.className = "action-slot-empty";
      empty.setAttribute("aria-hidden", "true");
      commands.append(empty);
      continue;
    }
    commands.append(makeActionButton(action.label, action.icon, action.callback, action.disabled, action.active));
  }
}

function setGameCursorMode(mode = "select") {
  const validModes = new Set(["select", "hand", "build", "attack", "gather", "unavailable"]);
  gameCanvas.dataset.cursorMode = validModes.has(mode) ? mode : "select";
}

function enterBuildMode(buildingType) {
  state.buildMode = buildingType;
  state.attackMode = false;
  state.gatherMode = null;
  setGameCursorMode("build");
}

function renderInteractionPanel() {
  const selected = state.selectedIds.map((id) => game.getEntity(id)).filter(Boolean);
  const info = document.querySelector("#selection-panel");
  const commands = document.querySelector("#command-grid");
  info.replaceChildren();
  info.classList.remove("has-production-queue");

  if (!selected.length) {
    renderActionGrid(commands, []);
    return;
  }

  const actions = Array(15).fill(null);
  const selectedUnits = selected.filter((entity) =>
    game.units.some((unit) => unit.id === entity.id && unit.team === "player")
  );

  const combatUnits = selectedUnits.filter((unit) => getUnitCombatDefinition(unit));
  const stanceActions = combatUnits.length ? {
    offence: {
      label: "Offence",
      icon: "./public/assets/UI/actions/offence.svg",
      active: combatUnits.every((unit) => (unit.combatStance ?? COMBAT_STANCES.DEFENCE) === COMBAT_STANCES.OFFENCE),
      callback: () => dispatchPlayerCommand("SetCombatStance", {
        unitIds: combatUnits.map((unit) => unit.id),
        stance: COMBAT_STANCES.OFFENCE
      })
    },
    defence: {
      label: "Defence",
      icon: "./public/assets/UI/actions/defence.svg",
      active: combatUnits.every((unit) => (unit.combatStance ?? COMBAT_STANCES.DEFENCE) === COMBAT_STANCES.DEFENCE),
      callback: () => dispatchPlayerCommand("SetCombatStance", {
        unitIds: combatUnits.map((unit) => unit.id),
        stance: COMBAT_STANCES.DEFENCE
      })
    }
  } : null;

  const stopAction = {
    label: "Stop",
    icon: "./public/assets/UI/actions/stop.svg",
    callback: () => dispatchPlayerCommand("StopUnits", {
      unitIds: selectedUnits.map((unit) => unit.id)
    })
  };

  if (selected.length > 1) {
    const allSelectedAreVillagers = selectedUnits.length === selected.length
      && selectedUnits.every((unit) => unit.type === "villager");
    if (allSelectedAreVillagers) {
      actions[0] = {
        label: "Buildings",
        icon: "./public/assets/UI/actions/buildings.svg",
        callback: () => enterBuildMode("house")
      };
      actions[1] = {
        label: "Military Buildings",
        icon: "./public/assets/UI/actions/military-buildings.svg",
        callback: () => enterBuildMode("barracks")
      };
      actions[3] = {
        label: "Mining Camp",
        icon: "./public/assets/icons/units/miner.svg",
        callback: () => enterBuildMode("mining-camp")
      };
    }
    const hasMilitary = selectedUnits.some((unit) =>
      ["Bow", "Sword"].includes(getPrototypeVisualFamily(unit))
    );
    if (hasMilitary) {
      actions[5] = {
        label: "Attack",
        icon: "./public/assets/UI/actions/attack.svg",
        callback: () => {
          state.attackMode = true;
          state.buildMode = null;
          state.gatherMode = null;
          setGameCursorMode("attack");
        }
      };
    }
    if (stanceActions) {
      actions[6] = stanceActions.offence;
      actions[7] = stanceActions.defence;
    }
    if (selectedUnits.length) actions[9] = stopAction;

    const portraits = document.createElement("div");
    portraits.className = "selection-units";
    for (const unit of selectedUnits) {
      const portrait = document.createElement("span");
      portrait.className = "unit-portrait";
      portrait.title = entityLabel(unit);
      portrait.setAttribute("role", "img");
      portrait.setAttribute("aria-label", entityLabel(unit));
      portrait.dataset.unitId = String(unit.id);
      const image = document.createElement("img");
      image.src = entityIcon(unit);
      image.alt = "";
      portrait.append(image);
      appendUnitHealthMeter(portrait, unit);
      portraits.append(portrait);
    }
    info.append(portraits);
    renderActionGrid(commands, actions);
    return;
  }

  const entity = selected[0];
  const isUnit = game.units.some((unit) => unit.id === entity.id);
  const card = document.createElement("div");
  card.className = "entity-card";

  const portrait = document.createElement("div");
  portrait.className = "entity-portrait";
  const image = document.createElement("img");
  image.src = entityIcon(entity);
  image.alt = "";
  portrait.append(image);
  if (isUnit) appendUnitHealthMeter(portrait, entity);

  const details = document.createElement("div");
  details.className = "entity-details";

  const name = document.createElement("div");
  name.className = "entity-name";
  name.textContent = entityLabel(entity);
  details.append(name);

  const owner = document.createElement("div");
  owner.className = "entity-owner";
  owner.dataset.team = entity.team;
  owner.textContent = entity.team === "enemy" ? "Enemy forces" : "Your forces";
  details.append(owner);

  const role = entityRole(entity);
  if (role && role !== entityLabel(entity)) {
    const roleText = document.createElement("div");
    roleText.className = "entity-role";
    roleText.textContent = role;
    details.append(roleText);
  }
  const initialProgress = entityProgressPercent(entity);
  if (initialProgress !== null) {
    const progressTrack = document.createElement("span");
    progressTrack.className = "entity-progress-track";
    const progressFill = document.createElement("span");
    progressFill.className = "entity-progress-fill";
    progressFill.style.width = `${initialProgress}%`;
    progressTrack.append(progressFill);
    details.append(progressTrack);
  }

  const health = document.createElement("div");
  health.className = "entity-health";
  const healthValue = document.createElement("span");
  healthValue.className = "entity-health-value";
  healthValue.textContent = `${Math.ceil(entity.hp)} / ${entity.maxHp} HP`;
  const track = document.createElement("span");
  track.className = "entity-health-track";
  const fill = document.createElement("span");
  fill.className = "entity-health-fill";
  fill.style.width = `${Math.max(0, Math.min(100, 100 * entity.hp / entity.maxHp))}%`;
  track.append(fill);
  health.append(healthValue, track);
  details.append(health);
  card.append(portrait, details);
  info.append(card);
  updateProductionQueueDisplay(entity);

  // Enemy entities are inspectable, never commandable through the player HUD.
  if (entity.team !== "player") {
    renderActionGrid(commands, []);
    return;
  }

  if (isUnit && entity.type === "villager") {
    actions[0] = {
      label: "Buildings",
      icon: "./public/assets/UI/actions/buildings.svg",
      callback: () => enterBuildMode("house")
    };
    actions[1] = {
      label: "Military Buildings",
      icon: "./public/assets/UI/actions/military-buildings.svg",
      callback: () => enterBuildMode("barracks")
    };
    actions[2] = {
      label: "Repair",
      icon: "./public/assets/UI/actions/repair.svg",
      disabled: true
    };
    actions[3] = {
      label: "Mining Camp",
      icon: "./public/assets/icons/units/miner.svg",
      callback: () => enterBuildMode("mining-camp")
    };
    actions[4] = {
      label: "Enter Building",
      icon: "./public/assets/UI/actions/enter-building.svg",
      disabled: true
    };
    actions[9] = stopAction;
  } else if (isUnit) {
    actions[2] = {
      label: "Repair",
      icon: "./public/assets/UI/actions/repair.svg",
      disabled: true
    };
    actions[4] = {
      label: "Enter Building",
      icon: "./public/assets/UI/actions/enter-building.svg",
      disabled: true
    };
    if (getUnitCombatDefinition(entity)) {
      actions[5] = {
        label: "Attack",
        icon: "./public/assets/UI/actions/attack.svg",
        callback: () => {
          state.attackMode = true;
          state.buildMode = null;
          state.gatherMode = null;
          setGameCursorMode("attack");
        }
      };
      if (stanceActions) {
        actions[6] = stanceActions.offence;
        actions[7] = stanceActions.defence;
      }
    }
    actions[9] = stopAction;
  } else if (entity.type === "town-center") {
    actions[0] = {
      label: "Train Villager",
      icon: "./public/assets/icons/units/villager.svg",
      callback: () => dispatchPlayerCommand("QueueUnit", {
        buildingId: entity.id,
        unitType: "villager"
      })
    };
    actions[1] = {
      label: "Cancel Training",
      icon: "./public/assets/UI/actions/stop.svg",
      callback: () => {
        const item = entity.productionQueue?.[0];
        if (item) dispatchPlayerCommand("CancelProduction", { buildingId: entity.id, itemId: item.id });
      }
    };
  } else if (entity.type === "barracks" && !entity.construction) {
    actions[0] = {
      label: "Train Sword Unit",
      icon: "./public/assets/icons/units/sword.svg",
      callback: () => dispatchPlayerCommand("QueueUnit", {
        buildingId: entity.id,
        unitType: "swordsman"
      })
    };
    actions[1] = {
      label: "Train Bow Unit",
      icon: "./public/assets/icons/units/bow.svg",
      callback: () => dispatchPlayerCommand("QueueUnit", {
        buildingId: entity.id,
        unitType: "archer"
      })
    };
    actions[2] = {
      label: "Cancel Training",
      icon: "./public/assets/UI/actions/stop.svg",
      callback: () => {
        const item = entity.productionQueue?.[0];
        if (item) dispatchPlayerCommand("CancelProduction", { buildingId: entity.id, itemId: item.id });
      }
    };
  }

  renderActionGrid(commands, actions);
}

function updateSelectionStatus() {
  const selected = state.selectedIds.map((id) => game.getEntity(id)).filter(Boolean);
  const selectedCombatUnits = selected.filter((entity) =>
    game.units.some((unit) => unit.id === entity.id && unit.team === "player")
      && getUnitCombatDefinition(entity)
  );
  const allInStance = (stance) => selectedCombatUnits.length > 0
    && selectedCombatUnits.every((unit) =>
      (unit.combatStance ?? COMBAT_STANCES.DEFENCE) === stance
    );
  const offenceButton = [...document.querySelectorAll("#command-grid .action-slot")]
    .find((button) => button.getAttribute("aria-label") === "Offence");
  const defenceButton = [...document.querySelectorAll("#command-grid .action-slot")]
    .find((button) => button.getAttribute("aria-label") === "Defence");
  offenceButton?.setAttribute("aria-pressed", allInStance(COMBAT_STANCES.OFFENCE) ? "true" : "false");
  defenceButton?.setAttribute("aria-pressed", allInStance(COMBAT_STANCES.DEFENCE) ? "true" : "false");

  if (selected.length !== 1) {
    for (const portrait of document.querySelectorAll("#selection-panel .unit-portrait[data-unit-id]")) {
      const unitId = Number(portrait.dataset.unitId);
      const unit = game.units.find((candidate) => candidate.id === unitId && candidate.team === "player");
      if (unit) updateUnitHealthMeter(portrait, unit);
    }
    return;
  }
  const entity = selected[0];
  updateProductionQueueDisplay(entity);
  if (game.units.some((unit) => unit.id === entity.id)) {
    updateUnitHealthMeter(document.querySelector("#selection-panel .entity-portrait"), entity);
  }
  const value = document.querySelector("#selection-panel .entity-health-value");
  const fill = document.querySelector("#selection-panel .entity-health-fill");
  if (value) value.textContent = `${Math.ceil(entity.hp)} / ${entity.maxHp} HP`;
  if (fill) fill.style.width = `${Math.max(0, Math.min(100, 100 * entity.hp / entity.maxHp))}%`;
  const role = document.querySelector("#selection-panel .entity-role");
  if (role) role.textContent = entityRole(entity);
  const progress = entityProgressPercent(entity);
  let progressTrack = document.querySelector("#selection-panel .entity-progress-track");
  if (progress === null) {
    progressTrack?.remove();
  } else {
    if (!progressTrack) {
      progressTrack = document.createElement("span");
      progressTrack.className = "entity-progress-track";
      const health = document.querySelector("#selection-panel .entity-health");
      if (health) health.before(progressTrack);
      const progressFill = document.createElement("span");
      progressFill.className = "entity-progress-fill";
      progressTrack.append(progressFill);
    }
    const progressFill = progressTrack.querySelector(".entity-progress-fill");
    if (progressFill) progressFill.style.width = `${progress}%`;
  }
  const cancelTraining = [...document.querySelectorAll(".action-slot")]
    .find((button) => button.getAttribute("aria-label") === "Cancel Training");
  if (cancelTraining) cancelTraining.disabled = !(entity.productionQueue?.length);
}

function updateHud() {
  state.selectedIds = state.selectedIds.filter((id) => game.getEntity(id));
  for (const resource of ["wood", "food", "gold", "stone"]) {
    document.querySelector(`#${resource}`).textContent = Math.max(0, Math.floor(game.resources[resource]));
  }
  document.querySelector("#population").textContent = `${game.population()} / ${game.populationCap()}`;
  const key = state.selectedIds.join(",");
  if (key !== state.lastSelectionKey) {
    state.lastSelectionKey = key;
    renderInteractionPanel();
  }
  updateSelectionStatus();
}

function worldFromPointer(pointer) {
  return screenToWorld(
    pointer.x,
    pointer.y,
    camera,
    { width: gameCanvas.clientWidth, height: gameCanvas.clientHeight },
    state.zoom
  );
}

function findEntityAtPointer(pointer) {
  return findEntityAtScreenPoint({
    pointer, units: game.units, buildings: game.buildings, worldPoint, zoom: state.zoom
  });
}

function findResourceNodeAt(pointer) {
  let closest = null;
  let closestDistance = Infinity;
  const hitRadius = Math.max(15, 13 * state.zoom);
  for (const node of game.resourceNodes) {
    if (node.amount <= 0) continue;
    const marker = worldPoint(node.x, node.y);
    const distance = Math.hypot(pointer.x - marker.x, pointer.y - (marker.y + 19 * state.zoom));
    if (distance <= hitRadius && distance < closestDistance) {
      closest = node;
      closestDistance = distance;
    }
  }
  return closest;
}

function resourceNodeLabel(node) {
  return ({
    berries: "Berry Bush",
    tree: "Tree",
    gold: "Gold Ore",
    stone: "Stone Ore"
  })[node.type] ?? "Resource";
}

function updateHover(pointer) {
  state.lastPointer = { x: pointer.x, y: pointer.y };
  const world = worldFromPointer(pointer);
  state.hoverWorld = world;
  const selectedVillager = state.selectedIds.some((id) =>
    game.units.some((unit) => unit.id === id && unit.type === "villager" && unit.team === "player")
  );
  const resource = findResourceNodeAt(pointer);
  const entity = findEntityAtPointer(pointer);
  const showResource = Boolean(resource && (selectedVillager || !entity));
  const hovered = showResource
    ? { kind: "resource", id: resource.id }
    : entity ? { kind: "entity", id: entity.id } : null;
  const label = showResource ? resourceNodeLabel(resource) : entity
    ? entity.team === "enemy"
      ? `${entityLabel(entity)} · Enemy · ${Math.ceil(entity.hp)}/${entity.maxHp} HP`
      : entityLabel(entity)
    : "";

  state.hoveredTarget = hovered;
  const tile = { x: Math.round(world.x), y: Math.round(world.y) };
  const canBuildHere = state.buildMode
    ? game.canPlaceBuilding(state.buildMode, tile.x, tile.y, "player")
    : false;
  const selectedCombatUnits = state.selectedIds
    .map((id) => game.units.find((unit) => unit.id === id && unit.team === "player"))
    .filter(Boolean);
  const canAttackWithSelection = selectedCombatUnits.length > 0
    && selectedCombatUnits.length === state.selectedIds.length
    && selectedCombatUnits.every((unit) => ["Bow", "Sword"].includes(getPrototypeVisualFamily(unit)));
  const hoveringEnemy = entity?.team === "enemy";
  const hoveredEntityKind = entity
    ? game.units.some((unit) => unit.id === entity.id) ? "unit" : "building"
    : null;
  const canAttackHoveredTarget = hoveringEnemy
    && isAutomaticAttackTargetEligible(entity, hoveredEntityKind);
  setGameCursorMode(state.buildMode ? (canBuildHere ? "build" : "unavailable")
    : showResource && selectedVillager ? "gather"
      : canAttackHoveredTarget && canAttackWithSelection ? "attack"
        : state.attackMode ? "attack"
          : entity ? "hand" : "select");
  const hoverInfo = document.querySelector("#hover-info");
  hoverInfo.textContent = label;
  hoverInfo.classList.toggle("is-visible", Boolean(label));
}

function refreshHoverFromLastPointer() {
  if (state.lastPointer) updateHover(state.lastPointer);
}

function handleWorldClick(event) {
  const pointer = pointerPosition(event);
  const world = worldFromPointer(pointer);
  // Keep the build preview and the click target based on this exact pointer position.
  updateHover(pointer);

  if (state.attackMode && event.button === 0) {
    const target = findEntityAtPointer(pointer);
    const targetType = target
      ? game.units.some((unit) => unit.id === target.id) ? "unit" : "building"
      : null;
    const unitIds = state.selectedIds.filter((id) =>
      game.units.some((unit) => unit.id === id && unit.team === "player")
    );
    state.attackMode = false;
    setGameCursorMode("select");
    if (target && isAutomaticAttackTargetEligible(target, targetType) && unitIds.length) {
      dispatchPlayerCommand(targetType === "building" ? "AttackBuildings" : "AttackUnits", {
        unitIds, targetId: target.id
      });
    } else {
      addEvent("Select a living enemy unit or a completed enemy building.");
    }
    return;
  }

  if (event.button === 2) {
    const clickedEntity = findEntityAtPointer(pointer);
    const selectedCombatUnits = state.selectedIds
      .map((id) => game.units.find((unit) => unit.id === id))
      .filter(Boolean);
    const clickedTargetKind = clickedEntity
      ? game.units.some((unit) => unit.id === clickedEntity.id) ? "unit" : "building"
      : null;
    const attackCommand = createAutomaticAttackCommand({
      selectedUnits: selectedCombatUnits,
      selectionSize: state.selectedIds.length,
      target: clickedEntity,
      targetKind: clickedTargetKind
    });
    if (attackCommand) {
      state.attackMode = false;
      state.gatherMode = null;
      state.buildMode = null;
      dispatchPlayerCommand(attackCommand.type, attackCommand.fields);
      return;
    }

    state.attackMode = false;
    const destination = { x: Math.round(world.x), y: Math.round(world.y) };
    const unitIds = state.selectedIds.filter((id) =>
      game.units.some((unit) => unit.id === id && unit.team === "player")
    );
    if (unitIds.length) dispatchPlayerCommand("MoveUnits", { unitIds, destination });
    state.gatherMode = null;
    state.buildMode = null;
    setGameCursorMode("select");
    return;
  }

  if (state.buildMode && event.button === 0) {
    const tile = { x: Math.round(world.x), y: Math.round(world.y) };
    const builderIds = state.selectedIds.filter((id) =>
      game.units.some((unit) => unit.id === id && unit.type === "villager" && unit.team === "player")
    );
    dispatchPlayerCommand("PlaceBuilding", {
      unitIds: builderIds,
      buildingType: state.buildMode,
      x: tile.x,
      y: tile.y
    });
    state.buildMode = null;
    setGameCursorMode("select");
    return;
  }

  if (event.button !== 0) return;

  const selectedVillagers = state.selectedIds.filter((id) =>
    game.units.some((unit) => unit.id === id && unit.type === "villager" && unit.team === "player")
  );
  const clickedEntity = findEntityAtPointer(pointer);
  if (selectedVillagers.length && clickedEntity?.construction && clickedEntity.team === "player") {
    dispatchPlayerCommand("BuildBuilding", { unitIds: selectedVillagers, buildingId: clickedEntity.id });
    return;
  }
  // Resource markers are a deliberate contextual gather target while Villagers are selected.
  const node = selectedVillagers.length ? findResourceNodeAt(pointer) : null;
  if (node) {
    dispatchPlayerCommand("GatherResources", {
      unitIds: selectedVillagers,
      nodeId: node.id
    });
    state.lastSelectionKey = "";
    updateHud();
    return;
  }
  const nearest = findEntityAtPointer(pointer);

  if (nearest) {
    state.selectedIds = [nearest.id];
    if (nearest.team === "player" && nearest.type === "villager") {
      soundController.play("villager.selected", { entityId: nearest.id });
    }
  } else {
    state.selectedIds = [];
  }
  state.lastSelectionKey = "";
  updateHud();
}

function pointerPosition(event) {
  const bounds = gameCanvas.getBoundingClientRect();
  return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
}

function handleWorldPointerDown(event) {
  if (event.button !== 0) return;
  soundController.unlock();
  const point = pointerPosition(event);
  state.pointerDown = {
    pointerId: event.pointerId,
    start: point,
    current: point,
    dragging: false
  };
  gameCanvas.setPointerCapture?.(event.pointerId);
}

function handleWorldPointerMove(event) {
  const pointer = pointerPosition(event);
  const drag = state.pointerDown;
  if (!drag || drag.pointerId !== event.pointerId) {
    updateHover(pointer);
    return;
  }

  drag.current = pointer;
  drag.dragging = Math.hypot(
    drag.current.x - drag.start.x,
    drag.current.y - drag.start.y
  ) >= 5;
  updateHover(pointer);
}

function handleWorldPointerUp(event) {
  if (event.button === 2) {
    state.pointerDown = null;
    handleWorldClick(event);
    return;
  }
  if (event.button !== 0) return;

  const drag = state.pointerDown;
  if (drag && drag.pointerId === event.pointerId) {
    drag.current = pointerPosition(event);
    const moved = drag.dragging || Math.hypot(
      drag.current.x - drag.start.x,
      drag.current.y - drag.start.y
    ) >= 5;
    state.pointerDown = null;

    if (moved && !state.buildMode && !state.gatherMode) {
      const selectionRect = createSelectionRect(drag.start, drag.current);
      state.selectedIds = selectOwnedUnitsInRect(
        game.units,
        selectionRect,
        (unit) => worldPoint(unit.x, unit.y)
      );
      state.lastSelectionKey = "";
      updateHud();
      return;
    }
  }

  handleWorldClick(event);
}

function handleWorldPointerCancel(event) {
  if (state.pointerDown?.pointerId === event.pointerId) state.pointerDown = null;
}

function handleMinimapClick(event) {
  const bounds = miniCanvas.getBoundingClientRect();
  const rect = { left: 0, top: 0, width: miniCanvas.clientWidth, height: miniCanvas.clientHeight };
  const world = miniMapToWorld(
    event.clientX - bounds.left,
    event.clientY - bounds.top,
    MAP_SIZE,
    rect
  );
  camera.x = Math.max(0, Math.min(MAP_SIZE, world.x));
  camera.y = Math.max(0, Math.min(MAP_SIZE, world.y));
  state.manualCamera = true;
  refreshHoverFromLastPointer();
}

gameCanvas.addEventListener("contextmenu", (event) => event.preventDefault());
gameCanvas.addEventListener("pointerdown", handleWorldPointerDown);
gameCanvas.addEventListener("pointermove", handleWorldPointerMove);
gameCanvas.addEventListener("pointerleave", () => {
  state.hoveredTarget = null;
  state.hoverWorld = null;
  state.lastPointer = null;
  const hoverInfo = document.querySelector("#hover-info");
  hoverInfo.textContent = "";
  hoverInfo.classList.remove("is-visible");
});
gameCanvas.addEventListener("pointerup", handleWorldPointerUp);
gameCanvas.addEventListener("pointercancel", handleWorldPointerCancel);
gameCanvas.addEventListener("wheel", (event) => {
  event.preventDefault();
  state.zoom = Math.max(0.35, Math.min(2.4, state.zoom * (event.deltaY < 0 ? 1.08 : 0.92)));
  state.manualCamera = true;
  refreshHoverFromLastPointer();
}, { passive: false });
miniCanvas.addEventListener("click", handleMinimapClick);

window.addEventListener("keydown", (event) => {
  const zoomAction = getZoomKeyboardAction(event.key, event.code);
  if (zoomAction) {
    event.preventDefault();
    if (zoomAction === "in") {
      state.zoom = Math.min(2.4, state.zoom * 1.12);
      state.manualCamera = true;
    } else if (zoomAction === "out") {
      state.zoom = Math.max(0.35, state.zoom / 1.12);
      state.manualCamera = true;
    } else {
      fitCamera();
    }
    refreshHoverFromLastPointer();
    return;
  }

  const step = 1.1 / state.zoom;
  if (event.key === "Escape") {
    state.buildMode = null;
    state.gatherMode = null;
    state.attackMode = false;
    setGameCursorMode("select");
  }
  if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") { camera.x -= step; state.manualCamera = true; }
  if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") { camera.x += step; state.manualCamera = true; }
  if (event.key === "ArrowUp" || event.key.toLowerCase() === "w") { camera.y -= step; state.manualCamera = true; }
  if (event.key === "ArrowDown" || event.key.toLowerCase() === "s") { camera.y += step; state.manualCamera = true; }
  refreshHoverFromLastPointer();
});

window.addEventListener("resize", resize);
window.addEventListener("blur", () => {
  state.lastPointer = null;
  state.pointerDown = null;
});

function frame(now) {
  const elapsedMs = Math.max(0, now - state.lastTime);
  state.lastTime = now;
  state.presentationTime = now;
  tickAccumulator.advance(elapsedMs);
  updateEdgeScroll(elapsedMs);
  updateHud();
  drawWorld();
  drawMinimap();
  requestAnimationFrame(frame);
}

document.querySelector("#restart-match")?.addEventListener("click", () => {
  window.location.reload();
});

document.querySelector("#dismiss-game-help")?.addEventListener("click", () => {
  const help = document.querySelector("#game-help");
  if (help) help.hidden = true;
});

resize();
loadTerrain();
loadSoundManifest();
requestAnimationFrame(frame);
