const COLUMNS = 6;
const ROWS = 4;
const FRAME_COUNT = COLUMNS * ROWS;

const elements = {
  bodyFile: document.querySelector("#body-file"),
  shadowFile: document.querySelector("#shadow-file"),
  terrainFile: document.querySelector("#terrain-file"),
  bodyName: document.querySelector("#body-name"),
  shadowName: document.querySelector("#shadow-name"),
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
  terrainEmpty: document.querySelector("#terrain-empty")
};

const state = { body: null, shadow: null, terrain: null, frame: 0, playing: false, lastFrameAt: 0 };
const unitContext = elements.unitCanvas.getContext("2d");
const terrainContext = elements.terrainCanvas.getContext("2d");
const sheetContext = elements.sheetCanvas.getContext("2d");

function loadImage(file, onLoad) {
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
    alert(`Kon ${file.name} niet laden als afbeelding.`);
  };
  image.src = url;
}

function frameRect(image, index) {
  const width = image.naturalWidth / COLUMNS;
  const height = image.naturalHeight / ROWS;
  return { sx: (index % COLUMNS) * width, sy: Math.floor(index / COLUMNS) * height, sw: width, sh: height };
}

function drawContained(context, image, x, y, maxWidth, maxHeight, index = null) {
  const source = index === null ? { sx: 0, sy: 0, sw: image.naturalWidth, sh: image.naturalHeight } : frameRect(image, index);
  const scale = Math.min(maxWidth / source.sw, maxHeight / source.sh);
  const width = source.sw * scale;
  const height = source.sh * scale;
  context.drawImage(image, source.sx, source.sy, source.sw, source.sh, x - width / 2, y - height / 2, width, height);
}

function drawUnit() {
  const { width, height } = elements.unitCanvas;
  unitContext.clearRect(0, 0, width, height);
  unitContext.fillStyle = "#20271f";
  unitContext.fillRect(0, 0, width, height);
  unitContext.strokeStyle = "rgba(214,190,135,.12)";
  for (let x = 0; x < width; x += 32) { unitContext.beginPath(); unitContext.moveTo(x, 0); unitContext.lineTo(x, height); unitContext.stroke(); }
  for (let y = 0; y < height; y += 32) { unitContext.beginPath(); unitContext.moveTo(0, y); unitContext.lineTo(width, y); unitContext.stroke(); }
  if (!state.body && !state.shadow) {
    unitContext.fillStyle = "#d5c7a6"; unitContext.font = "18px system-ui"; unitContext.textAlign = "center";
    unitContext.fillText("Load a Body sheet to begin", width / 2, height / 2);
    return;
  }
  if (state.shadow && elements.showShadow.checked) drawContained(unitContext, state.shadow, width / 2, height / 2, 330, 330, state.frame);
  if (state.body && elements.showBody.checked) drawContained(unitContext, state.body, width / 2, height / 2, 330, 330, state.frame);
  if (elements.onion.checked) {
    unitContext.strokeStyle = "rgba(255,224,145,.65)"; unitContext.lineWidth = 1;
    unitContext.beginPath();
    unitContext.moveTo(width / 2, height / 2 - 150); unitContext.lineTo(width / 2, height / 2 + 150);
    unitContext.moveTo(width / 2 - 90, height / 2 + 105); unitContext.lineTo(width / 2 + 90, height / 2 + 105);
    unitContext.stroke();
    unitContext.fillStyle = "#f2c56b"; unitContext.beginPath();
    unitContext.arc(width / 2, height / 2 + 105, 3, 0, Math.PI * 2); unitContext.fill();
  }
}

function drawSheet() {
  const { width, height } = elements.sheetCanvas;
  sheetContext.clearRect(0, 0, width, height);
  sheetContext.fillStyle = "#20271f"; sheetContext.fillRect(0, 0, width, height);
  if (!state.body) return;
  const cellW = state.body.naturalWidth / COLUMNS;
  const cellH = state.body.naturalHeight / ROWS;
  const scale = Math.min((width - 20) / state.body.naturalWidth, (height - 20) / state.body.naturalHeight);
  const drawW = state.body.naturalWidth * scale, drawH = state.body.naturalHeight * scale;
  const ox = (width - drawW) / 2, oy = (height - drawH) / 2;
  sheetContext.drawImage(state.body, ox, oy, drawW, drawH);
  for (let i = 0; i < FRAME_COUNT; i++) {
    const x = ox + (i % COLUMNS) * cellW * scale, y = oy + Math.floor(i / COLUMNS) * cellH * scale;
    sheetContext.strokeStyle = i === state.frame ? "#f2c56b" : "rgba(255,255,255,.55)";
    sheetContext.lineWidth = i === state.frame ? 3 : 1;
    sheetContext.strokeRect(x, y, cellW * scale, cellH * scale);
  }
  elements.sheetInfo.textContent = `${state.body.naturalWidth} × ${state.body.naturalHeight}px · frame ${state.frame + 1} of 24 · cell ${cellW} × ${cellH}px`;
}

function drawTerrain() {
  const { width, height } = elements.terrainCanvas;
  terrainContext.clearRect(0, 0, width, height);
  terrainContext.fillStyle = "#20271f"; terrainContext.fillRect(0, 0, width, height);
  if (!state.terrain) { elements.terrainEmpty.hidden = false; return; }
  elements.terrainEmpty.hidden = true;
  drawContained(terrainContext, state.terrain, width / 2, height / 2, width - 48, height - 32);
}

function renderAll() {
  drawUnit(); drawSheet(); drawTerrain();
  elements.frame.value = String(state.frame);
  elements.frameValue.textContent = `${state.frame + 1} / ${FRAME_COUNT}`;
  elements.frameCount.textContent = state.body ? `${state.body.naturalWidth} × ${state.body.naturalHeight}px` : "24 frames";
}

function setFrame(next) {
  state.frame = (next + FRAME_COUNT) % FRAME_COUNT;
  renderAll();
}

function animate(now) {
  if (state.playing) {
    const interval = 1000 / Number(elements.fps.value);
    if (now - state.lastFrameAt >= interval) {
      state.lastFrameAt = now;
      state.frame = (state.frame + 1) % FRAME_COUNT;
      renderAll();
    }
  }
  requestAnimationFrame(animate);
}

function isSpriteSheet(image) {
  return image.naturalWidth % COLUMNS === 0 && image.naturalHeight % ROWS === 0;
}

elements.bodyFile.addEventListener("change", event => loadImage(event.target.files[0], (image, name) => {
  if (!isSpriteSheet(image)) {
    elements.bodyName.textContent = "Ongeldige afmetingen: deelbaar door 6 × 4 vereist";
    alert("Deze afbeelding kan niet gelijkmatig worden verdeeld in 6 kolommen en 4 rijen.");
    return;
  }
  state.body = image; elements.bodyName.textContent = name;
}));
elements.shadowFile.addEventListener("change", event => loadImage(event.target.files[0], (image, name) => {
  if (!isSpriteSheet(image)) {
    elements.shadowName.textContent = "Ongeldige afmetingen: deelbaar door 6 × 4 vereist";
    alert("Deze Shadow-afbeelding kan niet gelijkmatig worden verdeeld in 6 kolommen en 4 rijen.");
    return;
  }
  if (state.body && (image.naturalWidth !== state.body.naturalWidth || image.naturalHeight !== state.body.naturalHeight)) {
    elements.shadowName.textContent = "Afmetingen komen niet overeen met Body";
    alert("De Shadow-sheet moet dezelfde totale afmetingen hebben als de Body-sheet.");
    return;
  }
  state.shadow = image; elements.shadowName.textContent = name;
}));
elements.terrainFile.addEventListener("change", event => loadImage(event.target.files[0], (image, name) => {
  state.terrain = image; elements.terrainName.textContent = name;
}));
elements.frame.addEventListener("input", event => setFrame(Number(event.target.value)));
elements.play.addEventListener("click", () => {
  state.playing = !state.playing;
  elements.play.textContent = state.playing ? "Ⅱ Pauzeren" : "▶ Afspelen";
  elements.play.classList.toggle("active", state.playing);
});
for (const control of [elements.showBody, elements.showShadow, elements.onion]) control.addEventListener("change", renderAll);

renderAll();
requestAnimationFrame(animate);