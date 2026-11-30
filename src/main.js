import { SimGame } from "./game.js";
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
import { getResourceAtlasDrawRects, getResourceAtlasMetrics } from "./resource-atlas.js";

const gameCanvas = document.querySelector("#game");
const gameContext = gameCanvas.getContext("2d");
const miniCanvas = document.querySelector("#minimap");
const miniContext = miniCanvas.getContext("2d");
const game = new SimGame();


const RESOURCE_ATLAS_PATHS = [
  new URL("../public/assets/UI/resorce-ui.webp", import.meta.url),
  new URL("../public/assets/ui/resorce-ui.webp", import.meta.url)
];
function loadResourceAtlas() {
  const atlas = new Image();
  let metrics = null;
  let resizeObserver = null;
  let sourceIndex = 0;

  const ensureResourceLayers = (cell, sourceUrl) => {
    let art = cell.querySelector(".resource-art");
    if (!art) {
      art = document.createElement("span");
      art.className = "resource-art";
      art.setAttribute("aria-hidden", "true");
      cell.insertBefore(art, cell.querySelector("strong"));
    }

    if (art.dataset.sourceUrl !== sourceUrl) {
      art.replaceChildren();
      const resource = document.createElement("img");
      resource.className = "resource-atlas-layer resource-atlas-source";
      resource.alt = "";
      resource.draggable = false;
      resource.decoding = "async";
      resource.src = sourceUrl;

      const frame = document.createElement("img");
      frame.className = "resource-atlas-layer resource-atlas-frame";
      frame.alt = "";
      frame.draggable = false;
      frame.decoding = "async";
      frame.src = sourceUrl;

      art.append(resource, frame);
      art.dataset.sourceUrl = sourceUrl;
    }
    return art;
  };

  const positionAtlasLayer = (image, rect, layout) => {
    image.style.width = `${layout.atlasWidth}px`;
    image.style.height = `${layout.atlasHeight}px`;
    image.style.left = `${-rect.x * layout.scale}px`;
    image.style.top = `${-rect.y * layout.scale}px`;
  };

  const applyAtlasLayout = () => {
    if (!metrics || !atlas.src) return;

    const strip = document.querySelector(".resource-strip");
    const nav = document.querySelector("#top-hud");
    const maxHeight = Math.min(28, Math.max(1, nav.clientHeight - 12));
    const layout = getResourceAtlasLayout(metrics, strip.clientWidth, maxHeight, 5);

    document.documentElement.style.setProperty("--resource-cell-width", `${layout.cellWidth}px`);
    document.documentElement.style.setProperty("--resource-cell-height", `${layout.cellHeight}px`);

    for (const cell of strip.querySelectorAll(".resource-item")) {
      const col = Number(cell.dataset.atlasCol);
      const row = Number(cell.dataset.atlasRow);
      if (!Number.isInteger(col) || col < 0 || col > 1 || !Number.isInteger(row) || row < 0 || row > 2) {
        cell.hidden = true;
        continue;
      }

      cell.hidden = false;
      cell.style.width = `${layout.cellWidth}px`;
      cell.style.height = `${layout.cellHeight}px`;
      cell.style.overflow = "hidden";

      const art = ensureResourceLayers(cell, atlas.currentSrc || atlas.src);
      art.style.width = `${layout.cellWidth}px`;
      art.style.height = `${layout.cellHeight}px`;

      const rects = getResourceAtlasDrawRects(col, row, metrics);
      const [resource, frame] = art.querySelectorAll("img");
      positionAtlasLayer(resource, rects.resource, layout);
      positionAtlasLayer(frame, rects.frame, layout);

      cell.style.paddingLeft = `${layout.cellWidth * 0.42}px`;
      cell.style.paddingRight = `${layout.cellWidth * 0.09}px`;
      cell.querySelector("strong").style.fontSize =
        `${Math.max(10, Math.min(17, layout.cellHeight * 0.34))}px`;
    }
    strip.dataset.atlasStatus = "loaded";
    strip.title = `Resource atlas loaded: ${atlas.naturalWidth}×${atlas.naturalHeight}`;
  };

  atlas.addEventListener("load", () => {
    try {
      metrics = getResourceAtlasMetrics(atlas.naturalWidth, atlas.naturalHeight);
    } catch (error) {
      document.body.classList.add("resource-atlas-fallback");
      console.error("EoA resource atlas dimensions are invalid:", error);
      addEvent(error.message);
      return;
    }

    console.info("EoA resource atlas loaded:", atlas.currentSrc || atlas.src, atlas.naturalWidth, "×", atlas.naturalHeight);
    applyAtlasLayout();
    document.body.classList.remove("resource-atlas-fallback");

    if ("ResizeObserver" in window) {
      resizeObserver?.disconnect();
      resizeObserver = new ResizeObserver(applyAtlasLayout);
      resizeObserver.observe(document.querySelector("#top-hud"));
    } else {
      window.addEventListener("resize", applyAtlasLayout);
    }
  });

  atlas.addEventListener("error", () => {
    sourceIndex += 1;
    if (sourceIndex < RESOURCE_ATLAS_PATHS.length) {
      console.warn("Resource atlas path failed, trying alternate casing:", atlas.src);
      atlas.src = RESOURCE_ATLAS_PATHS[sourceIndex].href;
      return;
    }

    document.body.classList.add("resource-atlas-fallback");
    const strip = document.querySelector(".resource-strip");
    strip.dataset.atlasStatus = "error";
    strip.title = "Resource atlas failed to load from both UI/ and ui/ paths.";
    console.error("EoA resource atlas failed at both paths:", RESOURCE_ATLAS_PATHS.map(path => path.href));
    addEvent("Resource UI-atlas kon niet worden geladen via UI/ of ui/.");
  });

  atlas.src = RESOURCE_ATLAS_PATHS[sourceIndex].href;
}

const TERRAIN_ROOT = "./public/assets/isometric-terrain-nature-tiles/";
const UNIT_ROOT = "./public/assets/x180p_unit_hero/";
const MAP_SIZE = 28;
const cornerMap = createDemoCornerMap(MAP_SIZE);
const camera = { x: MAP_SIZE / 2, y: MAP_SIZE / 2 };
const state = {
  manifest: null,
  cells: [],
  zoom: 0.5,
  buildMode: null,
  gatherMode: null,
  manualCamera: false,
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
  ["flowers_r1", 14.2, 23.2], ["bush_large_r1", 24.2, 23.4]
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

function fitCamera() {
  const viewport = { width: gameCanvas.clientWidth, height: gameCanvas.clientHeight };
  if (!viewport.width || !viewport.height) return;
  state.zoom = Math.min(
    viewport.width / (MAP_SIZE * 64 * 1.03),
    viewport.height / (MAP_SIZE * 32 * 1.06)
  );
  camera.x = MAP_SIZE / 2;
  camera.y = MAP_SIZE / 2;
  state.manualCamera = false;
}

function resize() {
  resizeCanvas(gameCanvas, gameContext);
  resizeCanvas(miniCanvas, miniContext);
  if (!state.manualCamera) fitCamera();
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
    const tile = imageAt(assetUrl(cell.file));
    const left = point.x - 32 * state.zoom;
    const top = point.y;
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
  const isVillager = unit.type === "villager";

  if (isVillager) {
    const clip = "Idle_Unarmed";
    const body = imageAt(`${UNIT_ROOT}${clip}/${clip}_Body_000.png`);
    const shadow = imageAt(`${UNIT_ROOT}${clip}/${clip}_Shadow_000.png`);
    if (body.complete && body.naturalWidth && shadow.complete && shadow.naturalWidth) {
      const frameWidth = body.naturalWidth / 4;
      const frameHeight = body.naturalHeight / 4;
      const targetScale = state.zoom * 0.19;
      const drawWidth = frameWidth * targetScale;
      const drawHeight = frameHeight * targetScale;
      const x = point.x - drawWidth / 2;
      const y = point.y - drawHeight * 0.88;
      gameContext.drawImage(shadow, 0, 0, frameWidth, frameHeight, x, y, drawWidth, drawHeight);
      gameContext.drawImage(body, 0, 0, frameWidth, frameHeight, x, y, drawWidth, drawHeight);
    } else {
      drawFallbackUnit(unit, point);
    }
  } else {
    drawFallbackUnit(unit, point);
  }

  if (selected) {
    gameContext.strokeStyle = "#f2dc83";
    gameContext.lineWidth = 1.8;
    gameContext.beginPath();
    gameContext.ellipse(point.x, point.y + 2 * state.zoom, 14 * state.zoom, 6 * state.zoom, 0, 0, Math.PI * 2);
    gameContext.stroke();
  }

  if (unit.hp < unit.maxHp) {
    const barWidth = 23 * state.zoom;
    gameContext.fillStyle = "#2b1714";
    gameContext.fillRect(point.x - barWidth / 2, point.y - 23 * state.zoom, barWidth, 3);
    gameContext.fillStyle = "#77bd69";
    gameContext.fillRect(point.x - barWidth / 2, point.y - 23 * state.zoom, barWidth * unit.hp / unit.maxHp, 3);
  }
}

function drawFallbackUnit(unit, point) {
  const s = state.zoom;
  gameContext.fillStyle = unit.team === "player" ? "#65b8dc" : "#d16d5d";
  gameContext.beginPath();
  gameContext.arc(point.x, point.y - 5 * s, 7 * s, 0, Math.PI * 2);
  gameContext.fill();
  gameContext.fillStyle = "#26333b";
  gameContext.fillRect(point.x - 4 * s, point.y, 8 * s, 12 * s);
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
      for (const id of state.selectedIds) {
        const unit = game.units.find((candidate) => candidate.id === id);
        if (unit) { unit.target = null; unit.resource = null; }
      }
      addEvent("Opdrachten gestopt voor geselecteerde eenheden.");
    }, true);
    return;
  }

  const entity = selected[0];
  const isUnit = game.units.some((unit) => unit.id === entity.id);
  const title = entity.type === "town-center" ? "Town Center"
    : entity.type === "villager" ? "Villager"
    : entity.type.charAt(0).toUpperCase() + entity.type.slice(1);
  info.innerHTML = `<strong>${title}</strong><span data-selection-status>${Math.ceil(entity.hp)} / ${entity.maxHp} HP · ${isUnit ? "Eenheid" : "Gebouw"}</span>`;

  if (isUnit) {
    commandButton("Verplaatsen", () => {
      state.gatherMode = null;
      state.buildMode = null;
      setMapHint("Rechtsklik op de kaart om de geselecteerde eenheid te verplaatsen.");
    });
    if (entity.type === "villager") {
      commandButton("Voedsel verzamelen", () => {
        state.gatherMode = "berries";
        state.buildMode = null;
        setMapHint("Klik op een voedselbron om de Villager daar te laten verzamelen.");
      });
      commandButton("Hout verzamelen", () => {
        state.gatherMode = "tree";
        state.buildMode = null;
        setMapHint("Klik op een houtbron om de Villager daar te laten verzamelen.");
      });
      commandButton("Huis bouwen", () => {
        state.buildMode = "house";
        state.gatherMode = null;
        setMapHint("Klik op een vrije plek op de kaart om een huis te plaatsen.");
      });
    }
    commandButton("Stop", () => {
      entity.target = null;
      entity.resource = null;
      state.gatherMode = null;
      state.buildMode = null;
      setMapHint("Opdracht gestopt.");
      addEvent(`${title}: opdracht gestopt.`);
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

  if (event.button === 2) {
    const tile = { x: Math.round(world.x), y: Math.round(world.y) };
    for (const id of state.selectedIds) {
      const unit = game.units.find((candidate) => candidate.id === id);
      if (unit) {
        unit.target = tile;
        unit.resource = null;
      }
    }
    if (state.selectedIds.length) addEvent("Verplaatsingsopdracht gegeven.");
    state.gatherMode = null;
    state.buildMode = null;
    setMapHint("Rechtsklik: verplaatsen · Sleep: selecteren · +/-: zoomen · 0: kaart passend maken");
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

  let nearest = null;
  let nearestDistance = 1.15;
  for (const entity of [...game.units, ...game.buildings]) {
    const distance = Math.hypot(entity.x - world.x, entity.y - world.y);
    if (distance < nearestDistance) {
      nearest = entity;
      nearestDistance = distance;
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
  state.zoom = Math.max(0.18, Math.min(1.05, state.zoom * (event.deltaY < 0 ? 1.08 : 0.92)));
  state.manualCamera = true;
}, { passive: false });
miniCanvas.addEventListener("click", handleMinimapClick);

window.addEventListener("keydown", (event) => {
  const zoomAction = getZoomKeyboardAction(event.key, event.code);
  if (zoomAction) {
    event.preventDefault();
    if (zoomAction === "in") {
      state.zoom = Math.min(1.05, state.zoom * 1.12);
      state.manualCamera = true;
    } else if (zoomAction === "out") {
      state.zoom = Math.max(0.18, state.zoom / 1.12);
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
    setMapHint("Rechtsklik: verplaatsen · Sleep: selecteren · +/-: zoomen · 0: kaart passend maken");
  }
  if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") { camera.x -= step; state.manualCamera = true; }
  if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") { camera.x += step; state.manualCamera = true; }
  if (event.key === "ArrowUp" || event.key.toLowerCase() === "w") { camera.y -= step; state.manualCamera = true; }
  if (event.key === "ArrowDown" || event.key.toLowerCase() === "s") { camera.y += step; state.manualCamera = true; }
});

window.addEventListener("resize", resize);

function frame(now) {
  const dt = Math.min((now - state.lastTime) / 1000, 0.05);
  state.lastTime = now;
  game.update(dt);
  updateHud();
  drawWorld();
  drawMinimap();
  requestAnimationFrame(frame);
}

addEvent("Village scenario gestart.");
resize();
loadResourceAtlas();
loadTerrain();
requestAnimationFrame(frame);
