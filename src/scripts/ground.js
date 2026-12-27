// GROUND TEXTURE
//
// A faint pattern on the slate behind everything, which changes slowly by
// itself. It is drawn from one smooth field: a handful of long waves that
// drift across the window in different directions. The pattern is the
// field's contours, lines of equal height like those of a map, which swell,
// merge and part as the waves move. It is redrawn a dozen times a second,
// which is plenty for something this slow, and stands still for visitors who
// ask for reduced motion.

const SETTINGS = {
  frames: 12, // redraws a second
  cell: 18, // size of the squares the field is read on, in pixels
  levels: [-0.8, -0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.8], // heights drawn, the field running from about -1 to 1
  ink: [226, 230, 236],
  strength: [0.06, 0.11], // faintest and strongest line
};

// THE FIELD: waves as [wavelength in pixels, direction in turns, period in seconds, share, phase].
const WAVES = [
  [1180, 0.07, 95, 0.34, 0.3],
  [760, 0.31, -70, 0.26, 1.9],
  [540, 0.58, 54, 0.18, 4.1],
  [410, 0.83, -43, 0.13, 2.6],
  [290, 0.19, 37, 0.09, 5.2],
].map(([length, turn, period, share, phase]) => ({
  kx: (Math.cos(turn * 2 * Math.PI) * 2 * Math.PI) / length,
  ky: (Math.sin(turn * 2 * Math.PI) * 2 * Math.PI) / length,
  rate: (2 * Math.PI) / period,
  share: share * 1.75,
  phase,
}));

function height(x, y, time) {
  let sum = 0;
  for (const wave of WAVES) sum += wave.share * Math.sin(wave.kx * x + wave.ky * y + wave.rate * time + wave.phase);
  return sum;
}

export function startGround(canvas) {
  if (!canvas || canvas.dataset.started) return;
  canvas.dataset.started = 'true';
  const context = canvas.getContext('2d');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0;
  let height_ = 0;
  let ratio = 1;
  let running = false;
  let lastDrawn = -Infinity;
  const [r, g, b] = SETTINGS.ink;
  const ink = (alpha) => `rgba(${r},${g},${b},${alpha})`;

  function resize() {
    ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    width = window.innerWidth;
    height_ = window.innerHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height_ * ratio);
  }

  // CONTOURS: on every square of a grid, a line where the field crosses a level.
  function contours(time) {
    const cell = SETTINGS.cell;
    const columns = Math.ceil(width / cell) + 1;
    const rows = Math.ceil(height_ / cell) + 1;
    const values = new Float32Array(columns * rows);
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        values[row * columns + column] = height(column * cell, row * cell, time);
      }
    }
    const [faint, strong] = SETTINGS.strength;
    context.lineWidth = 1;
    SETTINGS.levels.forEach((level, index) => {
      // Where the field crosses the level between two corners of a square.
      const cut = (from, to) => (level - from) / (to - from);
      context.strokeStyle = ink(index % 2 ? strong : faint);
      context.beginPath();
      for (let row = 0; row < rows - 1; row++) {
        for (let column = 0; column < columns - 1; column++) {
          const at = row * columns + column;
          const a = values[at];
          const bb = values[at + 1];
          const c = values[at + columns + 1];
          const d = values[at + columns];
          const above = (a > level) + (bb > level) + (c > level) + (d > level);
          if (above === 0 || above === 4) continue;
          const x = column * cell;
          const y = row * cell;
          const points = [];
          if (a > level !== bb > level) points.push(x + cut(a, bb) * cell, y);
          if (bb > level !== c > level) points.push(x + cell, y + cut(bb, c) * cell);
          if (d > level !== c > level) points.push(x + cut(d, c) * cell, y + cell);
          if (a > level !== d > level) points.push(x, y + cut(a, d) * cell);
          for (let point = 0; point + 3 < points.length; point += 4) {
            context.moveTo(points[point], points[point + 1]);
            context.lineTo(points[point + 2], points[point + 3]);
          }
        }
      }
      context.stroke();
    });
  }

  function draw(time) {
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height_);
    contours(time);
  }

  function frame(now) {
    if (!running) return;
    if (now - lastDrawn >= 1000 / SETTINGS.frames) {
      lastDrawn = now;
      draw(now / 1000);
    }
    requestAnimationFrame(frame);
  }

  function refresh() {
    const shouldRun = !still.matches && !document.hidden;
    if (shouldRun && !running) {
      running = true;
      requestAnimationFrame(frame);
    } else if (!shouldRun) {
      running = false;
      draw(0);
    }
  }

  resize();
  window.addEventListener('resize', () => {
    resize();
    draw(performance.now() / 1000);
  });
  document.addEventListener('visibilitychange', refresh);
  still.addEventListener('change', refresh);
  refresh();
}
