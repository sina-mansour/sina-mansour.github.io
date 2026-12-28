// PEOPLE NETWORK: DRAWING AND TOUCH
//
// Draws the Network page's map and answers the pointer. Where the nodes are
// is worked out by peoplenet-layout.js, which this file steps along; the page
// hands over the data and the resting places found when the site was built,
// so nothing jumps when the page opens.
//
// The map is five areas that meet in one point, the two halves of an
// hourglass on its side: contemporaries and the giants of the past on the
// left, close collaborators, co-authors and the research community on the
// right. It is as wide as the page lets it be and takes a set share of the
// window's height; the hourglass is made taller or flatter to fill that.
//
// A search box and a list of interests beside the map light up the people
// who match, and let the others fade.
//
// Activity runs over the map as it does over the brain behind the other
// pages: a node near the pointer fires, the firing travels a few links
// outwards, weaker at each step, a node that has fired rests for a moment,
// and now and then a node fires by itself. The links here are far longer than
// those between neighbouring parcels of the brain, so the activity travels
// fewer steps: it should run over the map, not light all of it.

import { sample } from './colourmap.js';
import { createLayout, reshape, step } from './peoplenet-layout.js';

const TAU = Math.PI * 2;

const SETTINGS = {
  // the colours of the five areas come with the page's data (`colours`);
  // the nodes and the names are this much brighter than the lines, of the way to white
  self: '#f3f2ee',
  brighter: 0.12,
  ground: '#25282c',
  accent: '#74d0e4',
  ink: '233, 232, 227',
  edge: 18, // room around the areas, in pixels,
  edgeNarrow: 6, // and where the map is narrow, which then takes nearly all the width
  // the map is as wide as the page allows and this share of the window high,
  high: 0.6,
  lowest: 300, // but never lower
  highest: 860, // or higher than this, in pixels
  narrow: 640, // below this width the card of a person stands under the map, not on it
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
  mapLabels: { close: 'Close' }, // on the map "close" stands before "co-authors" and reads with it
  shortLabels: { contemporary: 'Contemporaries' }, // used where the full name would take too much of its line
  labelMost: 0.8, // of the stretch of line that carries the name
  // areas whose arc is dashed, the border being less sharp than the others
  // (the stretch on the outline of the hourglass stays whole)
  dashed: { close: [5, 5] },
  // THE GLASS: the hourglass looks made of glass, lit from the upper left.
  // Lengths are pixels on a map whose unit is 220 pixels, and follow its size.
  glass: {
    light: [-0.55, -0.83], // where the light comes from
    wall: 5, // how thick the glass is: its outer face lies this far outside the areas' outline
    wallAlpha: 0.055,
    shadow: { colour: 'rgba(0, 0, 0, 0.5)', blur: 20, dx: 7, dy: 12 }, // cast on the page
    inside: 'rgba(12, 14, 17, 0.2)', // the page seen through the glass is a little darker
    body: [0.075, 0.1], // the sheen across each half: light towards the lamp, dark away from it
    glow: { colour: 'rgba(255, 255, 255, 0.42)', blur: 9, dx: 4, dy: 6 }, // inside the edge that faces the light
    shade: { colour: 'rgba(0, 0, 0, 0.5)', blur: 12, dx: -5, dy: -7 }, // and inside the edge away from it
    rim: { width: 1.4, alpha: [0.85, 0.1, 0.34] }, // the outer edge: bright, nearly gone, then lit again from behind
    // the lamp mirrored in the glass: a streak inside the edge that faces it, on the round of each half
    // (`parts` are stretches of that edge; each is widest in its middle and runs out to a point)
    streak: { facing: 0.72, round: 0.45, inset: 15, width: 7, alpha: 0.17, blur: 2.5, parts: [[0.03, 0.7], [0.77, 0.95]] },
    join: 34, // two names nearer than this on the outline: the bright edge is left out between them too
  },
  // people who match the search or the interests chosen are ringed, the others fade
  lit: { ring: '#ffffff', width: 1.4, away: 2.4, others: 0.24, links: 0.35 },
};

// A colour brought part of the way to white.
function brighter(colour, by) {
  const parts = [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16));
  return `#${parts.map((value) => Math.round(value + (255 - value) * by).toString(16).padStart(2, '0')).join('')}`;
}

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
  // Under everything, the shadow of the glass; over everything, its sheen.
  const underLayer = document.createElement('canvas');
  underLayer.className = 'people-links';
  underLayer.setAttribute('aria-hidden', 'true');
  root.insertBefore(underLayer, canvas);
  const underPen = underLayer.getContext('2d');
  const glassLayer = document.createElement('canvas');
  glassLayer.className = 'people-links people-glass';
  glassLayer.setAttribute('aria-hidden', 'true');
  canvas.after(glassLayer);
  const glassPen = glassLayer.getContext('2d');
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
  const colours = { self: SETTINGS.self, ...data.colours };
  const fills = Object.fromEntries(Object.entries(colours).map(([group, colour]) => [group, group === 'self' ? '#ffffff' : brighter(colour, SETTINGS.brighter)]));

  // STATE
  // How much room the map has: the width of its place on the page, and a
  // share of the window's height. A phone's browser changes that height
  // while the page scrolls (its bars come and go), so it is read again only
  // when the width changes, or the height by much.
  let sized = { width: 0, view: 0 };
  function room() {
    const wide = Math.max(240, root.getBoundingClientRect().width);
    if (wide !== sized.width || Math.abs(window.innerHeight - sized.view) > 120) sized = { width: wide, view: window.innerHeight };
    const high = Math.min(SETTINGS.highest, Math.max(SETTINGS.lowest, SETTINGS.high * sized.view));
    const tight = wide < SETTINGS.narrow;
    const around = tight ? SETTINGS.edgeNarrow : SETTINGS.edge;
    return { wide, high, tight, around, wanted: (wide - 2 * around) / (high - 2 * around) };
  }
  // the hourglass is as tall for its width as the room asks, of the forms the page brought places for
  const nearest = (wanted) => data.aspects.reduce((best, value) => (Math.abs(Math.log(value / wanted)) < Math.abs(Math.log(best / wanted)) ? value : best));
  let aspect = nearest(room().wanted);
  const layout = createLayout(data, aspect, data.homes[aspect]);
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
  let radius = 1; // pixels to one of the map's own lengths: each side has the area of a circle this large
  let originX = 0; // where the areas meet, in pixels
  let originY = 0;
  let grow = 1; // how much larger than to scale the nodes are drawn
  let narrow = false;
  // the glass, for now to be tried on the page: on, unless the address says ?glass=off
  let glass = new URLSearchParams(window.location.search).get('glass') !== 'off';
  let nameGaps = []; // where the names stand on the outline: the glass's edge is opened there too
  let edge = SETTINGS.edge;
  let lit = null; // which nodes are lit, while something is searched for or an interest chosen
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
  const toScreen = (x, y) => [originX + x * radius, originY + y * radius];
  const toMap = (sx, sy) => [(sx - originX) / radius, (sy - originY) / radius];
  const drawn = (node) => Math.max(SETTINGS.smallestNode, node.r * radius * grow);

  function resize() {
    const { wide, high, tight, around, wanted } = room();
    width = wide;
    narrow = tight;
    edge = around;
    // a taller or flatter hourglass, when the room has changed that much: the nodes travel to their places in it
    if (nearest(wanted) !== aspect) {
      aspect = nearest(wanted);
      reshape(layout, data, aspect, data.homes[aspect]);
      if (still.matches || !running) for (const node of nodes) [node.x, node.y, node.away] = [node.hx, node.hy, false];
      reach = layout.shape.box;
      livelyUntil = clock + 3;
    }
    const long = reach.left + reach.right;
    radius = Math.min((width - 2 * edge) / long, (high - 2 * edge) / (2 * reach.half));
    height = Math.round(2 * reach.half * radius + 2 * edge);
    originX = (width - long * radius) / 2 + reach.left * radius;
    originY = height / 2;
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
    for (const layer of [frameLayer, underLayer, glassLayer]) {
      layer.width = canvas.width;
      layer.height = canvas.height;
      layer.style.height = `${height}px`;
    }
    root.toggleAttribute('data-narrow', narrow);
    // the list of interests beside the map is as tall as the map
    root.parentElement?.style.setProperty('--people-high', `${height}px`);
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
    let path = area.name.points.map(([x, y]) => toScreen(x, y));
    if (path.length < 2) return;
    let top = area.name.top;
    if (path[path.length - 1][0] < path[0][0]) {
      path = path.reverse(); // read from the left
      if (top >= 0) top = path.length - 1 - top;
    }
    const lengths = lengthsOf(path);
    const whole = lengths[lengths.length - 1];
    const { size, least, family, spacing } = SETTINGS.label;
    let small = Math.max(least, Math.min(size, radius / 17));
    let text = (SETTINGS.mapLabels[group] || labels[group]).toUpperCase();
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
    // in the middle of its stretch; the outermost name around the highest point, as far as the stretch allows
    const middle = top >= 0 ? lengths[top] : whole / 2;
    const start = Math.max(Math.min(10, (whole - total) / 2), Math.min(whole - total - Math.min(10, (whole - total) / 2), middle - total / 2));
    // open the line
    const gap = stretch(path, lengths, Math.max(0, start - 7), Math.min(whole, start + total + 7));
    nameGaps.push({ points: gap, high: small });
    pen.globalCompositeOperation = 'destination-out';
    pen.strokeStyle = '#000';
    pen.setLineDash([]);
    trace(pen, gap);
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
      pen.fillStyle = fills[group]; // as bright as the nodes: the line's own colour can be too dark to read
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
    const parts = groups.flatMap((group) => layout.shape.groups[group].parts.map((part) => ({ group, outline: part.outline, points: part.points.map(([x, y]) => toScreen(x, y)) })));
    pen.lineJoin = 'round';
    pen.lineCap = 'round';
    // first what parts the links, under every line; then the lines
    pen.strokeStyle = SETTINGS.ground;
    pen.globalAlpha = SETTINGS.haloAlpha;
    pen.lineWidth = borderWidth() * SETTINGS.halo;
    for (const part of parts) {
      trace(pen, part.points);
      pen.stroke();
    }
    pen.globalAlpha = SETTINGS.borderAlpha;
    pen.lineWidth = borderWidth();
    pen.lineCap = 'butt';
    for (const part of parts) {
      trace(pen, part.points);
      pen.strokeStyle = colours[part.group];
      pen.setLineDash(part.outline ? [] : (SETTINGS.dashed[part.group] || []).map((length) => (length * borderWidth()) / SETTINGS.border));
      pen.stroke();
    }
    pen.setLineDash([]);
    pen.globalAlpha = 1;
    nameGaps = [];
    for (const group of groups) borderName(pen, group);
    drawGlass();
  }

  // The outline of one half of the hourglass on the screen, moved outwards by `out` pixels.
  function lobe(side, out = 0) {
    const points = layout.shape.outline[side].map(([x, y]) => toScreen(x, y));
    if (!out) return points;
    return points.map(([x, y], at) => {
      const [ax, ay] = points[Math.max(0, at - 1)];
      const [bx, by] = points[Math.min(points.length - 1, at + 1)];
      const long = Math.hypot(bx - ax, by - ay) || 1;
      return [x + (side * (by - ay) * out) / long, y - (side * (bx - ax) * out) / long];
    });
  }

  // THE GLASS, drawn once for each size of the map: under the links its
  // shadow on the page and the darker inside; over the nodes the sheen.
  function drawGlass() {
    for (const pen of [underPen, glassPen]) {
      pen.setTransform(ratio, 0, 0, ratio, 0, 0);
      pen.clearRect(0, 0, width, height);
    }
    if (!glass) return;
    const G = SETTINGS.glass;
    const k = Math.max(0.55, radius / 220);
    const [lx, ly] = G.light;
    // A soft light or shadow in the form of a path: the path itself is
    // drawn far off the canvas, and only what it casts falls on it.
    const far = 6000;
    const cast = (pen, path, { colour, blur, dx, dy }, wide) => {
      pen.save();
      pen.shadowColor = colour;
      pen.shadowBlur = blur * k * ratio;
      pen.shadowOffsetX = (far + dx * k) * ratio;
      pen.shadowOffsetY = dy * k * ratio;
      pen.translate(-far, 0);
      trace(pen, path);
      pen.closePath();
      pen.fillStyle = pen.strokeStyle = '#000';
      pen.lineWidth = wide || 1;
      if (wide) pen.stroke();
      else pen.fill();
      pen.restore();
    };
    for (const side of [-1, 1]) {
      const inner = lobe(side);
      const outer = lobe(side, G.wall * k);
      const xs = outer.map((point) => point[0]);
      const ys = outer.map((point) => point[1]);
      const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
      // a line across the half, from where the light comes to where it goes
      const across = () => {
        const [cx, cy] = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
        const reach = (Math.abs(lx) * (box[2] - box[0]) + Math.abs(ly) * (box[3] - box[1])) / 2;
        return [cx + lx * reach, cy + ly * reach, cx - lx * reach, cy - ly * reach];
      };

      // UNDER: the shadow on the page, not inside the glass, which is only a little darker
      cast(underPen, outer, G.shadow);
      underPen.save();
      trace(underPen, outer);
      underPen.closePath();
      underPen.globalCompositeOperation = 'destination-out';
      underPen.fill();
      underPen.globalCompositeOperation = 'source-over';
      underPen.fillStyle = G.inside;
      underPen.fill();
      underPen.restore();

      // OVER: the thickness of the glass,
      const pen = glassPen;
      pen.save();
      trace(pen, outer);
      pen.closePath();
      inner.forEach(([x, y], at) => (at ? pen.lineTo(x, y) : pen.moveTo(x, y)));
      pen.closePath();
      pen.fillStyle = `rgba(255, 255, 255, ${G.wallAlpha})`;
      pen.fill('evenodd');
      pen.restore();
      // the sheen across it,
      pen.save();
      trace(pen, outer);
      pen.closePath();
      pen.clip();
      const sheen = pen.createLinearGradient(...across());
      sheen.addColorStop(0, `rgba(255, 255, 255, ${G.body[0]})`);
      sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
      sheen.addColorStop(0.55, 'rgba(0, 0, 0, 0)');
      sheen.addColorStop(1, `rgba(0, 0, 0, ${G.body[1]})`);
      pen.fillStyle = sheen;
      pen.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
      pen.restore();
      // light inside the edge that faces the lamp, shade inside the one away from it,
      pen.save();
      trace(pen, inner);
      pen.closePath();
      pen.clip();
      cast(pen, inner, G.glow, 3 * k);
      cast(pen, inner, G.shade, 3 * k);
      pen.restore();
      // the lamp mirrored in the glass: slivers of light along the edge that faces it, a little inside,
      const near = lobe(side, -G.streak.inset * k);
      const deep = lobe(side, -(G.streak.inset + G.streak.width) * k);
      const facing = [];
      const longest = Math.max(...inner.map(([x, y]) => Math.hypot(x - originX, y - originY)));
      inner.forEach(([x, y], at) => {
        const [ax, ay] = inner[Math.max(0, at - 1)];
        const [bx, by] = inner[Math.min(inner.length - 1, at + 1)];
        const long = Math.hypot(bx - ax, by - ay) || 1;
        const faces = ((side * (by - ay)) / long) * lx - ((side * (bx - ax)) / long) * ly > G.streak.facing;
        if (faces && Math.hypot(x - originX, y - originY) > G.streak.round * longest) facing.push(at);
      });
      if (facing.length > 8) {
        const lengths = lengthsOf(facing.map((at) => near[at]));
        const whole = lengths[lengths.length - 1];
        pen.save();
        pen.fillStyle = pen.shadowColor = `rgba(255, 255, 255, ${G.streak.alpha})`;
        pen.shadowBlur = G.streak.blur * k * ratio;
        for (const [from, to] of G.streak.parts) {
          const part = facing.filter((at, order) => lengths[order] >= from * whole && lengths[order] <= to * whole);
          if (part.length < 3) continue;
          const back = part.map((at, order) => {
            const wide = Math.sin((Math.PI * order) / (part.length - 1)) ** 0.8;
            return [near[at][0] + (deep[at][0] - near[at][0]) * wide, near[at][1] + (deep[at][1] - near[at][1]) * wide];
          });
          trace(pen, [...part.map((at) => near[at]), ...back.reverse()]);
          pen.closePath();
          pen.fill();
        }
        pen.restore();
      }
      // and the outer edge: bright towards the lamp, nearly gone, then lit again from behind.
      pen.save();
      const edge_ = pen.createLinearGradient(...across());
      edge_.addColorStop(0, `rgba(255, 255, 255, ${G.rim.alpha[0]})`);
      edge_.addColorStop(0.55, `rgba(255, 255, 255, ${G.rim.alpha[1]})`);
      edge_.addColorStop(1, `rgba(255, 255, 255, ${G.rim.alpha[2]})`);
      trace(pen, outer);
      pen.closePath();
      pen.lineJoin = 'round';
      pen.lineWidth = G.rim.width * k;
      pen.strokeStyle = edge_;
      pen.stroke();
      pen.restore();
    }
    // the names stand on the outline: the bright edge of the glass, just
    // outside it, is opened there, as the lines are
    glassPen.save();
    glassPen.globalCompositeOperation = 'destination-out';
    glassPen.lineCap = 'butt';
    glassPen.lineWidth = G.rim.width * k + 3;
    const opened = nameGaps.map((gap) => {
      const points = gap.points;
      const middle = points[Math.floor(points.length / 2)];
      const [cx, cy] = toScreen(...layout.shape.middle[middle[0] < originX ? -1 : 1]);
      return points.map(([x, y], at) => {
        const [ax, ay] = points[Math.max(0, at - 1)];
        const [bx, by] = points[Math.min(points.length - 1, at + 1)];
        const long = Math.hypot(bx - ax, by - ay) || 1;
        let [nx, ny] = [(by - ay) / long, -(bx - ax) / long];
        if (nx * (x - cx) + ny * (y - cy) < 0) [nx, ny] = [-nx, -ny];
        return [x + nx * G.wall * k, y + ny * G.wall * k];
      });
    });
    opened.forEach((points, at) => {
      trace(glassPen, points);
      glassPen.stroke();
      // a short piece of the edge left between two names would be a stray dash
      for (const other of opened.slice(at + 1)) {
        for (const [a, b] of [
          [points[0], other[other.length - 1]],
          [points[points.length - 1], other[0]],
          [points[0], other[0]],
          [points[points.length - 1], other[other.length - 1]],
        ]) {
          if (Math.hypot(a[0] - b[0], a[1] - b[1]) > G.join * k) continue;
          trace(glassPen, [a, b]);
          glassPen.stroke();
        }
      }
    });
    glassPen.restore();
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
      const quiet = (chosen >= 0 ? (selected >= 0 ? 0.3 : 0.6) : 1) * (lit ? SETTINGS.lit.links : 1);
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
      const dim = (selected >= 0 && !near[index] ? 0.3 : 1) * (lit && !lit[index] && index !== selected ? SETTINGS.lit.others : 1);
      context.globalAlpha = dim;
      context.beginPath();
      context.arc(x, y, r, 0, TAU);
      context.fillStyle = fills[node.group];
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
      if (lit && lit[index] && index !== selected && index !== hovered) {
        context.beginPath();
        context.arc(x, y, r + SETTINGS.lit.away, 0, TAU);
        context.lineWidth = SETTINGS.lit.width;
        context.strokeStyle = SETTINGS.lit.ring;
        context.globalAlpha = 0.95;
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
      nameTag.style.setProperty('--c', fills[nodes[index].group]);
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
    card.style.setProperty('--c', person.group === 'self' ? SETTINGS.accent : fills[person.group]);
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

  // The card stands on the other side from the node it describes, in the
  // middle of that half of the hourglass. Where the map is narrow it would
  // cover most of it, and stands under the map.
  function placeCard() {
    if (selected < 0) return;
    if (narrow) {
      slot.style.left = slot.style.top = '';
      return;
    }
    const [x, y] = toScreen(...layout.shape.middle[nodes[selected].hx <= 0 ? 1 : -1]);
    const box = card.getBoundingClientRect();
    const halfWide = box.width / 2 + 8;
    const halfHigh = box.height / 2 + 8;
    slot.style.left = `${Math.round(Math.min(width - halfWide, Math.max(halfWide, x)))}px`;
    slot.style.top = `${Math.round(Math.min(Math.max(halfHigh, height - halfHigh), Math.max(halfHigh, y)))}px`;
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
      if (narrow) card.scrollIntoView({ block: 'nearest', behavior: still.matches ? 'auto' : 'smooth' });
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

  // SEARCH AND INTERESTS: the people whose cards hold every word searched
  // for (in the name, the facts, the titles or the interests), and who have
  // every interest chosen, are lit; the others fade. A word searched for is
  // looked for at the start of the words on a card ("graph" finds "graphs",
  // not "tractography"), and anywhere in them only when no card has it so.
  const around = root.closest('[data-people-place]') || document;
  const input = around.querySelector('[data-people-search]');
  const counter = around.querySelector('[data-people-count]');
  const clear = around.querySelector('[data-people-clear]');
  const interests = [...around.querySelectorAll('[data-concept]')];
  const chosenInterests = new Set();
  const plain = (text) =>
    ` ${text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')}`;
  const texts = data.nodes.map((person) => {
    const about = person.card || {};
    const titles = [...(about.papers || []), ...(about.works || [])].map((entry) => entry.title);
    return plain([person.name, labels[person.group], about.years, about.about, about.known, about.note, ...titles, ...(person.concepts || [])].filter(Boolean).join(' '));
  });
  function light() {
    const words = plain(input?.value || '').split(' ').filter(Boolean);
    const people = nodes.length - 1;
    const starts = (text) => words.every((word) => text.includes(` ${word}`));
    const holds = texts.some(starts) ? starts : (text) => words.every((word) => text.includes(word));
    lit =
      words.length || chosenInterests.size
        ? Uint8Array.from(data.nodes, (person, index) => (holds(texts[index]) && [...chosenInterests].every((concept) => person.concepts?.includes(concept)) ? 1 : 0))
        : null;
    const found = lit ? lit.reduce((sum, value, index) => sum + (index ? value : 0), 0) : people;
    if (counter) counter.textContent = lit ? `${found} of ${people}` : `${people}`;
    if (clear) clear.hidden = !chosenInterests.size;
    for (const button of interests) button.setAttribute('aria-pressed', String(chosenInterests.has(button.dataset.concept)));
    linkLayers.forEach((layer) => (layer.stale = true));
    if (!running) draw();
  }
  input?.addEventListener('input', light);
  input?.addEventListener('keydown', (event) => {
    // Enter opens the card of the only person found
    if (event.key !== 'Enter' || !lit) return;
    const found = [...lit.keys()].filter((index) => index && lit[index]);
    if (found.length === 1) select(found[0]);
  });
  for (const button of interests) {
    button.addEventListener('click', () => {
      const concept = button.dataset.concept;
      if (!chosenInterests.delete(concept)) chosenInterests.add(concept);
      light();
    });
  }
  clear?.addEventListener('click', () => {
    chosenInterests.clear();
    light();
  });
  if (input?.value) light();

  // THE GLASS, for now to be tried on the page
  const trial = document.querySelector('[data-people-glass]');
  const markGlass = () => trial?.querySelectorAll('[data-glass]').forEach((button) => button.setAttribute('aria-pressed', String((button.dataset.glass === 'on') === glass)));
  trial?.addEventListener('click', (event) => {
    const button = event.target instanceof Element && event.target.closest('[data-glass]');
    if (!button || !root.isConnected) return;
    glass = button.dataset.glass === 'on';
    markGlass();
    drawGlass();
  });
  markGlass();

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
      settings: SETTINGS,
      redraw: () => {
        drawBorders();
        draw();
      },
      toScreen,
      select,
      fire,
      pulses: () => pulses,
      active: () => active,
      spent,
      state: () => ({ hovered, selected, narrow, radius, width, height, running, press, grow, aspect, glass, lit: lit ? lit.reduce((sum, value) => sum + value, 0) : null }),
    };
  }
}
