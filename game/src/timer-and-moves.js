// timer-and-moves.js — every run is timed and counted: the stopwatch,
// the move counter, par, stars and score for a finished run.

export function createRunTimer() {
  return {
    startedAtMs: 0,
    elapsedSeconds: 0,
    running: false,
    moves: 0,
    lastCellKey: '',
  };
}

export function startRunTimer(timer, nowMs) {
  timer.startedAtMs = nowMs;
  timer.elapsedSeconds = 0;
  timer.moves = 0;
  timer.lastCellKey = '';
  timer.running = true;
}

export function tickRunTimer(timer, nowMs) {
  if (timer.running) {
    timer.elapsedSeconds = Math.max(0, (nowMs - timer.startedAtMs) / 1000);
  }
  return timer.elapsedSeconds;
}

export function stopRunTimer(timer, nowMs) {
  tickRunTimer(timer, nowMs);
  timer.running = false;
  return timer.elapsedSeconds;
}

// A move is counted each time the player enters a new maze cell.
export function countPlayerMove(timer, cellX, cellY) {
  const key = cellX + ',' + cellY;
  if (timer.lastCellKey === '') {
    timer.lastCellKey = key;
    return timer.moves;
  }
  if (key !== timer.lastCellKey) {
    timer.lastCellKey = key;
    timer.moves++;
  }
  return timer.moves;
}

export function formatRunTime(totalSeconds, showTenths) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const base = minutes + ':' + String(seconds).padStart(2, '0');
  if (!showTenths) return base;
  const tenths = Math.floor((totalSeconds * 10) % 10);
  return base + '.' + tenths;
}

// Stars reward beating par; exploring more of the map adds score.
export function scoreFinishedRun(elapsedSeconds, parSeconds, moves, exploredPercent, level) {
  let stars = 1;
  if (elapsedSeconds <= parSeconds * 1.5) stars = 2;
  if (elapsedSeconds <= parSeconds) stars = 3;
  const timeBonus = Math.max(0, Math.round((parSeconds * 2 - elapsedSeconds) * 10));
  const exploreBonus = exploredPercent * 2;
  const levelBonus = level * 250;
  const movePenalty = Math.max(0, moves - parSeconds * 2);
  const score = Math.max(100, levelBonus + timeBonus + exploreBonus - movePenalty);
  return { stars, score };
}
