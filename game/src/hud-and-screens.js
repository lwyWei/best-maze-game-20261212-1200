// hud-and-screens.js — the heads-up display (level, timer, moves, keys,
// oil, par), the floating message banner, and the title / win screens.

import { formatRunTime } from './timer-and-moves.js';
import { keysCollected, objectiveLineFor } from './exit-door-and-keys.js';
import { exploredMapPercent } from './explored-map.js';

export function grabHudElements() {
  return {
    levelValue: document.getElementById('hud-level-value'),
    timerValue: document.getElementById('hud-timer-value'),
    movesValue: document.getElementById('hud-moves-value'),
    keysValue: document.getElementById('hud-keys-value'),
    oilFill: document.getElementById('hud-oil-fill'),
    parValue: document.getElementById('hud-par-value'),
    mapProgressValue: document.getElementById('map-progress-value'),
    objectiveText: document.getElementById('objective-text'),
    message: document.getElementById('maze-message'),
    titleScreen: document.getElementById('title-screen'),
    winScreen: document.getElementById('win-screen'),
    titleBestLine: document.getElementById('title-best-line'),
  };
}

// Refresh every HUD number from the live run: timed, counted, keyed.
export function updateHud(hud, maze, map, timer, lantern) {
  hud.levelValue.textContent = String(maze.level);
  hud.timerValue.textContent = formatRunTime(timer.elapsedSeconds, true);
  hud.timerValue.style.color = timer.elapsedSeconds > maze.parSeconds ? '#ffb63c' : '#8ef0c8';
  hud.movesValue.textContent = String(timer.moves);
  hud.keysValue.textContent = keysCollected(maze) + '/' + maze.keys.length;
  hud.parValue.textContent = formatRunTime(maze.parSeconds, false);
  const oilPercent = Math.round(lantern.oil * 100);
  hud.oilFill.style.width = oilPercent + '%';
  hud.oilFill.classList.toggle('low-oil', lantern.oil <= 0.22);
  hud.mapProgressValue.textContent = exploredMapPercent(map) + '%';
  hud.objectiveText.textContent = objectiveLineFor(maze);
}

let messageHideAt = 0;

// A short banner over the maze: "Star key found!", "The door is locked…".
export function showMazeMessage(hud, text, seconds) {
  hud.message.textContent = text;
  hud.message.hidden = false;
  messageHideAt = performance.now() + (seconds || 2.2) * 1000;
}

export function tickMazeMessage(hud, nowMs) {
  if (!hud.message.hidden && nowMs > messageHideAt) hud.message.hidden = true;
}

export function showTitleScreen(hud, bestLine) {
  hud.titleScreen.hidden = false;
  hud.winScreen.hidden = true;
  hud.titleBestLine.textContent = bestLine || '';
}

export function hideTitleScreen(hud) {
  hud.titleScreen.hidden = true;
}

// The level-complete screen: stars, time, moves, map explored, score.
export function showWinScreen(hud, result) {
  hud.winScreen.hidden = false;
  document.getElementById('win-title').textContent = `🚪 Level ${result.level} Escaped!`;
  const starsEl = document.getElementById('win-stars');
  starsEl.innerHTML = '';
  for (let i = 1; i <= 3; i++) {
    const span = document.createElement('span');
    span.textContent = '★';
    if (i > result.stars) span.className = 'dim-star';
    starsEl.appendChild(span);
  }
  document.getElementById('win-time').textContent = formatRunTime(result.elapsedSeconds, true);
  document.getElementById('win-moves').textContent = String(result.moves);
  document.getElementById('win-explored').textContent = result.exploredPercent + '%';
  document.getElementById('win-score').textContent = result.score.toLocaleString('en-US');
  document.getElementById('next-level-button').textContent = `▶ Next Level ${result.level + 1}`;
  document.getElementById('win-next-line').textContent =
    `Par was ${formatRunTime(result.parSeconds, false)} — the next maze is bigger, darker, and holds more keys…`;
}

export function hideWinScreen(hud) {
  hud.winScreen.hidden = true;
}
