// The sky behind every page: a gradient drawn in a few flat colors with an
// ordered dither, plus stars. It is a plain script that runs before the page is
// painted, so moving between pages never flashes an empty background.
(() => {
  const canvas = document.getElementById('sky');
  const context = canvas.getContext('2d', { alpha: false });
  const root = document.documentElement;
  const live = window.skyWeather; // only on the outfits page, see sky-weather.js
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const MAX_CELLS = 130_000; // bigger pixels on huge screens instead of more work

  // From the bottom of the sky to the top. The last step only appears under the pointer.
  const PALETTES = {
    night: ['#000000', '#0e0419', '#1d0832', '#2c0c4b', '#3a1063', '#4d1c7e'],
    day: ['#f4ecd8', '#efe5d9', '#e9dcdb', '#e2d2df', '#d9c6e4', '#cbb2e2'],
  };
  const STARS = { bright: '#f4ecd8', dim: '#8d7a9d' };
  const TOP = 4; // the step the gradient starts from

  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const pack = ([r, g, b]) => (255 << 24) | (b << 16) | (g << 8) | r;
  const colors = Object.fromEntries(Object.entries(PALETTES).map(([name, list]) => [name, list.map((hex) => pack(rgb(hex)))]));
  const bright = pack(rgb(STARS.bright));
  const dim = pack(rgb(STARS.dim));
  const cloudColors = { '#': '#fffdf8', '-': '#e2d3ec' };
  const birdColor = pack(rgb('#8a6dab'));

  // The 8 by 8 Bayer matrix: an even spread of thresholds between 0 and 1.
  const bayer = new Float32Array(64);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      let value = 0;
      for (let bit = 0; bit < 3; bit++) {
        const a = (x >> bit) & 1;
        const b = (y >> bit) & 1;
        value += (((a ^ b) << 1) | b) << (2 * (2 - bit));
      }
      bayer[y * 8 + x] = (value + 0.5) / 64;
    }
  }

  // The same stars on every page and every visit.
  function random(seed) {
    let state = seed;
    return () => {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  let cell = 4;
  let width = 0;
  let height = 0;
  let image;
  let pixels;
  let stars = [];
  let clouds = [];
  let placed = [];
  function recall() {
    try { placed = JSON.parse(localStorage.getItem('stars')) || []; } catch { /* none kept */ }
  }
  recall();

  let sky = root.dataset.sky === 'day' ? 'day' : 'night';
  let change = null; // { from, x, y, start } while one sky wipes over the other
  let meteor = null;
  let nextMeteor = performance.now() + 6000;
  let satellite = null;
  let nextSatellite = performance.now() + 20_000 + Math.random() * 40_000;
  let flock = null;
  let nextFlock = performance.now() + 3500;
  const pointer = { x: 0, y: 0, toX: 0, toY: 0, glow: 0, toGlow: 0 };

  function resize() {
    const w = innerWidth;
    const h = innerHeight;
    cell = Math.max(3, Math.ceil(Math.sqrt((w * h) / MAX_CELLS)));
    width = Math.ceil(w / cell);
    height = Math.ceil(h / cell);
    for (const sheet of [canvas, front]) {
      sheet.width = width;
      sheet.height = height;
      sheet.style.width = `${width * cell}px`;
      sheet.style.height = `${height * cell}px`;
    }
    image = context.createImageData(width, height);
    pixels = new Uint32Array(image.data.buffer);

    clouds = makeClouds();
    const next = random(7);
    stars = Array.from({ length: Math.round((w * h) / 11_250) }, () => {
      const x = next();
      const margin = w > 900 && (x < 0.23 || x > 0.77);
      return {
        x,
        y: next() ** 1.25, // thinner towards the horizon
        // A little smaller and fainter towards the middle, where the page is.
        size: next() > (margin ? 0.82 : 0.92) ? 1 : 0,
        faint: next() > (margin ? 0.55 : 0.42),
        beat: 0.12 + next() * 0.33, // one slow breath takes 14 to 52 seconds
        shift: next() * 6.283,
      };
    });
    paint(performance.now());
  }

  // Stars stay out from behind words, where they would read as stray dots, but
  // show everywhere around them: only the lines of text themselves are covered.
  // Clothes on the rack are left out, as they slide by: the stars stay put and
  // the clothes pass in front of them.
  const THINGS = '.site-main :is(button:not(.hung), input, select, img:not(.hung img), .rack-name, #cells)';
  const range = document.createRange();
  let words = [];
  function findWords() {
    words = [];
    const cover = ({ left, top, right, bottom }) => {
      if (right > left && bottom > 0 && top < innerHeight) {
        words.push([left / cell - 3, top / cell - 2, right / cell + 2, bottom / cell + 1]);
      }
    };
    for (const element of document.querySelectorAll(THINGS)) cover(element.getBoundingClientRect());
    for (const element of document.querySelectorAll('.site-header, .site-main')) {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        if (!walker.currentNode.data.trim()) continue;
        range.selectNodeContents(walker.currentNode);
        [...range.getClientRects()].forEach(cover);
      }
    }
  }
  const covered = (x, y) => words.some(([left, top, right, bottom]) => x > left && x < right && y > top && y < bottom);

  function dot(x, y, color) {
    if (x >= 0 && x < width && y >= 0 && y < height) pixels[y * width + x] = color;
  }

  function paint(now) {
    const seconds = still.matches ? 0 : Date.now() / 1000;
    const drift = seconds * 0.05;
    const { now: tones, before: oldTones } = live ? live.palettes(colors) : { now: colors, before: colors };
    const settled = live ? live.reach(now) : 1;
    const to = tones[sky];
    const from = change && tones[change.from];
    const toOld = oldTones[sky];
    const fromOld = change && oldTones[change.from];
    const reach = change ? ((now - change.start) / 900) ** 1.6 * Math.hypot(width, height) * 1.15 : 0;
    const glowSize = 130 / cell;
    const px = pointer.x / cell;
    const py = pointer.y / cell;

    // Slow haze: a few waves of different sizes, worked out per block of 4.
    const size = cell / 400;
    for (let y = 0; y < height; y++) {
      const base = (1 - y / height) * TOP;
      const hazy = Math.min(1, (1 - y / height) * 1.6);
      const row = (y & 7) * 8;
      const dy = y - py;
      const v = y * size;
      let haze = 0;
      for (let x = 0; x < width; x++) {
        if ((x & 3) === 0) {
          const u = x * size;
          haze = (Math.sin(u * 1.7 + v * 2.3 + drift) + Math.sin(u * 3.1 - v * 4.7 - drift * 1.4 + 2) * 0.6
            + Math.sin(u * 6.3 + v * 5.1 + drift * 0.8 + 4) * 0.35) * 0.5 * hazy;
        }
        let level = base + haze;
        if (pointer.glow > 0.01) {
          const near = 1 - Math.hypot(x - px, dy) / glowSize;
          if (near > 0) level += near * near * 2.2 * pointer.glow;
        }
        const grain = bayer[row + (x & 7)];
        const step = Math.max(0, Math.min(5, Math.floor(level + grain)));
        let palette = grain < settled ? to : toOld;
        if (from && Math.hypot(x - change.x, y - change.y) + grain * 26 > reach) palette = grain < settled ? from : fromOld;
        pixels[y * width + x] = palette[step];
      }
    }

    // During a change, part of the sky is still the old one.
    const isNight = (x, y) => {
      if (!change) return sky === 'night';
      const passed = Math.hypot(x - change.x, y - change.y) < reach;
      return passed === (sky === 'night');
    };
    const isDay = (x, y) => !isNight(x, y);
    frontContext.clearRect(0, 0, width, height);
    if (sky === 'night' || change || live?.needsWords) findWords();
    if (!live && (sky === 'day' || change)) paintClouds(seconds, isDay);
    if (flock) paintFlock(now, isDay);
    if (sky === 'night' || change) {
      const shown = live ? Math.round(stars.length * live.stars) : stars.length;
      for (const star of stars.slice(0, shown)) {
        const x = Math.floor(star.x * width);
        const y = Math.floor(star.y * height);
        const pulse = still.matches ? 1 : Math.sin(seconds * star.beat + star.shift);
        if (!isNight(x, y) || covered(x, y)) continue;
        glow(x, y, star.faint ? dim : bright, (pulse + 0.95) / 0.7);
        if (star.size) glowPlus(x, y, 1, dim, (pulse + 0.4) / 0.7);
      }
      for (const star of shown ? placed : []) {
        const x = Math.floor(star[0] * width);
        const y = Math.floor(star[1] * height);
        if (!isNight(x, y) || covered(x, y)) continue;
        const pulse = still.matches ? 1 : Math.sin(seconds * 0.4 + star[0] * 40);
        dot(x, y, bright);
        plus(x, y, 1, bright);
        glowPlus(x, y, 2, dim, (pulse + 0.35) / 0.7);
      }
      if (meteor) {
        // Edge to edge in under two seconds, with a tail that thins out behind it.
        const tail = Math.max(24, Math.round(width * 0.16));
        const head = ((now - meteor.start) / 1700) * (width + tail);
        for (let i = 0; i < tail; i++) {
          const along = Math.floor(head) - i;
          const x = meteor.way > 0 ? along : width - 1 - along;
          const y = Math.round(meteor.y + (along / width) * meteor.drop);
          if (!isNight(x, y) || i / tail > bayer[(y & 7) * 8 + (x & 7)] + 0.35) continue;
          dot(x, y, i < tail * 0.35 ? bright : dim);
          if (i === 1) plus(x, y, 1, bright);
        }
        if (head > width + tail) meteor = null;
      }
      if (satellite) paintSatellite(now, isNight);
    }
    if (live) {
      const sun = document.getElementById('moon')?.getBoundingClientRect();
      live.paint({
        now, seconds, width, height, cell, shapes: CLOUDS, widest: CLOUD_SPAN, dot, plus, isNight, covered,
        grain: (x, y) => bayer[(y & 7) * 8 + (x & 7)],
        over: (x, y, color) => paintOver(sun, x, y, color),
      });
    }
    context.putImageData(image, 0, 0);
  }

  function plus(x, y, far, color) {
    dot(x - far, y, color);
    dot(x + far, y, color);
    dot(x, y - far, color);
    dot(x, y + far, color);
  }

  // A pixel let through onto the sky by an amount from 0 to 1, so stars fade
  // instead of switching on and off.
  function glow(x, y, color, amount) {
    if (amount <= 0 || x < 0 || x >= width || y < 0 || y >= height) return;
    if (amount >= 1) {
      dot(x, y, color);
      return;
    }
    const under = pixels[y * width + x];
    let mixed = 255 << 24;
    for (const shift of [0, 8, 16]) {
      const a = (under >> shift) & 255;
      mixed |= Math.round(a + (((color >> shift) & 255) - a) * amount) << shift;
    }
    pixels[y * width + x] = mixed;
  }

  function glowPlus(x, y, far, color, amount) {
    glow(x - far, y, color, amount);
    glow(x + far, y, color, amount);
    glow(x, y - far, color, amount);
    glow(x, y + far, color, amount);
  }

  // Flat clouds, one mark per pixel: # is the cloud, - the line of shade under it.
  const CLOUDS = [
    [
      '....####.....',
      '..########...',
      '.##########..',
      '############.',
      '#############',
      '.-----------.',
    ],
    [
      '......####........',
      '....########......',
      '...##########.....',
      '..############.##.',
      '.#################',
      '##################',
      '##################',
      '.----------------.',
    ],
    [
      '.........#####............',
      '.......#########..........',
      '......###########..##.....',
      '..###.#################...',
      '.######################...',
      '.#######################..',
      '#########################.',
      '##########################',
      '##########################',
      '.------------------------.',
    ],
  ].map((rows) => rows.flatMap((row, y) => [...row].flatMap((mark, x) => (cloudColors[mark]
    ? [{ x, y, shade: mark === '-', color: cloudColors[mark], packed: pack(rgb(cloudColors[mark])) }] : []))));
  const CLOUD_SPAN = 28; // a little more than the widest one

  function makeClouds() {
    const next = random(21);
    const count = Math.max(3, Math.round(width / 48));
    const span = width + CLOUD_SPAN; // they leave fully before coming back round
    // Where the sun sits, so that every third cloud can cross it.
    const wide = innerWidth > 900;
    const sun = (wide ? 94 : 49) / cell;
    const shapes = wide ? [1, 0, 2, 0] : [0, 1, 0];
    return Array.from({ length: count }, (_, i) => shapes[i % shapes.length]).map((shape, i) => ({
      cells: CLOUDS[shape],
      start: ((i + next() * 0.7) / count) * span,
      y: Math.round(i % 3 === 0 ? sun - 10 + next() * 14 : height * (0.06 + next() * 0.44)),
      span,
      speed: 1.2 + shape * 0.5, // the bigger, the nearer, the faster
    }));
  }

  // The sun is part of the page, above the sky, so the bits of cloud that cross
  // it are drawn a second time on a sheet above the page.
  const front = document.createElement('canvas');
  const frontContext = front.getContext('2d');
  front.className = 'sky sky-front';
  front.setAttribute('aria-hidden', 'true');
  document.body.append(front);

  function paintClouds(seconds, isDay) {
    const sun = document.getElementById('moon')?.getBoundingClientRect();
    for (const cloud of clouds) {
      const left = Math.floor((cloud.start + seconds * cloud.speed) % cloud.span) - CLOUD_SPAN;
      for (const mark of cloud.cells) {
        const x = left + mark.x;
        const y = cloud.y + mark.y;
        if (!isDay(x, y)) continue;
        dot(x, y, mark.packed);
        paintOver(sun, x, y, mark.color);
      }
    }
  }

  function paintOver(sun, x, y, color) {
    if (sun && x * cell > sun.left - cell * 2 && x * cell < sun.right + cell
      && y * cell > sun.top - cell * 2 && y * cell < sun.bottom + cell) {
      frontContext.fillStyle = color;
      frontContext.fillRect(x, y, 1, 1);
    }
  }

  // A satellite: two panels, a body between them and a light that blinks. Unlike
  // the stars it shows behind words, or it would blink out on its way across.
  const SATELLITE = ['##.#.##', '##+++##', '##.#.##'];

  function paintSatellite(now, isNight) {
    const gone = (now - satellite.start) / 1000;
    const along = gone * 9 - 4; // cells a second
    if (along > width + 4) {
      satellite = null;
      return;
    }
    const left = Math.round(satellite.way > 0 ? along : width - along) - 3;
    const top = Math.round(satellite.y + (along / width) * satellite.drop) - 1;
    SATELLITE.forEach((row, dy) => [...row].forEach((mark, dx) => {
      const x = left + dx;
      const y = top + dy;
      if (mark !== '.' && isNight(x, y)) dot(x, y, mark === '+' ? bright : dim);
    }));
    const x = left + 3;
    if (gone % 1.6 < 0.25 && isNight(x, top - 1)) dot(x, top - 1, bright);
  }

  // Wing beats, drawn around the middle of the bird. Distant birds are smaller.
  const WINGS = {
    near: [
      [[-3, -2], [-2, -1], [-1, 0], [0, 1], [1, 0], [2, -1], [3, -2]],
      [[-3, 0], [-2, -1], [-1, -1], [0, 0], [1, -1], [2, -1], [3, 0]],
      [[-3, 1], [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [3, 1]],
      [[-3, 0], [-2, -1], [-1, -1], [0, 0], [1, -1], [2, -1], [3, 0]],
    ],
    far: [
      [[-2, -1], [-1, 0], [0, 1], [1, 0], [2, -1]],
      [[-2, 0], [-1, -1], [0, 0], [1, -1], [2, 0]],
      [[-2, 1], [-1, 0], [0, 0], [1, 0], [2, 1]],
      [[-2, 0], [-1, -1], [0, 0], [1, -1], [2, 0]],
    ],
  };

  // A loose V behind a leader, crossing the upper sky one way or the other.
  function gatherFlock(now) {
    const near = Math.random() < 0.5;
    const gap = near ? 9 : 6;
    const count = (near ? 5 : 7) + Math.floor(Math.random() * 5);
    const birds = Array.from({ length: count }, (_, i) => {
      const rank = Math.ceil(i / 2);
      return {
        back: rank * gap + Math.random() * 3,
        aside: (i % 2 ? 1 : -1) * rank * gap * 0.55 + Math.random() * 3,
        beat: 5 + Math.random() * 1.5,
        shift: Math.random() * 4,
      };
    });
    return {
      birds,
      wings: near ? WINGS.near : WINGS.far,
      speed: near ? 34 : 22, // cells a second
      way: Math.random() < 0.5 ? 1 : -1,
      y: height * (0.14 + Math.random() * 0.36),
      length: Math.max(...birds.map((bird) => bird.back)) + 8,
      start: now,
    };
  }

  function paintFlock(now, isDay) {
    const gone = (now - flock.start) / 1000;
    const lead = gone * flock.speed - 4;
    if (lead - flock.length > width) {
      flock = null;
      return;
    }
    for (const bird of flock.birds) {
      const along = lead - bird.back;
      const x = Math.round(flock.way > 0 ? along : width - along);
      const y = Math.round(flock.y + bird.aside - gone * 0.6 + Math.sin(gone * 1.1 + bird.shift) * 1.5);
      if (!isDay(x, y)) continue;
      const wings = flock.wings[Math.floor(gone * bird.beat + bird.shift) % 4];
      for (const [dx, dy] of wings) dot(x + dx, y + dy, birdColor);
    }
  }

  let last = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const moving = Math.abs(pointer.toX - pointer.x) + Math.abs(pointer.toY - pointer.y) > 1
      || Math.abs(pointer.toGlow - pointer.glow) > 0.01;
    const busy = change || (!still.matches && (moving || meteor || flock));
    if (still.matches && !busy) return;
    if (now - last < (busy ? 30 : live?.pace ?? 110)) return;
    const pace = 1 - Math.exp(-Math.min(200, now - last) / 110);
    last = now;
    pointer.x += (pointer.toX - pointer.x) * pace;
    pointer.y += (pointer.toY - pointer.y) * pace;
    pointer.glow += (pointer.toGlow - pointer.glow) * pace;
    if (now > nextMeteor) {
      if (sky === 'night' && live?.dry !== false) {
        meteor = {
          way: Math.random() < 0.3 ? 1 : -1,
          y: height * Math.random() * 0.3,
          drop: Math.min(height * 0.5, width * 0.9) * (0.6 + Math.random() * 0.4),
          start: now,
        };
      }
      nextMeteor = now + 14_000 + Math.random() * 20_000;
    }
    if (now > nextSatellite && !satellite) {
      if (sky === 'night' && !still.matches && live?.dry !== false) {
        satellite = {
          way: Math.random() < 0.5 ? 1 : -1,
          y: height * (0.08 + Math.random() * 0.25),
          drop: height * (Math.random() - 0.5) * 0.12,
          start: now,
        };
      }
      nextSatellite = now + 90_000 + Math.random() * 90_000;
    }
    if (now > nextFlock && !flock) {
      if (sky === 'day' && !still.matches && live?.dry !== false) flock = gatherFlock(now);
      nextFlock = now + 18_000 + Math.random() * 27_000;
    }
    if (change && now - change.start > 1000) {
      change = null;
      if (sky === 'night') flock = null;
      else satellite = null;
    }
    paint(now);
  }

  addEventListener('resize', () => { flock = null; resize(); });
  addEventListener('storage', (event) => { if (event.key === 'stars' || event.key === null) { placed = []; recall(); paint(performance.now()); } });
  if (matchMedia('(hover: hover)').matches) {
    addEventListener('pointermove', (event) => {
      if (!pointer.toGlow && pointer.glow < 0.05) {
        pointer.x = event.clientX;
        pointer.y = event.clientY;
      }
      pointer.toX = event.clientX;
      pointer.toY = event.clientY;
      pointer.toGlow = 1;
    }, { passive: true });
    root.addEventListener('pointerleave', () => { pointer.toGlow = 0; });
  }

  window.sky = {
    get now() { return sky; },
    // Wipes to the other sky, outwards from a point on the screen.
    set(next, x, y) {
      if (next === sky) return;
      change = still.matches ? null : { from: sky, x: x / cell, y: y / cell, start: performance.now() };
      sky = next;
      if (next === 'day') nextFlock = Math.min(nextFlock, performance.now() + 4000);
      paint(performance.now());
    },
    // Leaves a star where someone clicked. Kept in their browser, oldest dropped first.
    place(x, y) {
      recall(); // another tab may have added some
      placed = [...placed, [x / innerWidth, y / innerHeight].map((n) => Number(n.toFixed(4)))].slice(-80);
      try { localStorage.setItem('stars', JSON.stringify(placed)); } catch { /* only for this page, then */ }
      paint(performance.now());
    },
    clear() {
      placed = [];
      try { localStorage.removeItem('stars'); } catch { /* nothing was kept */ }
      paint(performance.now());
    },
    repaint: () => paint(performance.now()),
    get placed() { return placed.length; },
  };

  resize();
  requestAnimationFrame(frame);
  if (still.matches) {
    // Nothing else repaints a still sky once there are words to avoid.
    const settle = () => paint(performance.now());
    addEventListener('load', settle);
    addEventListener('scroll', settle, { passive: true });
  }
})();
