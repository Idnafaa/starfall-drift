// Tuning for Starfall Drift. The playfield is a fixed 1280x720 canvas
// that the painter letterboxes into any window, so none of these numbers
// ever depend on the real screen size. Fuel, hull and scan prices are
// the heart of the game: every jump should feel like a real decision,
// and a nebula on the far side should make the pilot think twice.

export const CANVAS = { w: 1280, h: 720 };

export const SHIP_STATS = {
  fuelCapacity: 120,
  hullCapacity: 100,
  fuelAtLaunch: 108,
  // Fuel burned per pixel of a jump, rounded up, never less than 2.
  // A nebula on the far end adds a flat drag surcharge on top.
  burnPerPixel: 0.048,
  chartCost: 3,
  deepScanCost: 4,
  nebulaSurcharge: 1,
};

export const CHART = {
  systemCount: 16,
  // The chart lives in this rectangle: left of the side panel, below
  // the top bar, above the ship's log. Systems are placed on a jittered
  // 4x4 grid inside it, one per cell.
  left: 58,
  right: 918,
  top: 104,
  bottom: 496,
  relicSystems: 6,
  relicsToWin: 5,
  anomalyChance: 0.28,
  nebulaChance: 0.3,
};

export const PALETTE = {
  void: '#05060f',
  cloudA: 'rgba(120, 70, 220, 0.20)',
  cloudB: 'rgba(20, 130, 150, 0.16)',
  cloudC: 'rgba(200, 80, 110, 0.12)',
  nebula: '#b78cff',
  starlight: '#ffc46b',
  ink: '#f2f4ff',
  faint: '#8b98bd',
  accent: '#5df0c8',
  warn: '#ffab4a',
  hurt: '#ff6b6b',
  depot: '#7fd4ff',
  relic: '#ffd94d',
  glass: 'rgba(10, 15, 34, 0.94)',
  edge: '#2c3a6e',
  route: '#5df0c8',
};

export const TYPEFACE = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_HAUL_KEY = 'starfall-drift.best-haul';
export const LOG_KEEP = 6;
