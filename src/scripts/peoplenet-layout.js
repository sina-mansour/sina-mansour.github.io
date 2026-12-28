// PEOPLE NETWORK: WHERE THE NODES ARE
//
// The Network page shows people in five areas that all meet in one point,
// where the site's owner stands. On the left three areas lie inside one
// another: close collaborators nearest the point, co-authors around them, the
// research community around those. On the right two: contemporaries, and the
// giants of the past around them. This file holds the areas and the places of
// the nodes, without any drawing.
//
// THE AREAS can take one of several forms (SHAPES below). Whatever the form,
// an area is described from the meeting point: for every direction, how far
// from the point it begins and how far it ends. That is all the rest of the
// file needs to know, so the forms can be exchanged freely.
//
// THE PLACES. Every area is first covered evenly with as many places as it
// has people. Then the people are given the places, so that those who are
// linked stand near one another: two people of one area change places
// whenever that shortens the links, counted by their strength. This is done
// once, when the site is built (`arrange`), and the places are handed to the
// browser.
//
// THE MOVEMENT. In the browser every node is held to its place by a spring
// and never stops moving a little around it: a slow wind sways the map, in
// broad swirls, so that neighbours sway together; linked nodes drag one
// another along; a held press draws the nodes near. No node leaves its area.
//
// Lengths: the left side as a whole has the area of a circle of radius 1,
// whatever the form; the meeting point is the origin, the left side lies on
// the negative x axis.

export const SHAPES = ['circles', 'squircles', 'cones', 'drops'];

export const SETTINGS = {
  unit: 1 / 150, // radius of the owner's node; every other node is 1.5 to 3 of these
  least: 0.07, // an area is never smaller than this share of the left side
  // the forms
  squircle: 4, // the power of the rounded square: 2 is a circle, the higher the squarer
  cone: 0.6, // half the opening of a cone, in radians
  drop: 0.85, // half the height of the drops, which is the same on both sides,
  dropOpens: 0.9, // and half their opening at the meeting point, in radians
  // the places
  border: 0.022, // room kept between a node and the border of its area
  owner: 0.06, // and around the meeting point
  grid: 0.0125, // spacing of the points from which the places are chosen
  even: 7, // rounds of evening the places out; many more would make a honeycomb of them
  // who stands where: a link counts by its drawn width to this power,
  strength: 2,
  kinds: [1, 1, 1], // by kind (shared authorship, citation, shared concepts),
  toOwner: 0.45, // and a link to the owner, which nearly everyone has, this much of another
  rounds: 3000, // exchanges tried, for every person
  warm: 0.25, // how readily a worse exchange is accepted at first, against the usual link
  // the movement
  spring: 7, // how firmly a node is held to its place
  drag: 2.8, // how fast movement dies down, per second
  wind: 0.018, // how far each swirl of the wind carries a node from its place
  swirls: [
    { kx: 2.1, ky: 1.3, speed: 0.07, phase: 0.4 },
    { kx: -1.2, ky: 2.7, speed: -0.05, phase: 2.2 },
    { kx: 3.4, ky: -2.2, speed: 0.04, phase: 4.1 },
    { kx: -5.3, ky: -4.1, speed: 0.06, phase: 1.3, share: 0.45 },
  ],
  along: 5, // how strongly a node follows the linked nodes that were moved from their places
  press: 1.5, // a held press draws nodes towards it,
  pressReach: 0.7, // from this far
  fastest: 1.2, // units per second
};

const GROUPS = [
  { id: 'close', side: -1 },
  { id: 'coauthor', side: -1 },
  { id: 'community', side: -1 },
  { id: 'contemporary', side: 1 },
  { id: 'giant', side: 1 },
];
const STEPS = 480; // directions in which an area is described, across its side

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

// THE FORMS
//
// A side is described by `half`, half its opening seen from the meeting
// point, and for every area on it by `reach`: how far the area, together
// with all the areas inside it, reaches in each of STEPS + 1 directions from
// -half to +half. A direction is measured from the side's axis; negative is
// up on the page.

// The directions lie closer together towards the two ends of the opening,
// where an outline that leaves the meeting point changes fastest.
const angleAt = (half, at) => half * Math.sin((at / STEPS - 0.5) * Math.PI);
const stepAt = (half, angle) => (Math.asin(Math.max(-1, Math.min(1, angle / half))) / Math.PI + 0.5) * STEPS;

// The area swept by a reach.
function areaOf(half, reach) {
  let sum = 0;
  for (let at = 0; at < STEPS; at++) sum += ((reach[at] ** 2 + reach[at + 1] ** 2) / 4) * (angleAt(half, at + 1) - angleAt(half, at));
  return sum;
}

// Find, between two bounds, the value at which a growing function reaches a target.
function solve(low, high, target, measure) {
  for (let round = 0; round < 60; round++) {
    const middle = (low + high) / 2;
    if (measure(middle) < target) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

// One side: `targets` are the areas wanted, each including those inside it.
function makeSide(name, targets) {
  const S = SETTINGS;
  const table = (half, reachAt) => Float64Array.from({ length: STEPS + 1 }, (_, at) => reachAt(angleAt(half, at)));
  if (name === 'cones') {
    // slices of one opening, cut by arcs around the meeting point
    return { half: S.cone, reaches: targets.map((target) => table(S.cone, () => Math.sqrt(target / S.cone))) };
  }
  if (name === 'drops') {
    // a drop that hangs from the meeting point: two straight sides that open
    // from the point and pass, where they touch it, into a rounded end. The
    // opening and the height are given, the same on both sides; the length
    // follows from the area. Arcs around the meeting point cut it.
    const half = S.dropOpens;
    const slope = Math.tan(half);
    const lobe = (round) => {
      // the rounded end is an ellipse, `round` long and S.drop high, as far
      // along the axis as makes the sides touch it
      const centre = Math.hypot(round, S.drop / slope);
      return table(half, (angle) => {
        const cosine = Math.cos(angle);
        const sine = Math.sin(angle);
        const square = (cosine / round) ** 2 + (sine / S.drop) ** 2;
        const linear = (centre * cosine) / round ** 2;
        return (linear + Math.sqrt(Math.max(0, linear ** 2 - square * ((centre / round) ** 2 - 1)))) / square;
      });
    };
    const whole = targets[targets.length - 1];
    const reach = lobe(solve(1e-3, 20, whole, (round) => areaOf(half, lobe(round))));
    const cut = (radius) => reach.map((value) => Math.min(value, radius));
    return {
      half,
      reaches: targets.map((target, at) =>
        at === targets.length - 1 ? reach : cut(solve(0, Math.max(...reach), target, (radius) => areaOf(half, cut(radius)))),
      ),
    };
  }
  // circles and rounded squares: one outline through the meeting point, in several sizes
  const half = Math.PI / 2;
  const power = name === 'squircles' ? S.squircle : 2;
  const one = table(half, (angle) => {
    const cosine = Math.cos(angle);
    const sine = Math.abs(Math.sin(angle));
    if (cosine < 1e-9) return 0;
    // how far along this direction the outline of size 1, centred one unit along the axis, is met
    return solve(1e-9, 3, 1, (far) => Math.abs(1 - far * cosine) ** power + (far * sine) ** power);
  });
  const unit = areaOf(half, one);
  return { half, reaches: targets.map((target) => one.map((value) => value * Math.sqrt(target / unit))) };
}

// The five areas in one of the forms. Their sizes follow from who stands in
// them: every node asks for room in proportion to its own area, so that all
// five are filled alike.
export function makeShape(data, name = SHAPES[0]) {
  const room = Object.fromEntries(GROUPS.map((group) => [group.id, 0]));
  for (const node of data.nodes) if (node.group in room) room[node.group] += node.size ** 2;
  const left = GROUPS.filter((group) => group.side < 0).reduce((sum, group) => sum + room[group.id], 0) || 1;
  const shape = { name, groups: {}, sides: {} };
  for (const side of [-1, 1]) {
    const members = GROUPS.filter((group) => group.side === side);
    let total = 0;
    const targets = members.map((group) => (total += Math.PI * Math.max(SETTINGS.least, room[group.id] / left)));
    const made = makeSide(name, targets);
    shape.sides[side] = made;
    members.forEach((group, at) => {
      shape.groups[group.id] = { side, half: made.half, inner: at ? made.reaches[at - 1] : null, outer: made.reaches[at] };
    });
  }
  // THE LINES to draw, and where the names go
  const point = (side, angle, far) => [side * far * Math.cos(angle), far * Math.sin(angle)];
  let [farLeft, farRight, farUp] = [0, 0, 0];
  for (const group of GROUPS) {
    const area = shape.groups[group.id];
    const { side, half, inner, outer } = area;
    const from = (at) => (inner ? inner[at] : 0);
    const line = []; // the border that is this area's own: [x, y, direction, on the outline of the whole side]
    const outline = shape.sides[side].reaches[shape.sides[side].reaches.length - 1];
    const own = (at) => outer[at] - from(at) > 1e-6;
    const add = (at, far, edge = false) => line.push([...point(side, angleAt(half, at), far), angleAt(half, at), edge || Math.abs(far - outline[at]) < 1e-6, edge]);
    // a straight side, where the area does not narrow to nothing at the end of the opening
    if (own(0)) add(0, from(0), true), add(0, outer[0], true);
    for (let at = 0; at <= STEPS; at++) if (own(at)) add(at, outer[at]);
    if (own(STEPS)) add(STEPS, outer[STEPS], true), add(STEPS, from(STEPS), true);
    area.line = line.map(([x, y]) => [x, y]);
    // the name, on a wide page: along the upper part of the line. Circles
    // and rounded squares carry it at the top; a cone along its straight
    // side; a drop along its part of the outline of the whole drop
    const upper = line.filter((entry) => entry[2] <= 1e-9);
    const rounded = name === 'circles' || name === 'squircles';
    const sides = upper.filter((entry) => (name === 'cones' ? entry[4] : entry[3]));
    const last = group.id === 'community' || group.id === 'giant';
    let wide = rounded || sides.length < 2 ? upper : sides;
    if (name === 'drops' && last) {
      // the outer part of a drop is long and turns down at its far end: the
      // name is centred on its highest point, where that leaves room enough
      const top = wide.reduce((best, entry, at) => (entry[1] < wide[best][1] ? at : best), 0);
      const room = Math.min(top, wide.length - 1 - top);
      if (room > wide.length * 0.2) wide = wide.slice(top - room, top + room + 1);
    }
    area.name = {
      wide: wide.map(([x, y]) => [x, y]),
      // on a tall page, where the map is turned: around the far end
      tall: line.filter((entry) => !entry[4] && Math.abs(entry[2]) <= Math.PI / 4 + 1e-9 && (rounded || last || !entry[3])).map(([x, y]) => [x, y]),
    };
    for (const [x, y] of area.line) {
      if (-x > farLeft) farLeft = -x;
      if (x > farRight) farRight = x;
      if (Math.abs(y) > farUp) farUp = Math.abs(y);
    }
  }
  // how far the map reaches from the meeting point, and the middle of each side
  shape.box = { left: farLeft, right: farRight, half: farUp };
  shape.middle = {};
  for (const [side, id] of [
    [-1, 'community'],
    [1, 'giant'],
  ]) {
    const xs = shape.groups[id].line.map((entry) => entry[0]);
    shape.middle[side] = [(Math.min(...xs) + Math.max(...xs)) / 2, 0];
  }
  return shape;
}

// Whether a point lies in the area of a group.
export function inside(shape, group, x, y) {
  const area = shape.groups[group];
  const along = x * area.side;
  if (along <= 0) return false;
  const angle = Math.atan2(y, along);
  if (angle <= -area.half || angle >= area.half) return false;
  const at = stepAt(area.half, angle);
  const low = Math.min(STEPS - 1, Math.floor(at));
  const part = at - low;
  const far = Math.hypot(x, y);
  if (far > area.outer[low] * (1 - part) + area.outer[low + 1] * part) return false;
  return !area.inner || far > area.inner[low] * (1 - part) + area.inner[low + 1] * part;
}

// Whether a point lies in the area with room to spare: `margin` from every border.
const AROUND = Array.from({ length: 8 }, (_, at) => [Math.cos((at * Math.PI) / 4), Math.sin((at * Math.PI) / 4)]);
export function fits(shape, group, x, y, margin) {
  if (!inside(shape, group, x, y)) return false;
  for (const [dx, dy] of AROUND) if (!inside(shape, group, x + dx * margin, y + dy * margin)) return false;
  return true;
}

// THE PLACES: as many as the area has people, spread evenly over it.
function places(shape, group, count, random) {
  const S = SETTINGS;
  const area = shape.groups[group];
  if (!count) return [];
  let points = [];
  for (let margin = S.border; margin > 0.002 && points.length < count * 4; margin *= 0.6) {
    points = [];
    const far = Math.max(...area.outer);
    for (let row = 0, y = -far; y <= far; y += S.grid * 0.866, row++) {
      for (let along = row % 2 ? S.grid / 2 : 0; along <= far; along += S.grid) {
        // not quite on the rows, or the rows would show in the places
        const x = (along + (random() - 0.5) * S.grid) * area.side;
        const py = y + (random() - 0.5) * S.grid;
        if (Math.hypot(x, py) > S.owner && fits(shape, group, x, py, margin)) points.push([x, py]);
      }
    }
  }
  if (points.length <= count) {
    // an area with hardly any room (it should not happen): places may repeat
    return Array.from({ length: count }, (_, at) => points[at % Math.max(1, points.length)] || [area.side * 0.1, 0]);
  }
  // begin far apart: each new place where the room is widest
  const sites = [points[Math.floor(random() * points.length)]];
  const nearest = new Float64Array(points.length).fill(Infinity);
  while (sites.length < count) {
    const [sx, sy] = sites[sites.length - 1];
    let widest = -1;
    let where = 0;
    for (let at = 0; at < points.length; at++) {
      const far = (points[at][0] - sx) ** 2 + (points[at][1] - sy) ** 2;
      if (far < nearest[at]) nearest[at] = far;
      if (nearest[at] > widest) {
        widest = nearest[at];
        where = at;
      }
    }
    sites.push(points[where]);
  }
  // then even them out: each place moves to the middle of the points nearest to it
  for (let round = 0; round < S.even; round++) {
    const sums = sites.map(() => [0, 0, 0]);
    const owner = new Int32Array(points.length);
    for (let at = 0; at < points.length; at++) {
      let best = Infinity;
      for (let site = 0; site < sites.length; site++) {
        const far = (points[at][0] - sites[site][0]) ** 2 + (points[at][1] - sites[site][1]) ** 2;
        if (far < best) {
          best = far;
          owner[at] = site;
        }
      }
      const sum = sums[owner[at]];
      sum[0] += points[at][0];
      sum[1] += points[at][1];
      sum[2]++;
    }
    for (let site = 0; site < sites.length; site++) {
      const [sx, sy, many] = sums[site];
      if (!many) continue;
      const middle = [sx / many, sy / many];
      if (fits(shape, group, middle[0], middle[1], S.border * 0.6)) {
        sites[site] = middle;
        continue;
      }
      // the middle of a bent patch can lie outside the area: the nearest point of the patch, then
      let best = Infinity;
      for (let at = 0; at < points.length; at++) {
        if (owner[at] !== site) continue;
        const far = (points[at][0] - middle[0]) ** 2 + (points[at][1] - middle[1]) ** 2;
        if (far < best) {
          best = far;
          sites[site] = points[at];
        }
      }
    }
  }
  return sites;
}

// WHO STANDS WHERE. Returns a place for every node of `data`, in its order.
const arranged = new Map();
export function arrange(data, name = SHAPES[0]) {
  if (arranged.get(name)?.data === data) return arranged.get(name).homes;
  const S = SETTINGS;
  const random = numbers(20261229);
  const shape = makeShape(data, name);
  const homes = data.nodes.map(() => [0, 0]);
  const members = {};
  data.nodes.forEach((node, index) => node.group in shape.groups && (members[node.group] ||= []).push(index));
  for (const group of Object.keys(members)) {
    const sites = places(shape, group, members[group].length, random);
    members[group].forEach((index, at) => (homes[index] = sites[at]));
  }
  // every link, from both of its ends
  const linksOf = data.nodes.map(() => []);
  let usual = 0;
  for (const [a, b, kind, , width] of data.links) {
    const counts = width ** S.strength * S.kinds[kind] * (a === 0 || b === 0 ? S.toOwner : 1);
    linksOf[a].push([b, counts]);
    linksOf[b].push([a, counts]);
    usual += counts;
  }
  usual /= Math.max(1, data.links.length);
  // the length of a node's links were it to stand at `place`, but for a link to `other`
  const length = (index, place, other) => {
    let sum = 0;
    for (const [to, counts] of linksOf[index]) {
      if (to === other) continue; // the link between two who change places is as long either way
      sum += counts * Math.hypot(place[0] - homes[to][0], place[1] - homes[to][1]);
    }
    return sum;
  };
  const groups = Object.keys(members).filter((group) => members[group].length > 1);
  const people = groups.reduce((sum, group) => sum + members[group].length, 0);
  const tries = S.rounds * people;
  // the distance between neighbouring places, to which the readiness to accept a worse exchange is set
  const between = Math.sqrt(Math.PI / Math.max(1, people));
  for (let count = 0; count < tries; count++) {
    // a group chosen by its size, and two of its people
    let pick = random() * people;
    let group = groups[0];
    for (const candidate of groups) {
      group = candidate;
      pick -= members[candidate].length;
      if (pick < 0) break;
    }
    const list = members[group];
    const a = list[Math.floor(random() * list.length)];
    const b = list[Math.floor(random() * list.length)];
    if (a === b) continue;
    const change = length(a, homes[b], b) + length(b, homes[a], a) - length(a, homes[a], b) - length(b, homes[b], a);
    const heat = S.warm * usual * between * 6 * (1 - count / tries) ** 2;
    if (change < 0 || (heat > 0 && random() < Math.exp(-change / heat))) [homes[a], homes[b]] = [homes[b], homes[a]];
  }
  const rounded = homes.map(([x, y]) => [Math.round(x * 1e4) / 1e4, Math.round(y * 1e4) / 1e4]);
  arranged.set(name, { data, homes: rounded });
  return rounded;
}

// Set the nodes up. `data` is network.json, `homes` the places found by
// `arrange` when the site was built.
export function createLayout(data, name, homes) {
  const shape = makeShape(data, name);
  const nodes = data.nodes.map((entry, index) => {
    const [x, y] = homes[index];
    return { index, group: entry.group, r: SETTINGS.unit * entry.size, x, y, hx: x, hy: y, vx: 0, vy: 0, away: false };
  });
  const links = data.links.map(([a, b, kind, weight, width]) => ({ a, b, kind, weight, width }));
  // who drags whom along: every link but those to the owner, who does not move
  const pairs = links.filter((link) => link.a !== 0 && link.b !== 0);
  const drawn = new Float64Array(nodes.length);
  for (const link of pairs) {
    drawn[link.a] += link.width;
    drawn[link.b] += link.width;
  }
  return { shape, nodes, links, pairs, drawn };
}

// Change the form: the nodes are given their places in it, and travel there.
export function reshape(layout, data, name, homes) {
  layout.shape = makeShape(data, name);
  layout.nodes.forEach((node, index) => {
    [node.hx, node.hy] = homes[index];
    node.away = node.group in layout.shape.groups;
  });
}

// One step of `dt` seconds at time `time`. `about` may hold `still`, the
// index of a node that keeps its place, `wind: false`, and `press`, the
// point a held press draws nodes to.
export function step(layout, dt, time, about = {}) {
  const S = SETTINGS;
  const { nodes, shape } = layout;
  const ax = new Float64Array(nodes.length);
  const ay = new Float64Array(nodes.length);

  // linked nodes drag one another along: each follows how far the others are from their places
  for (const link of layout.pairs) {
    const a = nodes[link.a];
    const b = nodes[link.b];
    const dx = b.x - b.hx - (a.x - a.hx);
    const dy = b.y - b.hy - (a.y - a.hy);
    ax[link.a] += (dx * link.width) / layout.drawn[link.a];
    ay[link.a] += (dy * link.width) / layout.drawn[link.a];
    ax[link.b] -= (dx * link.width) / layout.drawn[link.b];
    ay[link.b] -= (dy * link.width) / layout.drawn[link.b];
  }

  const slow = Math.exp(-S.drag * dt);
  for (let i = 1; i < nodes.length; i++) {
    const node = nodes[i];
    if (i === about.still && !node.away) {
      node.vx = node.vy = 0;
      continue;
    }
    let fx = ax[i] * S.along + (node.hx - node.x) * S.spring;
    let fy = ay[i] * S.along + (node.hy - node.y) * S.spring;
    // the wind: each swirl is the turned slope of a travelling wave, so it
    // neither gathers nor scatters the nodes; it blows where the node's
    // place is, so that neighbours feel the same
    if (about.wind !== false) {
      for (const swirl of S.swirls) {
        const wave = Math.cos(swirl.kx * node.hx + swirl.ky * node.hy + swirl.speed * time * 6.283 + swirl.phase);
        const blows = (S.wind * S.spring * (swirl.share ?? 1)) / Math.hypot(swirl.kx, swirl.ky);
        fx += blows * swirl.ky * wave;
        fy -= blows * swirl.kx * wave;
      }
    }
    // a held press: never so hard that a node would be thrown past it
    if (about.press && !node.away) {
      const dx = about.press.x - node.x;
      const dy = about.press.y - node.y;
      const far = Math.hypot(dx, dy) || 1e-9;
      if (far < S.pressReach) {
        const force = Math.min(far * S.spring * 0.9, S.press * (1 - far / S.pressReach)) * Math.min(1, about.press.held ?? 1);
        fx += (dx / far) * force;
        fy += (dy / far) * force;
      }
    }
    node.vx = (node.vx + fx * dt) * slow;
    node.vy = (node.vy + fy * dt) * slow;
    const speed = Math.hypot(node.vx, node.vy);
    if (speed > S.fastest) {
      node.vx *= S.fastest / speed;
      node.vy *= S.fastest / speed;
    }
    const x = node.x + node.vx * dt;
    const y = node.y + node.vy * dt;
    const margin = node.r + 0.004;
    if (node.away) {
      // on its way to a place in another form: borders do not count until it has arrived
      node.x = x;
      node.y = y;
      if (Math.hypot(x - node.hx, y - node.hy) < 0.08 && fits(shape, node.group, x, y, margin)) node.away = false;
    } else if (fits(shape, node.group, x, y, margin)) {
      node.x = x;
      node.y = y;
    } else if (fits(shape, node.group, x, node.y, margin)) {
      node.x = x;
      node.vy = 0;
    } else if (fits(shape, node.group, node.x, y, margin)) {
      node.y = y;
      node.vx = 0;
    } else {
      node.vx = node.vy = 0;
    }
  }
}
