import { SimGame } from "./game.js";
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
import { getZoomKeyboardAction } from "./controls.js";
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
const game = new SimGame({ aiEnabled: false, ambientCombatEnabled: false });


const TERRAIN_ROOT = "./public/assets/isometric-terrain-nature-tiles/";
const UNIT_ROOT = "./public/assets/x180p_unit_hero/";
const MAP_SIZE = 64;
const DEFAULT_GAMEPLAY_ZOOM = 1.15;
const START_CAMERA = Object.freeze({ x: 10, y: 10 });
const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: MAP_SIZE });
const tickAccumulator = createFixedTickAccumulator(() => {
  const result = simulation.step();
  for (const commandResult of result.commandResults) {
    if (!commandResult.accepted) {
      addEvent(`Opdracht ${commandResult.type} afgewezen: ${commandResult.reason}`);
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
  manualCamera: false,
  cameraInitialized: false,
  presentationTime: 0,
  unitFacing: new Map(),
  selectedIds: [],
  pointerDown: null,
  lastTime: performance.now(),
  lastSelectionKey: "",
  imageCache: new Map(),
  events: []
};

const naturePlacements = [
  ["bush_large_r0", 3.2, 5.4], ["bush_large_r2", 5.1, 4.2],
  ["bush_r1", 2.8, 13.2], ["bush_r3", 5.6, 14.1],
  ["rock_small_r2", 15.8, 4.1], ["boulders_r1", 18.5, 5.3],
  ["grass_tuft_r0", 7.1, 5.1], ["flowers_r2", 10.2, 4.5],
  ["rock_large_r3", 22.4, 7.8], ["bush_r0", 23.2, 11.6],
  ["log_r1", 16.2, 16.4], ["stump_r2", 8.2, 20.2],
  ["pebbles_r0", 12.2, 18.5], ["grass_tuft_r3", 4.1, 21.3],
  ["flowers_r1", 14.2, 23.2], ["bush_large_r1", 24.2, 23.4],
  ["bush_large_r0", 30.2, 12.4], ["bush_large_r2", 35.1, 14.2],
  ["boulders_r1", 29.5, 33.8], ["rock_large_r3", 38.4, 20.8],
  ["rock_small_r2", 47.8, 11.3], ["bush_r1", 43.8, 29.2],
  ["bush_r3", 51.6, 42.1], ["grass_tuft_r0", 26.1, 38.2],
  ["flowers_r2", 40.2, 44.5], ["log_r1", 54.2, 23.4],
  ["stump_r2", 35.2, 51.2], ["pebbles_r0", 14.2, 45.5]
];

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
  const loading = document.querySelector("#world-loading");
  try {
    const response = await fetch(TERRAIN_ROOT + "manifest.json");
    if (!response.ok) throw new Error(`Manifest request failed (${response.status}).`);
    state.manifest = await response.json();
    state.cells = buildTerrainCells(state.manifest, cornerMap, MAP_SIZE, "size_192");
    loading.classList.add("is-hidden");
    addEvent("Terreinmanifest geladen · 64 × 32 px isometrische tiles.");
    addEvent("Kaart opgebouwd met gras, aarde en watertransities.");
  } catch (error) {
    loading.textContent = "Terrein kon niet worden geladen: " + error.message;
    loading.classList.add("is-error");
    console.error(error);
    addEvent("Terrein laden mislukt. Controleer public/assets/isometric-terrain-nature-tiles/.");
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
}

function resize() {
  resizeCanvas(gameCanvas, gameContext);
  resizeCanvas(miniCanvas, miniContext);
  if (!state.cameraInitialized) focusStartingArea();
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
  const marker = {
    berries: { color: "#b9a34f", label: "FOOD" },
    tree: { color: "#7b9b57", label: "WOOD" },
    gold: { color: "#e5c25b", label: "GOLD" },
    stone: { color: "#b7c0b7", label: "STONE" }
  }[node.type];
  if (!marker) return;

  const radius = Math.max(6, 8 * state.zoom);
  gameContext.save();
  gameContext.fillStyle = "#1b2018d9";
  gameContext.strokeStyle = marker.color;
  gameContext.lineWidth = 1.4;
  gameContext.beginPath();
  gameContext.arc(point.x, point.y + 4 * state.zoom, radius, 0, Math.PI * 2);
  gameContext.fill();
  gameContext.stroke();
  gameContext.fillStyle = "#f3ecd5";
  gameContext.font = `bold ${Math.max(7, 8 * state.zoom)}px system-ui`;
  gameContext.textAlign = "center";
  gameContext.fillText(marker.label, point.x, point.y - 9 * state.zoom);
  gameContext.restore();
}

function drawBuilding(building) {
  const point = worldPoint(building.x, building.y);
  const s = state.zoom;
  const size = building.type === "town-center" ? 48 : building.type === "barracks" ? 39 : 30;
  const height = building.type === "town-center" ? 46 : 32;

  gameContext.save();
  gameContext.translate(point.x, point.y);
  gameContext.scale(s, s);
  drawDiamond(gameContext, 0, 0, size + 22, 18, "#4c5f3c", "rgba(16,25,16,.5)");
  gameContext.fillStyle = building.team === "player" ? "#d9b36b" : "#9e5a48";
  gameContext.fillRect(-size / 2, -height, size, height);
  gameContext.fillStyle = building.team === "player" ? "#8c6237" : "#623a32";
  gameContext.beginPath();
  gameContext.moveTo(-size / 2 - 5, -height + 2);
  gameContext.lineTo(0, -height - 18);
  gameContext.lineTo(size / 2 + 5, -height + 2);
  gameContext.closePath();
  gameContext.fill();
  gameContext.fillStyle = "#3c3324";
  gameContext.fillRect(-4, -15, 8, 15);
  gameContext.restore();
}

function drawUnit(unit) {
  const point = worldPoint(unit.x, unit.y);
  const selected = unit.team === "player" && state.selectedIds.includes(unit.id);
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
    } else if (unit.attackTargetId) {
      const target = game.units.find((candidate) => candidate.id === unit.attackTargetId);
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

  if (selected) {
    gameContext.strokeStyle = "#f2dc83";
    gameContext.lineWidth = 1.8;
    gameContext.beginPath();
    gameContext.ellipse(point.x, point.y + 2 * state.zoom, 17 * state.zoom, 7 * state.zoom, 0, 0, Math.PI * 2);
    gameContext.stroke();
  }

  if (unit.hp < unit.maxHp) {
    const barWidth = 26 * state.zoom;
    gameContext.fillStyle = "#2b1714";
    gameContext.fillRect(point.x - barWidth / 2, point.y - 27 * state.zoom, barWidth, 3);
    gameContext.fillStyle = "#77bd69";
    gameContext.fillRect(point.x - barWidth / 2, point.y - 27 * state.zoom, barWidth * unit.hp / unit.maxHp, 3);
  }
}
function drawWorldObjects() {
  const objects = [
    ...naturePlacements.map(([name, x, y]) => ({ kind: "nature", name, x, y })),
    ...game.resourceNodes.map((node) => ({ kind: "resource", entity: node, x: node.x, y: node.y })),
    ...game.buildings.map((building) => ({ kind: "building", entity: building, x: building.x, y: building.y })),
    ...game.units.map((unit) => ({ kind: "unit", entity: unit, x: unit.x, y: unit.y }))
  ].sort((a, b) => (a.x + a.y) - (b.x + b.y));

  for (const object of objects) {
    if (object.kind === "nature") drawNatureProp(object.name, object.x, object.y);
    if (object.kind === "resource") drawResourceNode(object.entity);
    if (object.kind === "building") drawBuilding(object.entity);
    if (object.kind === "unit") drawUnit(object.entity);
  }
}

function drawBuildPreview() {
  if (!state.buildMode) return;
  gameContext.save();
  gameContext.fillStyle = "rgba(231, 205, 124, .16)";
  gameContext.strokeStyle = "#e7cd7c";
  gameContext.lineWidth = 1.2;
  gameContext.fillRect(12, 12, 214, 27);
  gameContext.strokeRect(12, 12, 214, 27);
  gameContext.fillStyle = "#f4e3b2";
  gameContext.font = "12px system-ui";
  gameContext.fillText("Klik op de kaart om een huis te plaatsen", 21, 30);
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
  miniContext.fillStyle = "#171b15";
  miniContext.fillRect(0, 0, width, height);

  if (!state.cells.length) return;

  const rect = { left: 9, top: 7, width: width - 18, height: height - 14 };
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
  const time = Math.floor(game.time || 0);
  state.events.unshift({ time, message });
  state.events = state.events.slice(0, 6);
  renderEvents();
}

function renderEvents() {
  const list = document.querySelector("#event-log");
  list.replaceChildren();
  for (const event of state.events) {
    const item = document.createElement("li");
    const time = document.createElement("span");
    time.className = "event-time";
    time.textContent = `${String(Math.floor(event.time / 60)).padStart(2, "0")}:${String(event.time % 60).padStart(2, "0")}`;
    item.append(time, document.createTextNode(event.message));
    list.append(item);
  }
}

function dispatchPlayerCommand(type, fields) {
  const result = simulation.enqueuePlayerCommand(type, fields);
  if (!result.accepted) addEvent(`Opdracht ${type} niet in wachtrij geplaatst: ${result.reason}`);
  return result.accepted;
}

function commandButton(label, callback, secondary = false) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "command-button" + (secondary ? " secondary" : "");
  button.textContent = label;
  button.addEventListener("click", callback);
  document.querySelector("#command-grid").append(button);
}

function setMapHint(message) {
  document.querySelector("#map-hint").textContent = message;
}

function renderInteractionPanel() {
  const selected = state.selectedIds.map((id) => game.getEntity(id)).filter(Boolean);
  const info = document.querySelector("#selection-info");
  const commands = document.querySelector("#command-grid");
  info.replaceChildren();
  commands.replaceChildren();

  if (!selected.length) {
    info.innerHTML = "<strong>Geen selectie</strong><span>Selecteer een eenheid of gebouw in de speelwereld.</span>";
    commands.innerHTML = '<div class="command-empty">Selecteer een object om de beschikbare opdrachten te zien.</div>';
    return;
  }

  if (selected.length > 1) {
    info.innerHTML = `<strong>${selected.length} eenheden geselecteerd</strong><span data-selection-status>Rechtsklik op de kaart om de groep te verplaatsen.</span>`;
    commandButton("Stop opdracht", () => {
      const unitIds = state.selectedIds.filter((id) =>
        game.units.some((unit) => unit.id === id && unit.team === "player")
      );
      if (dispatchPlayerCommand("StopUnits", { unitIds })) {
        addEvent("Stopopdracht in wachtrij geplaatst.");
      }
    }, true);
    return;
  }

  const entity = selected[0];
  const isUnit = game.units.some((unit) => unit.id === entity.id);
  const visualFamily = getPrototypeVisualFamily(entity);
  const title = visualFamily === "Sword" ? "Sword test unit"
    : visualFamily === "Bow" ? "Bow test unit"
    : entity.type === "town-center" ? "Town Center"
    : entity.type === "villager" ? "Villager"
    : entity.type.charAt(0).toUpperCase() + entity.type.slice(1);
  info.innerHTML = `<strong>${title}</strong><span data-selection-status>${Math.ceil(entity.hp)} / ${entity.maxHp} HP · ${isUnit ? "Eenheid" : "Gebouw"}</span>`;

  if (isUnit) {
    if (["Sword", "Bow"].includes(getPrototypeVisualFamily(entity))) {
      commandButton("Aanvallen", () => {
        state.attackMode = true;
        state.gatherMode = null;
        state.buildMode = null;
        setMapHint("Klik op een vijandelijke eenheid om het aanvalsdoel te kiezen.");
      });
    }
    commandButton("Verplaatsen", () => {
      state.attackMode = false;
      state.gatherMode = null;
      state.buildMode = null;
      setMapHint("Rechtsklik op de kaart om de geselecteerde eenheid te verplaatsen.");
    });
    if (entity.type === "villager") {
      commandButton("Voedsel verzamelen", () => {
        state.attackMode = false;
        state.gatherMode = "berries";
        state.buildMode = null;
        setMapHint("Klik op een voedselbron om de Villager daar te laten verzamelen.");
      });
      commandButton("Hout verzamelen", () => {
        state.attackMode = false;
        state.gatherMode = "tree";
        state.buildMode = null;
        setMapHint("Klik op een houtbron om de Villager daar te laten verzamelen.");
      });
      commandButton("Huis bouwen", () => {
        state.attackMode = false;
        state.buildMode = "house";
        state.gatherMode = null;
        setMapHint("Klik op een vrije plek op de kaart om een huis te plaatsen.");
      });
    }
    commandButton("Stop", () => {
      state.gatherMode = null;
      state.buildMode = null;
      if (dispatchPlayerCommand("StopUnits", { unitIds: [entity.id] })) {
        setMapHint("Stopopdracht in wachtrij geplaatst.");
      }
    }, true);
    return;
  }

  if (entity.type === "town-center") {
    commandButton("Villager trainen", () => {
      const unit = game.train("villager");
      if (unit) {
        state.selectedIds = [unit.id];
        addEvent("Nieuwe Villager getraind.");
        state.lastSelectionKey = "";
      } else {
        addEvent("Villager trainen niet mogelijk: onvoldoende voedsel of populatieruimte.");
      }
    });
  } else {
    commands.innerHTML = '<div class="command-empty">Geen opdrachten beschikbaar voor dit gebouw.</div>';
  }
}

function updateSelectionStatus() {
  const selected = state.selectedIds.map((id) => game.getEntity(id)).filter(Boolean);
  const status = document.querySelector("#selection-info [data-selection-status]");
  if (!status || !selected.length) return;

  if (selected.length === 1) {
    const entity = selected[0];
    const isUnit = game.units.some((unit) => unit.id === entity.id);
    status.textContent = `${Math.ceil(entity.hp)} / ${entity.maxHp} HP · ${isUnit ? "Eenheid" : "Gebouw"}`;
  } else {
    status.textContent = "Rechtsklik op de kaart om de groep te verplaatsen.";
  }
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
  if (game.status !== "playing") {
    document.querySelector("#scenario-status").textContent = game.status === "victory" ? "Scenario voltooid" : "Scenario verloren";
  }
}

function handleWorldClick(event) {
  const rect = gameCanvas.getBoundingClientRect();
  const world = screenToWorld(
    event.clientX - rect.left,
    event.clientY - rect.top,
    camera,
    { width: gameCanvas.clientWidth, height: gameCanvas.clientHeight },
    state.zoom
  );

  if (state.attackMode && event.button === 0) {
    let target = null;
    let targetDistance = 1.8;
    for (const candidate of game.units) {
      if (candidate.team === "player" || candidate.hp <= 0 || candidate.lifeState === "Dying") continue;
      const distance = Math.hypot(candidate.x - world.x, candidate.y - world.y);
      if (distance < targetDistance) {
        target = candidate;
        targetDistance = distance;
      }
    }
    const unitIds = state.selectedIds.filter((id) =>
      game.units.some((unit) => unit.id === id && unit.team === "player")
    );
    state.attackMode = false;
    if (target && unitIds.length) {
      if (dispatchPlayerCommand("AttackUnits", { unitIds, targetId: target.id })) {
        addEvent(`Aanval opgedragen op vijandelijke eenheid #${target.id}.`);
      }
    } else {
      addEvent("Geen vijandelijke eenheid dichtbij de gekozen plek.");
    }
    setMapHint("Rechtsklik: verplaatsen · Sleep: selecteren · Kies Aanvallen om een doelwit te markeren.");
    return;
  }

  if (event.button === 2) {
    state.attackMode = false;
    const destination = { x: Math.round(world.x), y: Math.round(world.y) };
    const unitIds = state.selectedIds.filter((id) =>
      game.units.some((unit) => unit.id === id && unit.team === "player")
    );
    if (unitIds.length) {
      if (dispatchPlayerCommand("MoveUnits", { unitIds, destination })) {
        addEvent(`Verplaatsingsopdracht voor ${unitIds.length} eenheid(en) in wachtrij geplaatst.`);
      }
    }
    state.gatherMode = null;
    state.buildMode = null;
    setMapHint("Rechtsklik: verplaatsen · Sleep: selecteren · +/-: zoomen · 0: volledig overzicht");
    return;
  }

  if (state.buildMode) {
    const tile = { x: Math.round(world.x), y: Math.round(world.y) };
    if (tile.x >= 0 && tile.y >= 0 && tile.x < MAP_SIZE && tile.y < MAP_SIZE) {
      const building = game.buildHouse(tile.x, tile.y);
      if (building) addEvent("Huis geplaatst.");
      else addEvent("Bouwen niet mogelijk op deze plek of met de huidige voorraad.");
    }
    state.buildMode = null;
    setMapHint("Rechtsklik: verplaatsen · Sleep: selecteren · +/-: zoomen · 0: kaart passend maken");
    return;
  }

  if (state.gatherMode) {
    const node = game.resourceNodes.find((candidate) =>
      candidate.type === state.gatherMode && Math.hypot(candidate.x - world.x, candidate.y - world.y) < 1.8
    );
    if (node) {
      let assigned = 0;
      for (const id of state.selectedIds) if (game.assignResource(id, node.id)) assigned += 1;
      if (assigned) addEvent(`Verzamelopdracht gegeven · ${node.type === "berries" ? "voedsel" : "hout"}.`);
      else addEvent("Deze eenheid kan deze bron niet verzamelen.");
    } else {
      addEvent("Klik dichter bij de gekozen grondstoffenbron.");
    }
    state.gatherMode = null;
    setMapHint("Rechtsklik: verplaatsen · Sleep: selecteren · +/-: zoomen · 0: kaart passend maken");
    return;
  }

  // Unit sprites extend well above their logical ground position. Hit-test
  // the visible body in screen space so players can click the sprite itself,
  // without changing the unit's world/grid coordinates.
  const pointer = pointerPosition(event);
  let nearest = null;
  let nearestScore = Infinity;
  for (const entity of [...game.units, ...game.buildings]) {
    let score;
    if (game.units.some((unit) => unit.id === entity.id)) {
      const anchor = worldPoint(entity.x, entity.y);
      const radiusX = 18 * state.zoom;
      const radiusY = 29 * state.zoom;
      const centerY = anchor.y - 22 * state.zoom;
      const dx = (pointer.x - anchor.x) / radiusX;
      const dy = (pointer.y - centerY) / radiusY;
      score = Math.hypot(dx, dy);
      if (score > 1) continue;
    } else {
      score = Math.hypot(entity.x - world.x, entity.y - world.y) / 1.15;
      if (score > 1) continue;
    }
    if (score < nearestScore) {
      nearest = entity;
      nearestScore = score;
    }
  }

  if (nearest) {
    state.selectedIds = nearest.team === "player" ? [nearest.id] : [];
    const label = nearest.type === "town-center" ? "Town Center" : nearest.type;
    addEvent(nearest.team === "player" ? `${label} geselecteerd.` : "Tegenstander gezien.");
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
  const drag = state.pointerDown;
  if (!drag || drag.pointerId !== event.pointerId) return;

  drag.current = pointerPosition(event);
  drag.dragging = Math.hypot(
    drag.current.x - drag.start.x,
    drag.current.y - drag.start.y
  ) >= 5;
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
      addEvent(state.selectedIds.length
        ? `${state.selectedIds.length} eigen eenheden geselecteerd.`
        : "Geen eigen eenheden binnen de selectierechthoek.");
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
  const rect = { left: 9, top: 7, width: miniCanvas.clientWidth - 18, height: miniCanvas.clientHeight - 14 };
  const world = miniMapToWorld(
    event.clientX - bounds.left,
    event.clientY - bounds.top,
    MAP_SIZE,
    rect
  );
  camera.x = Math.max(0, Math.min(MAP_SIZE, world.x));
  camera.y = Math.max(0, Math.min(MAP_SIZE, world.y));
  state.manualCamera = true;
  addEvent("Camerapositie gewijzigd via de minimap.");
}

gameCanvas.addEventListener("contextmenu", (event) => event.preventDefault());
gameCanvas.addEventListener("pointerdown", handleWorldPointerDown);
gameCanvas.addEventListener("pointermove", handleWorldPointerMove);
gameCanvas.addEventListener("pointerup", handleWorldPointerUp);
gameCanvas.addEventListener("pointercancel", handleWorldPointerCancel);
gameCanvas.addEventListener("wheel", (event) => {
  event.preventDefault();
  state.zoom = Math.max(0.35, Math.min(2.4, state.zoom * (event.deltaY < 0 ? 1.08 : 0.92)));
  state.manualCamera = true;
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
    return;
  }

  const step = 1.1 / state.zoom;
  if (event.key === "Escape") {
    state.buildMode = null;
    state.gatherMode = null;
    state.attackMode = false;
    setMapHint("Rechtsklik: verplaatsen · Sleep: selecteren · +/-: zoomen · 0: kaart passend maken");
  }
  if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") { camera.x -= step; state.manualCamera = true; }
  if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") { camera.x += step; state.manualCamera = true; }
  if (event.key === "ArrowUp" || event.key.toLowerCase() === "w") { camera.y -= step; state.manualCamera = true; }
  if (event.key === "ArrowDown" || event.key.toLowerCase() === "s") { camera.y += step; state.manualCamera = true; }
});

window.addEventListener("resize", resize);

function frame(now) {
  const elapsedMs = Math.max(0, now - state.lastTime);
  state.lastTime = now;
  state.presentationTime = now;
  tickAccumulator.advance(elapsedMs);
  updateHud();
  drawWorld();
  drawMinimap();
  requestAnimationFrame(frame);
}

document.querySelector("#scenario-status").textContent = "OEFENSTAND · vijand passief";
addEvent("Oefenstand: AI en automatisch vechten staan uit. Sword en Bow zijn beschikbaar aan beide kanten; selecteer een unit, kies Aanvallen en klik op een oefendoel.");
resize();
loadTerrain();
requestAnimationFrame(frame);
