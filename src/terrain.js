export const ISO_TILE = Object.freeze({ width: 64, height: 32 });

const CORNER_BITS = Object.freeze([8, 4, 2, 1]);

export function createDemoCornerMap(size = 28) {
  const cornerMap = [];

  for (let row = 0; row <= size; row += 1) {
    const line = [];
    for (let col = 0; col <= size; col += 1) {
      const pond = ((col - 21) / 3.2) ** 2 + ((row - 21) / 2.8) ** 2 <= 1;
      const roadCenter = 15 - col * 0.42 + Math.sin(col * 0.45) * 1.4;
      const road = Math.abs(row - roadCenter) <= 1.35;
      const villageClearing = (col - 9) ** 2 + (row - 10) ** 2 <= 7;

      line.push(pond ? "water" : road || villageClearing ? "dirt" : "grass");
    }
    cornerMap.push(line);
  }

  return cornerMap;
}

export function maskForCorners(corners, terrainA, terrainB) {
  if (!Array.isArray(corners) || corners.length !== 4) {
    throw new TypeError("A terrain tile requires exactly four corners in NW, NE, SE, SW order.");
  }

  return corners.reduce((mask, terrain, index) => {
    if (terrain !== terrainA && terrain !== terrainB) {
      throw new Error(`Corner terrain "${terrain}" is not part of ${terrainA}__${terrainB}.`);
    }
    return mask + (terrain === terrainB ? CORNER_BITS[index] : 0);
  }, 0);
}

export function resolveTerrainTile(manifest, cornerMap, col, row, sizeName = "size_192") {
  const sizeData = manifest?.[sizeName];
  if (!sizeData?.tiles || !sizeData?.transitions) {
    throw new Error(`Terrain manifest is missing ${sizeName} tile data.`);
  }

  const corners = [
    cornerMap[row]?.[col],
    cornerMap[row]?.[col + 1],
    cornerMap[row + 1]?.[col + 1],
    cornerMap[row + 1]?.[col]
  ];

  if (corners.some((terrain) => typeof terrain !== "string")) {
    throw new RangeError(`Corner map does not cover tile ${col},${row}.`);
  }

  const unique = [...new Set(corners)];
  if (unique.length === 1) {
    const terrain = unique[0];
    const variants = sizeData.tiles[terrain];
    if (!variants?.length) throw new Error(`No base tiles are defined for terrain "${terrain}".`);
    const variantIndex = Math.abs((col * 17 + row * 31) % variants.length);
    return { kind: "base", terrain, file: variants[variantIndex] };
  }

  if (unique.length !== 2) {
    throw new Error(`Tile ${col},${row} mixes more than two terrains: ${unique.join(", ")}.`);
  }

  const transition = Object.entries(sizeData.transitions).find(([key]) => {
    const [terrainA, terrainB] = key.split("__");
    return unique.every((terrain) => terrain === terrainA || terrain === terrainB);
  });

  if (!transition) {
    throw new Error(`No manifest transition exists for ${unique.join(" / ")}.`);
  }

  const [key, variants] = transition;
  const [terrainA, terrainB] = key.split("__");
  const mask = maskForCorners(corners, terrainA, terrainB);
  const file = variants[mask];

  if (!file) throw new Error(`Transition ${key} is missing mask ${String(mask).padStart(2, "0")}.`);
  return {
    kind: "transition",
    terrainA,
    terrainB,
    mask,
    terrain: corners.filter((value) => value === terrainA).length >= 2 ? terrainA : terrainB,
    file
  };
}

export function buildTerrainCells(manifest, cornerMap, size = 28, sizeName = "size_192") {
  return Array.from({ length: size }, (_, row) =>
    Array.from({ length: size }, (_, col) => ({
      col,
      row,
      ...resolveTerrainTile(manifest, cornerMap, col, row, sizeName)
    }))
  ).flat();
}

export function worldToScreen(col, row, camera, viewport, zoom) {
  const dx = col - camera.x;
  const dy = row - camera.y;
  return {
    x: viewport.width / 2 + (dx - dy) * (ISO_TILE.width / 2) * zoom,
    y: viewport.height / 2 + (dx + dy) * (ISO_TILE.height / 2) * zoom
  };
}

export function screenToWorld(screenX, screenY, camera, viewport, zoom) {
  const isoX = (screenX - viewport.width / 2) / ((ISO_TILE.width / 2) * zoom);
  const isoY = (screenY - viewport.height / 2) / ((ISO_TILE.height / 2) * zoom);
  return {
    x: camera.x + (isoX + isoY) / 2,
    y: camera.y + (isoY - isoX) / 2
  };
}

export function worldToMiniMap(col, row, size, viewport) {
  return {
    x: viewport.left + ((col - row + size) / (2 * size)) * viewport.width,
    y: viewport.top + ((col + row) / (2 * size)) * viewport.height
  };
}

export function miniMapToWorld(x, y, size, viewport) {
  const u = (x - viewport.left) / viewport.width;
  const v = (y - viewport.top) / viewport.height;
  const difference = (2 * u - 1) * size;
  const sum = 2 * v * size;
  return {
    x: (sum + difference) / 2,
    y: (sum - difference) / 2
  };
}
