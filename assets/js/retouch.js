// Changes a pixel picture by hand. A picture is { data, width, height } as
// canvases give it. No page code in here, so it can be tested on its own.

const solid = ({ data, width }, x, y) => data[(y * width + x) * 4 + 3] > 0;

// Where a pixel of the picture starts in the photo it was drawn from.
export const edge = (at, count, length) => Math.floor((at * length) / count);

export const copy = ({ data, width, height }) => ({ data: new Uint8ClampedArray(data), width, height });

// The square a brush covers when held at a pixel, as [left, top, width, height].
export const brush = ([x, y], size) => [x - Math.floor(size / 2), y - Math.floor(size / 2), size, size];

// Empties everything the brush passes on its way from one pixel to another.
export function erase({ data, width, height }, from, to, size) {
  const steps = Math.max(1, Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1]));
  for (let step = 0; step <= steps; step++) {
    const at = [0, 1].map((i) => Math.round(from[i] + ((to[i] - from[i]) * step) / steps));
    const [left, top] = brush(at, size);
    for (let y = Math.max(0, top); y < Math.min(height, top + size); y++) {
      for (let x = Math.max(0, left); x < Math.min(width, left + size); x++) data.fill(0, (y * width + x) * 4, (y * width + x) * 4 + 4);
    }
  }
}

// The smallest box around what is drawn inside another box, or null if that is empty.
export function bounds(picture, [left, top, width, height] = [0, 0, picture.width, picture.height]) {
  let box = null;
  for (let y = top; y < top + height; y++) {
    for (let x = left; x < left + width; x++) {
      if (!solid(picture, x, y)) continue;
      box = box ? [Math.min(box[0], x), box[1], Math.max(box[2], x), y] : [x, y, x, y];
    }
  }
  return box && [box[0], box[1], box[2] - box[0] + 1, box[3] - box[1] + 1];
}

// The box dragged out between two pixels, both included.
export const boxBetween = (a, b) => [
  Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]) + 1, Math.abs(a[1] - b[1]) + 1,
];
