// BACKGROUND NETWORK
//
// A brain network drawn behind every page. Each node is one parcel of the
// Schaefer 2018 parcellation (200 parcels), placed at the parcel's centre in
// MNI space, and the nodes are joined by straight links. The nodes and links
// come from src/data/brain.json; this file only draws and animates them. The
// whole is seen in perspective, with nodes out of the focal plane drawn soft,
// and turns slowly.
//
// It responds to the visitor in two ways. Moving the pointer makes nearby
// nodes fire: the activity travels a few links outwards, weaker at each
// step, and a node that has just fired rests before it can fire again. Now
// and then a node fires by itself. Pressing and holding draws every node
// towards the pointer, slowly at first and further the longer the press
// lasts; on release the nodes spring back to their places.
//
// Colours come from perceptually uniform colour maps of the colorcet
// collection (Peter Kovesi's CET maps). Nodes are coloured either by their
// position from the back to the front of the brain, through an isoluminant
// map, or by the network they belong to. Links and activity take their
// colours from a second map: links from its lower part, darker when further
// away, and activity from its bright end.

import brain from '../data/brain.json';

const TAU = Math.PI * 2;

// SETTINGS
const SETTINGS = {
  focalLength: 560,
  focalDepth: 22,
  depthOfField: 105,
  spring: 24,
  damping: 4.4,
  coupling: 15,
  pullRise: [0.9, 0.35], // pull, in units of the spring, after t seconds of pressing: 0.9 t + 0.35 t^2
  pullMost: 20,
  fireRadius: 44,
  fireCooldown: 0.22,
  refractory: 1.15,
  hops: 4,
  hopGain: 0.62,
  fanOut: 4,
  restingGap: [3.2, 7],
  tones: 14, // steps of the node colour map
};

// COLOUR MAPS: seventeen evenly spaced rows (1, 17, 33, ... 241, 256) of the
// 256-row tables in colorcet's assets/CET folder, as red, green, blue from 0 to 1.
const MAPS = {
  // CET-I2, isoluminant_cgo_80_c38
  isoluminant: [
    [0.43773, 0.82141, 1],
    [0.4427, 0.82712, 0.96359],
    [0.4497, 0.83221, 0.91281],
    [0.45956, 0.83656, 0.86075],
    [0.47345, 0.83999, 0.80714],
    [0.49309, 0.84219, 0.75172],
    [0.52094, 0.84262, 0.69447],
    [0.56021, 0.84035, 0.63646],
    [0.61275, 0.83415, 0.58173],
    [0.6745, 0.82363, 0.53744],
    [0.73704, 0.81008, 0.50522],
    [0.7964, 0.79477, 0.4807],
    [0.85287, 0.77769, 0.46563],
    [0.90605, 0.75903, 0.46152],
    [0.95524, 0.7392, 0.46844],
    [0.99999, 0.71865, 0.48503],
    [1, 0.69907, 0.50753],
  ],
  // CET-L3, linear_kryw_0-100_c71
  fire: [
    [0, 0, 0],
    [0.19751, 0.0015146, 0],
    [0.29229, 0.0026532, 0.000019559],
    [0.39003, 0.0050848, 0.000032782],
    [0.49225, 0.0088392, 0.000014313],
    [0.59839, 0.014551, 0.000019432],
    [0.70784, 0.023412, 0.000017757],
    [0.82007, 0.038493, 0],
    [0.93061, 0.08131, 0],
    [0.98672, 0.25425, 0],
    [0.99866, 0.41145, 0],
    [1, 0.54028, 0.0002582],
    [1, 0.65327, 0.0043898],
    [1, 0.75772, 0.014955],
    [1, 0.85728, 0.037452],
    [1, 0.9533, 0.14149],
    [1, 1, 1],
  ],
  // CET-L8, linear_bmy_10-95_c71
  bmy: [
    [0.0018068, 0.058001, 0.36399],
    [0.058053, 0.085134, 0.46278],
    [0.17849, 0.103, 0.5417],
    [0.33902, 0.095191, 0.57351],
    [0.49008, 0.06569, 0.56843],
    [0.6186, 0.039904, 0.5492],
    [0.73255, 0.045402, 0.52338],
    [0.83402, 0.097033, 0.49171],
    [0.91008, 0.20098, 0.44141],
    [0.95674, 0.31797, 0.37403],
    [0.97586, 0.43355, 0.31962],
    [0.9759, 0.54302, 0.27848],
    [0.98273, 0.63635, 0.23762],
    [0.9904, 0.72292, 0.21862],
    [0.9879, 0.80953, 0.23491],
    [0.97792, 0.89548, 0.26675],
    [0.96182, 0.97559, 0.30477],
  ],
};

// How each activity map is used: links run from `links[0]` (far) to
// `links[1]` (near) along the map, and activity glows at `glow`.
const ACTIVITY = {
  bmy: { links: [0.2, 0.62], glow: 0.9 },
  fire: { links: [0.36, 0.66], glow: 0.86 },
};

// A colour of a map at t from 0 to 1, as red, green, blue from 0 to 255.
function sample(map, t) {
  const at = Math.min(1, Math.max(0, t)) * (map.length - 1);
  const low = Math.floor(at);
  const high = Math.min(map.length - 1, low + 1);
  return [0, 1, 2].map((channel) => Math.round((map[low][channel] + (map[high][channel] - map[low][channel]) * (at - low)) * 255));
}

function distance(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

// The choices a visitor cannot make but a designer can, kept as attributes of <html>.
function choice(name, allowed) {
  const value = document.documentElement.dataset[name];
  return allowed.includes(value) ? value : allowed[0];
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
  const press = { held: false, since: 0, pull: 0 };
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
  nodes.forEach((node, index) => {
    node.size = 1 + Math.min(neighbours[index].length, 8) * 0.09;
  });
  const range = (axis) => {
    const values = nodes.map((node) => node.p[axis]);
    return [Math.min(...values), Math.max(...values)];
  };
  const extent = [range(0), range(1), range(2)];
  const middle = extent.map(([low, high]) => (low + high) / 2);

  // COLOURS AND SPRITES: one soft disc per node colour and per amount of blur.
  function paint() {
    const nodeMode = choice('netNodes', ['position', 'networks']);
    const activityMode = choice('netActivity', ['bmy', 'fire']);
    const activity = ACTIVITY[activityMode];
    let colours;
    if (nodeMode === 'networks') {
      colours = brain.networks.map((network) => network.colour);
      for (const node of nodes) node.tone = node.network;
    } else {
      colours = Array.from({ length: SETTINGS.tones }, (_, step) => sample(MAPS.isoluminant, step / (SETTINGS.tones - 1)));
      const [back, front] = extent[1];
      for (const node of nodes) {
        node.tone = Math.round(((node.p[1] - back) / (front - back)) * (SETTINGS.tones - 1));
      }
    }
    linkColours = [0, 1, 2, 3].map((band) =>
      sample(MAPS[activityMode], activity.links[0] + ((activity.links[1] - activity.links[0]) * band) / 3),
    );
    fireColour = sample(MAPS[activityMode], activity.glow);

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
    centreX = width * (narrow ? 0.5 : 0.63);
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
  function fire(index, strength, hop) {
    const node = nodes[index];
    if (!node || node.rest > clock) return;
    node.active = Math.max(node.active, strength);
    node.rest = clock + SETTINGS.refractory;
    const next = strength * SETTINGS.hopGain;
    if (hop >= SETTINGS.hops || next < 0.1) return;
    const targets = neighbours[index].filter((other) => nodes[other].rest <= clock);
    while (targets.length > SETTINGS.fanOut) targets.splice(Math.floor(Math.random() * targets.length), 1);
    for (const other of targets) {
      const delay = 0.08 + distance(node.p, nodes[other].p) * 0.0042;
      pulses.push({ from: index, to: other, start: clock, end: clock + delay, strength });
      queue.push({ at: clock + delay, index: other, strength: next, hop: hop + 1 });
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
    yaw = -0.62 + Math.sin(clock * 0.07) * 0.3 + (pointer.ex - 0.5) * 0.22 + window.scrollY * 0.00045;
    pitch = 0.14 + (pointer.ey - 0.5) * 0.12;

    // The pull of a press grows while it is held and lets go at once.
    if (press.held) {
      const held = clock - press.since;
      press.pull = Math.min(SETTINGS.pullMost, SETTINGS.pullRise[0] * held + SETTINGS.pullRise[1] * held * held);
    } else {
      press.pull = 0;
    }

    // Forces: links share displacement, springs pull home, a press pulls to the pointer.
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
    const slow = Math.exp(-SETTINGS.damping * dt);
    const pull = press.pull * SETTINGS.spring;
    for (const node of nodes) {
      if (pull > 0) {
        node.vx += (pointer.x - node.hx - node.dx) * pull * dt;
        node.vy += (pointer.y - node.hy - node.dy) * pull * dt;
      }
      node.vx = (node.vx - node.dx * SETTINGS.spring * dt) * slow;
      node.vy = (node.vy - node.dy * SETTINGS.spring * dt) * slow;
      node.dx += node.vx * dt;
      node.dy += node.vy * dt;
      node.active *= Math.exp(-dt / 0.55);
    }

    // Activity that is due, and spontaneous activity now and then.
    if (queue.length) {
      const due = queue.filter((event) => event.at <= clock);
      queue = queue.filter((event) => event.at > clock);
      for (const event of due) fire(event.index, event.strength, event.hop);
    }
    pulses = pulses.filter((pulse) => pulse.end + 0.35 > clock);
    if (clock > nextResting) {
      fire(Math.floor(Math.random() * nodes.length), 0.75, 0);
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

    // Links, in four bands of depth so each band is one stroke.
    const bands = [[], [], [], []];
    for (const edge of links) {
      const a = nodes[edge.i];
      const b = nodes[edge.j];
      bands[Math.min(3, Math.floor(level((a.depth + b.depth) / 2) * 4))].push(edge);
    }
    bands.forEach((band, index) => {
      const [r, g, b] = linkColours[index];
      context.strokeStyle = `rgba(${r},${g},${b},${(0.16 + index * 0.09) * strength})`;
      context.lineWidth = 0.6 + index * 0.18;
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
      context.lineWidth = 1.5;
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

  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.04, Math.max(0.001, (now - last) / 1000));
    last = now;
    clock += dt;
    step(dt);
    draw();
    requestAnimationFrame(frame);
  }

  function rest() {
    yaw = -0.62 + window.scrollY * 0.00045;
    pitch = 0.14;
    draw();
  }

  function refresh() {
    const shouldRun = !still.matches && !document.hidden;
    if (shouldRun && !running) {
      running = true;
      last = performance.now();
      requestAnimationFrame(frame);
    } else if (!shouldRun) {
      running = false;
      press.held = false;
      if (still.matches) rest();
    }
  }

  // POINTER
  function move(event) {
    if (event.pointerType === 'touch' && !press.held) return;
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
    if (still.matches || event.button > 0) return;
    const target = event.target;
    if (target instanceof Element && target.closest('a, button, input, textarea, select, summary, label, [data-no-net]')) {
      return;
    }
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.seen = clock;
    press.held = true;
    press.since = clock;
    const index = nearestNode(pointer.x, pointer.y, 160);
    if (index >= 0) fire(index, 1, 0);
  }

  function up() {
    press.held = false;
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
  // A new palette or a new choice of maps repaints the discs.
  document.addEventListener('palette-change', () => {
    paint();
    if (!running) draw();
  });
  still.addEventListener('change', refresh);
  if (still.matches) rest();
  refresh();

  // For checks while developing: the state can be read.
  if (import.meta.env.DEV) window.__net = { nodes, links, press, pointer };
}
