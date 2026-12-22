// The name on the home page, made of loose pixels. They gather out of the sky on
// the first visit, part around the pointer, and settle back.
import { cells } from './letters.js';

const heading = document.getElementById('name');
const canvas = document.createElement('canvas');
const context = canvas.getContext('2d');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const REACH = 90;

let dots = [];
let cell = 10;
let origin = { x: 0, y: 0 };
let ratio = 1;
let running = false;
let gatherFrom = 0;
const pointer = { x: -1e4, y: -1e4 };

function layout() {
  const before = dots;
  const box = heading.getBoundingClientRect();
  const page = document.documentElement;
  ratio = devicePixelRatio || 1;
  cell = parseFloat(getComputedStyle(heading).fontSize) / 11;
  // Room above and to both sides for pixels to wander, and a little below.
  origin = { x: box.left, y: box.top + scrollY };
  const width = page.clientWidth;
  const height = origin.y + box.height + 260;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  Object.assign(canvas.style, {
    width: `${width}px`, height: `${height}px`, left: `${-origin.x}px`, top: `${-origin.y}px`,
  });

  dots = [...heading.querySelectorAll('span')].flatMap((word) => {
    const at = word.getBoundingClientRect();
    // The letters start one cell in and two cells below the corner of their box.
    return cells(word.textContent).map(([x, y]) => ({
      homeX: at.left + (x + 1) * cell, homeY: at.top + scrollY + (y + 2) * cell,
    }));
  });
  dots.forEach((dot, i) => Object.assign(dot, { x: dot.homeX, y: dot.homeY, vx: 0, vy: 0, wait: before[i]?.wait || 0 }));
}

function draw() {
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = getComputedStyle(heading).color;
  for (const dot of dots) {
    // Whole device pixels at rest, so the letters have no seams.
    const x = Math.round(dot.x * ratio) / ratio;
    const y = Math.round(dot.y * ratio) / ratio;
    context.fillRect(x, y, cell, cell);
  }
}

let last = 0;
function frame(now) {
  const step = Math.min(2.5, (now - last) / 16.7);
  last = now;
  let awake = false;
  for (const dot of dots) {
    if (now - gatherFrom < dot.wait) {
      awake = true;
      continue;
    }
    const dx = dot.x + cell / 2 - pointer.x;
    const dy = dot.y + cell / 2 - pointer.y;
    const far = Math.hypot(dx, dy) || 1;
    if (far < REACH) {
      const push = ((1 - far / REACH) ** 2) * 5 * step;
      dot.vx += (dx / far) * push;
      dot.vy += (dy / far) * push;
    }
    dot.vx += (dot.homeX - dot.x) * 0.03 * step;
    dot.vy += (dot.homeY - dot.y) * 0.03 * step;
    const drag = 0.8 ** step;
    dot.vx *= drag;
    dot.vy *= drag;
    dot.x += dot.vx * step;
    dot.y += dot.vy * step;
    if (Math.abs(dot.vx) + Math.abs(dot.vy) + Math.abs(dot.homeX - dot.x) + Math.abs(dot.homeY - dot.y) < 0.08) {
      dot.x = dot.homeX;
      dot.y = dot.homeY;
      dot.vx = 0;
      dot.vy = 0;
    } else {
      awake = true;
    }
  }
  draw();
  running = awake;
  if (awake) requestAnimationFrame(frame);
}

function wake() {
  if (running || still.matches) return;
  running = true;
  last = performance.now();
  requestAnimationFrame(frame);
}

function gather() {
  let seen = true;
  try {
    seen = sessionStorage.getItem('gathered');
    sessionStorage.setItem('gathered', 'yes');
  } catch { /* storage is off: skip the entrance */ }
  if (seen || still.matches) return;
  gatherFrom = performance.now();
  const width = document.documentElement.clientWidth;
  for (const dot of dots) {
    dot.x = Math.random() * width;
    dot.y = Math.random() * (canvas.height / ratio);
    dot.wait = 150 + ((dot.homeX - origin.x) / width) * 500 + Math.random() * 350;
  }
  wake();
}

document.fonts.load('11px "Departure Mono"').catch(() => {}).then(() => {
  layout();
  heading.append(canvas);
  heading.classList.add('drawn');
  gather();
  draw();

  addEventListener('resize', () => { layout(); draw(); });
  document.addEventListener('skychange', () => {
    // The ink fades from one color to the other, so follow it.
    const until = performance.now() + 900;
    const follow = (now) => { draw(); if (now < until) requestAnimationFrame(follow); };
    requestAnimationFrame(follow);
  });
  addEventListener('pointermove', (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY + scrollY;
    const near = pointer.x > origin.x - REACH && pointer.y > origin.y - REACH
      && pointer.x < origin.x + heading.offsetWidth + REACH && pointer.y < origin.y + heading.offsetHeight + REACH;
    if (near) wake();
  }, { passive: true });
  const leave = () => { pointer.x = -1e4; wake(); };
  document.documentElement.addEventListener('pointerleave', leave);
  addEventListener('pointerup', (event) => { if (event.pointerType !== 'mouse') leave(); });
  addEventListener('pointercancel', leave);
});
