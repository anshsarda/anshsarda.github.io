// Which moon is up tonight, and how to draw it. No page code in here, so it can
// be tested on its own: node --test tests/*.mjs

const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14); // a known new moon
const MONTH = 29.530588853 * 24 * 60 * 60 * 1000;

const NAMES = [
  'new moon', 'waxing crescent', 'first quarter', 'waxing gibbous',
  'full moon', 'waning gibbous', 'last quarter', 'waning crescent',
];

/** How far through its month the moon is: 0 is new, 0.5 is full. */
export function phase(date = new Date()) {
  const months = (date - NEW_MOON) / MONTH;
  return months - Math.floor(months);
}

export const phaseName = (part) => NAMES[Math.round(part * 8) % 8];

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const grain = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

// Darker plains, as [x, y, size] on a disc of radius 1.
const PLAINS = [[-0.35, -0.3, 0.34], [0.2, -0.42, 0.24], [0.42, -0.08, 0.26], [-0.5, 0.2, 0.24], [0.1, 0.55, 0.13]];

/**
 * The moon as rows of steps: null outside the disc, then 0 (unlit) to 3 (bright).
 * Seen from the northern hemisphere, so a waxing moon is lit from the right.
 */
export function drawMoon(radius, part) {
  const angle = part * 2 * Math.PI;
  const rows = [];
  for (let y = -radius; y <= radius; y++) {
    const row = [];
    for (let x = -radius; x <= radius; x++) {
      const nx = x / (radius + 0.4);
      const ny = y / (radius + 0.4);
      const flat = nx * nx + ny * ny;
      if (flat > 1) { row.push(null); continue; }
      const light = nx * Math.sin(angle) - Math.sqrt(1 - flat) * Math.cos(angle);
      const plain = PLAINS.reduce((most, [px, py, size]) => Math.max(most, 1 - Math.hypot(nx - px, ny - py) / size), 0);
      const shade = Math.min(1, light * 3.2) - Math.min(0.45, plain * 0.9);
      row.push(light <= 0 ? 0 : Math.max(1, Math.min(3, Math.floor(shade * 2.6 + grain(x + radius, y + radius)) + 1)));
    }
    rows.push(row);
  }
  return rows;
}

/** The sun in the same steps, with short rays that turn a little with each beat. */
export function drawSun(radius, beat = 0) {
  const rows = [];
  for (let y = -radius; y <= radius; y++) {
    const row = [];
    for (let x = -radius; x <= radius; x++) {
      const far = Math.hypot(x, y) / (radius + 0.4);
      const turn = Math.atan2(y, x) / (2 * Math.PI) + beat / 32;
      const ray = Math.abs(((turn * 16) % 1 + 1) % 1 - 0.5) < 0.2;
      if (far < 0.62) row.push(far < 0.44 || 1 - far > grain(x + radius, y + radius) * 0.9 ? 3 : 2);
      else if (far > 0.76 && far < 1 && ray) row.push(2);
      else row.push(null);
    }
    rows.push(row);
  }
  return rows;
}
