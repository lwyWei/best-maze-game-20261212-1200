// maze-generator.js — procedurally generates each level's maze:
// a carved labyrinth of corridors, a golden exit door far from the start,
// star keys hidden at dead ends, and oil flasks along the way.

// Small seeded random generator so a level seed always builds the same maze.
export function makeSeededRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// Difficulty and level number decide how big and dark the maze gets.
export function mazeLevelSettings(level, difficulty) {
  const base = { easy: 13, normal: 15, hard: 17 }[difficulty] || 15;
  const cols = Math.min(base + (level - 1) * 2, 31);
  const rows = Math.min(Math.round(cols * 0.72) | 1, 23);
  const keyCount = Math.min(1 + Math.floor((level - 1) / 2) + (difficulty === 'hard' ? 1 : 0), 4);
  const flaskCount = 2 + Math.floor(level / 2);
  const oilSeconds = { easy: 150, normal: 110, hard: 80 }[difficulty] || 110;
  const braidChance = 0.10 + Math.min(level, 6) * 0.012; // extra loops: more route choices
  return { cols, rows, keyCount, flaskCount, oilSeconds, braidChance };
}

// Carve a perfect maze with an iterative depth-first walk, then knock out a
// few extra walls ("braiding") so wrong turns loop back instead of trapping.
function carveMazeWalls(cols, rows, random, braidChance) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { north: true, east: true, south: true, west: true }, visited: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows) ? null : cells[y * cols + x];
  const dirs = [
    { dx: 0, dy: -1, wall: 'north', opposite: 'south' },
    { dx: 1, dy: 0, wall: 'east', opposite: 'west' },
    { dx: 0, dy: 1, wall: 'south', opposite: 'north' },
    { dx: -1, dy: 0, wall: 'west', opposite: 'east' },
  ];
  const stack = [at(0, 0)];
  stack[0].visited = true;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = dirs.filter((d) => {
      const next = at(current.x + d.dx, current.y + d.dy);
      return next && !next.visited;
    });
    if (options.length === 0) { stack.pop(); continue; }
    const dir = options[Math.floor(random() * options.length)];
    const next = at(current.x + dir.dx, current.y + dir.dy);
    current.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    next.visited = true;
    stack.push(next);
  }
  for (const cell of cells) {
    for (const dir of dirs) {
      const next = at(cell.x + dir.dx, cell.y + dir.dy);
      if (next && cell.walls[dir.wall] && random() < braidChance) {
        cell.walls[dir.wall] = false;
        next.walls[dir.opposite] = false;
      }
    }
  }
  return cells;
}

// Breadth-first distances through open corridors, from one cell.
export function mazeDistancesFrom(cells, cols, rows, startX, startY) {
  const dist = new Array(cols * rows).fill(-1);
  const queue = [{ x: startX, y: startY }];
  dist[startY * cols + startX] = 0;
  const steps = [
    { dx: 0, dy: -1, wall: 'north' }, { dx: 1, dy: 0, wall: 'east' },
    { dx: 0, dy: 1, wall: 'south' }, { dx: -1, dy: 0, wall: 'west' },
  ];
  for (let head = 0; head < queue.length; head++) {
    const { x, y } = queue[head];
    const cell = cells[y * cols + x];
    for (const step of steps) {
      if (cell.walls[step.wall]) continue;
      const nx = x + step.dx, ny = y + step.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (dist[ny * cols + nx] !== -1) continue;
      dist[ny * cols + nx] = dist[y * cols + x] + 1;
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

// Shortest corridor path between two cells (used by click-to-walk and par).
export function findMazePath(cells, cols, rows, fromX, fromY, toX, toY) {
  const prev = new Map();
  const seen = new Set([fromY * cols + fromX]);
  const queue = [{ x: fromX, y: fromY }];
  const steps = [
    { dx: 0, dy: -1, wall: 'north' }, { dx: 1, dy: 0, wall: 'east' },
    { dx: 0, dy: 1, wall: 'south' }, { dx: -1, dy: 0, wall: 'west' },
  ];
  for (let head = 0; head < queue.length; head++) {
    const { x, y } = queue[head];
    if (x === toX && y === toY) break;
    const cell = cells[y * cols + x];
    for (const step of steps) {
      if (cell.walls[step.wall]) continue;
      const nx = x + step.dx, ny = y + step.dy;
      const key = ny * cols + nx;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || seen.has(key)) continue;
      seen.add(key);
      prev.set(key, y * cols + x);
      queue.push({ x: nx, y: ny });
    }
  }
  if (!seen.has(toY * cols + toX)) return [];
  const path = [];
  let key = toY * cols + toX;
  while (key !== undefined) {
    path.push({ x: key % cols, y: Math.floor(key / cols) });
    key = prev.get(key);
  }
  return path.reverse();
}

function openWallCount(cell) {
  return ['north', 'east', 'south', 'west'].filter((w) => !cell.walls[w]).length;
}

// Build one whole level: maze, start, exit door, star keys, oil flasks, par.
export function generateMazeLevel(level, difficulty, seed) {
  const settings = mazeLevelSettings(level, difficulty);
  const { cols, rows } = settings;
  const random = makeSeededRandom(seed);
  const cells = carveMazeWalls(cols, rows, random, settings.braidChance);

  const start = { x: 0, y: rows - 1 };
  const distFromStart = mazeDistancesFrom(cells, cols, rows, start.x, start.y);

  // The exit door sits in the reachable cell farthest from the start.
  let exit = { x: cols - 1, y: 0 };
  let bestDist = -1;
  for (const cell of cells) {
    const d = distFromStart[cell.y * cols + cell.x];
    if (d > bestDist) { bestDist = d; exit = { x: cell.x, y: cell.y }; }
  }

  // Star keys hide at far dead ends, spread away from each other.
  const taken = new Set([start.y * cols + start.x, exit.y * cols + exit.x]);
  const deadEnds = cells
    .filter((c) => openWallCount(c) === 1 && !taken.has(c.y * cols + c.x))
    .sort((a, b) => distFromStart[b.y * cols + b.x] - distFromStart[a.y * cols + a.x]);
  const keys = [];
  for (const cell of deadEnds) {
    if (keys.length >= settings.keyCount) break;
    if (keys.some((k) => Math.abs(k.x - cell.x) + Math.abs(k.y - cell.y) < 5)) continue;
    keys.push({ x: cell.x, y: cell.y, taken: false });
    taken.add(cell.y * cols + cell.x);
  }
  while (keys.length < settings.keyCount) { // fallback: any far cell
    const cell = cells[Math.floor(random() * cells.length)];
    if (taken.has(cell.y * cols + cell.x)) continue;
    keys.push({ x: cell.x, y: cell.y, taken: false });
    taken.add(cell.y * cols + cell.x);
  }

  // Oil flasks wait at mid-distance dead ends and quiet corners.
  const flasks = [];
  const flaskSpots = cells
    .filter((c) => !taken.has(c.y * cols + c.x) && distFromStart[c.y * cols + c.x] > 6)
    .sort(() => random() - 0.5);
  for (const cell of flaskSpots) {
    if (flasks.length >= settings.flaskCount) break;
    if (flasks.some((f) => Math.abs(f.x - cell.x) + Math.abs(f.y - cell.y) < 4)) continue;
    flasks.push({ x: cell.x, y: cell.y, taken: false });
    taken.add(cell.y * cols + cell.x);
  }

  // Par time: the honest route start -> every key -> exit, at a brisk walk.
  let routeCells = 0;
  let cursor = start;
  for (const target of [...keys, exit]) {
    routeCells += Math.max(0, findMazePath(cells, cols, rows, cursor.x, cursor.y, target.x, target.y).length - 1);
    cursor = target;
  }
  const parSeconds = Math.max(25, Math.round(routeCells * 0.62));

  return { level, difficulty, cols, rows, cells, start, exit, keys, flasks, parSeconds, settings };
}
