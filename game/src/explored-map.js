// explored-map.js — the map that fills as you go: every corridor your
// lantern light touches is inked onto the explored map and the minimap.

export function createExploredMap(cols, rows) {
  return {
    cols,
    rows,
    seen: new Uint8Array(cols * rows),
    seenCount: 0,
  };
}

// Ink every cell within the lantern's radius of the player onto the map.
export function revealMapAroundPlayer(map, playerCellX, playerCellY, radiusCells) {
  const r = Math.ceil(radiusCells);
  for (let y = playerCellY - r; y <= playerCellY + r; y++) {
    for (let x = playerCellX - r; x <= playerCellX + r; x++) {
      if (x < 0 || y < 0 || x >= map.cols || y >= map.rows) continue;
      const dx = x - playerCellX, dy = y - playerCellY;
      if (dx * dx + dy * dy > radiusCells * radiusCells + 0.6) continue;
      const index = y * map.cols + x;
      if (!map.seen[index]) {
        map.seen[index] = 1;
        map.seenCount++;
      }
    }
  }
}

export function exploredMapPercent(map) {
  return Math.round((map.seenCount / (map.cols * map.rows)) * 100);
}

export function isCellExplored(map, x, y) {
  if (x < 0 || y < 0 || x >= map.cols || y >= map.rows) return false;
  return map.seen[y * map.cols + x] === 1;
}

// Draw the minimap: dark parchment that fills with corridors as you explore,
// your glowing dot, star keys you have spotted, and the golden exit star.
export function drawExploredMinimap(ctx, maze, map, player, pulseTime) {
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#0d0a20';
  ctx.fillRect(0, 0, width, height);

  const cellW = width / maze.cols;
  const cellH = height / maze.rows;
  const cell = Math.min(cellW, cellH);
  const offsetX = (width - cell * maze.cols) / 2;
  const offsetY = (height - cell * maze.rows) / 2;

  // Explored corridors fill in; unexplored maze stays dark.
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const px = offsetX + x * cell;
      const py = offsetY + y * cell;
      if (isCellExplored(map, x, y)) {
        ctx.fillStyle = '#3d2f73';
        ctx.fillRect(px, py, cell, cell);
        ctx.fillStyle = '#57479b';
        ctx.fillRect(px + cell * 0.18, py + cell * 0.18, cell * 0.64, cell * 0.64);
      } else {
        ctx.fillStyle = '#161130';
        ctx.fillRect(px, py, cell, cell);
      }
    }
  }

  // Walls of explored cells, inked in pale lavender.
  ctx.strokeStyle = '#cfc2ff';
  ctx.lineWidth = Math.max(1.4, cell * 0.14);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const mazeCell of maze.cells) {
    if (!isCellExplored(map, mazeCell.x, mazeCell.y)) continue;
    const px = offsetX + mazeCell.x * cell;
    const py = offsetY + mazeCell.y * cell;
    if (mazeCell.walls.north) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
    if (mazeCell.walls.west) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
    if (mazeCell.walls.east) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
    if (mazeCell.walls.south) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
  }
  ctx.stroke();

  // Oil flasks and star keys appear once their corridor is explored.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const flask of maze.flasks) {
    if (flask.taken || !isCellExplored(map, flask.x, flask.y)) continue;
    ctx.font = `${Math.max(9, cell * 0.8)}px sans-serif`;
    ctx.fillText('🪔', offsetX + (flask.x + 0.5) * cell, offsetY + (flask.y + 0.55) * cell);
  }
  for (const key of maze.keys) {
    if (key.taken || !isCellExplored(map, key.x, key.y)) continue;
    ctx.font = `${Math.max(10, cell * 0.9)}px sans-serif`;
    ctx.fillText('⭐', offsetX + (key.x + 0.5) * cell, offsetY + (key.y + 0.55) * cell);
  }

  // The golden exit is always marked, pulsing, so the way out is worth finding.
  const exitPx = offsetX + (maze.exit.x + 0.5) * cell;
  const exitPy = offsetY + (maze.exit.y + 0.5) * cell;
  const pulse = 1 + Math.sin(pulseTime * 4) * 0.18;
  ctx.save();
  ctx.shadowColor = '#ffd700';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#ffd700';
  ctx.font = `bold ${Math.max(15, cell * 1.5 * pulse)}px sans-serif`;
  ctx.fillText('★', exitPx, exitPy + 1);
  ctx.restore();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `bold ${Math.max(9, cell * 0.62)}px sans-serif`;
  ctx.fillText('EXIT', exitPx, exitPy - cell * 0.95);

  // The player: a warm lantern dot with a soft halo.
  const playerPx = offsetX + player.x * cell;
  const playerPy = offsetY + player.y * cell;
  const halo = ctx.createRadialGradient(playerPx, playerPy, 0, playerPx, playerPy, cell * 1.5);
  halo.addColorStop(0, 'rgba(255, 207, 92, 0.85)');
  halo.addColorStop(1, 'rgba(255, 207, 92, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(playerPx, playerPy, cell * 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath();
  ctx.arc(playerPx, playerPy, Math.max(3, cell * 0.3), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b97e1e';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}
