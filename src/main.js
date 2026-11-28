import { SimGame } from "./game.js";

const canvas = document.querySelector("#game");
const context = canvas.getContext("2d");
const panel = document.querySelector("#selection");
const game = new SimGame();

let cameraX = 0;
let cameraY = 0;
let buildMode = false;
let gatherMode = null;
let lastTime = performance.now();

function resize() {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = canvas.clientWidth * ratio;
  canvas.height = canvas.clientHeight * ratio;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function screenToWorld(screenX, screenY) {
  const tileWidth = 52;
  const tileHeight = 26;
  const cx = canvas.clientWidth / 2 + cameraX;
  const cy = 70 + cameraY;
  const x = (screenX - cx) / tileWidth;
  const y = (screenY - cy) / tileHeight;
  return { x: x + y, y: y - x };
}

function worldToScreen(x, y) {
  const tileWidth = 52;
  const tileHeight = 26;
  return {
    x: canvas.clientWidth / 2 + cameraX + (x - y) * tileWidth / 2,
    y: 70 + cameraY + (x + y) * tileHeight / 2
  };
}

function drawTile(x, y) {
  const point = worldToScreen(x, y);
  context.beginPath();
  context.moveTo(point.x, point.y);
  context.lineTo(point.x + 26, point.y + 13);
  context.lineTo(point.x, point.y + 26);
  context.lineTo(point.x - 26, point.y + 13);
  context.closePath();
  context.fillStyle = (x + y) % 2 === 0 ? "#728a48" : "#7f9850";
  context.fill();
  context.strokeStyle = "rgba(25, 55, 20, 0.28)";
  context.stroke();
}

function drawResourcePatches() {
  for (const node of game.resourceNodes) {
    const point = worldToScreen(node.x, node.y);
    context.fillStyle = node.type === "berries" ? "#b48a32"
      : node.type === "tree" ? "#315f38"
      : node.type === "gold" ? "#e0b63d"
      : "#9da3a0";
    context.beginPath();
    context.arc(point.x, point.y + 8, 14, 0, Math.PI * 2);
    context.fill();
  }
}

function drawBuilding(building) {
  const point = worldToScreen(building.x, building.y);
  const width = building.type === "town-center" ? 44 : 30;
  const height = building.type === "town-center" ? 56 : 38;
  context.fillStyle = building.team === "player" ? "#d9aa5b" : "#943e32";
  context.fillRect(point.x - width / 2, point.y - height + 8, width, height);
  context.fillStyle = "#4f3821";
  context.beginPath();
  context.moveTo(point.x - width / 2 - 5, point.y - height + 10);
  context.lineTo(point.x, point.y - height - 10);
  context.lineTo(point.x + width / 2 + 5, point.y - height + 10);
  context.closePath();
  context.fill();
}

function drawUnit(unit) {
  const point = worldToScreen(unit.x, unit.y);
  context.fillStyle = unit.team === "player" ? "#42a5d7" : "#b64d45";
  context.beginPath();
  context.arc(point.x, point.y - 3, 8, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#1c2930";
  context.fillRect(point.x - 5, point.y + 4, 10, 13);
  if (unit.team === "player" && game.selected.includes(unit.id)) {
    context.strokeStyle = "#dff56c";
    context.lineWidth = 2;
    context.beginPath();
    context.ellipse(point.x, point.y + 13, 13, 6, 0, 0, Math.PI * 2);
    context.stroke();
  }
  if (unit.hp < unit.maxHp) {
    context.fillStyle = "#351111";
    context.fillRect(point.x - 11, point.y - 20, 22, 3);
    context.fillStyle = "#65c66a";
    context.fillRect(point.x - 11, point.y - 20, 22 * unit.hp / unit.maxHp, 3);
  }
}

function draw() {
  context.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  context.fillStyle = "#263b25";
  context.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  for (let y = 0; y < 18; y++) {
    for (let x = 0; x < 18; x++) drawTile(x, y);
  }
  drawResourcePatches();
  for (const building of game.buildings) drawBuilding(building);
  for (const unit of [...game.units].sort((a, b) => a.x + a.y - (b.x + b.y))) drawUnit(unit);

  if (buildMode) {
    context.fillStyle = "rgba(255, 225, 120, 0.55)";
    context.font = "14px system-ui";
    context.fillText("Klik op de kaart om een huis te bouwen", 20, 30);
  }
}

function updatePanel() {
  for (const resource of ["food", "wood", "gold", "stone"]) {
    document.querySelector(`#${resource}`).textContent = Math.max(0, Math.floor(game.resources[resource]));
  }
  const entities = game.selected.map((id) => game.getEntity(id)).filter(Boolean);
  panel.textContent = entities.length
    ? `${entities.length} geselecteerd — ${entities.map((entity) => `${entity.type} (${Math.ceil(entity.hp)} HP)`).join(", ")}`
    : "Selecteer een eenheid";
  document.querySelector("#population").textContent =
    `Populatie ${game.population()} / ${game.populationCap()}`;

  document.querySelector("#train-villager").disabled = game.resources.food < 50;
  document.querySelector("#train-spearman").disabled = game.resources.food < 60;
  document.querySelector("#build-house").disabled = game.resources.wood < 25;
  document.querySelector("#build-barracks").disabled = game.resources.wood < 175;
  const status = game.status === "playing" ? "" : game.status === "victory" ? " — OVERWINNING!" : " — VERLOREN";
  document.querySelector("#panel h1").textContent = `Village Slice${status}`;
}

function loop(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  game.update(dt);
  updatePanel();
  draw();
  requestAnimationFrame(loop);
}

canvas.addEventListener("contextmenu", (event) => event.preventDefault());

canvas.addEventListener("mousedown", (event) => {
  const rect = canvas.getBoundingClientRect();
  const world = screenToWorld(event.clientX - rect.left, event.clientY - rect.top);

  if (event.button === 2) {
    const tile = { x: Math.round(world.x), y: Math.round(world.y) };
    for (const id of game.selected) {
      const unit = game.units.find((candidate) => candidate.id === id);
      if (unit) unit.target = tile;
    }
    return;
  }

  if (buildMode) {
    const tile = { x: Math.round(world.x), y: Math.round(world.y) };
    if (tile.x >= 0 && tile.y >= 0 && tile.x < 18 && tile.y < 18) {
      if (buildMode === "house") game.buildHouse(tile.x, tile.y);
      if (buildMode === "barracks") game.buildBarracks(tile.x, tile.y);
      buildMode = false;
    }
    return;
  }

  if (gatherMode) {
    const node = game.resourceNodes.find((candidate) =>
      candidate.type === gatherMode && Math.hypot(candidate.x - world.x, candidate.y - world.y) < 1.4
    );
    if (node) {
      for (const id of game.selected) game.assignResource(id, node.id);
    }
    gatherMode = null;
    return;
  }

  let nearest = null;
  let nearestDistance = 0.9;
  for (const unit of [...game.units, ...game.buildings]) {
    const distance = Math.hypot(unit.x - world.x, unit.y - world.y);
    if (distance < nearestDistance) {
      nearest = unit;
      nearestDistance = distance;
    }
  }
  if (nearest) game.selected = nearest.team === "player" ? [nearest.id] : [];
  else game.selected = [];
});

document.querySelector("#train-villager").addEventListener("click", () => {
  const unit = game.train("villager");
  if (unit) game.selected = [unit.id];
});

document.querySelector("#train-spearman").addEventListener("click", () => {
  const unit = game.train("spearman");
  if (unit) game.selected = [unit.id];
});

document.querySelector("#build-house").addEventListener("click", () => {
  if (game.resources.wood >= 25) buildMode = "house";
});

document.querySelector("#build-barracks").addEventListener("click", () => {
  if (game.resources.wood >= 175) buildMode = "barracks";
});

for (const [buttonId, resource] of [
  ["gather-berries", "berries"],
  ["gather-wood", "tree"],
  ["gather-gold", "gold"]
]) {
  document.querySelector(`#${buttonId}`).addEventListener("click", () => {
    gatherMode = resource;
  });
}

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    buildMode = false;
    gatherMode = null;
  }
  if (event.key === "ArrowLeft") cameraX += 20;
  if (event.key === "ArrowRight") cameraX -= 20;
  if (event.key === "ArrowUp") cameraY += 20;
  if (event.key === "ArrowDown") cameraY -= 20;
});

window.addEventListener("resize", resize);
resize();
requestAnimationFrame(loop);
