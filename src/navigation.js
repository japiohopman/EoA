const CARDINALS = Object.freeze([
  { x: 0, y: -1, cost: 1000 },
  { x: -1, y: 0, cost: 1000 },
  { x: 1, y: 0, cost: 1000 },
  { x: 0, y: 1, cost: 1000 },
  { x: -1, y: -1, cost: 1414 },
  { x: 1, y: -1, cost: 1414 },
  { x: -1, y: 1, cost: 1414 },
  { x: 1, y: 1, cost: 1414 }
]);

const DEFAULT_IMPASSABLE_TERRAINS = Object.freeze(["water"]);

function cellIndex(x, y, width) {
  return y * width + x;
}

function isIntegerCell(cell) {
  return Number.isSafeInteger(cell?.x) && Number.isSafeInteger(cell?.y);
}

function compareHeapNodes(left, right) {
  return left.f - right.f
    || left.h - right.h
    || left.y - right.y
    || left.x - right.x
    || left.sequence - right.sequence;
}

function heapPush(heap, node) {
  heap.push(node);
  let index = heap.length - 1;
  while (index > 0) {
    const parent = Math.floor((index - 1) / 2);
    if (compareHeapNodes(heap[parent], heap[index]) <= 0) break;
    [heap[parent], heap[index]] = [heap[index], heap[parent]];
    index = parent;
  }
}

function heapPop(heap) {
  if (heap.length === 0) return null;
  const first = heap[0];
  const last = heap.pop();
  if (heap.length > 0) {
    heap[0] = last;
    let index = 0;
    while (true) {
      const left = index * 2 + 1;
      const right = left + 1;
      let smallest = index;
      if (left < heap.length && compareHeapNodes(heap[left], heap[smallest]) < 0) smallest = left;
      if (right < heap.length && compareHeapNodes(heap[right], heap[smallest]) < 0) smallest = right;
      if (smallest === index) break;
      [heap[index], heap[smallest]] = [heap[smallest], heap[index]];
      index = smallest;
    }
  }
  return first;
}

function octileDistance(left, right) {
  const dx = Math.abs(left.x - right.x);
  const dy = Math.abs(left.y - right.y);
  const diagonal = Math.min(dx, dy);
  return diagonal * 1414 + (Math.max(dx, dy) - diagonal) * 1000;
}

function normalizeBlockedCells(cells, width, height) {
  const blocked = new Uint8Array(width * height);
  for (const cell of cells) {
    const x = Array.isArray(cell) ? cell[0] : cell?.x;
    const y = Array.isArray(cell) ? cell[1] : cell?.y;
    if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) {
      throw new TypeError("Blocked cells must use integer x/y coordinates.");
    }
    if (x >= 0 && y >= 0 && x < width && y < height) {
      blocked[cellIndex(x, y, width)] = 1;
    }
  }
  return blocked;
}

export function createNavigationGrid({ width, height, blockedCells = [] } = {}) {
  if (!Number.isSafeInteger(width) || width <= 0
    || !Number.isSafeInteger(height) || height <= 0) {
    throw new RangeError("Navigation grid width and height must be positive integers.");
  }
  return Object.freeze({
    width,
    height,
    blocked: normalizeBlockedCells(blockedCells, width, height)
  });
}

export function createNavigationGridFromCornerMap(cornerMap, {
  blockedCells = [],
  impassableTerrains = DEFAULT_IMPASSABLE_TERRAINS
} = {}) {
  if (!Array.isArray(cornerMap) || cornerMap.length < 2
    || !Array.isArray(cornerMap[0]) || cornerMap[0].length < 2) {
    throw new TypeError("A navigation corner map must contain at least one tile.");
  }
  const height = cornerMap.length - 1;
  const width = cornerMap[0].length - 1;
  if (cornerMap.some((row) => !Array.isArray(row) || row.length !== width + 1)) {
    throw new TypeError("Navigation corner map rows must have equal lengths.");
  }
  if (!Array.isArray(impassableTerrains) || impassableTerrains.some((name) => typeof name !== "string")) {
    throw new TypeError("Impassable terrain names must be an array of strings.");
  }

  const blocked = [...blockedCells];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const corners = [
        cornerMap[y][x],
        cornerMap[y][x + 1],
        cornerMap[y + 1][x + 1],
        cornerMap[y + 1][x]
      ];
      if (corners.some((terrain) => typeof terrain !== "string")) {
        throw new TypeError(`Terrain corner data is missing at tile ${x},${y}.`);
      }
      const impassableCount = corners.filter((terrain) => impassableTerrains.includes(terrain)).length;
      // A tile is blocked when at least half of its corners belong to an
      // impassable terrain. This is a conservative prototype rule for mixed edges.
      if (impassableCount >= 2) blocked.push({ x, y });
    }
  }

  return createNavigationGrid({ width, height, blockedCells: blocked });
}

function isInside(grid, x, y) {
  return x >= 0 && y >= 0 && x < grid.width && y < grid.height;
}

function clampToCell(value, size) {
  return Math.min(size - 1, Math.max(0, Math.round(value)));
}

function canOccupy(grid, x, y, blocked, clearanceOffsets, startIndex) {
  for (const offset of clearanceOffsets) {
    const cellX = Math.round(x + offset.x);
    const cellY = Math.round(y + offset.y);
    if (!isInside(grid, cellX, cellY)) return false;
    const index = cellIndex(cellX, cellY, grid.width);
    if (index !== startIndex && (grid.blocked[index] || blocked[index])) return false;
  }
  return true;
}

export function findGridPath(grid, start, goal, {
  blockedCells = [],
  clearanceOffsets = [{ x: 0, y: 0 }]
} = {}) {
  if (!grid || !Number.isSafeInteger(grid.width) || !Number.isSafeInteger(grid.height)
    || !(grid.blocked instanceof Uint8Array)
    || grid.blocked.length !== grid.width * grid.height) {
    throw new TypeError("A valid navigation grid is required.");
  }
  if (!isIntegerCell(start) || !isIntegerCell(goal)) {
    throw new TypeError("Path start and goal must use integer x/y coordinates.");
  }
  if (!Array.isArray(clearanceOffsets) || clearanceOffsets.length === 0
    || clearanceOffsets.some((offset) => !Number.isFinite(offset?.x) || !Number.isFinite(offset?.y))) {
    throw new TypeError("Clearance offsets must be a non-empty array of finite x/y values.");
  }
  if (!isInside(grid, start.x, start.y) || !isInside(grid, goal.x, goal.y)) {
    return { found: false, reason: "out-of-bounds", path: [], cost: null };
  }

  const blocked = normalizeBlockedCells(blockedCells, grid.width, grid.height);
  const startIndex = cellIndex(start.x, start.y, grid.width);
  const goalIndex = cellIndex(goal.x, goal.y, grid.width);
  if (!canOccupy(grid, goal.x, goal.y, blocked, clearanceOffsets, startIndex)) {
    return { found: false, reason: "blocked-goal", path: [], cost: null };
  }
  if (startIndex === goalIndex) {
    return { found: true, reason: null, path: [{ x: start.x, y: start.y }], cost: 0 };
  }

  const size = grid.width * grid.height;
  const scores = new Float64Array(size);
  scores.fill(Number.POSITIVE_INFINITY);
  const parents = new Int32Array(size);
  parents.fill(-1);
  const closed = new Uint8Array(size);
  const heap = [];
  let sequence = 0;

  scores[startIndex] = 0;
  const startHeuristic = octileDistance(start, goal);
  heapPush(heap, {
    index: startIndex, x: start.x, y: start.y,
    g: 0, h: startHeuristic, f: startHeuristic, sequence: sequence++
  });

  while (heap.length > 0) {
    const current = heapPop(heap);
    if (closed[current.index]) continue;
    if (current.index === goalIndex) {
      const path = [];
      let index = goalIndex;
      while (index !== -1) {
        path.push({ x: index % grid.width, y: Math.floor(index / grid.width) });
        index = parents[index];
      }
      path.reverse();
      return { found: true, reason: null, path, cost: current.g };
    }

    closed[current.index] = 1;
    for (const direction of CARDINALS) {
      const x = current.x + direction.x;
      const y = current.y + direction.y;
      if (!isInside(grid, x, y)) continue;
      const index = cellIndex(x, y, grid.width);
      if (closed[index] || !canOccupy(grid, x, y, blocked, clearanceOffsets, startIndex)) continue;

      const diagonal = direction.x !== 0 && direction.y !== 0;
      if (diagonal
        && (!canOccupy(grid, current.x + direction.x, current.y, blocked, clearanceOffsets, startIndex)
          || !canOccupy(grid, current.x, current.y + direction.y, blocked, clearanceOffsets, startIndex))) {
        continue;
      }

      const nextScore = current.g + direction.cost;
      if (nextScore >= scores[index]) continue;
      scores[index] = nextScore;
      parents[index] = current.index;
      const h = octileDistance({ x, y }, goal);
      heapPush(heap, { index, x, y, g: nextScore, h, f: nextScore + h, sequence: sequence++ });
    }
  }

  return { found: false, reason: "unreachable", path: [], cost: null };
}

export function planWorldPath(grid, start, goal, options = {}) {
  if (!Number.isFinite(start?.x) || !Number.isFinite(start?.y)
    || !Number.isFinite(goal?.x) || !Number.isFinite(goal?.y)) {
    throw new TypeError("World path start and goal must use finite x/y coordinates.");
  }
  const startCell = {
    x: clampToCell(start.x, grid.width),
    y: clampToCell(start.y, grid.height)
  };
  const goalCell = {
    x: clampToCell(goal.x, grid.width),
    y: clampToCell(goal.y, grid.height)
  };
  const result = findGridPath(grid, startCell, goalCell, options);
  if (!result.found) return { ...result, waypoints: [], distance: null };

  const clearanceOffsets = options.clearanceOffsets ?? [{ x: 0, y: 0 }];
  const dynamicBlocked = normalizeBlockedCells(options.blockedCells ?? [], grid.width, grid.height);
  const startIndex = cellIndex(startCell.x, startCell.y, grid.width);
  for (const offset of clearanceOffsets) {
    const x = clampToCell(goal.x + offset.x, grid.width);
    const y = clampToCell(goal.y + offset.y, grid.height);
    if (!isInside(grid, x, y)) {
      return { found: false, reason: "blocked-goal", path: [], cost: null, waypoints: [], distance: null };
    }
    const index = cellIndex(x, y, grid.width);
    if (index !== startIndex && (grid.blocked[index] || dynamicBlocked[index])) {
      return { found: false, reason: "blocked-goal", path: [], cost: null, waypoints: [], distance: null };
    }
  }

  const route = [{ x: start.x, y: start.y }];
  for (const cell of result.path.slice(1)) route.push({ x: cell.x, y: cell.y });
  const last = route.at(-1);
  if (Math.hypot(last.x - goal.x, last.y - goal.y) > 1e-8) {
    route.push({ x: goal.x, y: goal.y });
  }

  let distance = 0;
  for (let index = 1; index < route.length; index += 1) {
    distance += Math.hypot(
      route[index].x - route[index - 1].x,
      route[index].y - route[index - 1].y
    );
  }
  return {
    ...result,
    route,
    waypoints: route.slice(1),
    distance
  };
}
