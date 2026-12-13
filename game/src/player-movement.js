// player-movement.js — smooth lantern-bearer movement: keyboard walking,
// click-to-walk path following, and wall collision that slides along stone.

import { findMazePath } from './maze-generator.js';

export function createPlayer(startCell) {
  return {
    x: startCell.x + 0.5, // position in cell units
    y: startCell.y + 0.5,
    facingX: 1,
    facingY: 0,
    walkPhase: 0, // leg-swing animation phase
    moving: false,
    autoPath: [], // remaining cells of a click-to-walk route
    bumpCooldown: 0,
  };
}

export function playerCell(player) {
  return { x: Math.floor(player.x), y: Math.floor(player.y) };
}

// Can the player's circle stand at (x, y)? Walls of the current and
// neighbouring cells block it; the gap in a wall is the corridor mouth.
function canStandAt(maze, x, y, radius) {
  const cellX = Math.floor(x);
  const cellY = Math.floor(y);
  for (let cy = cellY - 1; cy <= cellY + 1; cy++) {
    for (let cx = cellX - 1; cx <= cellX + 1; cx++) {
      if (cx < 0 || cy < 0 || cx >= maze.cols || cy >= maze.rows) {
        // Outside the maze is solid stone.
        const nearX = Math.max(cx, Math.min(x, cx + 1));
        const nearY = Math.max(cy, Math.min(y, cy + 1));
        if ((x - nearX) ** 2 + (y - nearY) ** 2 < radius * radius) return false;
        continue;
      }
      const cell = maze.cells[cy * maze.cols + cx];
      const segments = [];
      if (cell.walls.north) segments.push([cx, cy, cx + 1, cy]);
      if (cell.walls.south) segments.push([cx, cy + 1, cx + 1, cy + 1]);
      if (cell.walls.west) segments.push([cx, cy, cx, cy + 1]);
      if (cell.walls.east) segments.push([cx + 1, cy, cx + 1, cy + 1]);
      for (const [x1, y1, x2, y2] of segments) {
        const dx = x2 - x1, dy = y2 - y1;
        const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)));
        const nearX = x1 + t * dx, nearY = y1 + t * dy;
        if ((x - nearX) ** 2 + (y - nearY) ** 2 < radius * radius) return false;
      }
    }
  }
  return true;
}

// Move one frame. input is {x, y} from the keyboard; when it is zero the
// player follows any click-to-walk path. Returns events for sound and feel.
export function movePlayer(player, maze, input, deltaSeconds) {
  const speed = 4.6; // cells per second
  const radius = 0.30;
  let wantX = input.x;
  let wantY = input.y;

  if (wantX !== 0 || wantY !== 0) {
    player.autoPath = []; // keyboard takes over from auto-walk
  } else if (player.autoPath.length > 0) {
    const target = player.autoPath[0];
    const targetX = target.x + 0.5;
    const targetY = target.y + 0.5;
    const dx = targetX - player.x;
    const dy = targetY - player.y;
    if (Math.hypot(dx, dy) < 0.08) {
      player.autoPath.shift();
    } else {
      wantX = dx;
      wantY = dy;
    }
  }

  const length = Math.hypot(wantX, wantY);
  player.moving = length > 0.01;
  if (!player.moving) return { bumped: false, stepped: false };

  const stepX = (wantX / length) * speed * deltaSeconds;
  const stepY = (wantY / length) * speed * deltaSeconds;
  player.facingX = wantX / length;
  player.facingY = wantY / length;

  const beforeX = player.x;
  const beforeY = player.y;
  // Try the full step, then each axis alone, so the player slides along walls.
  if (canStandAt(maze, player.x + stepX, player.y + stepY, radius)) {
    player.x += stepX;
    player.y += stepY;
  } else if (canStandAt(maze, player.x + stepX, player.y, radius)) {
    player.x += stepX;
  } else if (canStandAt(maze, player.x, player.y + stepY, radius)) {
    player.y += stepY;
  }

  const moved = Math.hypot(player.x - beforeX, player.y - beforeY);
  player.walkPhase += moved * 9;
  player.bumpCooldown = Math.max(0, player.bumpCooldown - deltaSeconds);
  const bumped = moved < Math.hypot(stepX, stepY) * 0.25 && player.bumpCooldown <= 0;
  if (bumped) player.bumpCooldown = 0.35;
  return { bumped, stepped: moved > 0 };
}

// Click a corridor and the lantern-bearer walks the shortest route there.
export function planClickToWalk(player, maze, targetCellX, targetCellY) {
  const from = playerCell(player);
  const path = findMazePath(maze.cells, maze.cols, maze.rows, from.x, from.y, targetCellX, targetCellY);
  player.autoPath = path.slice(1);
  return player.autoPath.length;
}
