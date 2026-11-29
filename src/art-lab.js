const ASSET_ROOT = "./public/assets/x180p_unit_hero/";

const CLIPS = [
  { id: "idle-unarmed", label: "Idle · Unarmed", folder: "Idle_Unarmed", stem: "Idle_Unarmed", columns: 4, rows: 4, loop: true },
  { id: "walk-unarmed", label: "Walk Forward · Unarmed", folder: "WalkForward_Unarmed", stem: "WalkForward_Unarmed", columns: 6, rows: 4, loop: true },
  { id: "idle-bow", label: "Idle · Bow (ranged)", folder: "Idle_Bow", stem: "Idle_Bow", columns: 4, rows: 4, loop: true },
  { id: "walk-bow", label: "Walk Forward · Bow (ranged)", folder: "WalkForward_Bow", stem: "WalkForward_Bow", columns: 6, rows: 4, loop: true },
  { id: "idle-sword", label: "Idle · Sword", folder: "Idle_Sword", stem: "Idle_Sword", columns: 4, rows: 4, loop: true },
  { id: "walk-sword", label: "Walk Forward · Sword", folder: "WalkForward_Sword", stem: "WalkForward_Sword", columns: 6, rows: 4, loop: true },
  { id: "attack-bow", label: "Attack · Bow (ranged)", folder: "Attack_Bow", stem: "Attack_Bow", columns: 6, rows: 4, loop: true },
  { id: "attack-sword", label: "Attack · Sword", folder: "Attack_Sword", stem: "Attack_Sword", columns: 6, rows: 4, loop: true },
  { id: "death-bow", label: "Death · Bow (ranged)", folder: "Death_Bow", stem: "Death_Bow", columns: 6, rows: 5, loop: false },
  { id: "death-sword", label: "Death · Sword", folder: "Death_Sword", stem: "Death_Sword", columns: 6, rows: 5, loop: false },
  { id: "death-unarmed", label: "Death · Unarmed (Gatherer / Villager)", folder: "Death_Unarmed", stem: "Death_Unarmed", columns: 6, rows: 5, loop: false }
];

const DIRECTIONS = [
  { angle: "000", label: "N" }, { angle: "022", label: "NNE" },
  { angle: "045", label: "NE" }, { angle: "067", label: "ENE" },
  { angle: "090", label: "E" }, { angle: "112", label: "ESE" },
  { angle: "135", label: "SE" }, { angle: "157", label: "SSE" },
  { angle: "180", label: "S" }, { angle: "202", label: "SSW" },
  { angle: "225", label: "SW" }, { angle: "247", label: "WSW" },
  { angle: "270", label: "W" }, { angle: "292", label: "WNW" },
  { angle: "315", label: "NW" }, { angle: "337", label: "NNW" }
];

const elements = {
  clip: document.querySelector("#clip"),
  direction: document.querySelector("#direction"),
  gridLayout: document.querySelector("#grid-layout"),
  terrainFile: document.querySelector("#terrain-file"),
  terrainName: document.querySelector("#terrain-name"),
  unitCanvas: document.querySelector("#unit-preview"),
  terrainCanvas: document.querySelector("#terrain-preview"),
  sheetCanvas: document.querySelector("#sheet-preview"),
  frame: document.querySelector("#frame"),
  frameValue: document.querySelector("#frame-value"),
  fps: document.querySelector("#fps"),
  play: document.querySelector("#play"),
  showBody: document.querySelector("#show-body"),
  showShadow: document.querySelector("#show-shadow"),
  onion: document.querySelector("#onion"),
  frameCount: document.querySelector("#frame-count"),
  sheetInfo: document.querySelector("#sheet-info"),
  terrainEmpty: document.querySelector("#terrain-empty"),
  assetState: document.querySelector("#asset-state"),
  assetPath: document.querySelector("#asset-path")
};

const state = {
  body: null,
  shadow: null,
  terrain: null,
  frame: 0,
  playing: false,
  lastFrameAt: 0,
  loadToken: 0,
  currentClipId: null,
  currentLayout: null
};

const unitContext = elements.unitCanvas.getContext("2d");
const terrainContext = elements.terrainCanvas.getContext("2d");
const sheetContext = elements.sheetCanvas.getContext("2d");

function loadImageFromUrl(path) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Kon afbeelding niet laden: " + path));
    image.src = path;
  });
}

function loadLocalImage(file, onLoad) {
  if (!file) return;
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.onload = () => {
    onLoad(image, file.name);
    URL.revokeObjectURL(url);
    renderAll();
  };
  image.onerror = () => {
    URL.revokeObjectURL(url);
    alert("Kon " + file.name + " niet laden als afbeelding.");
  };
  image.src = url;
}

function getCurrentClip() {
  return CLIPS.find(item => item.id === elements.clip.value) ?? CLIPS[0];
}

function getCurrentLayout() {
  const clip = getCurrentClip();
  if (state.currentClipId === clip.id && state.currentLayout) {
    return state.currentLayout;
  }

  const selectedGrid = elements.gridLayout.value;
  const columns = clip.columns ??
    (selectedGrid === "4x4" ? 4 : selectedGrid === "6x4" ? 6 : 6);
  const rows = clip.rows;
  return { columns, rows, frameCount: columns * rows };
}

function resolveSheetLayout(image, clip) {
  if (clip.columns) {
    return { columns: clip.columns, rows: clip.rows, frameCount: clip.columns * clip.rows };
  }

  const choice = elements.gridLayout.value;
  let columns;
  if (choice === "4x4") columns = 4;
  else if (choice === "6x4") columns = 6;
  else {
    const ratio = image.naturalWidth / image.naturalHeight;
    const candidates = [4, 6].map(value => ({
      columns: value,
      difference: Math.abs(ratio - value / clip.rows)
    })).sort((a, b) => a.difference - b.difference);
    const best = candidates[0];
    if (!best || best.difference > 0.025) {
      throw new Error(
        "Raster niet automatisch herkend. Kies bij Raster handmatig 4 × 4 of 6 × 4."
      );
    }
    columns = best.columns;
  }

  return { columns, rows: clip.rows, frameCount: columns * clip.rows };
}

function frameRect(image, index) {
  const { columns, rows } = getCurrentLayout();
  const width = image.naturalWidth / columns;
  const height = image.naturalHeight / rows;
  return {
    sx: (index % columns) * width,
    sy: Math.floor(index / columns) * height,
    sw: width,
    sh: height
  };
}

function drawContained(context, image, x, y, maxWidth, maxHeight, index = null) {
  const source = index === null
    ? { sx: 0, sy: 0, sw: image.naturalWidth, sh: image.naturalHeight }
    : frameRect(image, index);
  const scale = Math.min(maxWidth / source.sw, maxHeight / source.sh);
  const width = source.sw * scale;
  const height = source.sh * scale;
  context.drawImage(
    image, source.sx, source.sy, source.sw, source.sh,
    x - width / 2, y - height / 2, width, height
  );
}

function drawUnit() {
  const width = elements.unitCanvas.width;
  const height = elements.unitCanvas.height;
  unitContext.clearRect(0, 0, width, height);
  unitContext.fillStyle = "#20271f";
  unitContext.fillRect(0, 0, width, height);
  unitContext.strokeStyle = "rgba(214,190,135,.12)";
  for (let x = 0; x < width; x += 32) {
    unitContext.beginPath();
    unitContext.moveTo(x, 0);
    unitContext.lineTo(x, height);
    unitContext.stroke();
  }
  for (let y = 0; y < height; y += 32) {
    unitContext.beginPath();
    unitContext.moveTo(0, y);
    unitContext.lineTo(width, y);
    unitContext.stroke();
  }

  if (!state.body && !state.shadow) {
    unitContext.fillStyle = "#d5c7a6";
    unitContext.font = "18px system-ui";
    unitContext.textAlign = "center";
    unitContext.fillText("Loading unit sprites…", width / 2, height / 2);
    return;
  }

  if (state.shadow && elements.showShadow.checked) {
    drawContained(unitContext, state.shadow, width / 2, height / 2, 330, 330, state.frame);
  }
  if (state.body && elements.showBody.checked) {
    drawContained(unitContext, state.body, width / 2, height / 2, 330, 330, state.frame);
  }
  if (elements.onion.checked) {
    unitContext.strokeStyle = "rgba(255,224,145,.65)";
    unitContext.lineWidth = 1;
    unitContext.beginPath();
    unitContext.moveTo(width / 2, height / 2 - 150);
    unitContext.lineTo(width / 2, height / 2 + 150);
    unitContext.moveTo(width / 2 - 90, height / 2 + 105);
    unitContext.lineTo(width / 2 + 90, height / 2 + 105);
    unitContext.stroke();
    unitContext.fillStyle = "#f2c56b";
    unitContext.beginPath();
    unitContext.arc(width / 2, height / 2 + 105, 3, 0, Math.PI * 2);
    unitContext.fill();
  }
}

function drawSheet() {
  const width = elements.sheetCanvas.width;
  const height = elements.sheetCanvas.height;
  sheetContext.clearRect(0, 0, width, height);
  sheetContext.fillStyle = "#20271f";
  sheetContext.fillRect(0, 0, width, height);
  if (!state.body) return;

  const { columns, rows, frameCount } = getCurrentLayout();
  const cellW = state.body.naturalWidth / columns;
  const cellH = state.body.naturalHeight / rows;
  const scale = Math.min((width - 20) / state.body.naturalWidth, (height - 20) / state.body.naturalHeight);
  const drawW = state.body.naturalWidth * scale;
  const drawH = state.body.naturalHeight * scale;
  const offsetX = (width - drawW) / 2;
  const offsetY = (height - drawH) / 2;
  sheetContext.drawImage(state.body, offsetX, offsetY, drawW, drawH);

  for (let index = 0; index < frameCount; index += 1) {
    const x = offsetX + (index % columns) * cellW * scale;
    const y = offsetY + Math.floor(index / columns) * cellH * scale;
    sheetContext.strokeStyle = index === state.frame ? "#f2c56b" : "rgba(255,255,255,.55)";
    sheetContext.lineWidth = index === state.frame ? 3 : 1;
    sheetContext.strokeRect(x, y, cellW * scale, cellH * scale);
  }

  elements.sheetInfo.textContent =
    state.body.naturalWidth + " × " + state.body.naturalHeight + "px · frame " +
    (state.frame + 1) + " of " + frameCount + " · grid " + columns + " × " + rows +
    " · cell " + cellW + " × " + cellH + "px";
}

function drawTerrain() {
  const width = elements.terrainCanvas.width;
  const height = elements.terrainCanvas.height;
  terrainContext.clearRect(0, 0, width, height);
  terrainContext.fillStyle = "#20271f";
  terrainContext.fillRect(0, 0, width, height);
  if (!state.terrain) {
    elements.terrainEmpty.hidden = false;
    return;
  }
  elements.terrainEmpty.hidden = true;
  drawContained(terrainContext, state.terrain, width / 2, height / 2, width - 48, height - 32);
}

function renderAll() {
  const layout = getCurrentLayout();
  drawUnit();
  drawSheet();
  drawTerrain();
  elements.frame.max = String(layout.frameCount - 1);
  elements.frame.value = String(state.frame);
  elements.frameValue.textContent = (state.frame + 1) + " / " + layout.frameCount;
  elements.frameCount.textContent =
    layout.frameCount + " frames · " + layout.columns + " × " + layout.rows;
}

function isSpriteSheet(image, layout) {
  return image.naturalWidth % layout.columns === 0 &&
    image.naturalHeight % layout.rows === 0;
}

async function loadSelectedSprites() {
  const token = ++state.loadToken;
  const clip = getCurrentClip();
  const direction = DIRECTIONS.find(item => item.angle === elements.direction.value);
  if (!clip || !direction) return;

  if (state.currentClipId !== clip.id) {
    elements.gridLayout.disabled = Boolean(clip.columns);
    elements.gridLayout.value = clip.columns ? clip.columns + "x" + clip.rows : "auto";
  }
  state.currentClipId = clip.id;
  state.currentLayout = clip.columns
    ? { columns: clip.columns, rows: clip.rows, frameCount: clip.columns * clip.rows }
    : null;
  const layout = getCurrentLayout();

  state.body = null;
  state.shadow = null;
  state.frame = 0;
  state.playing = false;
  elements.play.textContent = "▶ Afspelen";
  elements.play.classList.remove("active");
  elements.assetState.textContent = "Loading " + clip.label + " · " + direction.label + "…";
  elements.assetPath.textContent = ASSET_ROOT + clip.folder + "/";

  renderAll();

  const base = ASSET_ROOT + clip.folder + "/" + clip.stem;
  const bodyPath = base + "_Body_" + direction.angle + ".png";
  const shadowPath = base + "_Shadow_" + direction.angle + ".png";

  try {
    const images = await Promise.all([
      loadImageFromUrl(bodyPath),
      loadImageFromUrl(shadowPath)
    ]);
    if (token !== state.loadToken) return;

    const body = images[0];
    const shadow = images[1];
    const resolvedLayout = resolveSheetLayout(body, clip);
    if (!isSpriteSheet(body, resolvedLayout) || !isSpriteSheet(shadow, resolvedLayout)) {
      throw new Error(
        "De Body- en Shadow-PNG moeten deelbaar zijn door " +
        resolvedLayout.columns + " kolommen en " + resolvedLayout.rows + " rijen voor " + clip.label + "."
      );
    }
    if (body.naturalWidth !== shadow.naturalWidth || body.naturalHeight !== shadow.naturalHeight) {
      throw new Error("Body en Shadow hebben niet dezelfde totale afmetingen voor " + direction.angle + "°.");
    }

    state.body = body;
    state.shadow = shadow;
    state.currentLayout = resolvedLayout;
    elements.assetState.textContent =
      "Ready · " + clip.label + " · " + direction.label + " (" + direction.angle + "°) · " +
      resolvedLayout.frameCount + " frames (" + resolvedLayout.columns + " × " + resolvedLayout.rows + ")";
    elements.assetPath.textContent =
      "Body: " + bodyPath + " | Shadow: " + shadowPath;
    renderAll();
  } catch (error) {
    if (token !== state.loadToken) return;
    elements.assetState.textContent = "Asset error · " + error.message;
    elements.assetPath.textContent = "Controleer of de Body- en Shadow-PNG voor deze hoek bestaan.";
    renderAll();
  }
}

function setFrame(next) {
  const { frameCount } = getCurrentLayout();
  state.frame = (next + frameCount) % frameCount;
  renderAll();
}

function animate(now) {
  if (state.playing && state.body) {
    const interval = 1000 / Number(elements.fps.value);
    if (now - state.lastFrameAt >= interval) {
      state.lastFrameAt = now;
      const clip = getCurrentClip();
      const { frameCount } = getCurrentLayout();
      if (state.frame + 1 >= frameCount) {
        if (clip.loop) {
          state.frame = 0;
        } else {
          state.frame = frameCount - 1;
          state.playing = false;
          elements.play.textContent = "▶ Afspelen";
          elements.play.classList.remove("active");
        }
      } else {
        state.frame += 1;
      }
      renderAll();
    }
  }
  requestAnimationFrame(animate);
}

elements.clip.addEventListener("change", loadSelectedSprites);
elements.direction.addEventListener("change", loadSelectedSprites);
elements.gridLayout.addEventListener("change", loadSelectedSprites);
let terrainRequestId = 0;
elements.terrainFile.addEventListener("change", event => {
  const requestId = ++terrainRequestId;
  const file = event.target.files[0];

  if (!file) {
    state.terrain = null;
    elements.terrainName.textContent = "Geen bestand geladen";
    renderAll();
    return;
  }

  loadLocalImage(file, (image, name) => {
    if (requestId !== terrainRequestId) return;
    state.terrain = image;
    elements.terrainName.textContent = name;
  });
});
elements.frame.addEventListener("input", event => setFrame(Number(event.target.value)));
elements.play.addEventListener("click", () => {
  if (!state.body) return;
  state.playing = !state.playing;
  if (state.playing && !getCurrentClip().loop && state.frame >= getCurrentLayout().frameCount - 1) {
    state.frame = 0;
  }
  state.lastFrameAt = 0;
  elements.play.textContent = state.playing ? "Ⅱ Pauzeren" : "▶ Afspelen";
  elements.play.classList.toggle("active", state.playing);
  renderAll();
});
for (const control of [elements.showBody, elements.showShadow, elements.onion]) {
  control.addEventListener("change", renderAll);
}

renderAll();
loadSelectedSprites();
requestAnimationFrame(animate);
