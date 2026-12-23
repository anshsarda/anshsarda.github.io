// Helps turn a photographed piece upright. No page code in here, so it can be
// tested on its own.

const LEAST_GAIN = 0.04; // below this the shape has no clear edge to level it by

// How many degrees to turn a cut-out piece, clockwise, so that it sits squarely:
// the turn that lets it fit in the smallest box. It can't tell up from down, so
// the answer is between -45 and 45, and 0 when it is square already.
export function tilt({ data, width, height }) {
  const edge = [];
  for (let y = 0; y < height; y++) {
    let first = -1;
    let last = -1;
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < 128) continue;
      if (first < 0) first = x;
      last = x;
    }
    if (first >= 0) edge.push([first, y], [last, y]);
  }
  if (!edge.length) return 0;

  const area = (degrees) => {
    const angle = (degrees * Math.PI) / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    let left = Infinity;
    let right = -Infinity;
    let top = Infinity;
    let bottom = -Infinity;
    for (const [x, y] of edge) {
      const across = x * cos - y * sin;
      const down = x * sin + y * cos;
      left = Math.min(left, across);
      right = Math.max(right, across);
      top = Math.min(top, down);
      bottom = Math.max(bottom, down);
    }
    return (right - left) * (bottom - top);
  };
  const now = area(0);
  let best = 0;
  let least = now;
  for (let degrees = -44; degrees <= 45; degrees++) {
    const size = area(degrees);
    if (size < least) {
      least = size;
      best = degrees;
    }
  }
  return Math.abs(best) >= 3 && 1 - least / now >= LEAST_GAIN ? best : 0;
}

const QUARTERS = [0, 90, 180, 270];
const NUDGES = [-36, -24, -12, 0, 12, 24, 36];
const circle = (degrees) => ((degrees % 360) + 360) % 360;

// The turns worth comparing first: the four quarter turns, as photographed and levelled.
export const turnsToTry = (level) => [...QUARTERS, ...(level ? QUARTERS.map((quarter) => circle(quarter + level)) : [])];

// And then, around the best of them, for shapes with no straight edge to level by.
export const turnsAround = (turn) => NUDGES.map((nudge) => circle(turn + nudge));
