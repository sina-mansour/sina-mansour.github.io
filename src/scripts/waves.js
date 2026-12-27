// WAVES
//
// Slow bands of colour that roll behind a picture: the portrait on the home
// page and the image of each direction's card. Every <canvas data-waves>
// gets them; the attribute names one of the kinds below. The colours are
// those of the background network's links (CET-I2). One loop draws every
// canvas that is in view; under reduced motion each is drawn once and stays.

import { sample } from './colourmap.js';

// Per kind: the number of bands; where the highest and the lowest band lie,
// as shares of the height; how high a band swells, as a share of the height;
// how many crests fit in the width; how fast they roll; how strong the fill
// under a band and the line on it are; over what share of the height the
// fill fades out below a band (0: it does not fade); how bright the colours
// are, 1 being the map's own; how far the colours drift in a second.
const KINDS = {
  portrait: { bands: 6, top: 0.14, bottom: 0.9, swell: 0.06, crests: 1.5, speed: 0.75, fill: 0.27, line: 0.4, fade: 0, tone: 0.8, drift: 0.035 },
  card: { bands: 5, top: 0.3, bottom: 0.94, swell: 0.08, crests: 1.1, speed: 0.55, fill: 0.62, line: 0, fade: 0.34, tone: 1, drift: 0.03 },
};
const STEP = 5; // pixels between two points of a band
const SHARPEST = 2; // most canvas pixels drawn for one pixel of the page

const drawn = new Map(); // canvas -> what is needed to draw it
let running = false;
let seen;
let sized;

// A value that goes from 0 to 1 and back as t grows, so that colours can
// drift along the map without a jump at its ends.
function backAndForth(t) {
  const at = ((t % 2) + 2) % 2;
  return at <= 1 ? at : 2 - at;
}

function fit(canvas, state) {
  const box = canvas.getBoundingClientRect();
  const scale = Math.min(SHARPEST, window.devicePixelRatio || 1);
  state.width = Math.max(1, box.width);
  state.height = Math.max(1, box.height);
  canvas.width = Math.round(state.width * scale);
  canvas.height = Math.round(state.height * scale);
  state.context.setTransform(scale, 0, 0, scale, 0, 0);
}

function draw(state, seconds) {
  const { context, kind, width, height } = state;
  const time = seconds + state.offset;
  context.clearRect(0, 0, width, height);
  for (let band = 0; band < kind.bands; band++) {
    const share = kind.bands > 1 ? band / (kind.bands - 1) : 0;
    const base = height * (kind.top + (kind.bottom - kind.top) * share);
    const swell = height * kind.swell;
    // Two waves of different length rolling in opposite directions make a
    // band that never repeats itself exactly.
    const along = ((Math.PI * 2) / width) * kind.crests * (1 + 0.23 * band);
    const turn = time * kind.speed * (band % 2 ? -1 : 1) * (1 + 0.17 * band);
    context.beginPath();
    for (let x = 0; x <= width + STEP; x += STEP) {
      const y =
        base +
        swell * Math.sin(x * along + turn + band * 1.9) +
        swell * 0.55 * Math.sin(x * along * 1.9 - turn * 0.7 + band * 0.6);
      if (x === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    const [red, green, blue] = sample(backAndForth(share * 0.9 + time * kind.drift)).map((part) => Math.round(part * kind.tone));
    if (kind.line > 0) {
      context.strokeStyle = `rgba(${red}, ${green}, ${blue}, ${kind.line})`;
      context.lineWidth = 1.5;
      context.stroke();
    }
    context.lineTo(width + STEP, height);
    context.lineTo(0, height);
    context.closePath();
    if (kind.fade > 0) {
      // Each band keeps its own colour at its crest and thins out below it.
      const shade = context.createLinearGradient(0, base - swell * 1.55, 0, base + height * kind.fade);
      shade.addColorStop(0, `rgba(${red}, ${green}, ${blue}, ${kind.fill})`);
      shade.addColorStop(1, `rgba(${red}, ${green}, ${blue}, 0)`);
      context.fillStyle = shade;
    } else {
      context.fillStyle = `rgba(${red}, ${green}, ${blue}, ${kind.fill})`;
    }
    context.fill();
  }
}

function loop(now) {
  let any = false;
  for (const [canvas, state] of drawn) {
    if (!canvas.isConnected) {
      seen.unobserve(canvas);
      sized.unobserve(canvas);
      drawn.delete(canvas);
      continue;
    }
    any = true;
    if (state.inView) draw(state, now / 1000);
  }
  if (any) requestAnimationFrame(loop);
  else running = false;
}

// Find the canvases of the page that has just arrived and set them going.
function setUp() {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const canvas of document.querySelectorAll('canvas[data-waves]')) {
    if (drawn.has(canvas)) continue;
    const kind = KINDS[canvas.dataset.waves] || KINDS.card;
    // Each canvas starts elsewhere in time, so that no two move alike.
    const state = { context: canvas.getContext('2d'), kind, width: 1, height: 1, inView: true, offset: drawn.size * 7.3 + 3 };
    drawn.set(canvas, state);
    fit(canvas, state);
    // Drawn at once, so that a picture is never seen without its waves.
    draw(state, performance.now() / 1000);
    if (still) continue;
    seen.observe(canvas);
    sized.observe(canvas);
  }
  if (!still && drawn.size && !running) {
    running = true;
    requestAnimationFrame(loop);
  }
}

export function startWaves() {
  seen = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const state = drawn.get(entry.target);
      if (state) state.inView = entry.isIntersecting;
    }
  });
  sized = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const state = drawn.get(entry.target);
      if (state) fit(entry.target, state);
    }
  });
  // The first page is set up as soon as this runs, and a later one as soon
  // as it is in the document: the router's "page-load" waits for every
  // image of the page, which left the waves missing for a moment.
  setUp();
  document.addEventListener('astro:after-swap', setUp);
  document.addEventListener('astro:page-load', setUp);
  // Under reduced motion nothing redraws by itself, so a new size does.
  window.addEventListener('resize', () => {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (const [canvas, state] of drawn) {
      if (!canvas.isConnected) continue;
      fit(canvas, state);
      draw(state, performance.now() / 1000);
    }
  });
}
