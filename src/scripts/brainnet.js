// BACKGROUND NETWORK
//
// A brain network drawn behind every page. Each node is one parcel of the
// Schaefer 2018 parcellation (1000 parcels, 7 networks), placed at the
// parcel's centre, and two nodes are linked when their parcels touch on the
// cortical surface. The nodes and links come from src/data/brain.json; this
// file only draws and animates them. The whole is seen in perspective, with
// nodes out of the focal plane drawn soft, and turns slowly.
//
// It responds to the visitor in three ways. Moving the pointer makes nearby
// nodes fire: the activity travels a few links outwards, weaker at each
// step, and a node that has just fired rests before it can fire again. Now
// and then a node fires by itself. Pressing and holding attracts the nodes
// to the pointer the way a mass attracts: strongly close by, weakly far off.
// Nodes within reach fall in at once; those further away hardly move until
// the press has lasted long enough for the reach to grow out to them. On
// release the nodes spring back to their places. And dragging while pressed
// turns the brain, to look at it from another side; the new view stays
// after the release, and the slow turn goes on from there.
//
// Nodes are coloured by the network they belong to (the colours of Yeo's
// seven networks). Links and activity take their colours from CET-I2, an
// isoluminant map of the colorcet collection (Peter Kovesi's CET maps):
// links far away at one end of the map, links close by towards the other.

import brain from '../data/brain.json';
import { sample } from './colourmap.js';

const TAU = Math.PI * 2;

// SETTINGS
const SETTINGS = {
  focalLength: 560,
  focalDepth: 22,
  depthOfField: 105,
  turn: [0.11, 0.42], // the slow turn: rate, and how far to each side, in radians
  dragTurn: 0.007, // a drag while pressed: radians of turn for each pixel
  dragTilt: 1.15, // how far a drag can tilt the view up or down, in radians
  dragEase: 16, // how quickly the view follows the drag, per second
  spring: 24,
  damping: 4.4,
  coupling: 7,
  // A press: nodes closer to the pointer than `reach` fall in to it; beyond,
  // the pull fades with the square of the distance. The reach starts at
  // pressReach pixels and grows e-fold every pressGrowth seconds.
  pressReach: 56,
  pressGrowth: 2.6,
  pressReachMost: 0.6, // of the longer side of the window
  pressCore: 0.75, // softening of the pull at the pointer, as a share of the reach: larger keeps the gathered nodes apart
  pressDrag: 9, // extra damping near the pointer, so nodes settle there
  fireRadius: 44,
  fireCooldown: 0.22,
  refractory: 1.15,
  hops: 5,
  hopGain: 0.66,
  fanOut: 3,
  // Activity that starts by itself: how many seconds apart, how strong, and
  // how it travels (further than activity set off by the pointer).
  restingGap: [1.1, 2.6],
  restingStrength: 0.9,
  restingHops: 8,
  restingGain: 0.8,
  restingFanOut: 2,
  links: [0, 0.85], // where on the colour map the far and the near links are
  glow: 1, // and where the activity is
};

// Elements whose text a visitor may want to select with a press and a drag.
const TEXT = 'p, h1, h2, h3, h4, li, dt, dd, td, th, blockquote, figcaption, pre, code, time, span, em, strong';

function distance(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export function startNetwork(canvas) {
  if (!canvas || canvas.dataset.started) return;
  canvas.dataset.started = 'true';
  const context = canvas.getContext('2d');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');

  // STATE
  let width = 0;
  let height = 0;
  let ratio = 1;
  let scale = 1;
  let centreX = 0;
  let centreY = 0;
  let yaw = 0;
  let pitch = 0;
  let pulses = [];
  let queue = [];
  let sprites = [];
  let fireSprite = null;
  let linkColours = [];
  let fireColour = [255, 220, 80];
  let lastFire = 0;
  let nextResting = 4;
  let last = 0;
  let clock = 0;
  let running = false;
  const pointer = { x: -9999, y: -9999, seen: -10, ex: 0.5, ey: 0.5 };
  const press = { held: false, since: 0, reach: 0 };
  // What dragging has added to the view: where it is, and where it is heading.
  const view = { yaw: 0, pitch: 0, toYaw: 0, toPitch: 0, turning: false };
  const order = [];

  // NODES AND LINKS: places in millimetres, x to the right, y to the front, z up.
  const nodes = brain.nodes.map(([x, y, z, network]) => ({
    p: [x, y, z],
    network,
    tone: 0,
    dx: 0,
    dy: 0,
    vx: 0,
    vy: 0,
    hx: 0,
    hy: 0,
    sx: 0,
    sy: 0,
    depth: 0,
    zoom: 1,
    size: 1,
    active: 0,
    rest: 0,
    phase: Math.random() * TAU,
  }));
  const neighbours = nodes.map(() => []);
  const links = brain.links.map(([i, j]) => {
    neighbours[i].push(j);
    neighbours[j].push(i);
    return { i, j };
  });
  // Discs shrink as the nodes get more numerous, so the whole stays as dense.
  const dot = (200 / nodes.length) ** 0.3;
  nodes.forEach((node, index) => {
    node.size = dot * (1 + Math.min(neighbours[index].length, 8) * 0.05);
  });
  const middle = [0, 1, 2].map((axis) => {
    const values = nodes.map((node) => node.p[axis]);
    return (Math.min(...values) + Math.max(...values)) / 2;
  });

  // COLOURS AND SPRITES: one soft disc per node colour and per amount of blur.
  function paint() {
    const colours = brain.networks.map((network) => network.colour);
    for (const node of nodes) node.tone = node.network;
    // Links in four bands of depth, from far to near.
    const [far, near] = SETTINGS.links;
    linkColours = [0, 1, 2, 3].map((band) => sample(far + ((near - far) * band) / 3));
    fireColour = sample(SETTINGS.glow);

    const disc = (colour, blur) => {
      const sprite = document.createElement('canvas');
      sprite.width = sprite.height = 64;
      const pen = sprite.getContext('2d');
      const gradient = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
      const peak = 1 / (1 + 2.6 * blur * blur);
      const [r, g, b] = colour;
      gradient.addColorStop(0, `rgba(${r},${g},${b},${peak})`);
      gradient.addColorStop(Math.max(0.08, 0.62 - blur * 0.5), `rgba(${r},${g},${b},${peak * 0.92})`);
      gradient.addColorStop(Math.min(0.98, 0.8 + blur * 0.1), `rgba(${r},${g},${b},${peak * (0.12 + blur * 0.3)})`);
      gradient.addColorStop(1, `rgba(${r},${g},${b},0)`);
      pen.fillStyle = gradient;
      pen.fillRect(0, 0, 64, 64);
      return sprite;
    };
    sprites = colours.map((colour) => [0, 0.25, 0.5, 0.75, 1].map((blur) => disc(colour, blur)));
    fireSprite = disc(fireColour, 0.9);
  }

  // VIEW
  function resize() {
    ratio = Math.min(window.devicePixelRatio || 1, 1.75);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const narrow = width < 720;
    scale = (narrow ? Math.min(width * 1.12, height * 0.9) : Math.min(width * 0.6, height * 1.02)) / 175;
    centreX = width * 0.5;
    centreY = height * (narrow ? 0.56 : 0.53);
  }

  function project() {
    const cosYaw = Math.cos(yaw);
    const sinYaw = Math.sin(yaw);
    const cosPitch = Math.cos(pitch);
    const sinPitch = Math.sin(pitch);
    const lift = Math.max(-60, -window.scrollY * 0.05);
    for (const node of nodes) {
      const x = node.p[0] - middle[0];
      const y = node.p[1] - middle[1];
      const z = node.p[2] - middle[2];
      const towards = x * cosYaw - y * sinYaw;
      const across = x * sinYaw + y * cosYaw;
      const up = z * cosPitch - towards * sinPitch;
      const depth = z * sinPitch + towards * cosPitch;
      const zoom = SETTINGS.focalLength / (SETTINGS.focalLength - depth);
      node.depth = depth;
      node.zoom = zoom;
      // Where the node belongs, and where it is now.
      node.hx = centreX + across * zoom * scale + Math.sin(clock * 0.45 + node.phase) * 1.3;
      node.hy = centreY + lift - up * zoom * scale + Math.cos(clock * 0.38 + node.phase * 1.7) * 1.3;
      node.sx = node.hx + node.dx;
      node.sy = node.hy + node.dy;
    }
  }

  // ACTIVITY: a node fires, and the firing travels along its links.
  function fire(index, strength, hop, resting = false) {
    const node = nodes[index];
    if (!node || node.rest > clock) return;
    node.active = Math.max(node.active, strength);
    node.rest = clock + SETTINGS.refractory;
    const next = strength * (resting ? SETTINGS.restingGain : SETTINGS.hopGain);
    if (hop >= (resting ? SETTINGS.restingHops : SETTINGS.hops) || next < 0.1) return;
    const targets = neighbours[index].filter((other) => nodes[other].rest <= clock);
    while (targets.length > (resting ? SETTINGS.restingFanOut : SETTINGS.fanOut)) targets.splice(Math.floor(Math.random() * targets.length), 1);
    for (const other of targets) {
      const delay = 0.08 + distance(node.p, nodes[other].p) * 0.0042;
      pulses.push({ from: index, to: other, start: clock, end: clock + delay, strength });
      queue.push({ at: clock + delay, index: other, strength: next, hop: hop + 1, resting });
    }
  }

  function nearestNode(x, y, within) {
    let best = -1;
    let bestGap = within;
    nodes.forEach((node, index) => {
      const gap = Math.hypot(node.sx - x, node.sy - y);
      if (gap < bestGap && node.rest <= clock) {
        best = index;
        bestGap = gap;
      }
    });
    return best;
  }

  function step(dt) {
    // Slow turn, a little steering from the pointer, and a turn with the scroll.
    pointer.ex += ((pointer.seen > clock - 4 ? pointer.x / width : 0.5) - pointer.ex) * Math.min(1, dt * 1.6);
    pointer.ey += ((pointer.seen > clock - 4 ? pointer.y / height : 0.5) - pointer.ey) * Math.min(1, dt * 1.6);
    const follow = Math.min(1, dt * SETTINGS.dragEase);
    view.yaw += (view.toYaw - view.yaw) * follow;
    view.pitch += (view.toPitch - view.pitch) * follow;
    yaw = -0.62 + view.yaw + Math.sin(clock * SETTINGS.turn[0]) * SETTINGS.turn[1] + (pointer.ex - 0.5) * 0.22 + window.scrollY * 0.00045;
    pitch = 0.14 + view.pitch + (pointer.ey - 0.5) * 0.12;

    // The reach of a press grows while it is held and is gone at once on release.
    if (press.held) {
      const most = Math.max(width, height) * SETTINGS.pressReachMost;
      press.reach = Math.min(most, SETTINGS.pressReach * Math.exp((clock - press.since) / SETTINGS.pressGrowth));
    } else {
      press.reach = 0;
    }

    // Forces: links share displacement, springs pull home, a press attracts to the pointer.
    for (const { i, j } of links) {
      const a = nodes[i];
      const b = nodes[j];
      const fx = (b.dx - a.dx) * SETTINGS.coupling;
      const fy = (b.dy - a.dy) * SETTINGS.coupling;
      a.vx += fx * dt;
      a.vy += fy * dt;
      b.vx -= fx * dt;
      b.vy -= fy * dt;
    }
    // The attraction is that of a mass with a soft core: at a distance d from
    // the pointer it is  spring x reach^3 x d / (d^2 + core^2)^1.5. Far away
    // that is reach^3 / d^2, far weaker than the spring that holds a node in
    // place; near d = reach the two are equal, and inside it the node falls in.
    const slow = Math.exp(-SETTINGS.damping * dt);
    const mass = SETTINGS.spring * press.reach ** 3;
    const core = (press.reach * SETTINGS.pressCore) ** 2;
    for (const node of nodes) {
      let ease = slow;
      if (mass > 0) {
        const gx = pointer.x - node.hx - node.dx;
        const gy = pointer.y - node.hy - node.dy;
        const gap = gx * gx + gy * gy + core;
        const pull = (mass / (gap * Math.sqrt(gap))) * dt;
        node.vx += gx * pull;
        node.vy += gy * pull;
        ease = Math.exp(-(SETTINGS.damping + (SETTINGS.pressDrag * core) / gap) * dt);
      }
      node.vx = (node.vx - node.dx * SETTINGS.spring * dt) * ease;
      node.vy = (node.vy - node.dy * SETTINGS.spring * dt) * ease;
      node.dx += node.vx * dt;
      node.dy += node.vy * dt;
      node.active *= Math.exp(-dt / 0.55);
    }

    // Activity that is due, and spontaneous activity now and then.
    if (queue.length) {
      const due = queue.filter((event) => event.at <= clock);
      queue = queue.filter((event) => event.at > clock);
      for (const event of due) fire(event.index, event.strength, event.hop, event.resting);
    }
    pulses = pulses.filter((pulse) => pulse.end + 0.35 > clock);
    if (clock > nextResting) {
      fire(Math.floor(Math.random() * nodes.length), SETTINGS.restingStrength, 0, true);
      nextResting = clock + SETTINGS.restingGap[0] + Math.random() * (SETTINGS.restingGap[1] - SETTINGS.restingGap[0]);
    }
  }

  // DRAW
  function draw() {
    project();
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    let nearest = -Infinity;
    let farthest = Infinity;
    for (const node of nodes) {
      if (node.depth > nearest) nearest = node.depth;
      if (node.depth < farthest) farthest = node.depth;
    }
    const span = Math.max(1, nearest - farthest);
    const level = (depth) => (depth - farthest) / span;
    const narrow = width < 720;
    const strength = narrow ? 0.7 : 1;

    // Links, in four bands of depth, so each band is one stroke.
    const bands = [[], [], [], []];
    for (const edge of links) {
      bands[Math.min(3, Math.floor(level((nodes[edge.i].depth + nodes[edge.j].depth) / 2) * 4))].push(edge);
    }
    bands.forEach((band, index) => {
      if (!band.length) return;
      const [r, g, b] = linkColours[index];
      context.strokeStyle = `rgba(${r},${g},${b},${(0.11 + index * 0.07) * strength})`;
      context.lineWidth = 0.5 + index * 0.14;
      context.beginPath();
      for (const edge of band) {
        context.moveTo(nodes[edge.i].sx, nodes[edge.i].sy);
        context.lineTo(nodes[edge.j].sx, nodes[edge.j].sy);
      }
      context.stroke();
    });

    // Activity on its way along a link.
    const [fr, fg, fb] = fireColour;
    context.lineCap = 'round';
    for (const pulse of pulses) {
      const a = nodes[pulse.from];
      const b = nodes[pulse.to];
      const along = Math.min(1, (clock - pulse.start) / (pulse.end - pulse.start));
      const fade = clock > pulse.end ? Math.max(0, 1 - (clock - pulse.end) / 0.35) : 1;
      const headX = a.sx + (b.sx - a.sx) * along;
      const headY = a.sy + (b.sy - a.sy) * along;
      const tail = Math.max(0, along - 0.45);
      context.strokeStyle = `rgba(${fr},${fg},${fb},${0.75 * pulse.strength * fade})`;
      context.lineWidth = 1.3;
      context.beginPath();
      context.moveTo(a.sx + (b.sx - a.sx) * tail, a.sy + (b.sy - a.sy) * tail);
      context.lineTo(headX, headY);
      context.stroke();
    }

    // Nodes, far to near.
    order.length = 0;
    for (let index = 0; index < nodes.length; index++) order.push(index);
    order.sort((a, b) => nodes[a].depth - nodes[b].depth);
    for (const index of order) {
      const node = nodes[index];
      const t = level(node.depth);
      const blur = Math.min(1, Math.abs(node.depth - SETTINGS.focalDepth) / SETTINGS.depthOfField);
      const radius = (2.7 + blur * 4.6) * node.size * node.zoom * (narrow ? 0.85 : 1);
      context.globalAlpha = (0.42 + t * 0.58) * strength;
      context.drawImage(sprites[node.tone][Math.round(blur * 4)], node.sx - radius, node.sy - radius, radius * 2, radius * 2);
      if (node.active > 0.03) {
        const glow = radius * (1.6 + node.active * 2.4) + 5;
        context.globalAlpha = Math.min(1, node.active * 0.95);
        context.globalCompositeOperation = 'lighter';
        context.drawImage(fireSprite, node.sx - glow, node.sy - glow, glow * 2, glow * 2);
        context.globalCompositeOperation = 'source-over';
      }
    }
    context.globalAlpha = 1;
  }

  // The network drifts slowly: about thirty pictures a second look the same
  // as sixty and ask half the work of the processor. A screen that offers
  // sixty gives every second one; the small allowance keeps a frame that
  // arrives a moment early from being skipped as well.
  const FRAME_GAP = 1000 / 30 - 3;
  function frame(now) {
    if (!running) return;
    if (now - last >= FRAME_GAP) {
      const dt = Math.min(0.04, Math.max(0.001, (now - last) / 1000));
      last = now;
      clock += dt;
      step(dt);
      draw();
    }
    requestAnimationFrame(frame);
  }

  function rest() {
    yaw = -0.62 + view.yaw + window.scrollY * 0.00045;
    pitch = 0.14 + view.pitch;
    draw();
  }

  // The Network page has a map of its own: the brain is hidden there (a
  // style rule does that) and stands still meanwhile.
  const away = () => document.documentElement.dataset.page === 'network';

  function refresh() {
    const shouldRun = !still.matches && !document.hidden && !away();
    if (shouldRun && !running) {
      running = true;
      last = performance.now();
      requestAnimationFrame(frame);
    } else if (!shouldRun) {
      running = false;
      up();
      if (still.matches) rest();
    }
  }

  // POINTER
  function move(event) {
    if (away() || (event.pointerType === 'touch' && !press.held)) return;
    // A drag while pressed turns the view: sideways about the upright axis,
    // up and down as a tilt, which stops before the view goes over the top.
    if (view.turning) {
      view.toYaw += (event.clientX - pointer.x) * SETTINGS.dragTurn;
      const tilt = view.toPitch + (event.clientY - pointer.y) * SETTINGS.dragTurn;
      view.toPitch = Math.max(-SETTINGS.dragTilt, Math.min(SETTINGS.dragTilt, tilt));
    }
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.seen = clock;
    if (still.matches || press.held || clock - lastFire < SETTINGS.fireCooldown) return;
    const index = nearestNode(pointer.x, pointer.y, SETTINGS.fireRadius);
    if (index >= 0) {
      lastFire = clock;
      fire(index, 1, 0);
    }
  }

  function down(event) {
    if (still.matches || away() || event.button > 0) return;
    const target = event.target;
    if (!(target instanceof Element) || target.closest('a, button, input, textarea, select, summary, label, [data-no-net]')) {
      return;
    }
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.seen = clock;
    press.held = true;
    press.since = clock;
    // A press on text is left to select the text; anywhere else a drag turns
    // the view, and the page's text is kept from being selected meanwhile.
    view.turning = event.pointerType !== 'touch' && !target.closest(TEXT);
    document.documentElement.toggleAttribute('data-turning', view.turning);
    const index = nearestNode(pointer.x, pointer.y, 160);
    if (index >= 0) fire(index, 1, 0);
  }

  function up() {
    press.held = false;
    view.turning = false;
    document.documentElement.removeAttribute('data-turning');
  }

  // START
  paint();
  resize();
  window.addEventListener('resize', () => {
    resize();
    if (!running) draw();
  });
  window.addEventListener('pointermove', move, { passive: true });
  window.addEventListener('pointerdown', down, { passive: true });
  window.addEventListener('pointerup', up, { passive: true });
  window.addEventListener('pointercancel', up, { passive: true });
  window.addEventListener('blur', up);
  window.addEventListener('scroll', () => !running && still.matches && rest(), { passive: true });
  document.addEventListener('visibilitychange', refresh);
  document.addEventListener('astro:after-swap', () => setTimeout(refresh));
  still.addEventListener('change', refresh);
  if (still.matches) rest();
  refresh();

  // For checks while developing: the state can be read.
  if (import.meta.env.DEV) window.__net = { nodes, links, press, pointer, view, angles: () => [yaw, pitch], clock: () => clock };
}
