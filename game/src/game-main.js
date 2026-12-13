// game-main.js — Lantern Labyrinth's game loop and level progression:
// title screen -> timed, counted maze runs -> win screen -> a harder maze.
// Keyboard (WASD/arrows) and mouse (click a corridor) both play.

import { generateMazeLevel, findMazePath } from './maze-generator.js';
import { createExploredMap, revealMapAroundPlayer, exploredMapPercent } from './explored-map.js';
import {
  createRunTimer, startRunTimer, tickRunTimer, stopRunTimer,
  countPlayerMove, scoreFinishedRun,
} from './timer-and-moves.js';
import { createPlayer, playerCell, movePlayer, planClickToWalk } from './player-movement.js';
import { createLantern, drainLanternOil, refillLanternOil, lanternRadiusCells } from './lantern-and-oil.js';
import { checkCellPickups, keysCollected } from './exit-door-and-keys.js';
import { drawMazeScene, mazeViewLayout } from './maze-renderer.js';
import { drawExploredMinimap } from './explored-map.js';
import {
  grabHudElements, updateHud, showMazeMessage, tickMazeMessage,
  showTitleScreen, hideTitleScreen, showWinScreen, hideWinScreen,
} from './hud-and-screens.js';
import {
  playFootstepSound, playWallBumpSound, playStarKeySound, playOilFlaskSound,
  playLockedDoorSound, playUnlockDoorSound, playEscapeFanfareSound,
  playLowOilSound, playStartSound, setSoundMuted, soundIsMuted,
} from './sound-synth.js';

const mazeCanvas = document.getElementById('maze-canvas');
const mazeCtx = mazeCanvas.getContext('2d');
const minimapCtx = document.getElementById('minimap-canvas').getContext('2d');
const hud = grabHudElements();

const game = {
  screen: 'title', // title | playing | won
  level: 1,
  difficulty: 'normal',
  maze: null,
  map: null,
  player: null,
  lantern: null,
  timer: createRunTimer(),
  keysHeld: new Set(),
  lastFrameMs: performance.now(),
  footstepAccumulator: 0,
  lockedMessageCooldownUntil: 0,
  totalScore: 0,
};

function levelSeed(level, difficulty) {
  const difficultySalt = { easy: 101, normal: 202, hard: 303 }[difficulty] || 202;
  return (level * 7919 + difficultySalt * 104729) >>> 0;
}

// Build a fresh maze for a level and reset the run: timer, moves, oil, map.
function startLevel(level, difficulty) {
  game.level = level;
  game.difficulty = difficulty;
  game.maze = generateMazeLevel(level, difficulty, levelSeed(level, difficulty));
  game.map = createExploredMap(game.maze.cols, game.maze.rows);
  game.player = createPlayer(game.maze.start);
  game.lantern = createLantern(game.maze.settings.oilSeconds);
  startRunTimer(game.timer, performance.now());
  countPlayerMove(game.timer, game.maze.start.x, game.maze.start.y);
  revealMapAroundPlayer(game.map, game.maze.start.x, game.maze.start.y, lanternRadiusCells(game.lantern));
  hideTitleScreen(hud);
  hideWinScreen(hud);
  game.screen = 'playing';
  updateHud(hud, game.maze, game.map, game.timer, game.lantern);
}

function bestScoreLine() {
  try {
    const best = Number(localStorage.getItem('lantern-labyrinth-best') || 0);
    return best > 0 ? `🏆 Best total score so far: ${best.toLocaleString('en-US')}` : '';
  } catch {
    return '';
  }
}

function rememberBestScore() {
  try {
    const best = Number(localStorage.getItem('lantern-labyrinth-best') || 0);
    if (game.totalScore > best) localStorage.setItem('lantern-labyrinth-best', String(game.totalScore));
  } catch { /* private mode: no best score, no problem */ }
}

// Reaching the unlocked golden exit finishes the level: stop the timer,
// award stars against par, and offer the next, harder maze.
function finishLevel() {
  const elapsed = stopRunTimer(game.timer, performance.now());
  const explored = exploredMapPercent(game.map);
  const { stars, score } = scoreFinishedRun(elapsed, game.maze.parSeconds, game.timer.moves, explored, game.level);
  game.totalScore += score;
  rememberBestScore();
  game.screen = 'won';
  playEscapeFanfareSound();
  showWinScreen(hud, {
    level: game.level,
    stars,
    score,
    elapsedSeconds: elapsed,
    moves: game.timer.moves,
    exploredPercent: explored,
    parSeconds: game.maze.parSeconds,
  });
}

function handlePickup(pickup) {
  if (!pickup) return;
  if (pickup.kind === 'star-key') {
    playStarKeySound();
    if (pickup.keysHave >= pickup.keysNeed) {
      playUnlockDoorSound();
      showMazeMessage(hud, '⭐ Every star key found — the golden exit is unlocked! ★', 3);
    } else {
      showMazeMessage(hud, `⭐ Star key ${pickup.keysHave}/${pickup.keysNeed} — keep exploring!`, 2.4);
    }
  } else if (pickup.kind === 'oil-flask') {
    refillLanternOil(game.lantern, 0.45);
    playOilFlaskSound();
    showMazeMessage(hud, '🪔 Oil flask — your lantern burns brighter!', 2);
  } else if (pickup.kind === 'exit-locked') {
    const now = performance.now();
    if (now > game.lockedMessageCooldownUntil) {
      game.lockedMessageCooldownUntil = now + 2600;
      playLockedDoorSound();
      const left = game.maze.keys.length - keysCollected(game.maze);
      showMazeMessage(hud, `🔒 Locked! Find ${left} more ⭐ star key${left === 1 ? '' : 's'} first.`, 2.4);
    }
  } else if (pickup.kind === 'exit-open') {
    finishLevel();
  }
}

function keyboardInputVector() {
  const held = game.keysHeld;
  let x = 0, y = 0;
  if (held.has('arrowleft') || held.has('a')) x -= 1;
  if (held.has('arrowright') || held.has('d')) x += 1;
  if (held.has('arrowup') || held.has('w')) y -= 1;
  if (held.has('arrowdown') || held.has('s')) y += 1;
  return { x, y };
}

// One frame: move, drain oil, ink the explored map, count, draw everything.
function gameFrame(nowMs) {
  const deltaSeconds = Math.min(0.05, (nowMs - game.lastFrameMs) / 1000);
  game.lastFrameMs = nowMs;
  const pulseTime = nowMs / 1000;

  if (game.screen === 'playing') {
    tickRunTimer(game.timer, nowMs);
    const events = movePlayer(game.player, game.maze, keyboardInputVector(), deltaSeconds);
    if (events.bumped) playWallBumpSound();
    if (events.stepped) {
      game.footstepAccumulator += deltaSeconds;
      if (game.footstepAccumulator > 0.27) {
        game.footstepAccumulator = 0;
        playFootstepSound();
      }
    }
    if (drainLanternOil(game.lantern, deltaSeconds)) {
      playLowOilSound();
      showMazeMessage(hud, '🪔 Your lantern oil is running low — find a flask!', 2.6);
    }
    const cell = playerCell(game.player);
    countPlayerMove(game.timer, cell.x, cell.y);
    revealMapAroundPlayer(game.map, cell.x, cell.y, lanternRadiusCells(game.lantern));
    handlePickup(checkCellPickups(game.maze, cell.x, cell.y));
    updateHud(hud, game.maze, game.map, game.timer, game.lantern);
  }

  tickMazeMessage(hud, nowMs);
  if (game.maze) {
    drawMazeScene(mazeCtx, game.maze, game.map, game.player, lanternRadiusCells(game.lantern), pulseTime);
    drawExploredMinimap(minimapCtx, game.maze, game.map, game.player, pulseTime);
  }
  requestAnimationFrame(gameFrame);
}

// ---- keyboard and mouse controls ----
window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(key)) event.preventDefault();
  game.keysHeld.add(key);
  if (key === 'enter') {
    if (game.screen === 'title') { playStartSound(); startLevel(1, game.difficulty); }
    else if (game.screen === 'won') { playStartSound(); startLevel(game.level + 1, game.difficulty); }
  }
  if (key === 'r' && game.screen !== 'title') startLevel(game.level, game.difficulty);
  if (key === 'm') {
    const nowMuted = setSoundMuted(!soundIsMuted());
    showMazeMessage(hud, nowMuted ? '🔇 Sound off' : '🔊 Sound on', 1.4);
  }
});
window.addEventListener('keyup', (event) => game.keysHeld.delete(event.key.toLowerCase()));

// Click a corridor cell and the lantern-bearer walks the route there.
mazeCanvas.addEventListener('click', (event) => {
  if (game.screen !== 'playing') return;
  const rect = mazeCanvas.getBoundingClientRect();
  const layout = mazeViewLayout(mazeCanvas, game.maze);
  const clickX = (event.clientX - rect.left) * (mazeCanvas.width / rect.width);
  const clickY = (event.clientY - rect.top) * (mazeCanvas.height / rect.height);
  const cellX = Math.floor((clickX - layout.offsetX) / layout.cellSize);
  const cellY = Math.floor((clickY - layout.offsetY) / layout.cellSize);
  if (cellX < 0 || cellY < 0 || cellX >= game.maze.cols || cellY >= game.maze.rows) return;
  planClickToWalk(game.player, game.maze, cellX, cellY);
});

document.querySelectorAll('.difficulty-button').forEach((button) => {
  button.addEventListener('click', () => {
    document.querySelectorAll('.difficulty-button').forEach((b) => b.classList.remove('selected'));
    button.classList.add('selected');
    game.difficulty = button.dataset.difficulty;
    previewTitleMaze();
  });
});
document.getElementById('start-button').addEventListener('click', () => {
  playStartSound();
  startLevel(1, game.difficulty);
});
document.getElementById('next-level-button').addEventListener('click', () => {
  playStartSound();
  startLevel(game.level + 1, game.difficulty);
});
document.getElementById('restart-level-button').addEventListener('click', () => {
  startLevel(game.level, game.difficulty);
});

// Behind the title screen, a real maze glows: the exit beacon in the dark.
function previewTitleMaze() {
  game.maze = generateMazeLevel(1, game.difficulty, levelSeed(1, game.difficulty));
  game.map = createExploredMap(game.maze.cols, game.maze.rows);
  game.player = createPlayer(game.maze.start);
  game.lantern = createLantern(game.maze.settings.oilSeconds);
  game.timer.elapsedSeconds = 0;
  game.timer.moves = 0;
  revealMapAroundPlayer(game.map, game.maze.start.x, game.maze.start.y, lanternRadiusCells(game.lantern));
  updateHud(hud, game.maze, game.map, game.timer, game.lantern);
}

// ---- screenshot demo states (?demo=title|play|exit|win) ----
// Walks the honest route (start -> keys -> exit) partway, inking the map,
// collecting keys and counting moves exactly as a real run would.
function simulateDemoWalk(routeFraction, collectAllKeys, stopAfterFirstKey) {
  const maze = game.maze;
  const stops = [...maze.keys, maze.exit];
  let route = [];
  let cursor = maze.start;
  for (const stop of stops) {
    const leg = findMazePath(maze.cells, maze.cols, maze.rows, cursor.x, cursor.y, stop.x, stop.y);
    route = route.concat(route.length ? leg.slice(1) : leg);
    cursor = stop;
  }
  let stepsToWalk = Math.max(1, Math.floor(route.length * routeFraction));
  if (stopAfterFirstKey) {
    const firstKey = maze.keys[0];
    const keyIndex = route.findIndex((cell) => cell.x === firstKey.x && cell.y === firstKey.y);
    if (keyIndex >= 0) stepsToWalk = Math.min(route.length - 1, keyIndex + 5);
  }
  for (let i = 0; i < stepsToWalk; i++) {
    const cell = route[i];
    game.player.x = cell.x + 0.5;
    game.player.y = cell.y + 0.5;
    const next = route[Math.min(i + 1, route.length - 1)];
    game.player.facingX = Math.sign(next.x - cell.x) || game.player.facingX;
    game.player.facingY = Math.sign(next.y - cell.y);
    if (game.player.facingY !== 0) game.player.facingX = 0;
    revealMapAroundPlayer(game.map, cell.x, cell.y, lanternRadiusCells(game.lantern));
    countPlayerMove(game.timer, cell.x, cell.y);
    const pickup = checkCellPickups(maze, cell.x, cell.y);
    if (pickup && pickup.kind === 'oil-flask') refillLanternOil(game.lantern, 0.45);
  }
  if (collectAllKeys) for (const key of maze.keys) key.taken = true;
  game.timer.elapsedSeconds = stepsToWalk * 0.58;
  game.timer.running = false;
  game.lantern.oil = Math.max(0.45, 1 - stepsToWalk / (maze.settings.oilSeconds * 1.7));
  updateHud(hud, game.maze, game.map, game.timer, game.lantern);
}

function bootGame() {
  const demo = new URLSearchParams(location.search).get('demo');
  if (demo === 'play' || demo === 'exit' || demo === 'win') {
    startLevel(3, 'normal');
    if (demo === 'play') {
      simulateDemoWalk(0.52, false, true);
      const have = keysCollected(game.maze);
      const need = game.maze.keys.length;
      showMazeMessage(hud, `⭐ Star key ${have}/${need} — ${need - have} more, then the golden exit!`, 60);
    } else if (demo === 'exit') {
      simulateDemoWalk(0.94, true);
      showMazeMessage(hud, '★ The golden exit is unlocked — escape!', 60);
    } else {
      simulateDemoWalk(0.995, true);
      game.screen = 'won';
      const explored = exploredMapPercent(game.map);
      const { stars, score } = scoreFinishedRun(game.timer.elapsedSeconds, game.maze.parSeconds, game.timer.moves, explored, game.level);
      showWinScreen(hud, {
        level: game.level, stars, score,
        elapsedSeconds: game.timer.elapsedSeconds,
        moves: game.timer.moves,
        exploredPercent: explored,
        parSeconds: game.maze.parSeconds,
      });
    }
  } else {
    previewTitleMaze();
    showTitleScreen(hud, bestScoreLine());
  }
  requestAnimationFrame(gameFrame);
}

bootGame();
