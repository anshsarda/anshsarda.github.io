// Redraws a photo as pixel art: a coarse grid, a few flat colors picked from the
// photo itself, hard edges, and the same ordered dither as the sky. No page code
// in here, so it can be tested on its own.

const COLUMNS = 58; // about 3px a pixel on the rack, like the sky behind it
const ROWS = 74;
const COLORS = 14;
const SOLID = 0.4; // how much of a pixel the clothing must cover to be drawn
const DITHER = 0.035;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16 - 0.5);

const toLinear = Float32Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});
const toByte = (c) => Math.round(255 * Math.min(1, Math.max(0, c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)));

// Oklab, where equal distances look equally different.
// https://bottosson.github.io/posts/oklab/
function toLab(r, g, b) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function toRgb([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map(toByte);
}

const distance = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;

function nearest(color, palette) {
  let best = 0;
  for (let i = 1; i < palette.length; i++) {
    if (distance(color, palette[i]) < distance(color, palette[best])) best = i;
  }
  return best;
}

// Averages the photo into a grid. A cell is null where there is no clothing.
function toGrid({ data, width, height }, columns, rows) {
  const cells = [];
  for (let row = 0; row < rows; row++) {
    const top = Math.floor((row * height) / rows);
    const bottom = Math.max(top + 1, Math.floor(((row + 1) * height) / rows));
    for (let column = 0; column < columns; column++) {
      const left = Math.floor((column * width) / columns);
      const right = Math.max(left + 1, Math.floor(((column + 1) * width) / columns));
      let r = 0;
      let g = 0;
      let b = 0;
      let cover = 0;
      for (let y = top; y < bottom; y++) {
        for (let x = left; x < right; x++) {
          const i = (y * width + x) * 4;
          const alpha = data[i + 3] / 255;
          r += toLinear[data[i]] * alpha;
          g += toLinear[data[i + 1]] * alpha;
          b += toLinear[data[i + 2]] * alpha;
          cover += alpha;
        }
      }
      const solid = cover / ((bottom - top) * (right - left)) >= SOLID;
      cells.push(solid ? toLab(r / cover, g / cover, b / cover) : null);
    }
  }
  return cells;
}

// Starts from the average color, keeps adding whichever is least well matched,
// then settles each one in the middle of the colors it stands for (k-means).
// Starting that way keeps small details, such as a logo or buttons.
function choosePalette(colors, size) {
  const middle = (list) => [0, 1, 2].map((i) => list.reduce((sum, color) => sum + color[i], 0) / list.length);
  let palette = [middle(colors)];
  const gaps = colors.map((color) => distance(color, palette[0]));
  while (palette.length < size) {
    const worst = gaps.reduce((best, gap, i) => (gap > gaps[best] ? i : best), 0);
    if (gaps[worst] < 0.0004) break; // everything left already looks the same
    palette.push(colors[worst]);
    colors.forEach((color, i) => { gaps[i] = Math.min(gaps[i], distance(color, colors[worst])); });
  }
  for (let round = 0; round < 8; round++) {
    const groups = palette.map(() => []);
    for (const color of colors) groups[nearest(color, palette)].push(color);
    palette = palette.map((color, i) => (groups[i].length ? middle(groups[i]) : color));
  }
  return palette;
}

// The one to three colors that cover the most, as hex, the largest first.
// Lightness counts for less here, so folds and shadows aren't colors of their own.
export function mainColors(photo) {
  const solid = toGrid(photo, Math.min(COLUMNS, photo.width), Math.min(ROWS, photo.height)).filter(Boolean);
  if (!solid.length) return [];
  const palette = choosePalette(solid, 8);
  const counts = palette.map(() => 0);
  for (const color of solid) counts[nearest(color, palette)]++;
  const groups = [];
  for (const i of [...palette.keys()].sort((a, b) => counts[b] - counts[a])) {
    const flat = [palette[i][0] / 2, palette[i][1], palette[i][2]];
    const same = groups.find((group) => distance(group.flat, flat) < 0.008);
    if (same) same.count += counts[i];
    else groups.push({ flat, color: palette[i], count: counts[i] });
  }
  return groups.filter(({ count }) => count >= solid.length * 0.08)
    .sort((a, b) => b.count - a.count)
    .slice(0, 3)
    .map(({ color }) => `#${toRgb(color).map((value) => value.toString(16).padStart(2, '0')).join('')}`);
}

// Takes { data, width, height } as canvases give it, and returns the same shape
// with one entry per drawn pixel.
export function pixelize(photo) {
  const scale = Math.min(COLUMNS / photo.width, ROWS / photo.height, 1);
  const width = Math.max(1, Math.round(photo.width * scale));
  const height = Math.max(1, Math.round(photo.height * scale));
  const cells = toGrid(photo, width, height);
  const data = new Uint8ClampedArray(width * height * 4);
  const solid = cells.filter(Boolean);
  if (!solid.length) return { data, width, height };

  const palette = choosePalette(solid, COLORS);
  const inks = palette.map(toRgb);
  cells.forEach((cell, i) => {
    if (!cell) return;
    const nudge = DITHER * BAYER[(Math.floor(i / width) % 4) * 4 + ((i % width) % 4)];
    data.set([...inks[nearest([cell[0] + nudge, cell[1], cell[2]], palette)], 255], i * 4);
  });
  return { data, width, height };
}
