// Dresses the sky in the weather outside: clouds, fog, rain, snow and lightning.
// Only the outfits page loads this. sky.js draws the sky itself and calls paint().
(() => {
  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const KEPT = 'outfits-sky';
  const KEPT_FOR = 30 * 60 * 1000;
  const DISSOLVE = 1200;

  const pack = (hex) => (255 << 24) | (parseInt(hex.slice(5, 7), 16) << 16)
    | (parseInt(hex.slice(3, 5), 16) << 8) | parseInt(hex.slice(1, 3), 16);
  const ink = (day, night) => ({ day: { hex: day, packed: pack(day) }, night: { hex: night, packed: pack(night) } });

  // The same skies with the color drained out. The first step stays as it is,
  // because the foot of the page is painted in it.
  const GREY = {
    night: ['#000000', '#0b0810', '#16121d', '#211b2b', '#2c2538', '#3a3249'].map(pack),
    day: ['#f4ecd8', '#ebe4da', '#dfdadb', '#d1cdd7', '#c2bed0', '#b0acc3'].map(pack),
  };
  const CLOUD = ink('#fffdf8', '#52456a');
  const SHADE = ink('#e2d3ec', '#3a2f4f');
  const RAIN_CLOUD = ink('#e6e2ea', '#453b57');
  const RAIN_SHADE = ink('#a9a3bb', '#2f283e');
  const RAIN = ink('#8c84b0', '#7d7199');
  const SNOW = ink('#fffefb', '#e4dcea');
  const SNOW_EDGE = ink('#a89dc2', '#6d6184');
  const FOG = ink('#f8f4ee', '#393246');
  const BOLT = ink('#f6bd55', '#f4ecd8');

  function random(seed) {
    let state = seed;
    return () => {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const CLEAR = { sky: 'clear', cover: 0, amount: 0, wind: 0 };

  // What there is to draw for one kind of weather. The parts that depend on the
  // size of the screen are made when it is first painted.
  function dress(weather) {
    const { sky, cover, amount, wind } = weather;
    const snow = sky === 'snowing';
    const wet = ['drizzling', 'raining', 'stormy'].includes(sky);
    return {
      weather,
      wet,
      snow,
      fog: sky === 'foggy',
      storm: sky === 'stormy',
      amount,
      cover,
      grey: wet || snow || sky === 'foggy' || sky === 'overcast',
      wind: Math.min(1, wind / 30),
      width: 0,
      height: 0,
    };
  }

  function fit(worn, view) {
    if (worn.width === view.width && worn.height === view.height) return;
    const { width, height, cell, shapes } = view;
    worn.width = width;
    worn.height = height;
    const next = random(21);

    // On a foggy day the fog is the cloud.
    const share = worn.fog || worn.cover < 8 ? 0 : worn.cover / 100;
    const count = share && Math.max(1, Math.round(Math.max(3, width / 48) * share * (worn.grey ? 4.5 : 3)));
    const span = width + view.widest;
    const wide = innerWidth > 900;
    const sun = (wide ? 94 : 49) / cell;
    const kinds = wide ? [1, 0, 2, 0] : [0, 1, 0];
    worn.clouds = Array.from({ length: count }, (_, i) => {
      const shape = kinds[i % kinds.length];
      return {
        marks: shapes[shape],
        start: ((i + next() * 0.7) / count) * span,
        y: Math.round(i % 3 === 0 ? sun - 10 + next() * 14 : height * (0.03 + next() * (worn.grey ? 0.36 : 0.44))),
        span,
        speed: (1.2 + shape * 0.5) * (1 + worn.wind * 4),
      };
    });

    const drizzle = worn.weather.sky === 'drizzling';
    const falling = worn.wet || worn.snow;
    const each = worn.snow ? 700 - worn.amount * 350 : 1000 - worn.amount * 700; // cells of sky to a drop
    worn.drops = Array.from({ length: falling ? Math.round((width * height) / each) : 0 }, () => ({
      seed: next() * 1000,
      start: next(),
      speed: worn.snow ? 5 + next() * 6 : (drizzle ? 34 : 62) + next() * 26,
      length: worn.snow ? 0 : (drizzle ? 2 : 3 + Math.floor(next() * 3)),
      sway: next() * 6.283,
      big: next() < 0.3,
    }));
  }

  function paintClouds(worn, view, shows) {
    for (const cloud of worn.clouds) {
      const left = Math.floor((cloud.start + view.seconds * cloud.speed) % cloud.span) - view.widest;
      for (const mark of cloud.marks) {
        const x = left + mark.x;
        const y = cloud.y + mark.y;
        if (x < 0 || x >= view.width || y < 0 || !shows(x, y)) continue;
        const kind = worn.wet || worn.snow ? (mark.shade ? RAIN_SHADE : RAIN_CLOUD) : (mark.shade ? SHADE : CLOUD);
        const color = kind[view.isNight(x, y) ? 'night' : 'day'];
        view.dot(x, y, color.packed);
        view.over(x, y, color.hex);
      }
    }
  }

  // Long flat banks that slide past each other, dithered at their edges.
  function paintFog(worn, view, shows) {
    const { width, height, cell, seconds } = view;
    const drift = seconds * (6 + worn.wind * 20);
    for (let y = Math.floor(height * 0.08); y < height; y++) {
      const v = y * cell;
      const deep = Math.min(1, (y / height - 0.08) * 4);
      let thick = 0;
      for (let x = 0; x < width; x++) {
        if ((x & 3) === 0) {
          const u = x * cell;
          thick = (0.42 + Math.sin(v / 30 + Math.sin((u + drift) / 310) * 1.4) * 0.36
            + Math.sin((u - drift * 0.7) / 190 + v / 46) * 0.26) * deep;
        }
        if (thick * 0.85 > view.grain(x, y) && shows(x, y)) view.dot(x, y, FOG[view.isNight(x, y) ? 'night' : 'day'].packed);
      }
    }
  }

  // Each drop starts somewhere new every time it falls.
  function paintDrops(worn, view, shows) {
    const { width, height, seconds } = view;
    const slant = worn.snow ? worn.wind * 1.5 : worn.wind * 0.55;
    const fall = height + 8;
    for (const drop of worn.drops) {
      const gone = drop.start + (seconds * drop.speed) / fall;
      const round = Math.floor(gone);
      const y = Math.floor((gone - round) * fall) - 6;
      const from = ((Math.sin(drop.seed + round * 12.9898) * 43758.5453) % 1 + 1) % 1;
      const sway = worn.snow ? Math.sin(seconds * 0.9 + drop.sway) * 2 : 0;
      const x = (((from * width + y * slant + sway) % width) + width) % width;
      const at = Math.floor(x);
      if (!shows(at, Math.max(0, y)) || view.covered(at, y)) continue;
      const time = view.isNight(at, y) ? 'night' : 'day';
      if (worn.snow) {
        if (drop.big) view.plus(at, y, 1, SNOW_EDGE[time].packed);
        view.dot(at, y, (drop.big ? SNOW : SNOW_EDGE)[time].packed);
      } else {
        for (let i = 0; i < drop.length; i++) view.dot(Math.floor(x - i * slant), y - i, RAIN[time].packed);
      }
    }
  }

  // One slow bolt now and then, off to the side of the words. Never a flicker.
  let bolt = null;
  let nextBolt = performance.now() + 4000;
  function paintBolt(view) {
    const { now, width, height } = view;
    if (still.matches) return;
    if (now > nextBolt) {
      const side = innerWidth > 900 ? 0.05 + Math.random() * 0.14 : 0.1 + Math.random() * 0.8;
      let x = Math.round(width * (Math.random() < 0.5 ? side : 1 - side));
      const path = [];
      const way = Math.random() < 0.5 ? 1 : -1;
      const end = height * (0.42 + Math.random() * 0.14);
      for (let y = Math.round(height * 0.14); y < end;) {
        // A long slant one way, then a short kick back.
        const long = 20 + Math.floor(Math.random() * 12);
        for (let i = 0; i < long; i++) path.push([x += i % 2 ? way : 0, y++]);
        const kick = 9 + Math.floor(Math.random() * 5);
        for (let i = 0; i < kick; i++) path.push([x -= way, i % 4 ? y : y--]);
      }
      bolt = { path, start: now };
      nextBolt = now + 9000 + Math.random() * 14_000;
    }
    if (!bolt) return;
    const age = (now - bolt.start) / 700;
    if (age > 1) {
      bolt = null;
      return;
    }
    for (const [x, y] of bolt.path) {
      if (age > 0.35 && (age - 0.35) / 0.65 > view.grain(x, y)) continue;
      const color = BOLT[view.isNight(x, y) ? 'night' : 'day'].packed;
      view.dot(x, y, color);
      view.dot(x + 1, y, color);
      view.dot(x, y + 1, color);
    }
  }

  let worn = dress(CLEAR);
  let before = null;
  let since = 0;
  const starsUnder = ({ grey, cover }) => (grey ? 0 : 1 - Math.min(0.7, cover / 100));

  window.skyWeather = {
    // null when the weather isn't known, which leaves a plain sky.
    show(weather, now = performance.now()) {
      const next = weather || CLEAR;
      try {
        if (weather) localStorage.setItem(KEPT, JSON.stringify({ at: Date.now(), weather }));
      } catch { /* it will be looked up again */ }
      const same = ['sky', 'cover', 'amount', 'wind'].every((key) => next[key] === worn.weather[key]);
      if (same) return;
      before = still.matches ? null : worn;
      since = now;
      worn = dress(next);
      root.dataset.weather = next.sky;
      window.sky.repaint();
    },
    // How far the new weather has dissolved in, from 0 to 1.
    reach(now) {
      const reach = before ? Math.min(1, (now - since) / DISSOLVE) : 1;
      if (reach === 1) before = null;
      return reach;
    },
    palettes: (plain) => ({ now: worn.grey ? GREY : plain, before: before?.grey ? GREY : plain }),
    get stars() { return before ? Math.min(starsUnder(before), starsUnder(worn)) : starsUnder(worn); },
    get dry() { return !worn.grey; },
    // Milliseconds between frames that this weather needs to look smooth.
    get pace() { return before ? 30 : worn.wet || bolt ? 45 : 110; },
    get needsWords() { return [worn, before].some((one) => one?.wet || one?.snow); },
    paint(view) {
      const reach = this.reach(view.now);
      const layers = before
        ? [[before, (x, y) => view.grain(x, y) >= reach], [worn, (x, y) => view.grain(x, y) < reach]]
        : [[worn, () => true]];
      for (const [one, shows] of layers) {
        fit(one, view);
        if (one.fog) paintFog(one, view, shows);
        paintDrops(one, view, shows);
        paintClouds(one, view, shows);
      }
      if (worn.storm) paintBolt(view);
    },
  };

  // The last weather seen, so that coming back doesn't start from a bare sky.
  try {
    const kept = JSON.parse(localStorage.getItem(KEPT));
    if (kept && Date.now() - kept.at < KEPT_FOR) {
      worn = dress(kept.weather);
      root.dataset.weather = kept.weather.sky;
    }
  } catch { /* nothing kept */ }
})();
