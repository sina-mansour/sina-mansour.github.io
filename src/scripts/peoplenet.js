// PEOPLE NETWORK: DRAWING AND TOUCH
//
// Draws the Network page's map and answers the pointer. Where the nodes are
// is worked out by peoplenet-layout.js, which this file steps along; the page
// hands over the data and the resting places found when the site was built,
// so nothing jumps when the page opens.
//
// The map is five circles that touch in one point. On a screen that is wider
// than tall the three nested circles lie on the left and the two others on
// the right; on a tall screen the same picture is turned a quarter, with the
// giants of the past at the bottom.

import { CIRCLES, SETTINGS as PLACING, createLayout, step } from './peoplenet-layout.js';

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
  ground: '#25282c',
  accent: '#74d0e4',
  ink: '233, 232, 227',
  edge: 18, // room around the circles, in pixels
  tall: 640, // below this width, or on a screen taller than wide, the map is turned
  // links: by shared authorship, by citation, by shared concepts
  dashes: [[], [5.5, 4], [1.3, 3.4]],
  linkAlpha: [0.15, 0.2, 0.3],
  thin: 520, // the thinnest link is the largest radius over this, in pixels,
  thinnest: 0.5, // but never less than this; the thickest is three times that
  linkRatio: 1.25, // the links' canvases have at most this many pixels a point
  tail: 15, // length of the light that travels along a link, in pixels
  // ripples: a node that is touched lights up and sends light along its links
  fireReach: 46, // pixels around the pointer
  fireEvery: 0.09, // seconds between two fires from pointer movement
  fireRest: 0.7, // a node does not fire again for this long
  spread: 6, // links a node passes its light along, at most
  fade: 0.6, // light left after each passing on
  hops: 3,
  speed: 1.1, // units a second
  mostPulses: 320,
  glowFor: 0.9, // seconds for a node's light to die down
  label: { size: 11, family: "'Ubuntu', 'Helvetica Neue', Arial, sans-serif", spacing: 1.3 },
};

function mix(hex, towards, amount) {
  const from = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  return `rgb(${from.map((value, at) => Math.round(value + (towards[at] - value) * amount)).join(',')})`;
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
  const linkLayers = SETTINGS.dashes.map(() => {
    const layer = document.createElement('canvas');
    layer.className = 'people-links';
    layer.setAttribute('aria-hidden', 'true');
    root.insertBefore(layer, canvas);
    return { canvas: layer, context: layer.getContext('2d'), stale: true };
  });
  const nameTag = root.querySelector('.people-name');
  const card = root.querySelector('.people-card');
  const list = document.querySelector('.people-list'); // the same people as plain names, under the map
  const data = JSON.parse(root.querySelector('script[type="application/json"]').textContent);
  const context = canvas.getContext('2d');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const labels = Object.fromEntries(data.groups.map((group) => [group.id, group.label]));

  // STATE
  const layout = createLayout(data, data.start);
  const nodes = layout.nodes;
  const links = layout.links;
  const linksOf = nodes.map(() => []);
  links.forEach((link, index) => {
    linksOf[link.a].push(index);
    linksOf[link.b].push(index);
  });
  // links of one kind and about one width are drawn in one go
  const BUCKETS = 4;
  const bundles = [];
  links.forEach((link, index) => {
    const bucket = Math.min(BUCKETS - 1, Math.floor(((link.width - 1) / 2) * BUCKETS));
    const key = link.kind * BUCKETS + bucket;
    (bundles[key] ||= { kind: link.kind, width: 1 + ((bucket + 0.5) * 2) / BUCKETS, links: [] }).links.push(index);
  });
  const glow = new Float32Array(nodes.length);
  const fired = new Float32Array(nodes.length).fill(-10);
  let pulses = [];
  let width = 0;
  let height = 0;
  let radius = 1; // of the largest circle, in pixels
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
  const pointer = { x: -1e4, y: -1e4, inside: false };

  // FROM THE MAP'S LENGTHS TO PIXELS AND BACK
  const toScreen = (x, y) =>
    turned ? [width / 2 - y * radius, height / 2 + x * radius] : [width / 2 + x * radius, height / 2 + y * radius];
  const toMap = (sx, sy) =>
    turned ? [(sy - height / 2) / radius, (width / 2 - sx) / radius] : [(sx - width / 2) / radius, (sy - height / 2) / radius];

  function resize() {
    const box = root.getBoundingClientRect();
    width = Math.max(240, box.width);
    turned = width < SETTINGS.tall || window.innerHeight > window.innerWidth;
    radius = turned ? (width - 2 * SETTINGS.edge) / 2 : (width - 2 * SETTINGS.edge) / 4;
    // on a wide screen the map is no taller than the window leaves room for
    if (!turned) radius = Math.min(radius, Math.max(150, (window.innerHeight - 150) / 2));
    height = Math.round((turned ? 4 : 2) * radius + 2 * SETTINGS.edge);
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
    root.toggleAttribute('data-turned', turned);
  }

  // RIPPLES
  function fire(index, strength, hop) {
    if (clock - fired[index] < SETTINGS.fireRest) return;
    fired[index] = clock;
    glow[index] = Math.max(glow[index], strength);
    if (hop >= SETTINGS.hops || strength < 0.14 || pulses.length > SETTINGS.mostPulses) return;
    let own = linksOf[index];
    if (own.length > SETTINGS.spread) {
      // a few of its links, the same ones never twice in a row
      const from = Math.floor(Math.random() * own.length);
      const every = Math.max(1, Math.floor(own.length / SETTINGS.spread));
      own = Array.from({ length: SETTINGS.spread }, (_, at) => own[(from + at * every) % own.length]);
    }
    for (const at of own) {
      const link = links[at];
      const to = link.a === index ? link.b : link.a;
      const far = Math.hypot(nodes[to].x - nodes[index].x, nodes[to].y - nodes[index].y);
      pulses.push({ link: at, from: index, to, start: clock, lasts: Math.max(0.16, far / SETTINGS.speed), strength: strength * SETTINGS.fade, hop: hop + 1 });
    }
  }

  function nodeAt(sx, sy, slack) {
    let found = -1;
    let nearest = Infinity;
    for (let index = 0; index < nodes.length; index++) {
      const [x, y] = toScreen(nodes[index].x, nodes[index].y);
      const far = Math.hypot(x - sx, y - sy) - nodes[index].r * radius;
      if (far < slack && far < nearest) {
        nearest = far;
        found = index;
      }
    }
    return found;
  }

  // DRAWING
  function circleLabel(group, alpha) {
    const circle = CIRCLES[group];
    const [cx, cy] = toScreen(circle.x, circle.y);
    const r = circle.r * radius;
    // the name sits on the line, at the top; in the turned map the lower
    // circles carry theirs at the bottom
    const below = turned && circle.x > 0;
    const text = labels[group].toUpperCase();
    const { size, family, spacing } = SETTINGS.label;
    const small = Math.max(8.5, Math.min(size, radius / 19));
    context.font = `500 ${small}px ${family}`;
    const widths = [...text].map((letter) => context.measureText(letter).width + spacing);
    const total = widths.reduce((sum, value) => sum + value, 0);
    const half = total / 2 / r;
    const middle = below ? Math.PI / 2 : -Math.PI / 2;
    const colour = SETTINGS.colours[group];
    // the line, open where the name stands
    context.beginPath();
    context.arc(cx, cy, r, middle + half + 7 / r, middle - half - 7 / r + TAU);
    context.strokeStyle = colour;
    context.globalAlpha = 0.5 * alpha;
    context.lineWidth = 1;
    context.setLineDash([]);
    context.stroke();
    // the name, a letter at a time along the line
    context.globalAlpha = 0.92 * alpha;
    context.fillStyle = colour;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    let along = -total / 2;
    for (let at = 0; at < widths.length; at++) {
      const angle = middle + ((along + widths[at] / 2) / r) * (below ? -1 : 1);
      context.save();
      context.translate(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r);
      context.rotate(angle + (below ? -Math.PI / 2 : Math.PI / 2));
      context.fillText([...text][at], 0, 0.5);
      context.restore();
      along += widths[at];
    }
    context.globalAlpha = 1;
  }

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
    const thin = Math.max(SETTINGS.thinnest, radius / SETTINGS.thin);
    pen.lineCap = 'butt';
    pen.setLineDash(SETTINGS.dashes[kind].map((length) => length * Math.max(1, thin * 1.4)));
    for (const bundle of bundles) {
      if (!bundle || bundle.kind !== kind) continue;
      pen.beginPath();
      for (const at of bundle.links) {
        const link = links[at];
        if (chosen >= 0 && (link.a === chosen || link.b === chosen)) continue;
        pen.moveTo(points[link.a][0], points[link.a][1]);
        pen.lineTo(points[link.b][0], points[link.b][1]);
      }
      pen.lineWidth = bundle.width * thin;
      pen.strokeStyle = `rgba(${SETTINGS.ink}, ${SETTINGS.linkAlpha[kind] * (chosen >= 0 ? (selected >= 0 ? 0.3 : 0.6) : 1)})`;
      pen.stroke();
    }
  }

  function draw() {
    // one kind of link a frame, and at once whatever a change made stale
    const turn = frames++ % linkLayers.length;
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
    const thin = Math.max(SETTINGS.thinnest, radius / SETTINGS.thin);

    for (const group of Object.keys(CIRCLES)) circleLabel(group, 1);

    // the links of the node that is looked at
    if (chosen >= 0) {
      for (const at of linksOf[chosen]) {
        const link = links[at];
        const other = link.a === chosen ? link.b : link.a;
        context.beginPath();
        context.moveTo(points[link.a][0], points[link.a][1]);
        context.lineTo(points[link.b][0], points[link.b][1]);
        context.setLineDash(SETTINGS.dashes[link.kind].map((length) => length * Math.max(1, thin * 1.4)));
        context.lineWidth = link.width * thin * 1.25;
        context.strokeStyle = SETTINGS.colours[nodes[other].group === 'self' ? nodes[chosen].group : nodes[other].group];
        context.globalAlpha = selected >= 0 ? 0.8 : 0.62;
        context.stroke();
      }
      context.globalAlpha = 1;
    }
    // the light that travels
    context.setLineDash([]);
    context.lineCap = 'round';
    for (const pulse of pulses) {
      const at = (clock - pulse.start) / pulse.lasts;
      if (at < 0 || at > 1) continue;
      const from = points[pulse.from];
      const to = points[pulse.to];
      const tail = Math.max(0, at - SETTINGS.tail / (Math.hypot(to[0] - from[0], to[1] - from[1]) || 1));
      context.beginPath();
      context.moveTo(from[0] + (to[0] - from[0]) * tail, from[1] + (to[1] - from[1]) * tail);
      context.lineTo(from[0] + (to[0] - from[0]) * at, from[1] + (to[1] - from[1]) * at);
      context.lineWidth = links[pulse.link].width * thin + 0.9;
      context.strokeStyle = SETTINGS.accent;
      context.globalAlpha = Math.min(1, pulse.strength * 1.5);
      context.stroke();
    }
    context.globalAlpha = 1;

    // the nodes
    for (let index = nodes.length - 1; index >= 0; index--) {
      const node = nodes[index];
      const [x, y] = points[index];
      const r = Math.max(2.2, node.r * radius);
      const lit = glow[index];
      const dim = selected >= 0 && !near[index] ? 0.3 : 1;
      if (lit > 0.02) {
        context.beginPath();
        context.arc(x, y, r + 3 + lit * 7, 0, TAU);
        context.fillStyle = SETTINGS.accent;
        context.globalAlpha = lit * 0.22 * dim;
        context.fill();
      }
      context.globalAlpha = dim;
      context.beginPath();
      context.arc(x, y, r, 0, TAU);
      context.fillStyle = lit > 0.02 ? mix(SETTINGS.colours[node.group], [255, 255, 255], lit * 0.6) : SETTINGS.colours[node.group];
      context.fill();
      context.lineWidth = 1.2;
      context.strokeStyle = SETTINGS.ground;
      context.stroke();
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
      nameTag.style.transform = `translate(${Math.round(x)}px, ${Math.round(y - nodes[hovered].r * radius - 9)}px) translate(-50%, -100%)`;
    }
  }

  // TIME
  function advance(dt) {
    clock += dt;
    const about = { still: selected, wind: !still.matches };
    if (press) about.press = { x: press.x, y: press.y, held: (clock - press.since) / 0.35 };
    const parts = dt > 0.022 ? 2 : 1;
    for (let part = 0; part < parts; part++) step(layout, dt / parts, clock, about);
    for (let index = 0; index < glow.length; index++) glow[index] = Math.max(0, glow[index] - dt / SETTINGS.glowFor);
    if (pulses.length) {
      const arrived = pulses.filter((pulse) => clock - pulse.start >= pulse.lasts);
      pulses = pulses.filter((pulse) => clock - pulse.start < pulse.lasts);
      for (const pulse of arrived) fire(pulse.to, pulse.strength, pulse.hop);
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
    advance(dt);
    draw();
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

  function fillCard(index) {
    const person = data.nodes[index];
    const about = person.card || {};
    card.replaceChildren();
    card.style.setProperty('--c', SETTINGS.colours[person.group]);
    const head = element('div', 'people-card-head');
    head.append(element('span', 'people-card-kind', person.group === 'self' ? 'Where the circles meet' : labels[person.group]));
    const close = element('button', 'people-card-close');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    close.textContent = '×';
    close.addEventListener('click', () => select(-1));
    head.append(close);
    card.append(head, element('h2', '', person.name));
    const facts = [about.years, about.about].filter(Boolean).join(' · ');
    if (facts) card.append(element('p', 'people-card-facts', facts));
    if (about.known) card.append(element('p', 'people-card-known', about.known));
    if (about.note) card.append(element('p', 'people-card-note', about.note));
    if (about.papers?.length) {
      card.append(element('p', 'people-card-count', about.count === 1 ? 'One publication together' : `${about.count} publications together`));
      const list = element('ul', 'people-card-papers');
      for (const paper of about.papers) {
        const item = element('li');
        const link = element('a', '', paper.title);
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
          const link = element('a', '', work.title);
          link.href = work.href;
          link.rel = 'noopener';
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
    if (about.link) {
      const link = element('a', 'people-card-link', about.link.label);
      link.href = about.link.href;
      link.rel = 'noopener';
      card.append(link);
    }
  }

  // The card stands in the upper corner away from the node it describes. In
  // the turned map there are no free corners: it stands at the top, or at the
  // bottom when the node would be under it.
  function placeCard() {
    if (selected < 0) return;
    root.removeAttribute('data-card-low');
    root.removeAttribute('data-card-side');
    if (!turned) {
      root.setAttribute('data-card-side', nodes[selected].x <= 0 ? 'right' : 'left');
      return;
    }
    const map = canvas.getBoundingClientRect();
    const box = card.getBoundingClientRect();
    const [x, y] = toScreen(nodes[selected].x, nodes[selected].y);
    const reach = nodes[selected].r * radius + 26;
    const under = map.left + x > box.left - reach && map.left + x < box.right + reach && map.top + y > box.top - reach && map.top + y < box.bottom + reach;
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
      glow[index] = 1;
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
    if (still.matches || clock - lastFire < SETTINGS.fireEvery) return;
    const index = nodeAt(pointer.x, pointer.y, SETTINGS.fireReach);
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
      const nearby = nodeAt(pointer.x, pointer.y, 140);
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
  });
  new IntersectionObserver((entries) => {
    seen = entries[entries.length - 1].isIntersecting;
    refresh();
  }).observe(canvas);
  document.addEventListener('visibilitychange', refresh);
  still.addEventListener('change', refresh);
  document.fonts?.ready.then(() => !running && draw());
  refresh();

  // For checks while developing: the state can be read.
  if (import.meta.env.DEV) {
    window.__people = { nodes, links, toScreen, select, pulses: () => pulses, state: () => ({ hovered, selected, turned, radius, width, height, running, press }) };
  }
}
