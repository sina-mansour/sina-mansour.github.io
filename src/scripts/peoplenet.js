// PEOPLE NETWORK: DRAWING AND TOUCH
//
// Draws the Network page's map and answers the pointer. Where the nodes are
// is worked out by peoplenet-layout.js, which this file steps along; the page
// hands over the data and the resting places found when the site was built,
// so nothing jumps when the page opens.
//
// The map is five areas that meet in one point. On a screen that is wider
// than tall the three nested areas lie on the left and the two others on
// the right; on a tall screen the same picture is turned a quarter, with the
// giants of the past at the bottom.
//
// Activity runs over the map as it does over the brain behind the other
// pages: a node near the pointer fires, the firing travels a few links
// outwards, weaker at each step, a node that has fired rests for a moment,
// and now and then a node fires by itself. The links here are far longer than
// those between neighbouring parcels of the brain, so the activity travels
// fewer steps: it should run over the map, not light all of it.

import { sample } from './colourmap.js';
import { SHAPES, createLayout, reshape, step } from './peoplenet-layout.js';

const TAU = Math.PI * 2;

const SETTINGS = {
  colours: {
    self: '#f3f2ee',
    close: '#70d1ff',
    coauthor: '#79d6ce',
    community: '#9cd594',
    contemporary: '#d9c677',
    giant: '#ffb282',
  },
  // the nodes themselves are a little brighter than the lines of their areas
  nodes: {
    self: '#ffffff',
    close: '#9bdfff',
    coauthor: '#a1e2dd',
    community: '#bae2b4',
    contemporary: '#e4d7a0',
    giant: '#ffc9a8',
  },
  ground: '#25282c',
  accent: '#74d0e4',
  ink: '233, 232, 227',
  edge: 18, // room around the areas, in pixels
  tall: 640, // below this width, or on a screen taller than wide, the map is turned
  // links, all solid lines, told apart by colour: shared authorship in the
  // colour of the text, citation violet, shared concepts rose (two colours
  // that none of the areas has)
  kinds: ['233, 232, 227', '182, 155, 255', '255, 143, 191'],
  linkAlpha: [0.1, 0.19, 0.15],
  thin: 1250, // the thinnest link is the map's unit (the radius of a side's circle) over this, in pixels,
  thinnest: 0.3, // but never less than this;
  thicken: 1.8, // a link of width w (1 to 3) is drawn w to this power times as thick,
  bolder: 1.4, // and the widest this much more opaque than the thinnest
  fullAt: 440, // on a smaller map the same links lie closer together: they are drawn fainter, in proportion
  linksEvery: 3, // frames between two redrawings of a kind of link, while the nodes only drift
  linkRatio: 1.25, // the links' canvases have at most this many pixels a point
  // nodes are drawn a little larger where the map is small, to stay easy to hit
  growBelow: 400, // radius of the left circle, in pixels, under which they grow
  growMost: 1.5,
  smallestNode: 1.8, // pixels
  // activity, as on the brain behind the other pages (src/scripts/brainnet.js)
  fireRadius: 44, // pixels around the pointer
  fireCooldown: 0.22, // seconds between two fires from pointer movement
  refractory: 1.15, // a node does not fire again for this long
  hops: 4,
  hopGain: 0.66, // what is left of the activity after each step
  fanOut: 3, // links it travels along from each node
  restingGap: [1.1, 2.6], // activity that starts by itself: seconds apart,
  restingStrength: 0.9, // how strong,
  restingHops: 5, // and how it travels (a little further than activity set off by the pointer)
  restingGain: 0.75,
  restingFanOut: 2,
  travel: [0.08, 0.0026, 1.1], // seconds a link takes: at least, for each pixel, at most
  tail: 0.45, // share of a link that is lit behind the travelling activity
  afterglow: 0.35, // seconds a link stays lit after the activity arrived
  dieDown: 0.55, // seconds for a node's activity to fall to about a third
  glow: 1, // where on the colour map (CET-I2) the activity is
  mostPulses: 400,
  // the borders of the areas, drawn over the links: a line in the area's
  // colour on a wider one in the colour of the ground, which parts the links
  border: 1.5, // pixels, and more on a large map: in proportion beyond `borderGrows`
  borderGrows: 380,
  borderAlpha: 0.95,
  halo: 3.4, // times the line
  haloAlpha: 0.8,
  // the names of the areas, written along their lines
  label: { size: 14, least: 9, family: "'Ubuntu', 'Helvetica Neue', Arial, sans-serif", spacing: 1.6 },
  shortLabels: { contemporary: 'Contemporaries', close: 'Close' }, // used where the full name would take too much of its line
  labelMost: 0.6, // of the stretch of line that carries the name
  dashed: { close: [5, 5] }, // areas whose line is dashed: the border is less sharp than the others
};

// A line of several points on the page: how long it is up to each point,
function lengthsOf(points) {
  const lengths = [0];
  for (let at = 1; at < points.length; at++) lengths.push(lengths[at - 1] + Math.hypot(points[at][0] - points[at - 1][0], points[at][1] - points[at - 1][1]));
  return lengths;
}

// the point a given length along it, with the direction of the line there,
function pointAlong(points, lengths, far) {
  let at = 1;
  while (at < points.length - 1 && lengths[at] < far) at++;
  const part = (far - lengths[at - 1]) / (lengths[at] - lengths[at - 1] || 1);
  const [ax, ay] = points[at - 1];
  const [bx, by] = points[at];
  return [ax + (bx - ax) * part, ay + (by - ay) * part, Math.atan2(by - ay, bx - ax)];
}

// and the stretch of it between two lengths.
function stretch(points, lengths, from, to) {
  const piece = [pointAlong(points, lengths, from)];
  for (let at = 0; at < points.length; at++) if (lengths[at] > from && lengths[at] < to) piece.push(points[at]);
  piece.push(pointAlong(points, lengths, to));
  return piece;
}

function element(tag, className, text) {
  const made = document.createElement(tag);
  if (className) made.className = className;
  if (text !== undefined) made.textContent = text;
  return made;
}

export function startPeople(root) {
  if (!root || root.dataset.started) return;
  root.dataset.started = 'true';
  const canvas = root.querySelector('canvas');
  // The links are many and change slowly: each kind has a canvas of its own
  // under the nodes', drawn at the screen's plain resolution, and the three
  // take turns, one a frame. The nodes and what the pointer lights up are
  // drawn every frame, at the screen's full resolution.
  const linkLayers = SETTINGS.kinds.map(() => {
    const layer = document.createElement('canvas');
    layer.className = 'people-links';
    layer.setAttribute('aria-hidden', 'true');
    root.insertBefore(layer, canvas);
    return { canvas: layer, context: layer.getContext('2d'), stale: true };
  });
  // The borders of the areas and their names do not change at all between
  // two resizes: they have a canvas of their own too, over the links, drawn once.
  const frameLayer = document.createElement('canvas');
  frameLayer.className = 'people-links';
  frameLayer.setAttribute('aria-hidden', 'true');
  root.insertBefore(frameLayer, canvas);
  const framePen = frameLayer.getContext('2d');
  const nameTag = root.querySelector('.people-name');
  const slot = root.querySelector('.people-card-slot');
  const card = root.querySelector('.people-card');
  const list = document.querySelector('.people-list'); // the same people as plain names, under the map
  const data = JSON.parse(root.querySelector('script[type="application/json"]').textContent);
  const context = canvas.getContext('2d');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const labels = Object.fromEntries(data.groups.map((group) => [group.id, group.label]));

  // STATE
  // the form of the areas: the page's, or for now the one asked for in the address (?shape=drops)
  const asked = new URLSearchParams(window.location.search).get('shape');
  let form = SHAPES.includes(asked) && data.homes[asked] ? asked : data.shape;
  const layout = createLayout(data, form, data.homes[form]);
  // how far the map reaches from the meeting point: to the left, to the right, up and down
  let reach = layout.shape.box;
  const nodes = layout.nodes;
  const links = layout.links;
  const linksOf = nodes.map(() => []);
  links.forEach((link, index) => {
    linksOf[link.a].push(index);
    linksOf[link.b].push(index);
  });
  // links of one kind and about one width are drawn in one go
  const BUCKETS = 5;
  const bundles = [];
  // Links to the owner are left out here: nearly everyone has one, and
  // together they would cover the map. They show when the owner, or the
  // person at their other end, is looked at.
  links.forEach((link, index) => {
    if (link.a === 0 || link.b === 0) return;
    const bucket = Math.min(BUCKETS - 1, Math.floor(((link.width - 1) / 2) * BUCKETS));
    const key = link.kind * BUCKETS + bucket;
    (bundles[key] ||= { kind: link.kind, width: 1 + ((bucket + 0.5) * 2) / BUCKETS, links: [] }).links.push(index);
  });
  const active = new Float32Array(nodes.length); // how strongly each node is firing
  const rest = new Float32Array(nodes.length).fill(-10); // until when each node rests
  let pulses = []; // activity on its way along a link
  let queue = []; // and the firing it will set off on arrival
  let nextResting = 1.5;
  let width = 0;
  let height = 0;
  let radius = 1; // pixels to one of the map's own lengths: the left side has the area of a circle this large
  let originX = 0; // where the areas meet, in pixels
  let originY = 0;
  let grow = 1; // how much larger than to scale the nodes are drawn
  let turned = false;
  let ratio = 1;
  let linkRatio = 1;
  let frames = 0;
  let clock = 0;
  let last = 0;
  let running = false;
  let seen = true;
  let lastFire = 0;
  let hovered = -1;
  let selected = -1;
  let press = null; // a held press: where, in the map's own lengths, and since when
  let down = null;
  let livelyUntil = 0; // nodes moved by a press take a moment to come to rest again
  const pointer = { x: -1e4, y: -1e4, inside: false };
  const spent = { step: 0, draw: 0, frames: 0 }; // milliseconds, for checks while developing

  // THE LIGHT OF A FIRING NODE: one soft disc, drawn at whatever size is needed.
  const fireColour = sample(SETTINGS.glow);
  const fireSprite = document.createElement('canvas');
  {
    fireSprite.width = fireSprite.height = 64;
    const pen = fireSprite.getContext('2d');
    const gradient = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
    const [r, g, b] = fireColour;
    const blur = 0.9;
    const peak = 1 / (1 + 2.6 * blur * blur);
    gradient.addColorStop(0, `rgba(${r},${g},${b},${peak})`);
    gradient.addColorStop(Math.max(0.08, 0.62 - blur * 0.5), `rgba(${r},${g},${b},${peak * 0.92})`);
    gradient.addColorStop(Math.min(0.98, 0.8 + blur * 0.1), `rgba(${r},${g},${b},${peak * (0.12 + blur * 0.3)})`);
    gradient.addColorStop(1, `rgba(${r},${g},${b},0)`);
    pen.fillStyle = gradient;
    pen.fillRect(0, 0, 64, 64);
  }

  // FROM THE MAP'S LENGTHS TO PIXELS AND BACK
  const toScreen = (x, y) => (turned ? [originX - y * radius, originY + x * radius] : [originX + x * radius, originY + y * radius]);
  const toMap = (sx, sy) => (turned ? [(sy - originY) / radius, (originX - sx) / radius] : [(sx - originX) / radius, (sy - originY) / radius]);
  const drawn = (node) => Math.max(SETTINGS.smallestNode, node.r * radius * grow);

  function resize() {
    const box = root.getBoundingClientRect();
    width = Math.max(240, box.width);
    turned = width < SETTINGS.tall || window.innerHeight > window.innerWidth;
    const long = reach.left + reach.right;
    const room = width - 2 * SETTINGS.edge;
    radius = turned ? room / (2 * reach.half) : room / long;
    // on a wide screen the map is no taller than the window leaves room for
    if (!turned) radius = Math.min(radius, Math.max(150, (window.innerHeight - 150) / (2 * reach.half)));
    height = Math.round((turned ? long : 2 * reach.half) * radius + 2 * SETTINGS.edge);
    if (turned) {
      originX = width / 2;
      originY = SETTINGS.edge + reach.left * radius;
    } else {
      originX = (width - long * radius) / 2 + reach.left * radius;
      originY = height / 2;
    }
    grow = Math.min(SETTINGS.growMost, Math.max(1, Math.sqrt(SETTINGS.growBelow / radius)));
    ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.height = `${height}px`;
    linkRatio = Math.min(ratio, SETTINGS.linkRatio);
    for (const layer of linkLayers) {
      layer.canvas.width = Math.round(width * linkRatio);
      layer.canvas.height = Math.round(height * linkRatio);
      layer.canvas.style.height = `${height}px`;
      layer.stale = true;
    }
    frameLayer.width = canvas.width;
    frameLayer.height = canvas.height;
    frameLayer.style.height = `${height}px`;
    root.toggleAttribute('data-turned', turned);
    drawBorders();
  }

  // ACTIVITY: a node fires, and the firing travels along a few of its links.
  function fire(index, strength, hop, resting = false) {
    if (rest[index] > clock) return;
    active[index] = Math.max(active[index], strength);
    rest[index] = clock + SETTINGS.refractory;
    const next = strength * (resting ? SETTINGS.restingGain : SETTINGS.hopGain);
    if (hop >= (resting ? SETTINGS.restingHops : SETTINGS.hops) || next < 0.1 || pulses.length > SETTINGS.mostPulses) return;
    // activity leaves the owner along the owner's links, but does not travel to the owner along a link that is not drawn
    const targets = linksOf[index].filter((at) => (index === 0 || (links[at].a !== 0 && links[at].b !== 0)) && rest[links[at].a === index ? links[at].b : links[at].a] <= clock);
    while (targets.length > (resting ? SETTINGS.restingFanOut : SETTINGS.fanOut)) targets.splice(Math.floor(Math.random() * targets.length), 1);
    const [least, each, most] = SETTINGS.travel;
    for (const at of targets) {
      const other = links[at].a === index ? links[at].b : links[at].a;
      const far = Math.hypot(nodes[other].x - nodes[index].x, nodes[other].y - nodes[index].y) * radius;
      const delay = Math.min(most, least + far * each);
      pulses.push({ link: at, from: index, to: other, start: clock, end: clock + delay, strength });
      queue.push({ at: clock + delay, index: other, strength: next, hop: hop + 1, resting });
    }
  }

  function nodeAt(sx, sy, slack, rested = false) {
    let found = -1;
    let nearest = Infinity;
    for (let index = 0; index < nodes.length; index++) {
      if (rested && rest[index] > clock) continue;
      const [x, y] = toScreen(nodes[index].x, nodes[index].y);
      const far = Math.hypot(x - sx, y - sy) - drawn(nodes[index]);
      if (far < slack && far < nearest) {
        nearest = far;
        found = index;
      }
    }
    return found;
  }

  // DRAWING
  function trace(pen, points) {
    pen.beginPath();
    points.forEach(([x, y], at) => (at ? pen.lineTo(x, y) : pen.moveTo(x, y)));
  }

  // The name of an area, a letter at a time along its line, which is opened
  // where the name stands.
  function borderName(pen, group) {
    const area = layout.shape.groups[group];
    let path = (turned ? area.name.tall : area.name.wide).map(([x, y]) => toScreen(x, y));
    if (path.length < 2) return;
    if (path[path.length - 1][0] < path[0][0]) path = path.reverse(); // read from the left
    const lengths = lengthsOf(path);
    const whole = lengths[lengths.length - 1];
    const { size, least, family, spacing } = SETTINGS.label;
    let small = Math.max(least, Math.min(size, radius / 26));
    let text = labels[group].toUpperCase();
    let widths = [];
    let total = 0;
    const measure = () => {
      pen.font = `500 ${small}px ${family}`;
      widths = [...text].map((letter) => pen.measureText(letter).width + spacing);
      total = widths.reduce((sum, value) => sum + value, 0);
    };
    measure();
    const most = SETTINGS.labelMost;
    if (total > most * whole && SETTINGS.shortLabels[group]) {
      text = SETTINGS.shortLabels[group].toUpperCase();
      measure();
    }
    if (total > most * whole) {
      small = Math.max(7, (small * most * whole) / total);
      measure();
    }
    if (total > whole) return;
    const start = (whole - total) / 2;
    // open the line
    pen.globalCompositeOperation = 'destination-out';
    trace(pen, stretch(path, lengths, Math.max(0, start - 7), Math.min(whole, start + total + 7)));
    pen.lineWidth = borderWidth() * SETTINGS.halo + 2;
    pen.lineCap = 'butt';
    pen.stroke();
    pen.globalCompositeOperation = 'source-over';
    // the letters, each with a rim in the colour of the ground: links run under them
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.lineJoin = 'round';
    let along = start;
    const letters = [...text];
    for (let at = 0; at < letters.length; at++) {
      const [x, y, angle] = pointAlong(path, lengths, along + widths[at] / 2);
      pen.save();
      pen.translate(x, y);
      pen.rotate(angle);
      pen.lineWidth = 3.5;
      pen.strokeStyle = SETTINGS.ground;
      pen.globalAlpha = 0.85;
      pen.strokeText(letters[at], 0, 0.5);
      pen.globalAlpha = 0.95;
      pen.fillStyle = SETTINGS.colours[group];
      pen.fillText(letters[at], 0, 0.5);
      pen.restore();
      along += widths[at];
    }
    pen.globalAlpha = 1;
  }

  const borderWidth = () => SETTINGS.border * Math.max(1, radius / SETTINGS.borderGrows);

  function drawBorders() {
    const pen = framePen;
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.clearRect(0, 0, width, height);
    const groups = Object.keys(layout.shape.groups);
    const lines = groups.map((group) => layout.shape.groups[group].line.map(([x, y]) => toScreen(x, y)));
    pen.lineJoin = 'round';
    pen.lineCap = 'round';
    // first what parts the links, under every line; then the lines
    pen.strokeStyle = SETTINGS.ground;
    pen.globalAlpha = SETTINGS.haloAlpha;
    pen.lineWidth = borderWidth() * SETTINGS.halo;
    for (const line of lines) {
      trace(pen, line);
      pen.stroke();
    }
    pen.globalAlpha = SETTINGS.borderAlpha;
    pen.lineWidth = borderWidth();
    pen.lineCap = 'butt';
    groups.forEach((group, at) => {
      trace(pen, lines[at]);
      pen.strokeStyle = SETTINGS.colours[group];
      pen.setLineDash((SETTINGS.dashed[group] || []).map((length) => length * borderWidth() / SETTINGS.border));
      pen.stroke();
    });
    pen.setLineDash([]);
    pen.globalAlpha = 1;
    for (const group of groups) borderName(pen, group);
  }

  // How thick a link of width w (1 to 3) is drawn, in pixels, and how opaque.
  const thinnest = () => Math.max(SETTINGS.thinnest, radius / SETTINGS.thin);
  const thick = (w) => thinnest() * w ** SETTINGS.thicken;
  const bold = (w) => (1 + (SETTINGS.bolder * (w - 1)) / 2) * Math.min(1, radius / SETTINGS.fullAt);

  // The links of one kind, on their own canvas; quieter while one node is
  // looked at, whose own links are drawn with the nodes.
  function drawLinks(kind) {
    const layer = linkLayers[kind];
    const pen = layer.context;
    layer.stale = false;
    pen.setTransform(linkRatio, 0, 0, linkRatio, 0, 0);
    pen.clearRect(0, 0, width, height);
    const points = nodes.map((node) => toScreen(node.x, node.y));
    const chosen = selected >= 0 ? selected : hovered;
    pen.lineCap = 'butt';
    for (const bundle of bundles) {
      if (!bundle || bundle.kind !== kind) continue;
      pen.beginPath();
      for (const at of bundle.links) {
        const link = links[at];
        if (chosen >= 0 && (link.a === chosen || link.b === chosen)) continue;
        pen.moveTo(points[link.a][0], points[link.a][1]);
        pen.lineTo(points[link.b][0], points[link.b][1]);
      }
      pen.lineWidth = thick(bundle.width);
      const quiet = chosen >= 0 ? (selected >= 0 ? 0.3 : 0.6) : 1;
      pen.strokeStyle = `rgba(${SETTINGS.kinds[kind]}, ${Math.min(1, SETTINGS.linkAlpha[kind] * bold(bundle.width) * quiet)})`;
      pen.stroke();
    }
  }

  function draw() {
    // The links follow their nodes with a small delay: while the nodes only
    // drift, one kind is drawn again every few frames; while a press moves
    // them, one a frame; and at once whatever a change made stale.
    const every = press || clock < livelyUntil ? 1 : SETTINGS.linksEvery;
    const turn = frames % every === 0 ? (frames / every) % linkLayers.length : -1;
    frames++;
    linkLayers.forEach((layer, kind) => (layer.stale || kind === turn) && drawLinks(kind));

    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    const points = nodes.map((node) => toScreen(node.x, node.y));
    const chosen = selected >= 0 ? selected : hovered;
    const near = new Uint8Array(nodes.length);
    if (chosen >= 0) {
      near[chosen] = 1;
      for (const at of linksOf[chosen]) near[links[at].a] = near[links[at].b] = 1;
    }

    // the links of the node that is looked at, each in the colour of its kind
    if (chosen >= 0) {
      context.lineCap = 'butt';
      for (const at of linksOf[chosen]) {
        const link = links[at];
        context.beginPath();
        context.moveTo(points[link.a][0], points[link.a][1]);
        context.lineTo(points[link.b][0], points[link.b][1]);
        context.lineWidth = Math.max(1, thick(link.width) * 1.25);
        context.strokeStyle = `rgb(${SETTINGS.kinds[link.kind]})`;
        context.globalAlpha = selected >= 0 ? 0.85 : 0.68;
        context.stroke();
      }
      context.globalAlpha = 1;
    }
    // activity on its way along a link
    const [fr, fg, fb] = fireColour;
    context.lineCap = 'round';
    for (const pulse of pulses) {
      const from = points[pulse.from];
      const to = points[pulse.to];
      const along = Math.min(1, (clock - pulse.start) / (pulse.end - pulse.start));
      const fade = clock > pulse.end ? Math.max(0, 1 - (clock - pulse.end) / SETTINGS.afterglow) : 1;
      const tail = Math.max(0, along - SETTINGS.tail);
      context.strokeStyle = `rgba(${fr},${fg},${fb},${0.75 * pulse.strength * fade})`;
      context.lineWidth = Math.max(1.3, thick(links[pulse.link].width));
      context.beginPath();
      context.moveTo(from[0] + (to[0] - from[0]) * tail, from[1] + (to[1] - from[1]) * tail);
      context.lineTo(from[0] + (to[0] - from[0]) * along, from[1] + (to[1] - from[1]) * along);
      context.stroke();
    }

    // the nodes
    for (let index = nodes.length - 1; index >= 0; index--) {
      const node = nodes[index];
      const [x, y] = points[index];
      const r = drawn(node);
      const dim = selected >= 0 && !near[index] ? 0.3 : 1;
      context.globalAlpha = dim;
      context.beginPath();
      context.arc(x, y, r, 0, TAU);
      context.fillStyle = SETTINGS.nodes[node.group];
      context.fill();
      context.lineWidth = 1;
      context.strokeStyle = SETTINGS.ground;
      context.stroke();
      if (active[index] > 0.03) {
        const glow = r * (1.6 + active[index] * 2.4) + 5;
        context.globalAlpha = Math.min(1, active[index] * 0.95) * dim;
        context.globalCompositeOperation = 'lighter';
        context.drawImage(fireSprite, x - glow, y - glow, glow * 2, glow * 2);
        context.globalCompositeOperation = 'source-over';
        context.globalAlpha = dim;
      }
      if (index === 0) {
        context.beginPath();
        context.arc(x, y, r + 3, 0, TAU);
        context.lineWidth = 1;
        context.strokeStyle = SETTINGS.accent;
        context.stroke();
      }
      if (index === selected || index === hovered) {
        context.beginPath();
        context.arc(x, y, r + (index === selected ? 4 : 3), 0, TAU);
        context.lineWidth = index === selected ? 1.6 : 1.1;
        context.strokeStyle = '#ffffff';
        context.globalAlpha = index === selected ? 1 : 0.85;
        context.stroke();
      }
    }
    context.globalAlpha = 1;

    // the name under the pointer keeps to its node
    if (hovered >= 0 && hovered !== selected) {
      const [x, y] = points[hovered];
      nameTag.style.transform = `translate(${Math.round(x)}px, ${Math.round(y - drawn(nodes[hovered]) - 9)}px) translate(-50%, -100%)`;
    }
  }

  // TIME
  function advance(dt) {
    clock += dt;
    const about = { still: selected, wind: !still.matches };
    if (press) about.press = { x: press.x, y: press.y, held: (clock - press.since) / 0.35 };
    const parts = dt > 0.022 ? 2 : 1;
    for (let part = 0; part < parts; part++) step(layout, dt / parts, clock, about);
    const fall = Math.exp(-dt / SETTINGS.dieDown);
    for (let index = 0; index < active.length; index++) active[index] *= fall;
    // activity that is due, and activity that starts by itself now and then
    if (queue.length) {
      const due = queue.filter((event) => event.at <= clock);
      queue = queue.filter((event) => event.at > clock);
      for (const event of due) fire(event.index, event.strength, event.hop, event.resting);
    }
    pulses = pulses.filter((pulse) => pulse.end + SETTINGS.afterglow > clock);
    if (clock > nextResting) {
      fire(1 + Math.floor(Math.random() * (nodes.length - 1)), SETTINGS.restingStrength, 0, true);
      nextResting = clock + SETTINGS.restingGap[0] + Math.random() * (SETTINGS.restingGap[1] - SETTINGS.restingGap[0]);
    }
    // the pointer may rest while the nodes drift under it
    if (pointer.inside && !down) hover(nodeAt(pointer.x, pointer.y, 5));
  }

  function frame(now) {
    if (!running) return;
    if (!root.isConnected) {
      running = false;
      return;
    }
    const dt = Math.min(0.04, Math.max(0.001, (now - last) / 1000));
    last = now;
    const before = performance.now();
    advance(dt);
    const between = performance.now();
    draw();
    spent.step += between - before;
    spent.draw += performance.now() - between;
    spent.frames++;
    requestAnimationFrame(frame);
  }

  function refresh() {
    const shouldRun = !still.matches && !document.hidden && seen && root.isConnected;
    if (shouldRun && !running) {
      running = true;
      last = performance.now();
      requestAnimationFrame(frame);
    } else if (!shouldRun) {
      running = false;
      draw();
    }
  }

  // THE NAME AND THE CARD
  function hover(index) {
    if (index === hovered) return;
    hovered = index;
    if (selected < 0) linkLayers.forEach((layer) => (layer.stale = true));
    canvas.style.cursor = index >= 0 ? 'pointer' : '';
    if (index >= 0 && index !== selected) {
      nameTag.textContent = data.nodes[index].name;
      nameTag.style.setProperty('--c', SETTINGS.colours[nodes[index].group]);
      nameTag.setAttribute('data-on', '');
    } else {
      nameTag.removeAttribute('data-on');
    }
    if (!running) draw();
  }

  // A link that leaves the page, opened beside it so that the map stays as it is.
  function outside(link) {
    link.target = '_blank';
    link.rel = 'noopener';
    return link;
  }

  // One of the small marks beside a person's name: a link to a profile.
  function mark(entry) {
    const link = outside(element('a', 'people-card-mark'));
    link.href = entry.href;
    link.title = entry.title;
    link.setAttribute('aria-label', entry.title);
    const drawing = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    drawing.setAttribute('viewBox', '0 0 24 24');
    drawing.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', data.icons[entry.icon] || data.icons.link);
    drawing.append(path);
    link.append(drawing);
    return link;
  }

  function fillCard(index) {
    const person = data.nodes[index];
    const about = person.card || {};
    card.replaceChildren();
    card.style.setProperty('--c', SETTINGS.colours[person.group]);
    const head = element('div', 'people-card-head');
    head.append(element('span', 'people-card-kind', person.group === 'self' ? '' : labels[person.group]));
    const close = element('button', 'people-card-close');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    close.textContent = '×';
    close.addEventListener('click', () => select(-1));
    head.append(close);
    const name = element('div', 'people-card-name');
    name.append(element('h2', '', person.name));
    if (about.links?.length) {
      const marks = element('span', 'people-card-marks');
      for (const entry of about.links) marks.append(mark(entry));
      name.append(marks);
    }
    card.append(head, name);
    const facts = [about.years, about.about].filter(Boolean).join(' · ');
    if (facts) card.append(element('p', 'people-card-facts', facts));
    if (about.known) card.append(element('p', 'people-card-known', about.known));
    if (about.note) card.append(element('p', 'people-card-note', about.note));
    if (about.papers?.length) {
      card.append(element('p', 'people-card-count', about.count === 1 ? 'One publication together' : `${about.count} publications together`));
      const list = element('ul', 'people-card-papers');
      for (const paper of about.papers) {
        const item = element('li');
        const link = outside(element('a', '', paper.title));
        link.href = paper.href;
        item.append(link);
        list.append(item);
      }
      if (about.count > about.papers.length) list.append(element('li', 'more', `and ${about.count - about.papers.length} more`));
      card.append(list);
    }
    if (about.cited) {
      const times = about.cited === 1 ? 'Cited once' : `Cited ${about.cited} times`;
      card.append(element('p', 'people-card-count', `${times} in my publications${about.works?.length ? ', most often' : ''}`));
      if (about.works?.length) {
        const list = element('ul', 'people-card-papers');
        for (const work of about.works) {
          const item = element('li');
          const link = outside(element('a', '', work.title));
          link.href = work.href;
          item.append(link);
          list.append(item);
        }
        card.append(list);
      }
    }
    if (person.concepts?.length) {
      const list = element('ul', 'people-card-concepts');
      for (const concept of person.concepts) list.append(element('li', '', concept));
      card.append(list);
    }
  }

  // On a wide screen the card stands on the other side from the node it
  // describes, in the middle of the large area there. In the turned map it
  // stands at the top, or at the bottom when the node would be under it.
  function placeCard() {
    if (selected < 0) return;
    root.removeAttribute('data-card-low');
    if (!turned) {
      const [x, y] = toScreen(...layout.shape.middle[nodes[selected].hx <= 0 ? 1 : -1]);
      const box = card.getBoundingClientRect();
      const halfWide = box.width / 2 + 8;
      const halfHigh = box.height / 2 + 8;
      slot.style.left = `${Math.round(Math.min(width - halfWide, Math.max(halfWide, x)))}px`;
      slot.style.top = `${Math.round(Math.min(Math.max(halfHigh, height - halfHigh), Math.max(halfHigh, y)))}px`;
      return;
    }
    slot.style.left = slot.style.top = '';
    const map = canvas.getBoundingClientRect();
    const box = card.getBoundingClientRect();
    const [x, y] = toScreen(nodes[selected].x, nodes[selected].y);
    const around = drawn(nodes[selected]) + 26;
    const under = map.left + x > box.left - around && map.left + x < box.right + around && map.top + y > box.top - around && map.top + y < box.bottom + around;
    root.toggleAttribute('data-card-low', under);
  }

  function select(index) {
    selected = index;
    linkLayers.forEach((layer) => (layer.stale = true));
    list?.querySelectorAll('[aria-pressed="true"]').forEach((button) => button.setAttribute('aria-pressed', 'false'));
    if (index >= 0) {
      nodes[index].vx = nodes[index].vy = 0;
      fillCard(index);
      card.hidden = false;
      nameTag.removeAttribute('data-on');
      list?.querySelector(`[data-person="${index}"]`)?.setAttribute('aria-pressed', 'true');
      placeCard();
      rest[index] = -10;
      if (!still.matches) fire(index, 1, 0);
    } else {
      card.hidden = true;
    }
    if (!running) draw();
  }

  // POINTER
  function place(event) {
    const box = canvas.getBoundingClientRect();
    pointer.x = event.clientX - box.left;
    pointer.y = event.clientY - box.top;
    pointer.inside = true;
  }

  canvas.addEventListener('pointermove', (event) => {
    place(event);
    if (press) [press.x, press.y] = toMap(pointer.x, pointer.y);
    if (event.pointerType !== 'touch' && !down) hover(nodeAt(pointer.x, pointer.y, 5));
    if (still.matches || press || clock - lastFire < SETTINGS.fireCooldown) return;
    const index = nodeAt(pointer.x, pointer.y, SETTINGS.fireRadius, true);
    if (index >= 0) {
      lastFire = clock;
      fire(index, 1, 0);
    }
  });
  canvas.addEventListener('pointerleave', () => {
    pointer.inside = false;
    if (!down) hover(-1);
  });
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button > 0) return;
    place(event);
    const index = nodeAt(pointer.x, pointer.y, event.pointerType === 'touch' ? 12 : 5);
    down = { x: event.clientX, y: event.clientY, index, at: performance.now() };
    if (index < 0 && !still.matches) {
      const [x, y] = toMap(pointer.x, pointer.y);
      press = { x, y, since: clock };
      const nearby = nodeAt(pointer.x, pointer.y, 140, true);
      if (nearby >= 0) fire(nearby, 1, 0);
    }
    if (event.pointerType !== 'touch') canvas.setPointerCapture?.(event.pointerId);
  });
  const release = (event) => {
    if (!down) return;
    const moved = Math.hypot(event.clientX - down.x, event.clientY - down.y);
    const quick = performance.now() - down.at < 350;
    if (event.type === 'pointerup' && moved < 7) {
      if (down.index >= 0) select(down.index === selected ? -1 : down.index);
      else if (quick) select(-1);
    }
    if (press) livelyUntil = clock + 2;
    down = null;
    press = null;
    if (event.pointerType === 'touch') {
      pointer.inside = false;
      hover(-1);
    }
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  window.addEventListener('blur', () => {
    down = null;
    press = null;
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && selected >= 0 && root.isConnected) select(-1);
  });
  // the list under the map chooses a node as a press on the map does
  list?.addEventListener('click', (event) => {
    const button = event.target instanceof Element && event.target.closest('[data-person]');
    if (!button) return;
    const index = Number(button.dataset.person);
    select(index === selected ? -1 : index);
    if (selected >= 0) canvas.scrollIntoView({ block: 'nearest', behavior: still.matches ? 'auto' : 'smooth' });
  });

  // THE FORM OF THE AREAS, for now to be chosen on the page: the nodes
  // travel to their places in the form chosen.
  const chooser = document.querySelector('[data-people-shapes]');
  function setForm(name) {
    if (!data.homes[name]) return;
    form = name;
    reshape(layout, data, name, data.homes[name]);
    if (still.matches) for (const node of nodes) [node.x, node.y, node.away] = [node.hx, node.hy, false];
    reach = layout.shape.box;
    chooser?.querySelectorAll('[data-shape]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.shape === name)));
    livelyUntil = clock + 3;
    resize();
    draw();
    placeCard();
  }
  chooser?.addEventListener('click', (event) => {
    const button = event.target instanceof Element && event.target.closest('[data-shape]');
    if (button && root.isConnected) setForm(button.dataset.shape);
  });
  chooser?.querySelectorAll('[data-shape]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.shape === form)));

  // START
  resize();
  draw();
  new ResizeObserver(() => {
    const before = width;
    resize();
    if (width !== before || !running) draw();
    placeCard();
  }).observe(root);
  window.addEventListener('resize', () => {
    resize();
    draw();
    placeCard();
  });
  new IntersectionObserver((entries) => {
    seen = entries[entries.length - 1].isIntersecting;
    refresh();
  }).observe(canvas);
  document.addEventListener('visibilitychange', refresh);
  still.addEventListener('change', refresh);
  document.fonts?.ready.then(() => {
    drawBorders();
    if (!running) draw();
  });
  refresh();

  // For checks while developing: the state can be read.
  if (import.meta.env.DEV) {
    window.__people = {
      nodes,
      links,
      shape: () => layout.shape,
      setForm,
      toScreen,
      select,
      fire,
      pulses: () => pulses,
      active: () => active,
      spent,
      state: () => ({ hovered, selected, turned, radius, width, height, running, press, grow, form }),
    };
  }
}
