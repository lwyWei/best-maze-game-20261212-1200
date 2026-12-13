// exit-door-and-keys.js — the way out, marked and worth finding: the golden
// exit door, the star keys that unlock it, and the oil flasks on the way.

export function keysCollected(maze) {
  return maze.keys.filter((key) => key.taken).length;
}

export function exitDoorUnlocked(maze) {
  return keysCollected(maze) >= maze.keys.length;
}

export function objectiveLineFor(maze) {
  const have = keysCollected(maze);
  const need = maze.keys.length;
  if (have < need) {
    const left = need - have;
    return `Find ${left} more ⭐ star key${left === 1 ? '' : 's'} (${have}/${need}), then escape through the golden exit door ★.`;
  }
  return 'Every star key found — the golden exit door ★ is unlocked. Escape!';
}

// What the player just stepped on, if anything: a key, a flask, or the exit.
export function checkCellPickups(maze, cellX, cellY) {
  for (const key of maze.keys) {
    if (!key.taken && key.x === cellX && key.y === cellY) {
      key.taken = true;
      return { kind: 'star-key', keysHave: keysCollected(maze), keysNeed: maze.keys.length };
    }
  }
  for (const flask of maze.flasks) {
    if (!flask.taken && flask.x === cellX && flask.y === cellY) {
      flask.taken = true;
      return { kind: 'oil-flask' };
    }
  }
  if (maze.exit.x === cellX && maze.exit.y === cellY) {
    return { kind: exitDoorUnlocked(maze) ? 'exit-open' : 'exit-locked' };
  }
  return null;
}

// Draw the golden exit door in its cell: an arched door, a star, and light
// spilling out — visible even through the dark as a beacon worth finding.
export function drawGoldenExitDoor(ctx, px, py, cellSize, unlocked, pulseTime) {
  const glow = ctx.createRadialGradient(px, py, 0, px, py, cellSize * 1.6);
  glow.addColorStop(0, unlocked ? 'rgba(255, 215, 64, 0.55)' : 'rgba(255, 190, 60, 0.34)');
  glow.addColorStop(1, 'rgba(255, 190, 60, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(px, py, cellSize * 1.6, 0, Math.PI * 2);
  ctx.fill();

  const doorW = cellSize * 0.62;
  const doorH = cellSize * 0.86;
  const doorX = px - doorW / 2;
  const doorY = py - doorH / 2;
  ctx.save();
  ctx.shadowColor = '#ffd700';
  ctx.shadowBlur = unlocked ? 18 : 9;
  const doorGradient = ctx.createLinearGradient(doorX, doorY, doorX, doorY + doorH);
  doorGradient.addColorStop(0, '#ffe9a8');
  doorGradient.addColorStop(0.55, '#f5b93c');
  doorGradient.addColorStop(1, '#c47f16');
  ctx.fillStyle = doorGradient;
  ctx.beginPath();
  ctx.moveTo(doorX, doorY + doorH);
  ctx.lineTo(doorX, doorY + doorW / 2);
  ctx.arc(px, doorY + doorW / 2, doorW / 2, Math.PI, 0);
  ctx.lineTo(doorX + doorW, doorY + doorH);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#7a4d12';
  ctx.lineWidth = Math.max(1.6, cellSize * 0.05);
  ctx.beginPath();
  ctx.moveTo(px, doorY + doorW * 0.16);
  ctx.lineTo(px, doorY + doorH);
  ctx.stroke();

  // The star above the door, and a padlock until every key is found.
  const pulse = 1 + Math.sin(pulseTime * 4) * 0.12;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff6dd';
  ctx.font = `bold ${cellSize * 0.44 * pulse}px sans-serif`;
  ctx.fillText('★', px, doorY + doorH * 0.34);
  ctx.font = `${cellSize * 0.4}px sans-serif`;
  ctx.fillText(unlocked ? '🔓' : '🔒', px, doorY + doorH * 0.72);
}

// Draw one star key, bobbing and sparkling at its dead end.
export function drawStarKey(ctx, px, py, cellSize, pulseTime) {
  const bob = Math.sin(pulseTime * 3 + px * 0.05) * cellSize * 0.06;
  ctx.save();
  ctx.shadowColor = '#ffd700';
  ctx.shadowBlur = 14;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${cellSize * 0.72}px sans-serif`;
  ctx.fillText('⭐', px, py + bob);
  ctx.restore();
}

// Draw one oil flask waiting in a corridor.
export function drawOilFlask(ctx, px, py, cellSize, pulseTime) {
  const bob = Math.cos(pulseTime * 2.6 + py * 0.05) * cellSize * 0.05;
  ctx.save();
  ctx.shadowColor = '#ff9d3c';
  ctx.shadowBlur = 10;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${cellSize * 0.62}px sans-serif`;
  ctx.fillText('🪔', px, py + bob);
  ctx.restore();
}
