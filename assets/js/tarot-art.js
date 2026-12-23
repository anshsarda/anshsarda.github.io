// The 22 cards of the tarot page, drawn in code on a small grid of pixels.
// Every scene is made from a few flat shapes and one shared set of colors.

export const WIDTH = 71;
export const HEIGHT = 120;

// The picture sits inside a cream edge, with the card's number under it.
const EDGE = 4;
const W = WIDTH - EDGE * 2;
const H = 102;
const MID = (W - 1) / 2;

const COLORS = {
  k: '#12041f', n: '#24103f', p: '#3a1063', v: '#5f3396', l: '#9a76c8', e: '#d3bde6',
  w: '#f4ecd8', y: '#fbe08c', g: '#f6bd55', o: '#e58a3c', b: '#9a4a2c', d: '#54262e',
  r: '#cf3f55', m: '#7d1d45', q: '#f2a7a0', s: '#e9b48f', t: '#a8694a',
  u: '#2f4b9c', c: '#74a9e0', f: '#1d5560', h: '#3f9a78', j: '#a9d69a', a: '#9790ab', z: '#4c4662',
};

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);
const grain = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

let grid; // the picture being drawn, as color letters

const dot = (x, y, color) => {
  if (x >= 0 && y >= 0 && x < W && y < H) grid[y * W + x] = color;
};

function box(x, y, width, height, color) {
  for (let j = y; j < y + height; j++) for (let i = x; i < x + width; i++) dot(i, j, color);
}

function oval(cx, cy, rx, ry, color, hole = 0) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const far = ((x - cx) / (rx + 0.3)) ** 2 + ((y - cy) / (ry + 0.3)) ** 2;
      const near = hole && ((x - cx) / (rx - hole + 0.3)) ** 2 + ((y - cy) / (ry - hole + 0.3)) ** 2;
      if (far <= 1 && (!hole || near > 1)) dot(x, y, color);
    }
  }
}
const disc = (cx, cy, r, color, hole) => oval(cx, cy, r, r, color, hole);

function shape(color, ...points) {
  const ys = points.map((point) => point[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
    const cuts = [];
    points.forEach(([x1, y1], i) => {
      const [x2, y2] = points[(i + 1) % points.length];
      if ((y1 <= y) !== (y2 <= y)) cuts.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1));
    });
    cuts.sort((one, two) => one - two);
    for (let i = 0; i + 1 < cuts.length; i += 2) {
      for (let x = Math.round(cuts[i]); x <= Math.round(cuts[i + 1]); x++) dot(x, y, color);
    }
  }
}

function line(x1, y1, x2, y2, color, thick = 1) {
  const long = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1);
  const back = Math.floor((thick - 1) / 2);
  for (let i = 0; i <= long; i++) {
    box(Math.round(x1 + ((x2 - x1) * i) / long) - back, Math.round(y1 + ((y2 - y1) * i) / long) - back, thick, thick, color);
  }
}

// Small things drawn by hand. A dot in the drawing is left empty.
function stamp(x, y, rows, colors = {}) {
  rows.forEach((row, j) => [...row].forEach((letter, i) => {
    if (letter !== '.') dot(x + i, y + j, colors[letter] || letter);
  }));
}

// Draws the same thing on the left and, mirrored, on the right.
function twice(draw) {
  draw();
  const before = grid;
  grid = Array.from(before, (_, i) => null);
  draw();
  const extra = grid;
  grid = before;
  extra.forEach((color, i) => {
    if (color) grid[Math.floor(i / W) * W + (W - 1 - (i % W))] = color;
  });
}

/* backgrounds */

function fade(colors, top = 0, bottom = H) {
  for (let y = top; y < bottom; y++) {
    const at = ((y - top) / (bottom - top)) * (colors.length - 1);
    const step = Math.floor(at);
    for (let x = 0; x < W; x++) dot(x, y, colors[at - step > grain(x, y) ? step + 1 : step]);
  }
}

function glow(cx, cy, from, to, color) {
  for (let y = Math.floor(cy - to); y <= cy + to; y++) {
    for (let x = Math.floor(cx - to); x <= cx + to; x++) {
      const part = 1 - (Math.hypot(x - cx, y - cy) - from) / (to - from);
      if (part > grain(x & 3, y & 3)) dot(x, y, color);
    }
  }
}

function stars(color, ...places) {
  for (const [x, y, big] of places) {
    dot(x, y, color);
    if (big) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) dot(x + i, y + j, color);
  }
}

// Straight beams, thick at the disc and pointed at the end.
function rays(cx, cy, from, to, count, color, wide = 0.12, turn = 0) {
  for (let i = 0; i < count; i++) {
    const angle = ((i + turn) / count) * Math.PI * 2;
    const reach = typeof to === 'number' ? to : to[i % to.length];
    const at = (r, off) => [cx + Math.cos(angle + off) * r, cy + Math.sin(angle + off) * r];
    shape(color, at(from, -wide), at(reach, 0), at(from, wide));
  }
}

const hills = (color, base, ...points) => shape(color, [0, base], ...points, [W - 1, base]);
const ground = (y, color) => box(0, y, W, H - y, color);

/* people and things */

// A head nine pixels wide. x is its middle and y its top.
function face(x, y, skin = 's', { shut = false, line: ink = 'd' } = {}) {
  box(x - 1, y + 9, 3, 4, skin);
  oval(x, y + 5, 4, 5, skin);
  if (shut) {
    box(x - 3, y + 5, 2, 1, ink);
    box(x + 2, y + 5, 2, 1, ink);
  } else {
    dot(x - 2, y + 5, ink);
    dot(x + 2, y + 5, ink);
  }
  box(x - 1, y + 8, 3, 1, skin === 't' ? 'd' : 'r');
}

function endless(x, y, color) {
  stamp(x - 6, y - 2, ['.###...###.', '#...#.#...#', '#....#....#', '#...#.#...#', '.###...###.'], { '#': color });
}

function star8(cx, cy, r, color, inner) {
  rays(cx, cy, r * 0.3, [r, r * 0.62], 8, color, 0.75);
  disc(cx, cy, r * 0.3, color);
  if (inner) disc(cx, cy, Math.max(1, r * 0.2), inner);
}

function rose(x, y, color = 'r', heart = 'm') {
  stamp(x - 2, y - 2, ['.##.', '####', '#++#', '.##.'], { '#': color, '+': heart });
}

function cloud(x, y, color, shade) {
  stamp(x, y, ['.....####.......', '..#########.##..', '################', '.++++++++++++++.'], { '#': color, '+': shade });
}

function cup(x, y, color = 'g', dark = 'o') {
  stamp(x, y, ['#######', '######+', '.####+.', '..##+..', '...#...', '..###..', '.####+.'], { '#': color, '+': dark });
}

function sunFace(cx, cy, r) {
  disc(cx, cy, r, 'g');
  disc(cx, cy, r - 1.5, 'y');
  box(cx - 5, cy - 3, 3, 1, 'b');
  box(cx + 3, cy - 3, 3, 1, 'b');
  box(cx - 4, cy - 2, 1, 2, 'b');
  box(cx + 4, cy - 2, 1, 2, 'b');
  line(cx, cy - 1, cx, cy + 2, 'o');
  box(cx - 2, cy + 5, 5, 1, 'b');
  dot(cx - 3, cy + 4, 'b');
  dot(cx + 3, cy + 4, 'b');
  box(cx - 7, cy + 2, 2, 2, 'q');
  box(cx + 6, cy + 2, 2, 2, 'q');
}

/* the scenes, in the order of the cards */

const SCENES = [
  function fool() {
    fade(['c', 'e', 'q', 'y']);
    glow(50, 16, 8, 20, 'y');
    disc(50, 16, 8, 'w');
    hills('l', 82, [0, 66], [9, 56], [17, 64], [30, 48], [41, 62], [52, 54], [62, 65]);
    shape('w', [30, 48], [26, 54], [29, 53], [31, 55], [35, 54]);
    shape('w', [9, 56], [6, 60], [9, 59], [12, 60]);
    hills('v', 102, [0, 78], [20, 70], [40, 80], [62, 72]);
    // the cliff he is about to walk off
    shape('d', [0, 84], [41, 84], [44, 87], [39, 92], [41, 96], [35, 101], [0, 101]);
    box(0, 82, 43, 3, 'h');
    box(0, 82, 43, 1, 'j');
    line(8, 90, 15, 92, 'b');
    line(22, 95, 30, 94, 'b');
    // legs, then tunic
    line(24, 66, 19, 79, 'g', 4);
    line(30, 66, 36, 76, 'g', 4);
    box(17, 79, 7, 3, 'm');
    shape('m', [34, 75], [42, 73], [42, 76], [36, 79]);
    shape('r', [22, 45], [33, 45], [37, 68], [18, 68]);
    shape('m', [31, 45], [33, 45], [37, 68], [33, 68]);
    box(20, 57, 15, 2, 'g');
    for (const [x, y] of [[24, 50], [29, 53], [23, 63], [30, 63]]) stars('y', [x, y, true]);
    // the stick and the bundle
    line(14, 38, 39, 54, 'd', 2);
    disc(11, 37, 5, 'u');
    disc(10, 36, 3, 'c');
    box(12, 41, 3, 2, 'u');
    line(32, 48, 38, 54, 'r', 4);
    box(37, 52, 3, 3, 's');
    line(23, 48, 17, 58, 'm', 3);
    box(15, 58, 3, 3, 's');
    rose(14, 60, 'w', 'q');
    face(28, 32);
    shape('b', [23, 41], [22, 33], [27, 30], [33, 32], [33, 35], [26, 36], [25, 42]);
    shape('h', [22, 34], [25, 28], [32, 29], [34, 34]);
    shape('r', [24, 29], [15, 22], [21, 24], [26, 28]);
    // the dog
    stamp(44 - 40, 71, ['.......#...', '......####.', '#.....#k##k', '.#...####..', '.########..', '..#######..', '..#######..', '..##..##...', '..#...#....', '..#...#....', '..##..##...'], { '#': 'w' });
  },

  function magician() {
    fade(['g', 'y', 'g', 'o']);
    twice(() => {
      for (const [x, y] of [[3, 5], [10, 3], [16, 6], [23, 3], [6, 11]]) {
        disc(x, y + 1, 4, 'h');
      }
      for (const [x, y] of [[3, 6], [12, 4], [21, 5], [7, 13]]) rose(x, y);
    });
    ground(88, 'h');
    twice(() => { for (const [x, y] of [[4, 91], [12, 95], [22, 92], [28, 97]]) rose(x, y, x % 3 ? 'r' : 'w', x % 3 ? 'm' : 'g'); });
    // white robe under a red one
    shape('w', [25, 40], [37, 40], [42, 90], [20, 90]);
    twice(() => shape('r', [24, 39], [28, 39], [26, 90], [13, 90]));
    twice(() => line(27, 44, 25, 89, 'm'));
    box(25, 56, 13, 2, 'u');
    // one arm up with the wand, one pointing at the ground
    shape('r', [36, 39], [41, 41], [52, 29], [47, 25]);
    shape('m', [41, 41], [52, 29], [50, 36], [42, 46]);
    box(48, 23, 4, 4, 's');
    line(50, 13, 50, 28, 'w', 2);
    dot(50, 13, 'r'); dot(51, 13, 'r');
    glow(50, 13, 1, 6, 'w');
    shape('r', [26, 39], [21, 41], [11, 58], [17, 61]);
    box(12, 59, 4, 5, 's');
    dot(13, 64, 's'); dot(13, 65, 's');
    face(31, 26);
    shape('k', [26, 35], [26, 26], [31, 23], [36, 26], [36, 35], [35, 29], [31, 28], [27, 29]);
    box(26, 28, 11, 2, 'w');
    endless(32, 18, 'v');
    // the table with the four suits
    box(6, 72, 51, 3, 'b');
    box(6, 72, 51, 1, 's');
    box(8, 75, 47, 1, 'd');
    box(9, 75, 3, 21, 'b');
    box(51, 75, 3, 21, 'b');
    cup(10, 65, 'c', 'u');
    disc(25, 67, 4, 'o'); disc(25, 67, 3, 'y'); stars('o', [25, 67, true]);
    line(32, 70, 44, 70, 'w', 2); box(35, 68, 1, 5, 'u'); box(32, 69, 3, 2, 'u');
    line(46, 71, 54, 63, 'd', 2); dot(54, 62, 'h'); dot(55, 63, 'j');
  },

  function priestess() {
    fade(['n', 'p', 'u', 'v']);
    // the veil and its fruit
    box(12, 14, 39, 60, 'f');
    for (const [x, y] of [[17, 20], [31, 17], [45, 20], [19, 34], [43, 34], [16, 48], [46, 48], [18, 62], [44, 62]]) {
      oval(x, y, 3, 3, 'r'); dot(x, y - 4, 'g'); box(x - 1, y, 3, 1, 'y'); dot(x - 5, y + 3, 'h'); dot(x + 5, y + 3, 'h');
    }
    const pillar = (x, body, side, mark) => {
      box(x, 8, 11, 84, body);
      box(x + 8, 8, 3, 84, side);
      box(x - 1, 6, 13, 4, 'g'); box(x - 1, 88, 13, 4, 'g'); box(x + 1, 3, 9, 3, 'o');
      box(x + 3, 40, 1, 7, mark); box(x + 4, 40, 2, 1, mark); box(x + 4, 43, 2, 1, mark); box(x + 4, 46, 2, 1, mark);
    };
    pillar(2, 'k', 'n', 'w');
    pillar(50, 'w', 'e', 'k');
    ground(92, 'v'); box(0, 92, W, 1, 'l');
    // robe
    shape('u', [24, 42], [38, 42], [46, 68], [52, 98], [10, 98], [16, 68]);
    shape('c', [28, 44], [34, 44], [36, 70], [42, 98], [20, 98], [26, 70]);
    for (const [x1, y1, x2, y2] of [[31, 70, 31, 97], [27, 74, 24, 97], [35, 74, 38, 97]]) line(x1, y1, x2, y2, 'e');
    twice(() => shape('u', [24, 43], [28, 45], [23, 62], [26, 66], [16, 68]));
    box(29, 47, 5, 1, 'w'); box(31, 45, 1, 6, 'w');
    box(23, 61, 17, 7, 'y'); box(23, 61, 17, 1, 'w'); box(26, 64, 11, 1, 'o'); box(22, 60, 2, 9, 'g'); box(39, 60, 2, 9, 'g');
    box(26, 67, 3, 2, 't'); box(34, 67, 3, 2, 't');
    shape('e', [25, 44], [24, 30], [31, 26], [38, 30], [37, 44]);
    face(31, 30, 't');
    twice(() => box(26, 31, 1, 12, 'w'));
    // the crown of moons
    box(26, 28, 11, 2, 'w');
    disc(31, 22, 5, 'w'); disc(30, 21, 2, 'y');
    twice(() => stamp(20, 18, ['##....', '.##...', '..##..', '..###.', '..###.', '..####', '.####.', '###...'].map((row) => row), { '#': 'a' }));
    // and the one at her feet
    disc(31, 88, 13, 'y'); disc(31, 82, 13, 'c');
    for (let y = 70; y < 96; y++) for (let x = 17; x < 46; x++) {
      if (Math.hypot(x - 31, y - 82) <= 13.3) dot(x, y, Math.abs(x - 31) < 7 + (y - 70) * 0.2 ? ((x === 31 || x === 27 || x === 35) ? 'e' : 'c') : 'u');
    }
    stars('w', [15, 11], [47, 11], [31, 9, true], [25, 12], [38, 13]);
  },

  function empress() {
    fade(['y', 'y', 'q', 'g']);
    glow(31, 24, 14, 30, 'w');
    twice(() => {
      for (const [x, y, r] of [[2, 34, 9], [11, 42, 7], [0, 48, 9]]) disc(x, y, r, 'f');
      for (const [x, y, r] of [[2, 32, 7], [11, 40, 5], [1, 46, 7]]) disc(x, y, r, 'h');
      box(3, 54, 2, 12, 'd'); box(10, 48, 2, 14, 'd');
    });
    hills('j', 102, [0, 62], [30, 57], [62, 62]);
    // the red seat
    shape('m', [15, 58], [18, 44], [44, 44], [47, 58], [52, 86], [10, 86]);
    shape('r', [18, 58], [20, 47], [42, 47], [44, 58], [48, 83], [14, 83]);
    twice(() => { disc(12, 80, 4, 'g'); disc(12, 80, 2, 'o'); });
    // the gown
    shape('w', [25, 45], [37, 45], [40, 58], [51, 95], [11, 95], [22, 58]);
    twice(() => shape('e', [22, 62], [25, 62], [18, 95], [11, 95]));
    box(24, 57, 15, 2, 'g');
    for (const [x, y] of [[27, 50], [35, 50], [31, 64], [24, 71], [38, 71], [31, 78], [20, 83], [42, 83], [28, 90], [36, 90]]) {
      box(x - 1, y - 1, 3, 3, 'r'); dot(x, y - 2, 'h'); dot(x, y, 'y');
    }
    line(24, 47, 16, 60, 't', 3); line(38, 47, 46, 58, 't', 3);
    box(46, 40, 1, 20, 'g'); disc(46, 38, 3, 'g'); disc(45, 37, 1, 'y'); box(45, 57, 3, 3, 't');
    // her heart, with the sign of Venus
    stamp(8, 60, ['.###.###.', '#########', '####w####', '###w.w###'.replace('.', '#'), '####w####', '.##www##.', '..##w##..', '...###...', '....#....'], { '#': 'v' });
    shape('b', [24, 46], [23, 32], [31, 25], [39, 32], [38, 46]);
    face(31, 30, 't');
    box(26, 29, 11, 2, 'h');
    twice(() => stars('g', [24, 26, true], [28, 22, true]));
    stars('g', [31, 20, true]);
    // wheat
    ground(96, 'g');
    for (let x = 1; x < W; x += 4) {
      const y = 86 + ((x * 7) % 6) + (x > 12 && x < 50 ? 5 : 0);
      box(x, y, 1, H - y, 'o');
      stamp(x - 1, y - 6, ['.#.', '#.#', '.#.', '#.#', '.#.', '#.#'], { '#': x % 3 ? 'o' : 'b' });
    }
  },

  function emperor() {
    fade(['o', 'o', 'r', 'm']);
    hills('b', 102, [0, 40], [8, 28], [16, 40], [24, 50], [40, 50], [50, 26], [57, 38], [62, 33]);
    shape('o', [8, 28], [4, 35], [8, 34], [11, 34]); shape('o', [50, 26], [45, 36], [50, 34], [54, 34]);
    ground(92, 'd');
    // a stone throne with rams on it
    box(12, 26, 39, 70, 'z');
    box(14, 28, 35, 66, 'a');
    box(12, 58, 9, 38, 'z'); box(42, 58, 9, 38, 'z'); box(13, 59, 7, 36, 'a'); box(43, 59, 7, 36, 'a');
    const ram = (x, y) => stamp(x, y, ['.##.....##.', '#..#...#..#', '#.##+++##.#', '#...+++...#', '.##.+k+.##.'.replace('k', '+'), '....+++....', '.....+.....'], { '#': 'w', '+': 'e' });
    ram(8, 21); ram(44, 21); ram(6, 58); ram(46, 58);
    // robe over armor
    shape('r', [23, 46], [39, 46], [46, 62], [47, 94], [15, 94], [16, 62]);
    shape('m', [28, 50], [34, 50], [38, 94], [24, 94]);
    twice(() => { box(21, 86, 7, 8, 'a'); box(21, 86, 7, 1, 'w'); box(19, 93, 9, 3, 'z'); });
    twice(() => { line(23, 49, 17, 63, 'r', 5); line(20, 65, 25, 92, 'm'); });
    twice(() => box(16, 64, 4, 4, 's'));
    box(26, 46, 11, 3, 'g');
    face(31, 32);
    shape('w', [26, 38], [28, 41], [34, 41], [36, 38], [36, 47], [31, 54], [26, 47]);
    box(30, 42, 3, 1, 'r');
    box(26, 34, 1, 6, 'w'); box(36, 34, 1, 6, 'w');
    stamp(25, 25, ['#.....#.....#', '##...###...##', '###.#####.###', '######r######', '#############', 'ooooooooooooo'], { '#': 'g' });
    // his sceptre and his world
    box(17, 44, 2, 34, 'g'); oval(17.5, 40, 3, 4, 'g', 1.5); box(14, 45, 8, 2, 'g');
    disc(44, 62, 4, 'g'); disc(43, 61, 2, 'y'); box(44, 54, 1, 4, 'g'); box(43, 55, 3, 1, 'g');
  },

  function hierophant() {
    fade(['z', 'a', 'e', 'a']);
    twice(() => {
      box(2, 8, 11, 82, 'a'); box(2, 8, 2, 82, 'w'); box(6, 8, 1, 82, 'z'); box(10, 8, 3, 82, 'z');
      box(0, 4, 15, 5, 'w'); box(0, 8, 15, 1, 'z');
    });
    shape('v', [14, 0], [48, 0], [48, 22], [31, 10], [14, 22]);
    ground(90, 'm'); box(0, 90, W, 1, 'r');
    box(18, 40, 27, 50, 'z');
    shape('r', [23, 45], [39, 45], [48, 66], [51, 92], [11, 92], [14, 66]);
    shape('w', [28, 47], [34, 47], [37, 92], [25, 92]);
    for (const y of [54, 66, 78]) { box(28, y + 2, 7, 1, 'g'); box(31, y, 1, 7, 'g'); }
    twice(() => { line(27, 47, 23, 91, 'g', 2); line(18, 68, 15, 91, 'm'); });
    // blessing on one side, the triple cross on the other
    line(23, 49, 14, 50, 'r', 5); line(13, 50, 12, 40, 'r', 4);
    box(11, 34, 4, 5, 's'); box(12, 30, 1, 4, 's'); box(14, 30, 1, 4, 's');
    line(39, 49, 49, 57, 'r', 5); box(49, 54, 4, 4, 's');
    box(51, 26, 1, 62, 'g'); box(49, 29, 5, 1, 'g'); box(48, 33, 7, 1, 'g'); box(47, 37, 9, 1, 'g');
    face(31, 32);
    shape('w', [27, 41], [35, 41], [34, 47], [31, 50], [28, 47]); box(30, 41, 3, 1, 'r');
    shape('g', [25, 33], [27, 20], [31, 14], [35, 20], [37, 33]);
    box(25, 32, 13, 2, 'o'); box(26, 26, 11, 2, 'o'); box(28, 20, 7, 2, 'o');
    for (const [x, y] of [[28, 29], [31, 29], [34, 29], [31, 23], [31, 17]]) dot(x, y, 'r');
    // the crossed keys
    const key = (x, way, color) => {
      line(x, 98, x + way * 15, 84, color, 2);
      disc(x + way * 17, 82, 3, color, 1.5);
      box(x + (way > 0 ? 2 : -4), 93, 2, 3, color); box(x + (way > 0 ? -1 : -1), 95, 2, 3, color);
    };
    key(22, 1, 'g'); key(40, -1, 'w');
  },

  function lovers() {
    fade(['g', 'y', 'q', 'e', 'c']);
    glow(31, 13, 9, 30, 'y');
    rays(31, 13, 8, [30, 22], 16, 'w', 0.13);
    disc(31, 13, 9, 'g'); disc(31, 13, 7, 'y');
    // the angel is only a pair of wings in the sun
    twice(() => {
      shape('r', [29, 24], [18, 19], [5, 24], [2, 34], [10, 31], [18, 33], [28, 32]);
      shape('q', [28, 25], [18, 21], [8, 25], [14, 28], [27, 29]);
      line(8, 31, 14, 26, 'r'); line(15, 32, 19, 27, 'r');
    });
    shape('v', [27, 24], [35, 24], [38, 36], [24, 36]);
    face(31, 13, 's', { shut: true });
    twice(() => box(26, 14, 1, 8, 'o')); box(27, 12, 9, 2, 'o');
    cloud(7, 35, 'w', 'e'); cloud(24, 34, 'w', 'e'); cloud(40, 35, 'w', 'e');
    hills('l', 90, [0, 78], [18, 70], [31, 50], [44, 70], [62, 78]);
    shape('w', [31, 50], [27, 57], [31, 56], [34, 57]);
    // two trees
    box(4, 62, 3, 28, 'd'); disc(5, 58, 8, 'f'); disc(5, 56, 6, 'h');
    for (const [x, y] of [[2, 55], [8, 58], [5, 62], [6, 52]]) box(x, y, 2, 2, 'r');
    box(56, 62, 3, 28, 'd'); disc(57, 58, 8, 'b'); disc(57, 56, 6, 'o');
    for (const [x, y] of [[54, 55], [60, 58], [57, 62], [57, 51]]) box(x, y, 2, 2, 'y');
    ground(88, 'h'); box(0, 88, W, 1, 'j');
    // two people holding hands
    shape('w', [16, 66], [24, 66], [28, 94], [12, 94]); shape('e', [16, 74], [18, 74], [15, 94], [12, 94]);
    shape('u', [38, 66], [46, 66], [49, 94], [35, 94]); shape('p', [44, 66], [46, 66], [49, 94], [46, 94]);
    line(24, 68, 31, 78, 's', 2); line(38, 68, 31, 78, 't', 2);
    line(16, 68, 12, 80, 's', 2); line(46, 68, 49, 80, 't', 2);
    shape('m', [15, 72], [14, 57], [20, 51], [26, 57], [25, 72]);
    box(17, 65, 7, 6, 'w');
    face(20, 54); box(17, 53, 7, 2, 'm');
    face(42, 54, 't'); shape('k', [37, 60], [37, 54], [42, 51], [47, 54], [47, 60], [46, 56], [38, 56]);
    for (const [x, y] of [[4, 94], [31, 96], [57, 95], [9, 98], [52, 99]]) stars(x % 2 ? 'y' : 'w', [x, y, true]);
  },

  function chariot() {
    fade(['u', 'c', 'e', 'y']);
    // the city behind
    for (const [x, y, w] of [[0, 44, 7], [5, 50, 6], [52, 46, 6], [57, 40, 6]]) { box(x, y, w, 34, 'l'); shape('r', [x - 1, y], [x + w / 2, y - 6], [x + w, y]); box(x + 2, y + 5, 2, 3, 'n'); }
    box(0, 64, W, 14, 'l');
    ground(78, 'g'); box(0, 78, W, 1, 'y');
    // canopy of stars
    box(11, 18, 2, 46, 'g'); box(50, 18, 2, 46, 'g');
    shape('p', [8, 8], [54, 8], [57, 20], [5, 20]);
    for (let x = 6; x < 57; x += 6) shape(x % 4 ? 'p' : 'v', [x, 20], [x + 5, 20], [x + 2.5, 25]);
    box(7, 7, 49, 2, 'g');
    stars('y', [13, 13, true], [22, 15], [31, 13, true], [40, 15], [49, 13, true], [18, 11], [44, 11], [27, 17], [35, 17]);
    // the driver
    shape('a', [21, 43], [41, 43], [43, 66], [19, 66]);
    shape('w', [27, 43], [35, 43], [34, 64], [28, 64]);
    twice(() => { stamp(18, 41, ['.###..', '#..##.', '#...##', '#..##.', '.###..'], { '#': 'y' }); line(20, 47, 18, 58, 'z', 3); });
    box(28, 50, 7, 7, 'g'); box(30, 52, 3, 3, 'o');
    face(31, 30);
    twice(() => shape('g', [27, 30], [24, 38], [26, 41], [27, 36]));
    box(26, 28, 11, 3, 'g'); star8(31, 27, 5, 'w');
    line(43, 57, 47, 36, 'd', 2); disc(47, 35, 2, 'g'); box(41, 56, 4, 3, 's');
    // the car
    box(13, 62, 37, 20, 'z'); box(15, 64, 33, 16, 'a'); box(13, 60, 37, 3, 'g');
    twice(() => shape('c', [30, 70], [18, 66], [22, 73], [30, 74]));
    disc(31, 71, 4, 'r'); disc(31, 71, 2, 'y');
    twice(() => { disc(8, 80, 8, 'o'); disc(8, 80, 6, 'd'); rays(8, 80, 1, 6, 8, 'g', 0.5); disc(8, 80, 8, 'g', 1.5); disc(8, 80, 2, 'y'); });
    // one dark sphinx and one pale one
    const sphinx = (coat, stripe, eye) => {
      shape(coat, [16, 98], [16, 90], [20, 84], [28, 84], [29, 98]);
      box(12, 95, 17, 5, coat); box(12, 98, 5, 1, stripe); box(19, 98, 5, 1, stripe);
      shape(stripe, [16, 90], [17, 78], [20, 75], [26, 75], [29, 78], [30, 90]);
      for (const y of [79, 82, 85, 88]) box(16, y, 15, 1, coat);
      box(20, 77, 7, 9, coat); box(21, 80, 1, 1, eye); box(25, 80, 1, 1, eye); box(22, 83, 3, 1, eye);
    };
    twice(() => sphinx('w', 'l', 'k'));
    const half = grid.slice();
    sphinx('k', 'v', 'y');
    for (let y = 0; y < H; y++) for (let x = 32; x < W; x++) grid[y * W + x] = half[y * W + x];
  },

  function strength() {
    fade(['y', 'q', 'q', 'l']);
    glow(31, 22, 10, 28, 'w');
    hills('v', 90, [0, 66], [12, 56], [26, 68], [44, 52], [62, 64]);
    ground(80, 'h'); box(0, 80, W, 1, 'j');
    twice(() => { for (const [x, y] of [[3, 85], [8, 92], [2, 97]]) { rose(x, y, 'w', 'g'); } });
    endless(26, 10, 'o');
    // her gown and garland
    shape('w', [16, 40], [28, 40], [32, 60], [36, 97], [8, 97], [13, 60]);
    shape('e', [16, 60], [18, 60], [15, 97], [8, 97]);
    line(15, 56, 30, 58, 'h', 2); for (const [x, y] of [[17, 57], [23, 58], [29, 58]]) rose(x, y);
    shape('g', [17, 42], [15, 28], [21, 20], [28, 22], [30, 30], [27, 44]);
    line(16, 40, 14, 54, 'g', 4); line(27, 40, 28, 47, 'g', 3);
    face(23, 23, 's', { shut: true });
    box(18, 21, 10, 2, 'h'); for (const x of [19, 23, 27]) box(x, 20, 2, 2, 'r');
    // the lion
    shape('o', [36, 98], [38, 70], [50, 62], [62, 70], [62, 98]);
    line(60, 74, 62, 60, 'o', 2);
    disc(44, 66, 15, 'b'); rays(44, 66, 12, 18, 14, 'b', 0.25);
    disc(44, 66, 12, 'o'); 
    twice(() => {}); disc(37, 57, 3, 'o'); disc(51, 57, 3, 'o'); dot(37, 57, 'q'); dot(51, 57, 'q');
    disc(44, 66, 9, 'g');
    box(39, 63, 3, 1, 'd'); box(47, 63, 3, 1, 'd');
    oval(44, 71, 5, 4, 'y'); box(42, 68, 5, 2, 'd'); box(43, 70, 3, 1, 'd'); box(44, 71, 1, 2, 'd'); box(41, 73, 3, 1, 'd'); box(45, 73, 3, 1, 'd');
    box(37, 94, 9, 5, 'g'); box(50, 94, 9, 5, 'g'); for (const x of [39, 42, 52, 55]) box(x, 96, 1, 3, 'b');
    // her hands on him
    line(27, 43, 38, 54, 's', 3); line(16, 43, 22, 66, 's', 3); line(22, 66, 36, 74, 's', 3); box(36, 73, 4, 3, 's'); box(37, 53, 4, 3, 's');
  },

  function hermit() {
    fade(['k', 'n', 'p', 'u', 'v']);
    stars('e', [6, 8], [14, 20], [40, 6, true], [56, 14], [30, 14], [50, 26], [8, 36, true], [58, 44], [22, 5], [4, 54], [60, 60]);
    hills('v', 102, [0, 76], [10, 66], [24, 80], [44, 76], [56, 64], [62, 70]);
    shape('e', [10, 66], [5, 72], [10, 71], [14, 73]); shape('e', [56, 64], [51, 70], [56, 69], [60, 70]);
    hills('w', 102, [0, 96], [18, 90], [34, 88], [50, 92], [62, 97]);
    hills('e', 102, [0, 100], [22, 95], [40, 96], [62, 101]);
    glow(16, 43, 7, 23, 'g');
    glow(16, 43, 4, 13, 'y');
    // the cloak
    shape('z', [31, 26], [42, 38], [49, 64], [51, 93], [25, 93], [27, 60], [26, 40]);
    shape('a', [31, 27], [36, 34], [37, 60], [35, 93], [25, 93], [27, 60], [26, 40]);
    line(41, 48, 45, 92, 'n'); line(38, 60, 39, 92, 'n'); line(31, 62, 30, 92, 'z');
    shape('a', [28, 44], [32, 50], [20, 47], [18, 41], [24, 40]);
    shape('z', [24, 24], [33, 19], [42, 27], [43, 42], [37, 44], [26, 42]);
    shape('a', [24, 24], [33, 20], [38, 25], [36, 30], [26, 31]);
    box(26, 29, 10, 9, 's'); box(27, 32, 2, 1, 'd'); box(32, 32, 2, 1, 'd'); box(29, 33, 2, 3, 't');
    shape('w', [25, 37], [36, 37], [36, 46], [31, 60], [26, 47]); box(29, 38, 4, 1, 'e'); line(30, 46, 31, 57, 'e');
    // the staff, and a lantern with a star in it
    box(46, 22, 2, 72, 'g'); box(45, 21, 4, 3, 'o'); box(44, 52, 5, 4, 's');
    box(15, 31, 3, 6, 'o'); disc(16, 32, 2, 'o', 1); box(15, 39, 5, 3, 's');
    shape('o', [11, 40], [16, 35], [21, 40]); box(11, 40, 11, 12, 'o'); box(12, 41, 9, 9, 'y'); box(10, 51, 13, 2, 'o');
    star8(16, 45, 5, 'w', 'w');
    box(15, 34, 4, 3, 's');
  },

  function wheel() {
    fade(['u', 'c', 'c', 'e']);
    twice(() => { cloud(-3, 6, 'w', 'e'); cloud(-6, 9, 'w', 'e'); cloud(-3, 91, 'w', 'e'); cloud(-7, 95, 'w', 'e'); cloud(5, 96, 'w', 'e'); });
    disc(31, 54, 27, 'b'); disc(31, 54, 26, 'o'); disc(31, 54, 24, 'g');
    disc(31, 54, 17, 'b'); disc(31, 54, 16, 'm');
    rays(31, 54, 2, 16, 8, 'g', 0.6);
    disc(31, 54, 10, 'o', 2);
    disc(31, 54, 4, 'y'); disc(31, 54, 2, 'r');
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const x = Math.round(31 + Math.cos(angle) * 20.5);
      const y = Math.round(54 + Math.sin(angle) * 20.5);
      stamp(x - 2, y - 2, i % 2 ? ['..#..', '.###.', '#####', '.###.', '..#..'] : ['.###.', '#...#', '#.#.#', '#...#', '.###.'], { '#': i % 2 ? 'r' : 'p' });
    }
    // a sphinx on top, a snake going down, a jackal coming up
    stamp(22, 11, ['......#####........', '.....#vvvvv#.......', '....#vsssssv#......', '....#vsksksv#......', '....#vsssssv#......', '....#vssrssv#......', '....##vsssv##......', '......uuuuu........', '.....uuuuuuu..u....', '....uuuuuuuuu..u...', '...uuuuuuuuuuu.u...', '...uuu.uuu.uuuuu...', '..cccc.cccc.ccc....'], { '#': 'g' });
    for (let y = 30; y < 84; y++) { const x = Math.round(5 + Math.sin(y / 5) * 2.4 - (y > 70 ? (70 - y) * 0.6 : 0)); box(x - 1, y, 3, 1, y % 4 < 2 ? 'h' : 'j'); }
    stamp(2, 26, ['.hhh..', 'hhkhh.', 'hhhhh.', '.hhh..', 'r.....'], {});
    line(56, 78, 58, 52, 'r', 4); line(52, 84, 56, 78, 'r', 3); line(56, 58, 51, 54, 'r', 2); line(56, 66, 52, 65, 'r', 2);
    stamp(53, 40, ['#....#..', '##..##..', '######..', '#k##k#..', '######..', '.####...', '..##....', '.#####..', '.######.', '.######.', '.######.'], { '#': 'r' });
  },

  function justice() {
    fade(['p', 'v', 'l', 'v']);
    twice(() => {
      box(1, 6, 10, 86, 'a'); box(1, 6, 2, 86, 'w'); box(8, 6, 3, 86, 'z'); box(0, 3, 13, 4, 'e'); box(0, 90, 13, 4, 'e');
      shape('m', [12, 4], [30, 4], [18, 40], [15, 88], [12, 88]); shape('r', [12, 4], [20, 4], [14, 40], [13, 88], [12, 88]);
    });
    box(11, 2, 41, 3, 'g');
    ground(92, 'n'); box(0, 92, W, 1, 'l');
    box(18, 40, 27, 52, 'z');
    shape('r', [23, 44], [39, 44], [46, 64], [49, 94], [13, 94], [16, 64]);
    shape('h', [27, 45], [35, 45], [37, 66], [25, 66]); shape('m', [28, 66], [34, 66], [37, 94], [25, 94]);
    box(29, 48, 5, 5, 'g'); box(30, 49, 3, 3, 'r');
    twice(() => line(22, 66, 19, 93, 'm'));
    // sword up, scales level
    line(23, 48, 15, 58, 'r', 5); box(12, 56, 5, 4, 's');
    box(13, 16, 3, 38, 'w'); box(15, 18, 1, 36, 'a'); dot(14, 15, 'w'); dot(13, 16, 'v'); box(9, 53, 11, 2, 'g'); box(13, 55, 3, 7, 'o'); box(12, 56, 5, 3, 's');
    line(39, 48, 47, 52, 'r', 5); box(46, 50, 4, 4, 's');
    box(48, 53, 1, 7, 'g'); box(38, 59, 21, 2, 'g');
    for (const x of [39, 57]) { line(x, 61, x - 4, 72, 'y'); line(x, 61, x + 4, 72, 'y'); box(x - 5, 72, 11, 1, 'y'); box(x - 4, 73, 9, 2, 'g'); box(x - 2, 75, 5, 1, 'o'); }
    shape('k', [25, 44], [24, 32], [31, 27], [38, 32], [37, 44]);
    face(31, 31, 't');
    box(26, 34, 1, 8, 'k'); box(36, 34, 1, 8, 'k');
    stamp(25, 25, ['#..#..#..#..#', '#.##.###.##.#', '#############', '######c######', '#############'], { '#': 'g' });
  },

  function hanged() {
    fade(['f', 'h', 'j', 'y']);
    // a living tree
    box(28, 0, 7, 12, 'b'); box(4, 9, 55, 6, 'b'); box(4, 9, 55, 1, 't'); box(4, 14, 55, 1, 'd');
    box(4, 9, 5, 93, 'b'); box(54, 9, 5, 93, 'b'); box(8, 15, 1, 87, 'd'); box(58, 15, 1, 87, 'd');
    twice(() => { for (const [x, y] of [[2, 8], [12, 7], [20, 8], [2, 24], [10, 32], [2, 46], [10, 60], [2, 74], [14, 16], [24, 6]]) { oval(x, y, 3, 1, 'f'); oval(x + 1, y - 1, 2, 1, 'j'); } });
    glow(31, 79, 9, 20, 'y');
    rays(31, 79, 9, [17, 14], 16, 'g', 0.14); disc(31, 79, 10, 'y');
    // rope, one straight leg and one crossed
    box(31, 14, 1, 8, 'w'); box(29, 20, 5, 2, 'w');
    box(29, 22, 5, 4, 'd'); box(29, 26, 5, 22, 'r'); box(33, 26, 1, 22, 'm');
    line(31, 48, 42, 40, 'r', 5); line(42, 39, 31, 35, 'r', 4); box(24, 33, 6, 4, 'd');
    // the coat falls toward his head
    shape('u', [26, 46], [37, 46], [39, 64], [36, 70], [26, 70], [23, 64]);
    shape('c', [29, 46], [33, 46], [33, 70], [29, 70]); box(25, 51, 13, 2, 'g');
    for (const y of [56, 60, 64]) box(31, y, 1, 1, 'w');
    twice(() => { line(25, 66, 17, 57, 'u', 4); line(17, 56, 24, 50, 'u', 3); });
    // his face, upside down and calm
    box(30, 70, 3, 4, 's'); oval(31, 78, 4, 5, 's');
    box(28, 78, 2, 1, 'd'); box(33, 78, 2, 1, 'd'); box(30, 75, 3, 1, 'r');
    shape('g', [27, 80], [35, 80], [37, 86], [34, 84], [33, 88], [31, 85], [28, 88], [28, 84], [25, 86]);
  },

  function death() {
    fade(['n', 'p', 'm', 'r', 'g']);
    stars('e', [5, 6], [16, 12], [50, 5], [58, 16, true], [40, 11], [8, 22]);
    // sunrise between two towers
    glow(50, 66, 9, 26, 'y'); disc(50, 66, 8, 'y');
    for (const x of [38, 57]) { box(x, 52, 6, 18, 'p'); box(x - 1, 50, 2, 3, 'p'); box(x + 2, 50, 2, 3, 'p'); box(x + 5, 50, 2, 3, 'p'); box(x + 2, 57, 2, 3, 'y'); }
    hills('v', 102, [0, 72], [24, 68], [44, 70], [62, 69]);
    box(0, 75, W, 6, 'u'); for (let x = 1; x < W; x += 7) box(x, 76 + (x % 3), 4, 1, 'c');
    ground(81, 'n'); box(0, 81, W, 1, 'v');
    // the cloak
    shape('k', [25, 17], [36, 25], [39, 42], [45, 70], [47, 97], [7, 97], [10, 66], [13, 42], [15, 25]);
    shape('z', [25, 17], [15, 25], [13, 42], [10, 66], [7, 97], [10, 97], [14, 66], [17, 42], [18, 27]);
    line(33, 50, 38, 96, 'z'); line(24, 58, 23, 96, 'z');
    // the bones
    oval(26, 32, 6, 7, 'w'); box(23, 37, 7, 5, 'w');
    disc(24, 32, 1, 'k'); disc(29, 32, 1, 'k'); dot(26, 36, 'k'); dot(27, 36, 'k');
    box(23, 39, 7, 1, 'k'); for (const x of [24, 26, 28]) box(x, 38, 1, 4, 'k');
    // his flag: a white rose
    box(11, 14, 2, 84, 'g');
    shape('k', [13, 15], [4, 15], [0, 18], [0, 38], [6, 35], [13, 37]);
    line(0, 38, 6, 35, 'z'); line(6, 35, 13, 37, 'z');
    disc(6, 25, 4, 'w'); disc(6, 25, 2, 'e'); dot(6, 25, 'g'); dot(6, 24, 'w'); dot(2, 29, 'h'); dot(10, 29, 'h'); dot(6, 30, 'h');
    line(20, 52, 13, 57, 'k', 5); for (const y of [55, 57, 59]) box(10, y, 5, 1, 'w');
    // and what grows anyway
    for (const [x, y, color] of [[52, 90, 'r'], [58, 86, 'w'], [4, 92, 'q'], [46, 95, 'y'], [57, 96, 'r']]) { box(x, y, 1, 7, 'h'); dot(x + 1, y + 4, 'j'); dot(x - 1, y + 5, 'j'); rose(x, y - 1, color, 'g'); }
  },

  function temperance() {
    fade(['c', 'e', 'w', 'y']);
    glow(50, 48, 4, 20, 'g'); disc(51, 49, 5, 'y');
    hills('l', 90, [0, 66], [14, 60], [34, 68], [52, 56], [62, 62]);
    ground(76, 'h'); box(0, 76, W, 1, 'j');
    shape('y', [50, 62], [53, 62], [48, 70], [54, 80], [46, 80], [44, 70]);
    // wings
    twice(() => {
      shape('m', [26, 41], [16, 18], [4, 10], [1, 30], [6, 52], [20, 62]);
      shape('r', [25, 41], [16, 21], [6, 14], [4, 30], [9, 49], [20, 58]);
      shape('q', [25, 42], [16, 28], [9, 24], [9, 34], [14, 46], [22, 52]);
      for (const [x1, y1, x2, y2] of [[4, 26, 15, 35], [5, 36, 16, 42], [8, 46, 18, 48]]) line(x1, y1, x2, y2, 'm');
    });
    // robe
    shape('w', [24, 42], [38, 42], [42, 62], [46, 92], [16, 92], [20, 62]);
    twice(() => { shape('e', [20, 64], [22, 64], [21, 92], [16, 92]); line(27, 66, 25, 91, 'e'); });
    shape('o', [31, 46], [36, 54], [26, 54]); box(24, 58, 15, 1, 'g');
    // water going uphill between two cups
    twice(() => { line(24, 45, 17, 56, 'w', 4); });
    line(17, 57, 21, 62, 'w', 4); line(45, 57, 41, 67, 'w', 4);
    for (let i = 0; i <= 18; i++) box(23 + i, Math.round(60 + i * 0.62 - Math.sin((i / 18) * Math.PI) * 3), 1, 3, i % 5 === 0 ? 'w' : i % 2 ? 'c' : 'u');
    cup(18, 60); cup(38, 70);
    box(17, 63, 3, 3, 's'); box(42, 71, 3, 3, 's');
    shape('g', [25, 42], [24, 31], [31, 25], [38, 31], [37, 42]);
    disc(31, 34, 11, 'y', 1);
    face(31, 30, 's', { shut: true }); box(27, 29, 9, 2, 'g'); disc(31, 28, 1, 'o');
    // pool, stones and irises
    shape('u', [0, 90], [62, 88], [62, 101], [0, 101]); for (const [x, y, w] of [[4, 93, 9], [22, 96, 12], [44, 92, 8], [50, 98, 9], [8, 99, 7]]) box(x, y, w, 1, 'c');
    box(25, 91, 5, 2, 's'); box(34, 90, 5, 2, 's');
    for (const [x, y] of [[4, 72], [9, 77], [57, 74]]) { line(x, y + 4, x, 92, 'f'); line(x - 2, 82, x, 91, 'f'); line(x + 2, 80, x, 91, 'f'); stamp(x - 2, y, ['#.#.#', '#####', '.#y#.', '#.#.#'], { '#': 'v' }); }
  },

  function devil() {
    fade(['k', 'k', 'n', 'm', 'r']);
    // wings
    twice(() => {
      shape('m', [27, 40], [20, 20], [3, 10], [0, 30], [0, 50], [6, 44], [11, 54], [16, 47], [22, 56]);
      shape('p', [26, 40], [19, 23], [5, 14], [2, 30], [3, 42], [7, 39], [11, 48], [16, 42], [22, 50]);
      line(19, 22, 7, 40, 'm'); line(20, 24, 12, 48, 'm');
    });
    // horns, ears and goat face
    twice(() => { shape('w', [27, 24], [24, 14], [16, 7], [19, 16], [23, 26]); shape('a', [23, 26], [19, 16], [16, 7], [21, 17], [26, 26]); shape('b', [25, 29], [16, 27], [20, 32], [25, 33]); });
    shape('b', [23, 23], [39, 23], [38, 34], [34, 43], [28, 43], [24, 34]);
    shape('t', [28, 30], [34, 30], [34, 42], [28, 42]);
    twice(() => { box(25, 28, 4, 2, 'y'); dot(27, 28, 'k'); dot(27, 29, 'k'); line(24, 26, 28, 27, 'd'); });
    box(29, 38, 1, 2, 'd'); box(33, 38, 1, 2, 'd'); shape('d', [29, 43], [33, 43], [31, 50]);
    star8(31, 19, 4, 'r');
    // body
    shape('b', [21, 46], [41, 46], [44, 60], [40, 70], [22, 70], [18, 60]);
    twice(() => { line(26, 52, 30, 54, 'd'); line(28, 60, 30, 60, 'd'); });
    line(22, 48, 14, 42, 'b', 5); line(13, 42, 12, 32, 'b', 4); box(10, 27, 5, 5, 't'); for (const x of [10, 12, 14]) box(x, 23, 1, 5, 't');
    line(40, 48, 49, 58, 'b', 5); box(47, 58, 5, 4, 't');
    box(49, 60, 3, 12, 'd'); shape('o', [46, 74], [54, 74], [52, 84], [50, 80], [48, 86]); shape('y', [48, 74], [52, 74], [50, 80]);
    twice(() => { line(26, 68, 18, 74, 'd', 6); box(15, 74, 5, 5, 'd'); });
    // the block, and two loose chains
    box(16, 78, 31, 12, 'z'); box(16, 78, 31, 2, 'a'); disc(31, 85, 3, 'g', 1.5);
    twice(() => {
      for (let i = 0; i <= 8; i++) box(28 - i * 2, Math.round(85 + Math.sin((i / 8) * Math.PI) * 5), 1 + (i % 2), 2, i % 2 ? 'g' : 'o');
    });
    ground(98, 'k');
    const small = (x, skin, hair, robe) => { shape(robe, [x - 2, 87], [x + 2, 87], [x + 5, 101], [x - 5, 101]); oval(x, 83, 3, 3, skin); box(x - 3, 79, 7, 3, hair); dot(x - 3, 78, 'g'); dot(x + 3, 78, 'g'); dot(x - 1, 83, 'k'); dot(x + 1, 83, 'k'); box(x - 2, 87, 5, 1, 'g'); };
    small(9, 's', 'o', 'v'); small(53, 't', 'k', 'l');
  },

  function tower() {
    fade(['k', 'n', 'n', 'p', 'v']);
    cloud(-4, 14, 'v', 'p'); cloud(3, 22, 'p', 'n'); cloud(47, 34, 'v', 'p'); cloud(42, 43, 'p', 'n'); cloud(-6, 60, 'v', 'p'); cloud(50, 66, 'p', 'n');
    glow(31, 34, 10, 28, 'm');
    hills('k', 102, [0, 94], [14, 88], [22, 80], [42, 80], [50, 90], [62, 96]);
    hills('z', 102, [4, 101], [18, 88], [24, 82], [33, 82], [28, 92], [20, 101]);
    // the tower
    shape('a', [20, 38], [42, 38], [44, 88], [18, 88]);
    shape('z', [35, 38], [42, 38], [44, 88], [36, 88]);
    for (let y = 44; y < 87; y += 6) { box(20, y, 23, 1, 'z'); for (let x = 22 + (y % 4) * 2; x < 36; x += 7) box(x, y + 1, 1, 5, 'z'); }
    box(17, 34, 29, 5, 'a'); box(37, 34, 9, 5, 'z'); for (const x of [17, 24, 38, 43]) box(x, 30, 4, 4, x > 36 ? 'z' : 'a');
    // fire at the windows and the top
    for (const [x, y] of [[28, 47], [24, 62], [34, 66]]) { box(x, y, 5, 9, 'k'); box(x + 1, y - 1, 3, 1, 'k'); shape('o', [x, y + 9], [x + 1, y + 2], [x + 2, y + 5], [x + 3, y], [x + 5, y + 9]); box(x + 1, y + 6, 3, 3, 'y'); }
    shape('r', [18, 34], [17, 24], [21, 28], [24, 15], [29, 25], [33, 12], [36, 24], [42, 18], [41, 27], [46, 24], [44, 34]);
    shape('o', [21, 34], [21, 28], [25, 30], [26, 21], [30, 29], [33, 19], [36, 29], [41, 25], [41, 34]);
    shape('y', [25, 34], [27, 28], [30, 32], [33, 26], [36, 34]);
    // the crown, knocked off
    stamp(5, 25, ['.....#....', '#...##..#.', '##.###.##.', '########..', '#######...', 'ooooo.....'], { '#': 'g' });
    // lightning
    shape('y', [62, 0], [54, 0], [44, 13], [49, 13], [36, 30], [55, 11], [50, 11]);
    shape('w', [59, 0], [57, 0], [47, 12], [51, 12], [41, 24], [53, 11], [49, 11]);
    // sparks and stones
    for (const [x, y] of [[12, 42], [8, 52], [50, 48], [54, 58], [13, 68], [49, 74], [10, 80], [53, 24], [12, 14]]) { box(x, y, 1, 3, 'g'); dot(x, y + 3, 'o'); }
    for (const [x, y, s] of [[11, 58, 3], [51, 52, 4], [6, 74, 4], [55, 78, 3], [14, 36, 2]]) { box(x, y, s, s, 'a'); box(x + s - 1, y, 1, s, 'z'); }
    for (const [x, y] of [[8, 98], [52, 98], [44, 94]]) box(x, y, 5, 3, 'z');
  },

  function star() {
    fade(['n', 'p', 'u', 'f', 'h']);
    glow(31, 22, 8, 27, 'v');
    star8(31, 22, 19, 'g'); star8(31, 22, 13, 'y', 'w');
    for (const [x, y] of [[8, 9], [54, 10], [6, 30], [56, 32], [14, 44], [47, 45], [31, 50]]) { star8(x, y, 5, 'w'); }
    stars('e', [18, 5], [44, 4], [2, 19], [60, 21], [21, 50], [40, 55], [3, 52], [59, 52]);
    hills('f', 102, [0, 66], [16, 58], [36, 68], [62, 58]);
    // a tree with a bird in it
    box(54, 58, 2, 18, 'd'); disc(55, 56, 6, 'h'); disc(54, 54, 3, 'j'); stamp(52, 46, ['.##..', '####g', '.##..', '..#..'], { '#': 'r' });
    ground(76, 'h'); box(0, 76, W, 1, 'j');
    shape('u', [0, 88], [26, 86], [34, 94], [62, 96], [62, 101], [0, 101]);
    for (const [x, y, w] of [[3, 91, 8], [14, 95, 11], [2, 98, 9], [30, 99, 12], [48, 98, 9]]) box(x, y, w, 1, 'c');
    // kneeling, a jug in each hand
    shape('w', [27, 65], [36, 65], [38, 76], [46, 82], [46, 89], [25, 89], [24, 82]); shape('e', [27, 76], [29, 76], [38, 86], [46, 86], [46, 89], [25, 89]);
    box(42, 87, 6, 2, 't');
    line(27, 67, 19, 74, 't', 3); line(36, 67, 45, 72, 't', 3);
    shape('b', [26, 72], [25, 58], [31, 53], [37, 58], [39, 74], [35, 70]);
    face(31, 56, 't', { shut: true }); box(27, 55, 9, 2, 'b');
    shape('o', [12, 72], [18, 70], [21, 75], [15, 79]); shape('g', [12, 72], [18, 70], [19, 72], [13, 75]);
    shape('o', [43, 71], [49, 69], [52, 74], [47, 78]); shape('g', [43, 71], [49, 69], [50, 71], [44, 74]);
    line(12, 75, 10, 91, 'c', 2); line(13, 77, 12, 90, 'w'); oval(11, 92, 5, 1, 'e');
    line(52, 74, 54, 88, 'c', 2); line(53, 77, 54, 86, 'w'); box(50, 88, 9, 1, 'c'); box(47, 90, 6, 1, 'c');
    for (const [x, y] of [[4, 82], [20, 82], [59, 83], [51, 93], [40, 92]]) stars(x % 2 ? 'y' : 'q', [x, y, true]);
  },

  function moon() {
    fade(['k', 'n', 'p', 'u', 'l']);
    glow(31, 23, 15, 32, 'v');
    rays(31, 23, 15, [24, 20], 24, 'g', 0.1);
    disc(31, 23, 16, 'g'); disc(31, 23, 14, 'y');
    // a face in profile inside the full circle
    for (let y = 9; y < 38; y++) for (let x = 31; x < 47; x++) if (Math.hypot(x - 31, y - 23) <= 14.3 && Math.hypot(x - 41, y - 23) <= 12.4) dot(x, y, 'e');
    shape('y', [30, 20], [26, 25], [30, 26]); 
    twice(() => {}); box(33, 20, 4, 1, 'v'); box(35, 21, 2, 1, 'v'); line(31, 21, 29, 25, 'o'); box(29, 25, 3, 1, 'o'); box(32, 29, 4, 1, 'm'); box(25, 19, 3, 1, 'b'); box(24, 20, 2, 1, 'b');
    for (const [x, y] of [[12, 40], [21, 45], [31, 43], [41, 45], [50, 40], [26, 51], [36, 51], [16, 52], [46, 52]]) stamp(x - 1, y, ['.#.', '###', '.#.'], { '#': 'g' });
    hills('u', 102, [0, 66], [14, 60], [26, 66], [38, 60], [62, 66]);
    // two towers
    twice(() => { box(1, 44, 11, 34, 'z'); box(1, 44, 7, 34, 'a'); box(0, 40, 13, 5, 'a'); for (const x of [0, 5, 10]) box(x, 37, 3, 3, 'a'); box(4, 52, 3, 5, 'g'); box(0, 45, 12, 1, 'z'); });
    ground(76, 'f'); box(0, 76, W, 1, 'h');
    // the path between them
    shape('y', [30, 62], [32, 62], [28, 70], [36, 78], [38, 90], [25, 90], [30, 79], [25, 70]);
    shape('g', [36, 78], [38, 90], [35, 90], [34, 80]);
    // a dog and a wolf, both howling
    const howl = (color, ear) => stamp(9, 64, ['.........#.....', '.....#..##.....', '.....####......', '.....#k##......', '....#####......', '....####.......', '...#####.......', '...######......', '..#######......', '..#######......', '.########......', '.#######.......', '.###.###.......', '#.##..##.......', '..##..##.......', '..###.###......'], { '#': color, k: ear });
    howl('b', 'y');
    const half = grid.slice();
    twice(() => howl('e', 'k'));
    for (let y = 60; y < 90; y++) for (let x = 0; x < 31; x++) grid[y * W + x] = half[y * W + x];
    // the pool and what crawls out of it
    oval(31, 98, 34, 10, 'u'); for (const [x, y, w] of [[6, 94, 8], [48, 95, 9], [14, 99, 7], [42, 99, 8]]) box(x, y, w, 1, 'c');
    stamp(25, 86, ['.#.......#.', '##.......##', '#.#.....#.#', '.##.#.#.##.', '..##k#k##..', '...#####...', '.#.#####.#.', '..#######..', '.#.#####.#.', '..#.###.#..', '....###....', '...#####...'], { '#': 'r' });
  },

  function sun() {
    fade(['c', 'c', 'e', 'y']);
    glow(31, 26, 16, 34, 'y');
    rays(31, 26, 14, 30, 8, 'g', 0.2); rays(31, 26, 14, 25, 8, 'o', 0.2, 0.5);
    sunFace(31, 26, 15);
    // sunflowers over a wall
    for (const [x, y] of [[5, 62], [16, 58], [46, 58], [57, 62]]) { box(x, y + 4, 1, 14, 'f'); oval(x - 2, y + 9, 2, 1, 'h'); oval(x + 2, y + 11, 2, 1, 'h'); rays(x, y, 2, 7, 10, 'g', 0.4); disc(x, y, 4, 'g'); disc(x, y, 3, 'b'); dot(x, y, 'd'); dot(x - 1, y - 1, 'o'); dot(x + 1, y + 1, 'd'); }
    box(0, 72, W, 16, 'a'); box(0, 72, W, 2, 'w'); for (const y of [78, 83]) box(0, y, W, 1, 'z'); for (let y = 74; y < 88; y += 5) for (let x = (y % 2) * 5 + 2; x < W; x += 10) box(x, y, 1, 4, 'z');
    ground(88, 'h'); box(0, 88, W, 1, 'j');
    // a white horse and a child with a red banner
    shape('w', [19, 78], [42, 77], [46, 82], [44, 90], [20, 90], [17, 84]);
    shape('w', [20, 84], [10, 76], [13, 66], [18, 65], [26, 78]);
    shape('w', [18, 64], [16, 71], [7, 77], [5, 73], [11, 66]);
    dot(12, 70, 'k'); dot(7, 74, 'k'); shape('w', [15, 66], [15, 61], [18, 65]);
    for (const x of [20, 25, 38, 42]) { box(x, 88, 3, 11, x === 25 || x === 38 ? 'e' : 'w'); box(x, 98, 3, 2, 'z'); }
    shape('e', [22, 88], [42, 88], [42, 90], [22, 90]);
    line(19, 65, 25, 77, 'q', 3); line(45, 80, 50, 92, 'q', 3); line(10, 73, 24, 73, 'r');
    shape('u', [27, 66], [35, 66], [36, 78], [26, 78]); line(32, 77, 30, 86, 't', 3); box(27, 86, 4, 2, 'd');
    line(28, 68, 22, 72, 't', 2); line(34, 67, 41, 62, 't', 2);
    face(31, 54, 't'); shape('k', [26, 59], [26, 54], [31, 51], [36, 54], [36, 59], [35, 57], [27, 57]); stars('g', [27, 54, true], [31, 52, true], [35, 54, true]);
    box(41, 40, 1, 36, 'd'); shape('r', [42, 40], [56, 43], [60, 40], [59, 54], [52, 57], [42, 53]); line(46, 44, 46, 53, 'm'); line(53, 44, 53, 55, 'm');
    for (const [x, y] of [[4, 93], [12, 97], [54, 95], [59, 91], [33, 96]]) stars(x % 2 ? 'w' : 'q', [x, y, true]);
  },

  function judgement() {
    fade(['u', 'c', 'e', 'q', 'l']);
    glow(31, 16, 10, 30, 'y');
    rays(31, 16, 10, [34, 26], 18, 'y', 0.1);
    twice(() => { shape('v', [27, 28], [16, 8], [3, 3], [2, 20], [10, 32], [26, 36]); shape('e', [26, 29], [16, 12], [6, 7], [6, 19], [13, 29], [25, 33]); line(6, 15, 16, 22, 'l'); line(8, 23, 18, 28, 'l'); });
    shape('u', [25, 25], [37, 25], [40, 38], [22, 38]);
    shape('g', [26, 24], [25, 12], [31, 7], [37, 12], [36, 24]); face(31, 11, 's', { shut: true }); box(27, 10, 9, 2, 'g');
    cloud(4, 35, 'w', 'e'); cloud(18, 36, 'w', 'e'); cloud(31, 36, 'w', 'e'); cloud(43, 35, 'w', 'e');
    // trumpet and flag
    line(31, 22, 43, 46, 'g', 2); shape('g', [40, 45], [46, 42], [51, 51], [40, 55]); line(40, 55, 51, 51, 'o', 2);
    line(36, 27, 35, 31, 's', 3);
    shape('w', [35, 34], [22, 41], [25, 54], [39, 45]); line(25, 46, 37, 40, 'r', 2); line(28, 39, 32, 49, 'r', 2);
    hills('l', 90, [0, 72], [10, 62], [20, 70], [34, 60], [48, 70], [62, 60]);
    shape('w', [10, 62], [6, 67], [10, 66], [13, 66]); shape('w', [34, 60], [30, 65], [34, 64], [38, 65]);
    ground(80, 'u'); for (let i = 0; i < 12; i++) box((i * 23) % 58, 82 + ((i * 7) % 19), 6, 1, 'c');
    // three people standing up out of the past
    const riser = (x, top, skin, hair, robe) => {
      shape(robe, [x - 4, top + 11], [x + 4, top + 11], [x + 5, 95], [x - 5, 95]);
      line(x - 4, top + 13, x - 8, top + 1, skin, 2); line(x + 4, top + 13, x + 8, top + 1, skin, 2);
      face(x, top, skin); box(x - 4, top, 9, 3, hair); box(x - 4, top + 2, 1, 4, hair); box(x + 4, top + 2, 1, 4, hair);
    };
    riser(31, 66, 't', 'k', 'g'); riser(11, 70, 's', 'b', 'w'); riser(51, 70, 't', 'd', 'q');
    for (const x of [1, 21, 41]) { box(x, 92, 21, 9, 'z'); box(x, 92, 20, 7, 'a'); box(x, 92, 20, 1, 'w'); }
  },

  function world() {
    fade(['u', 'v', 'l', 'q']);
    glow(31, 51, 14, 40, 'e');
    // four corners: a star, a bird, a bull, a lion
    star8(7, 8, 7, 'y', 'w');
    stamp(50, 2, ['...###....', '..#k###...', 'gg######..', '.g######..', '...#####..', '..#######.', '.#########', '##########', '#.######.#'], { '#': 'w' });
    stamp(1, 90, ['w.........w', 'ww.......ww', '.wwtttttww.', '..ttttttt..', '.ttktttktt.', '..ttttttt..', '...qqqqq...', '...qdqdq...', '...qqqqq...'], {});
    disc(56, 95, 6, 'b'); disc(56, 95, 4, 'g'); dot(54, 94, 'd'); dot(58, 94, 'd'); box(55, 96, 3, 1, 'd'); dot(56, 97, 'd'); dot(51, 89, 'b'); dot(61, 89, 'b');
    // the wreath
    oval(31, 51, 25, 41, 'f', 5);
    for (let i = 0; i < 44; i++) {
      const angle = (i / 44) * Math.PI * 2;
      const [x, y] = [31 + Math.cos(angle) * 22.5, 51 + Math.sin(angle) * 38.5];
      const lean = Math.cos(angle) > 0 ? 1 : -1;
      line(Math.round(x), Math.round(y), Math.round(x + lean * 3 * (i % 2 ? 1 : -1)), Math.round(y - 3), i % 2 ? 'j' : 'h', 2);
    }
    for (const y of [11, 90]) { line(25, y - 3, 37, y + 3, 'r', 2); line(37, y - 3, 25, y + 3, 'r', 2); }
    // the dancer
    line(33, 66, 31, 84, 't', 3); line(29, 66, 37, 74, 't', 3); line(37, 74, 31, 77, 't', 3); box(29, 84, 5, 2, 't');
    shape('r', [26, 41], [36, 41], [35, 52], [39, 69], [24, 69], [28, 52]); shape('m', [34, 52], [35, 52], [39, 69], [36, 69]); box(27, 52, 9, 1, 'g');
    line(27, 43, 18, 50, 't', 3); line(18, 50, 16, 43, 't', 2); line(36, 43, 45, 49, 't', 3); line(45, 49, 47, 42, 't', 2);
    box(15, 35, 2, 13, 'w'); box(47, 35, 2, 13, 'w');
    shape('v', [20, 48], [24, 50], [21, 62], [25, 76], [20, 72], [17, 60]); shape('v', [43, 48], [46, 50], [46, 62], [40, 78], [41, 64]);
    shape('k', [26, 42], [25, 30], [31, 26], [37, 30], [36, 42]); face(31, 29, 't'); box(27, 28, 9, 2, 'h'); dot(29, 28, 'y'); dot(33, 28, 'y');
  },
];

/* the card around the picture */

const NUMERALS = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'];
const LETTERS = {
  0: ['.##.', '#..#', '#..#', '#..#', '#..#', '.##.'],
  I: ['#', '#', '#', '#', '#', '#'],
  V: ['#...#', '#...#', '#...#', '.#.#.', '.#.#.', '..#..'],
  X: ['#...#', '.#.#.', '..#..', '..#..', '.#.#.', '#...#'],
};

// Rows of colors, one per pixel. null is a missing corner.
function finish(picture, height, numeral) {
  const rows = Array.from({ length: HEIGHT }, () => Array(WIDTH).fill(COLORS.w));
  const put = (x, y, letter) => { rows[y][x] = letter && COLORS[letter]; };
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const across = Math.min(x, WIDTH - 1 - x);
      const down = Math.min(y, HEIGHT - 1 - y);
      if (across + down < 2) put(x, y, null);
      else if (!across || !down || across + down === 2) put(x, y, 'p');
    }
  }
  for (let y = 0; y < height; y++) for (let x = 0; x < W; x++) put(x + EDGE, y + EDGE, picture[y * W + x]);
  if (numeral) {
    const wide = [...numeral].reduce((sum, letter) => sum + LETTERS[letter][0].length + 1, -1);
    let left = Math.round((WIDTH - wide) / 2);
    for (const letter of numeral) {
      LETTERS[letter].forEach((row, j) => [...row].forEach((mark, i) => { if (mark === '#') put(left + i, EDGE + H + 3 + j, 'p'); }));
      left += LETTERS[letter][0].length + 1;
    }
  }
  return rows;
}

export function drawCard(number) {
  grid = Array(W * H).fill('k');
  SCENES[number]();
  return finish(grid, H, NUMERALS[number]);
}

// The back looks the same either way up, so it never gives a reversed card away.
export function drawBack() {
  const tall = HEIGHT - EDGE * 2;
  const back = [];
  const cy = (tall - 1) / 2;
  for (let y = 0; y < tall; y++) {
    for (let x = 0; x < W; x++) {
      const dx = Math.abs(x - MID);
      const dy = Math.abs(y - cy);
      const edge = Math.min(MID - dx, cy - dy);
      const far = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      const beam = 15 + 7 * Math.abs(Math.cos(angle * 4)) ** 3;
      const [i, j] = dx + dy > 0 ? [Math.round(dx), Math.floor(dy)] : [0, 0];
      let color = 1 - far / 62 > grain(i, j) ? 'v' : 'p';
      if (edge === 1 || edge === 3) color = edge === 1 ? 'g' : 'n';
      else if (far < beam && far > 12) color = 'g';
      else if (far <= 12) color = far > 10.6 ? 'n' : Math.hypot(dx, dy * 1.9) < 9 ? (far < 2.4 ? 'k' : far < 4.6 ? 'g' : 'w') : 'p';
      else if ((i + j) % 12 === 0 && (Math.abs(i - j)) % 12 === 0 && edge > 5) color = 'y';
      back.push(color);
    }
  }
  return finish(back, tall);
}

// Paints a card onto a canvas, one canvas pixel for each of its own.
export function paint(canvas, rows) {
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d');
  rows.forEach((row, y) => row.forEach((color, x) => {
    if (!color) return;
    context.fillStyle = color;
    context.fillRect(x, y, 1, 1);
  }));
}
