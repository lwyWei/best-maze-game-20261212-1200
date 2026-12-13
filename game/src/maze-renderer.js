// maze-renderer.js — draws the maze you can see: stone corridors lit by
// your lantern, explored halls remembered dimly, the dark beyond, the
// golden exit door's beacon, and the little lantern-bearer you play.

import { isCellExplored } from './explored-map.js';
import { lanternBrightness } from './lantern-and-oil.js';
import { drawGoldenExitDoor, drawStarKey, drawOilFlask, exitDoorUnlocked } from './exit-door-and-keys.js';

// Fit the whole maze into the canvas; returns the cell size and offsets.
export function mazeViewLayout(canvas, maze) {
  const cellSize = Math.min(canvas.width / maze.cols, canvas.height / maze.rows);
  return {
    cellSize,
    offsetX: (canvas.width - cellSize * maze.cols) / 2,
    offsetY: (canvas.height - cellSize * maze.rows) / 2,
  };
}

function shadeColor(hex, brightness) {
  const value = parseInt(hex.slice(1), 16);
  const r = Math.round(((value >> 16) & 255) * brightness);
  const g = Math.round(((value >> 8) & 255) * brightness);
  const b = Math.round((value & 255) * brightness);
  return `rgb(${r},${g},${b})`;
}

// Corridor floor: warm flagstones near the lantern, cool memory farther off.
function drawCorridorFloor(ctx, px, py, cellSize, brightness, checker) {
  const base = checker ? '#6b5a8f' : '#615184';
  ctx.fillStyle = shadeColor(base, 0.16 + brightness * 0.95);
  ctx.fillRect(px, py, cellSize + 1, cellSize + 1);
  if (brightness > 0.25) {
    ctx.fillStyle = `rgba(255, 214, 140, ${0.10 * brightness})`;
    ctx.fillRect(px + cellSize * 0.08, py + cellSize * 0.08, cellSize * 0.84, cellSize * 0.84);
  }
}

// Stone walls with a lit top edge, so corridors read instantly.
function drawMazeWalls(ctx, maze, map, layout, player, radiusCells) {
  const { cellSize, offsetX, offsetY } = layout;
  ctx.lineCap = 'round';
  for (const cell of maze.cells) {
    const distance = Math.hypot(cell.x + 0.5 - player.x, cell.y + 0.5 - player.y);
    const brightness = lanternBrightness(distance, radiusCells);
    const explored = isCellExplored(map, cell.x, cell.y);
    if (brightness <= 0 && !explored) continue;
    const alpha = Math.max(brightness, explored ? 0.34 : 0);
    const px = offsetX + cell.x * cellSize;
    const py = offsetY + cell.y * cellSize;
    const segments = [];
    if (cell.walls.north) segments.push([px, py, px + cellSize, py]);
    if (cell.walls.south) segments.push([px, py + cellSize, px + cellSize, py + cellSize]);
    if (cell.walls.west) segments.push([px, py, px, py + cellSize]);
    if (cell.walls.east) segments.push([px + cellSize, py, px + cellSize, py + cellSize]);
    for (const [x1, y1, x2, y2] of segments) {
      ctx.strokeStyle = `rgba(38, 30, 74, ${alpha})`;
      ctx.lineWidth = cellSize * 0.30;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(196, 178, 255, ${alpha * 0.95})`;
      ctx.lineWidth = cellSize * 0.13;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  }
}

// The lantern-bearer: a hooded cloak, a face in the glow, swinging lantern.
function drawLanternBearer(ctx, px, py, cellSize, player, pulseTime) {
  const bob = player.moving ? Math.abs(Math.sin(player.walkPhase)) * cellSize * 0.07 : Math.sin(pulseTime * 2) * cellSize * 0.02;
  const bodyY = py - bob;
  ctx.save();
  // Soft shadow under the cloak.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(px, py + cellSize * 0.34, cellSize * 0.3, cellSize * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  const cloak = ctx.createLinearGradient(px, bodyY - cellSize * 0.42, px, bodyY + cellSize * 0.4);
  cloak.addColorStop(0, '#3f7fbf');
  cloak.addColorStop(1, '#274b85');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(px, bodyY - cellSize * 0.44);
  ctx.quadraticCurveTo(px + cellSize * 0.34, bodyY - cellSize * 0.1, px + cellSize * 0.30, bodyY + cellSize * 0.38);
  ctx.quadraticCurveTo(px, bodyY + cellSize * 0.48, px - cellSize * 0.30, bodyY + cellSize * 0.38);
  ctx.quadraticCurveTo(px - cellSize * 0.34, bodyY - cellSize * 0.1, px, bodyY - cellSize * 0.44);
  ctx.fill();
  ctx.strokeStyle = '#1b3560';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Hood and face.
  ctx.fillStyle = '#2c5a96';
  ctx.beginPath();
  ctx.arc(px, bodyY - cellSize * 0.30, cellSize * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd9b0';
  ctx.beginPath();
  ctx.arc(px + player.facingX * cellSize * 0.05, bodyY - cellSize * 0.28, cellSize * 0.155, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#33304d';
  const eyeOffset = cellSize * 0.06;
  ctx.beginPath();
  ctx.arc(px - eyeOffset + player.facingX * cellSize * 0.05, bodyY - cellSize * 0.30, cellSize * 0.028, 0, Math.PI * 2);
  ctx.arc(px + eyeOffset + player.facingX * cellSize * 0.05, bodyY - cellSize * 0.30, cellSize * 0.028, 0, Math.PI * 2);
  ctx.fill();
  // The lantern, held out toward the facing direction, swinging as you walk.
  const swing = player.moving ? Math.sin(player.walkPhase) * cellSize * 0.08 : Math.sin(pulseTime * 2.4) * cellSize * 0.03;
  const lanternX = px + player.facingX * cellSize * 0.42 + swing * 0.4;
  const lanternY = bodyY + cellSize * 0.12 + Math.abs(swing) * 0.5;
  ctx.strokeStyle = '#8a6a2a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(px + player.facingX * cellSize * 0.2, bodyY + cellSize * 0.02);
  ctx.lineTo(lanternX, lanternY - cellSize * 0.16);
  ctx.stroke();
  ctx.save();
  ctx.shadowColor = '#ffcf5c';
  ctx.shadowBlur = 22;
  ctx.fillStyle = '#ffdf8a';
  const lw = cellSize * 0.24, lh = cellSize * 0.32;
  ctx.beginPath();
  ctx.roundRect(lanternX - lw / 2, lanternY - lh / 2, lw, lh, 4);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#8a6a2a';
  ctx.lineWidth = 2;
  ctx.strokeRect(lanternX - lw / 2, lanternY - lh / 2, lw, lh);
  ctx.fillStyle = '#fff7dd';
  ctx.beginPath();
  ctx.arc(lanternX, lanternY, cellSize * 0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Dotted route of a click-to-walk journey.
function drawAutoWalkPath(ctx, layout, player) {
  if (player.autoPath.length === 0) return;
  const { cellSize, offsetX, offsetY } = layout;
  ctx.save();
  ctx.fillStyle = 'rgba(142, 240, 200, 0.85)';
  for (const step of player.autoPath) {
    ctx.beginPath();
    ctx.arc(offsetX + (step.x + 0.5) * cellSize, offsetY + (step.y + 0.5) * cellSize, cellSize * 0.09, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Draw the whole maze scene for one frame.
export function drawMazeScene(ctx, maze, map, player, lanternRadius, pulseTime) {
  const canvas = ctx.canvas;
  const layout = mazeViewLayout(canvas, maze);
  const { cellSize, offsetX, offsetY } = layout;

  ctx.fillStyle = '#0a0720';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Floors: lit near the lantern, remembered where explored, dark beyond.
  for (const cell of maze.cells) {
    const distance = Math.hypot(cell.x + 0.5 - player.x, cell.y + 0.5 - player.y);
    const brightness = lanternBrightness(distance, lanternRadius);
    const explored = isCellExplored(map, cell.x, cell.y);
    const px = offsetX + cell.x * cellSize;
    const py = offsetY + cell.y * cellSize;
    if (brightness > 0 || explored) {
      drawCorridorFloor(ctx, px, py, cellSize, Math.max(brightness, explored ? 0.30 : 0), (cell.x + cell.y) % 2 === 0);
    } else {
      ctx.fillStyle = '#100c2c';
      ctx.fillRect(px, py, cellSize + 1, cellSize + 1);
    }
  }

  // The start cell keeps a small camp marker.
  const startPx = offsetX + (maze.start.x + 0.5) * cellSize;
  const startPy = offsetY + (maze.start.y + 0.5) * cellSize;
  if (isCellExplored(map, maze.start.x, maze.start.y)) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${cellSize * 0.5}px sans-serif`;
    ctx.fillText('⛺', startPx, startPy);
  }

  drawMazeWalls(ctx, maze, map, layout, player, lanternRadius);
  drawAutoWalkPath(ctx, layout, player);

  // Pickups shine where the lantern reaches (keys glint a little farther).
  for (const flask of maze.flasks) {
    if (flask.taken) continue;
    const distance = Math.hypot(flask.x + 0.5 - player.x, flask.y + 0.5 - player.y);
    if (distance > lanternRadius + 0.4) continue;
    drawOilFlask(ctx, offsetX + (flask.x + 0.5) * cellSize, offsetY + (flask.y + 0.5) * cellSize, cellSize, pulseTime);
  }
  for (const key of maze.keys) {
    if (key.taken) continue;
    const distance = Math.hypot(key.x + 0.5 - player.x, key.y + 0.5 - player.y);
    if (distance > lanternRadius + 1.2) continue;
    drawStarKey(ctx, offsetX + (key.x + 0.5) * cellSize, offsetY + (key.y + 0.5) * cellSize, cellSize, pulseTime);
  }

  // The golden exit door is a beacon: its glow shows through the dark.
  drawGoldenExitDoor(
    ctx,
    offsetX + (maze.exit.x + 0.5) * cellSize,
    offsetY + (maze.exit.y + 0.5) * cellSize,
    cellSize,
    exitDoorUnlocked(maze),
    pulseTime,
  );

  // Warm lantern light over everything nearby.
  const playerPx = offsetX + player.x * cellSize;
  const playerPy = offsetY + player.y * cellSize;
  const light = ctx.createRadialGradient(playerPx, playerPy, 0, playerPx, playerPy, lanternRadius * cellSize);
  light.addColorStop(0, 'rgba(255, 205, 110, 0.30)');
  light.addColorStop(0.55, 'rgba(255, 180, 80, 0.13)');
  light.addColorStop(1, 'rgba(255, 170, 60, 0)');
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.arc(playerPx, playerPy, lanternRadius * cellSize, 0, Math.PI * 2);
  ctx.fill();

  drawLanternBearer(ctx, playerPx, playerPy, cellSize, player, pulseTime);
  return layout;
}
