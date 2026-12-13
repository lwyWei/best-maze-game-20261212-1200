// lantern-and-oil.js — the lantern that lights the maze and the oil that
// feeds it: oil drains as the run goes on, flasks refill it, and a dimming
// lantern shrinks what you can see (a wrong turn really costs you).

export function createLantern(oilSeconds) {
  return {
    oil: 1, // 0..1 of a full lantern
    oilSeconds,
    flickerPhase: 0,
  };
}

// Drain oil with time; returns true on the frame the lantern sputters low.
export function drainLanternOil(lantern, deltaSeconds) {
  const before = lantern.oil;
  lantern.oil = Math.max(0, lantern.oil - deltaSeconds / lantern.oilSeconds);
  lantern.flickerPhase += deltaSeconds * 7;
  return before > 0.22 && lantern.oil <= 0.22;
}

export function refillLanternOil(lantern, amount) {
  lantern.oil = Math.min(1, lantern.oil + amount);
  return lantern.oil;
}

// How far the lantern light reaches, in cells: generous when full,
// a small brave glow when the oil is gone. A gentle flicker rides on top.
export function lanternRadiusCells(lantern) {
  const base = 1.7 + lantern.oil * 2.1;
  const flicker = Math.sin(lantern.flickerPhase) * 0.05 + Math.sin(lantern.flickerPhase * 2.7) * 0.03;
  return base + flicker;
}

// Brightness of a cell at a given distance from the lantern (0 dark, 1 lit).
export function lanternBrightness(distanceCells, radiusCells) {
  if (distanceCells >= radiusCells) return 0;
  const t = 1 - distanceCells / radiusCells;
  return Math.min(1, 0.25 + t * t * 1.15);
}
