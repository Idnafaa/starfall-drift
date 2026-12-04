// Tuning for Starfall Drift. The playfield is a fixed 1280x720 canvas
// that the painter letterboxes into any window, so none of these numbers
// ever depend on the real screen size. Fuel, hull and scan prices are the
// heart of the game: every jump should feel like a real decision.

export const CANVAS = { w: 1280, h: 720 };

export const SHIP_STATS = {
  fuelCapacity: 100,
  hullCapacity: 100,
  fuelAtLaunch: 92,
  // Fuel burned per pixel of a jump, rounded up, never less than 2.
  burnPerPixel: 0.055,
  chartCost: 2,
};

export const CHART = {
  systemCount: 15,
  edgeX: 70,
  topY: 118,
  // Systems stay above the log panel: the chart floor is the log's top.
  bottomY: 232,
  minSpacing: 118,
  relicSystems: 6,
  relicsToWin: 5,
  anomalyChance: 0.3,
};

export const PALETTE = {
  void: '#070a18',
  cloudA: 'rgba(88, 52, 160, 0.22)',
  cloudB: 'rgba(18, 110, 130, 0.18)',
  cloudC: 'rgba(150, 60, 90, 0.12)',
  starlight: '#ffd166',
  ink: '#eef1fb',
  faint: '#93a0c4',
  accent: '#6ff2d8',
  warn: '#ffb454',
  hurt: '#ff7070',
  depot: '#8fd8ff',
  relic: '#ffe066',
  glass: 'rgba(12, 17, 38, 0.92)',
  edge: '#31407a',
  route: '#6ff2d8',
};

export const TYPEFACE = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_HAUL_KEY = 'starfall-drift.best-haul';
export const LOG_KEEP = 6;
