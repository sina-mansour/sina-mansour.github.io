// PEOPLE NETWORK: WHERE THE NODES ARE
//
// The Network page shows people in five circles that all touch in one point,
// where the site's owner stands. On the left three circles lie inside one
// another: close collaborators in the smallest, co-authors in the ring
// around it, the research community in the ring around that. On the right
// two: contemporaries in the smaller, giants of the past in the ring around
// it. This file holds the shapes and the forces that place the nodes, without
// any drawing: the page runs it once when the site is built, to find where
// the nodes come to rest, and the browser runs it from there on.
//
// Lengths are in units of the radius of the research community's circle, the
// largest on the left; the touching point is the origin, the left circles lie
// on the negative x axis.

export const SETTINGS = {
  unit: 1 / 150, // radius of the owner's node; every other node is 1.5 to 3 of these
  // every circle is given room for the people in it, but is never smaller than this
  smallest: 0.3,
  ring: 0.16, // nor is a ring thinner than this at its widest
  // links pull their ends together, by kind (shared authorship, citation, shared concepts)
  pull: [1.2, 0.8, 1.1],
  pullToOwner: 0.2, // a link to the owner counts this much; only its strength beyond the circle's usual acts
  shared: 1, // a node with many links feels each of them less: divided by links to this power
  slack: 0.05, // a link does not pull when its ends are this close, beyond their sizes
  stretch: 0.14, // nor harder than a link stretched by this much: long links do not rule
  across: 0.1, // a link between two circles pulls this much of one inside a circle
  // nodes of one circle push one another apart, which spreads them over it;
  // how far the push reaches follows from the room each node of the circle has
  push: 0.2,
  pushMost: 30, // the push grows steeply as two nodes near, up to this many times `push`
  spreadFirst: 0.08, // the share of the push that acts while the nodes first find their groups
  reach: 2.6, // times the distance between neighbours, were the circle evenly filled
  farthest: 0.6, // and never beyond this
  apart: 9, // and any two nodes that touch are pushed apart, hard
  gapBetween: 0.008, // room kept between two nodes
  // nodes near an empty patch that is much larger than the usual drift into it
  gap: 5,
  gapGrid: 0.05, // spacing of the points at which emptiness is measured
  gapEvery: 5, // measured every so many steps
  gapFrom: 1.35, // a patch counts when it is this many times the usual
  gapPatches: 3, // the emptiest few patches of a circle pull at once
  gapEase: 1.5, // the pull turns to a new patch gradually: this share of the way per second
  // a wall along every border, far stronger than anything else
  wall: 26,
  wallWidth: 0.03,
  // a wind that never dies down: three slow swirls laid over one another
  wind: 0.02,
  swirls: [
    { kx: 2.1, ky: 1.3, speed: 0.11, phase: 0.4 },
    { kx: -1.2, ky: 2.7, speed: -0.07, phase: 2.2 },
    { kx: 3.4, ky: -2.2, speed: 0.05, phase: 4.1 },
  ],
  // a held press draws nodes towards it
  press: 0.55,
  pressReach: 0.75,
  drag: 2.6, // how fast movement dies down, per second
  fastest: 0.5, // units per second
};

// A random number maker that gives the same numbers for the same seed.
function numbers(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

// The five circles: for each its centre, its radius, and the circle that is
// cut out of it. Their sizes follow from who stands in them: every node asks
// for room in proportion to its own area, so that all five are filled alike.
// The research community's circle has radius 1 and the others are measured
// against it.
export function makeCircles(data) {
  const room = { close: 0, coauthor: 0, community: 0, contemporary: 0, giant: 0 };
  for (const node of data.nodes) if (node.group in room) room[node.group] += node.size ** 2;
  const left = room.close + room.coauthor + room.community || 1;
  const { smallest, ring } = SETTINGS;
  const close = Math.min(1 - ring, Math.max(smallest, Math.sqrt(room.close / left)));
  const coauthor = Math.min(1 - ring / 2, Math.max(close + ring / 2, Math.sqrt((room.close + room.coauthor) / left)));
  const contemporary = Math.max(smallest, Math.sqrt(room.contemporary / left));
  const giant = Math.max(contemporary + ring / 2, Math.sqrt(contemporary ** 2 + room.giant / left));
  return {
    close: { x: -close, y: 0, r: close },
    coauthor: { x: -coauthor, y: 0, r: coauthor, hole: 'close' },
    community: { x: -1, y: 0, r: 1, hole: 'coauthor' },
    contemporary: { x: contemporary, y: 0, r: contemporary },
    giant: { x: giant, y: 0, r: giant, hole: 'contemporary' },
  };
}

// How deep a point lies inside the area of a group: the distance to the
// nearest border, negative outside.
export function depth(circles, group, x, y) {
  const circle = circles[group];
  let deep = circle.r - Math.hypot(x - circle.x, y - circle.y);
  if (circle.hole) {
    const hole = circles[circle.hole];
    deep = Math.min(deep, Math.hypot(x - hole.x, y - hole.y) - hole.r);
  }
  return deep;
}

// Move a node back inside its area, at least `margin` from every border.
function keepInside(circles, node, margin) {
  const circle = circles[node.group];
  const hole = circle.hole && circles[circle.hole];
  for (let round = 0; round < 3; round++) {
    let dx = node.x - circle.x;
    let dy = node.y - circle.y;
    let far = Math.hypot(dx, dy) || 1e-9;
    const most = circle.r - margin;
    if (far > most) {
      node.x = circle.x + (dx / far) * most;
      node.y = circle.y + (dy / far) * most;
    }
    if (hole) {
      dx = node.x - hole.x;
      dy = node.y - hole.y;
      far = Math.hypot(dx, dy) || 1e-9;
      const least = hole.r + margin;
      if (far < least) {
        node.x = hole.x + (dx / far) * least;
        node.y = hole.y + (dy / far) * least;
      }
    }
  }
}

// Set the nodes up. `data` is network.json; `start` gives positions found
// earlier, and without it every node starts at a random place in its area
// (the same places every time).
export function createLayout(data, start) {
  const random = numbers(20261228);
  const circles = makeCircles(data);
  const nodes = data.nodes.map((entry, index) => {
    const node = { index, group: entry.group, r: SETTINGS.unit * entry.size, x: 0, y: 0, vx: 0, vy: 0, gx: 0, gy: 0, tx: 0, ty: 0 };
    if (entry.group === 'self') return node;
    if (start && start[index]) {
      [node.x, node.y] = start[index];
      return node;
    }
    const circle = circles[entry.group];
    for (let tries = 0; tries < 400; tries++) {
      node.x = circle.x + (random() * 2 - 1) * circle.r;
      node.y = circle.y + (random() * 2 - 1) * circle.r;
      if (depth(circles, entry.group, node.x, node.y) > node.r + SETTINGS.wallWidth) break;
    }
    return node;
  });
  const links = data.links.map(([a, b, kind, weight, width]) => ({ a, b, kind, weight, width }));
  // How much a node feels one of its links: less, the more links it has.
  const count = new Array(nodes.length).fill(0);
  for (const link of links) {
    count[link.a]++;
    count[link.b]++;
  }
  nodes.forEach((node, index) => (node.feels = 1 / Math.max(1, count[index]) ** SETTINGS.shared));
  const members = {};
  for (const node of nodes) (members[node.group] ||= []).push(node);
  // The points at which emptiness is measured, for each group: only where a
  // node of the group could stand. The rings narrow to nothing where the
  // circles touch, and no node fits into those tips.
  const samples = {};
  for (const group of Object.keys(circles)) {
    const circle = circles[group];
    const points = [];
    const space = SETTINGS.gapGrid;
    const sizes = (members[group] || []).map((node) => node.r).sort((a, b) => a - b);
    const fits = (sizes[Math.floor(sizes.length / 2)] || SETTINGS.unit * 2) + SETTINGS.wallWidth;
    for (let row = 0, y = circle.y - circle.r; y <= circle.y + circle.r; y += space * 0.866, row++) {
      for (let x = circle.x - circle.r + (row % 2 ? space / 2 : 0); x <= circle.x + circle.r; x += space) {
        if (depth(circles, group, x, y) > fits) points.push([x, y]);
      }
    }
    samples[group] = points;
  }
  // How far the push between the nodes of each circle reaches.
  const reach = {};
  for (const group of Object.keys(circles)) {
    const circle = circles[group];
    const area = Math.PI * (circle.r ** 2 - (circle.hole ? circles[circle.hole].r ** 2 : 0));
    const between = Math.sqrt(area / Math.max(1, (members[group] || []).length));
    reach[group] = Math.min(SETTINGS.farthest, SETTINGS.reach * between);
  }
  for (const link of links) link.across = nodes[link.a].group !== nodes[link.b].group && link.a !== 0 && link.b !== 0;
  // Links to the owner, which every co-author and every cited person has:
  // only what a link is stronger or weaker than those of its circle counts,
  // so the more strongly linked stand nearer the owner and the others
  // farther, and the circle as a whole is not drawn to the touching point.
  const usual = {};
  for (const link of links) {
    if (link.a !== 0 && link.b !== 0) continue;
    const entry = (usual[nodes[link.a || link.b].group] ||= { sum: 0, count: 0 });
    entry.sum += link.width;
    entry.count++;
  }
  for (const link of links) {
    if (link.a !== 0 && link.b !== 0) continue;
    const entry = usual[nodes[link.a || link.b].group];
    link.more = link.width - entry.sum / entry.count;
  }
  return { circles, nodes, links, samples, members, reach, steps: 0 };
}

// Find, in every group, the emptiest patches; nodes around a patch that is
// much emptier than usual are given a pull towards it until the next measure.
function measureGaps(layout) {
  for (const group of Object.keys(layout.circles)) {
    const nodes = layout.members[group] || [];
    for (const node of nodes) node.tx = node.ty = 0;
    if (nodes.length < 2) continue;
    const samples = layout.samples[group];
    const room = new Float64Array(samples.length);
    let total = 0;
    for (let at = 0; at < samples.length; at++) {
      let nearest = Infinity;
      for (const node of nodes) {
        const far = Math.hypot(node.x - samples[at][0], node.y - samples[at][1]) - node.r;
        if (far < nearest) nearest = far;
      }
      room[at] = nearest;
      total += nearest;
    }
    const usual = total / Math.max(1, samples.length);
    const patches = [];
    while (patches.length < SETTINGS.gapPatches) {
      // the emptiest point that is not part of a patch found already
      let widest = 0;
      let where = -1;
      for (let at = 0; at < samples.length; at++) {
        if (room[at] <= widest) continue;
        if (patches.some((patch) => Math.hypot(samples[at][0] - patch.x, samples[at][1] - patch.y) < patch.wide + room[at])) continue;
        widest = room[at];
        where = at;
      }
      if (where < 0 || widest < usual * SETTINGS.gapFrom) break;
      patches.push({ x: samples[where][0], y: samples[where][1], wide: widest });
    }
    for (const patch of patches) {
      const range = patch.wide * 2.4;
      for (const node of nodes) {
        const dx = patch.x - node.x;
        const dy = patch.y - node.y;
        const far = Math.hypot(dx, dy) || 1e-9;
        if (far > range) continue;
        const strength = SETTINGS.gap * (patch.wide - usual) * (1 - far / range);
        node.tx += (dx / far) * strength;
        node.ty += (dy / far) * strength;
      }
    }
  }
}

// One step of `dt` seconds at time `time`. `about` may hold `still`, the
// index of a node that keeps its place, `wind: false`, and `press`, the
// point a held press draws nodes to.
export function step(layout, dt, time, about = {}) {
  const S = SETTINGS;
  const { nodes, links } = layout;
  const spread = about.spread ?? 1; // how much of the push between nodes acts (see settle)
  if (layout.steps++ % S.gapEvery === 0) measureGaps(layout);
  const ax = new Float64Array(nodes.length);
  const ay = new Float64Array(nodes.length);

  // links
  for (const link of links) {
    const a = nodes[link.a];
    const b = nodes[link.b];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const far = Math.hypot(dx, dy) || 1e-9;
    const loose = a.r + b.r + S.slack;
    if (link.a === 0 || link.b === 0) {
      // to the owner, who does not move: nearer or farther than the circle's usual
      const other = link.a === 0 ? link.b : link.a;
      const towards = link.a === 0 ? -1 : 1;
      if (link.more > 0 && far <= loose) continue;
      const force = S.pull[link.kind] * link.more * S.pullToOwner * (link.more > 0 ? Math.min(far - loose, S.stretch) : S.stretch);
      ax[other] += towards * (dx / far) * force;
      ay[other] += towards * (dy / far) * force;
      continue;
    }
    if (far <= loose) continue;
    let force = S.pull[link.kind] * link.width * Math.min(far - loose, S.stretch);
    if (link.across) force *= S.across;
    ax[link.a] += (dx / far) * force * a.feels;
    ay[link.a] += (dy / far) * force * a.feels;
    ax[link.b] -= (dx / far) * force * b.feels;
    ay[link.b] -= (dy / far) * force * b.feels;
  }

  // nodes push one another apart
  for (let i = 1; i < nodes.length; i++) {
    const a = nodes[i];
    for (let j = i + 1; j < nodes.length; j++) {
      const b = nodes[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const same = a.group === b.group;
      if (!same && (dx > 0.2 || dx < -0.2 || dy > 0.2 || dy < -0.2)) continue;
      const far = Math.hypot(dx, dy) || 1e-9;
      let force = 0;
      if (same) {
        const reach = layout.reach[a.group];
        if (far < reach) force += S.push * spread * Math.min(S.pushMost, (reach / far - 1) ** 2);
      }
      const least = a.r + b.r + S.gapBetween;
      if (far < least) force += (S.apart * (least - far)) / least;
      if (!force) continue;
      ax[i] -= (dx / far) * force;
      ay[i] -= (dy / far) * force;
      ax[j] += (dx / far) * force;
      ay[j] += (dy / far) * force;
    }
  }

  for (let i = 1; i < nodes.length; i++) {
    const node = nodes[i];
    const circle = layout.circles[node.group];
    // the walls
    const reach = node.r + S.wallWidth;
    let dx = node.x - circle.x;
    let dy = node.y - circle.y;
    let far = Math.hypot(dx, dy) || 1e-9;
    let room = circle.r - far;
    if (room < reach) {
      ax[i] -= (dx / far) * S.wall * (1 - room / reach);
      ay[i] -= (dy / far) * S.wall * (1 - room / reach);
    }
    if (circle.hole) {
      const hole = layout.circles[circle.hole];
      dx = node.x - hole.x;
      dy = node.y - hole.y;
      far = Math.hypot(dx, dy) || 1e-9;
      room = far - hole.r;
      if (room < reach) {
        ax[i] += (dx / far) * S.wall * (1 - room / reach);
        ay[i] += (dy / far) * S.wall * (1 - room / reach);
      }
    }
    // the emptiest patches nearby
    const ease = Math.min(1, S.gapEase * dt);
    node.gx += (node.tx - node.gx) * ease;
    node.gy += (node.ty - node.gy) * ease;
    ax[i] += node.gx;
    ay[i] += node.gy;
    // the wind: each swirl is the turned slope of a travelling wave, so it
    // neither gathers nor scatters the nodes
    if (about.wind !== false) {
      for (const swirl of S.swirls) {
        const wave = Math.cos(swirl.kx * node.x + swirl.ky * node.y + swirl.speed * time * 6.283 + swirl.phase);
        ax[i] += S.wind * swirl.ky * wave;
        ay[i] -= S.wind * swirl.kx * wave;
      }
    }
    // a held press
    if (about.press) {
      dx = about.press.x - node.x;
      dy = about.press.y - node.y;
      far = Math.hypot(dx, dy) || 1e-9;
      if (far < S.pressReach) {
        const force = S.press * (1 - far / S.pressReach) * Math.min(1, about.press.held ?? 1);
        ax[i] += (dx / far) * force;
        ay[i] += (dy / far) * force;
      }
    }
  }

  const slow = Math.exp(-S.drag * dt);
  for (let i = 1; i < nodes.length; i++) {
    const node = nodes[i];
    if (i === about.still) {
      node.vx = node.vy = 0;
      continue;
    }
    node.vx = (node.vx + ax[i] * dt) * slow;
    node.vy = (node.vy + ay[i] * dt) * slow;
    const speed = Math.hypot(node.vx, node.vy);
    if (speed > S.fastest) {
      node.vx *= S.fastest / speed;
      node.vy *= S.fastest / speed;
    }
    node.x += node.vx * dt;
    node.y += node.vy * dt;
    // whatever the forces did, a node is never outside its area
    keepInside(layout.circles, node, node.r + 0.004);
  }
}

// Let the nodes come to rest, without wind: used when the site is built.
// Links pull a circle's nodes into a heap, and the push between them spreads
// the heap over the circle; with the push at full strength from the start,
// nodes are spread before those that belong together have found one
// another, and cannot change places after. So the push starts weak, while
// groups form, and grows to its full strength, which spreads the groups
// without tearing them apart.
export function settle(layout, steps = 3000) {
  for (let count = 0; count < steps; count++) {
    const spread = Math.min(1, Math.max(SETTINGS.spreadFirst, (count / steps - 0.3) / 0.35));
    step(layout, 1 / 60, 0, { wind: false, spread });
  }
  return layout.nodes.map((node) => [Math.round(node.x * 1e4) / 1e4, Math.round(node.y * 1e4) / 1e4]);
}
