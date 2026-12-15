// Twin Lanterns — scene generation and difference placement.
//
// Every picture is drawn from code: a seeded backdrop (sky, hills, ground,
// path) plus a cast of placed elements (houses, trees, lanterns, boats...).
// The right-hand picture is the same scene with N seeded mutations applied
// to well-separated elements: one vanishes, one changes colour, one shifts,
// one grows or shrinks, one flips its variant, or an extra element appears.
// Because both pictures come from one element list, a difference is always
// exactly one real, visible change — never an accidental second change.

export const PANEL_W = 580;
export const PANEL_H = 548;

// Deterministic PRNG (mulberry32): same seed, same picture, every run.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const LEVELS = [
  {
    name: 'Lantern Lane', place: 'a dusk village street', diffs: 5, time: 150, hints: 3,
    sky: ['#2b2a55', '#7a4a7e', '#e88ca0'], hill: '#3d3566', hillFar: '#55487f',
    ground: '#4a3b63', path: '#8a6a8f', celestial: 'moon', stars: 46,
    cast: ['house', 'house', 'tree', 'lantern', 'lantern', 'lamp', 'bush', 'flower', 'flower', 'cat', 'fence', 'cloud', 'bird', 'signpost'],
    palette: ['#e4572e', '#f2a541', '#d1495b', '#7fb069', '#4ea5d9', '#f6e8ea'],
  },
  {
    name: 'Harbor Morning', place: 'boats at first light', diffs: 6, time: 150, hints: 3,
    sky: ['#8ecae6', '#cdeac0', '#fef3c7'], hill: '#5a9367', hillFar: '#8fbc94',
    ground: '#2a9d8f', path: '#e9c46a', celestial: 'sun', stars: 0,
    cast: ['boat', 'boat', 'lighthouse', 'house', 'tree', 'buoy', 'buoy', 'gull', 'gull', 'cloud', 'crate', 'lamp', 'flower', 'signpost'],
    palette: ['#e63946', '#f4a261', '#2a9d8f', '#e9c46a', '#457b9d', '#ffffff'],
  },
  {
    name: 'The Walled Garden', place: 'a garden in full bloom', diffs: 7, time: 140, hints: 3,
    sky: ['#a8dadc', '#d8f3dc', '#fefae0'], hill: '#74c69d', hillFar: '#b7e4c7',
    ground: '#40916c', path: '#e9d8a6', celestial: 'sun', stars: 0,
    cast: ['tree', 'tree', 'flower', 'flower', 'flower', 'bush', 'bush', 'bench', 'fountain', 'butterfly', 'butterfly', 'bird', 'lamp', 'cloud', 'cat'],
    palette: ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#f78c6b', '#ffffff'],
  },
  {
    name: 'Market Day', place: 'stalls at golden hour', diffs: 8, time: 140, hints: 2,
    sky: ['#f4a261', '#e76f51', '#f6bd60'], hill: '#9d4edd', hillFar: '#c77dff',
    ground: '#7f5539', path: '#ddb892', celestial: 'sun', stars: 0,
    cast: ['stall', 'stall', 'stall', 'house', 'lantern', 'lantern', 'crate', 'crate', 'tree', 'signpost', 'cat', 'bird', 'cloud', 'flower'],
    palette: ['#d00000', '#ffba08', '#3f88c5', '#136f63', '#f2e8cf', '#9d4edd'],
  },
  {
    name: 'First Snow', place: 'a village in fresh snow', diffs: 9, time: 135, hints: 2,
    sky: ['#457b9d', '#a8dadc', '#f1faee'], hill: '#dbe9f4', hillFar: '#ffffff',
    ground: '#eaf6fb', path: '#c3d9e8', celestial: 'moon', stars: 30,
    cast: ['house', 'house', 'pine', 'pine', 'snowman', 'lamp', 'lamp', 'sled', 'tree', 'bush', 'cat', 'cloud', 'bird', 'signpost'],
    palette: ['#e63946', '#f4a261', '#2a9d8f', '#e9c46a', '#6a4c93', '#ffffff'],
  },
  {
    name: 'Festival of Stars', place: 'festival night', diffs: 10, time: 135, hints: 2,
    sky: ['#0b1026', '#1d2a5e', '#3a4a8f'], hill: '#232946', hillFar: '#353d63',
    ground: '#2b3358', path: '#5a6391', celestial: 'moon', stars: 90,
    cast: ['observatory', 'house', 'pine', 'lantern', 'lantern', 'lantern', 'telescope', 'tree', 'bush', 'flower', 'cat', 'cloud', 'signpost', 'fence'],
    palette: ['#ffd166', '#ef476f', '#06d6a0', '#4ea5d9', '#f6e8ea', '#ff8fa3'],
  },
];

// Where each kind of element likes to live: [minY, maxY] in panel space and
// a typical draw size. Sky things stay high, ground things stay low, so the
// picture reads like a place instead of confetti.
const HABITAT = {
  cloud: [46, 120, 46], bird: [60, 170, 20], gull: [60, 180, 20], butterfly: [300, 440, 16],
  house: [250, 400, 74], lighthouse: [210, 340, 60], observatory: [230, 360, 84],
  stall: [320, 440, 76], boat: [380, 470, 66], tree: [240, 430, 62], pine: [230, 430, 58],
  lantern: [170, 330, 30], lamp: [300, 450, 44], signpost: [360, 480, 40],
  bush: [400, 500, 44], flower: [430, 515, 24], crate: [430, 500, 40],
  bench: [420, 490, 56], fountain: [400, 480, 62], fence: [420, 490, 70],
  cat: [440, 510, 30], snowman: [400, 490, 52], sled: [450, 515, 48],
  telescope: [400, 480, 50], buoy: [430, 510, 26],
};

const MUTATIONS = ['vanish', 'recolor', 'shift', 'resize', 'variant', 'extra'];

// Build one level's pair of pictures from a seed.
// Returns { level, backdrop, left, right, diffs } where diffs carry the
// panel-space centre, click radius, mutation kind and a plain-words label
// ("the red lantern is missing") used by the results screen.
export function generateScene(levelIndex, seed) {
  const level = LEVELS[levelIndex];
  const rand = mulberry32((seed * 2654435761 + levelIndex * 40503 + 97) >>> 0);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];

  const backdrop = {
    stars: Array.from({ length: level.stars }, () => ({
      x: rand() * PANEL_W, y: rand() * 260, r: 0.8 + rand() * 1.7, tw: rand() * Math.PI * 2,
    })),
    hillsFar: Array.from({ length: 6 }, (_, i) => 250 + Math.sin(i * 1.7 + rand() * 2) * 34 + rand() * 16),
    hillsNear: Array.from({ length: 6 }, (_, i) => 330 + Math.sin(i * 2.3 + rand() * 2) * 26 + rand() * 14),
    celestialX: 90 + rand() * 400,
    celestialY: 66 + rand() * 40,
    pathBend: (rand() - 0.5) * 140,
    groundSpeckles: Array.from({ length: 70 }, () => ({
      x: rand() * PANEL_W, y: 400 + rand() * (PANEL_H - 410), r: 1 + rand() * 2.6,
    })),
    silhouettes: Array.from({ length: 9 }, () => ({
      x: 24 + rand() * (PANEL_W - 48), y: 352 + rand() * 44,
      kind: rand() < 0.45 ? 'roof' : 'tree', s: 16 + rand() * 22,
    })),
    grass: Array.from({ length: 46 }, () => ({
      x: rand() * PANEL_W, y: 424 + rand() * (PANEL_H - 436), h: 7 + rand() * 9,
    })),
  };

  // Place the cast with a minimum separation so elements stay readable and
  // difference markers never overlap. If a placement cannot offer enough
  // well-separated mutation targets, re-place the whole cast (the seeded
  // RNG simply continues, so the scene stays deterministic).
  function placeCast() {
    const placed = [];
    for (const type of level.cast) {
      const [minY, maxY, size] = HABITAT[type];
      let best = null;
      for (let tries = 0; tries < 90; tries++) {
        const cand = {
          id: placed.length, type,
          x: 72 + rand() * (PANEL_W - 144),
          y: minY + rand() * (maxY - minY),
          s: size * (0.85 + rand() * 0.35),
          color: pick(level.palette),
          variant: Math.floor(rand() * 3),
          flip: rand() < 0.5 ? -1 : 1,
        };
        const nearest = Math.min(...placed.map((e) => Math.hypot(e.x - cand.x, e.y - cand.y)), 999);
        if (!best || nearest > best.nearest) best = { ...cand, nearest };
        if (nearest > 92) break;
      }
      delete best.nearest;
      placed.push(best);
    }
    return placed;
  }
  function chooseTargets(elements) {
    // Shuffled, pairwise at least 112px apart so click circles (r=40)
    // can never overlap, even after a "shift" moves a centre ~20px.
    const order = elements.map((e) => e.id).sort(() => rand() - 0.5);
    const chosen = [];
    for (const id of order) {
      if (chosen.length >= level.diffs) break;
      const e = elements[id];
      if (chosen.every((t) => Math.hypot(t.x - e.x, t.y - e.y) >= 112)) chosen.push(e);
    }
    if (chosen.length < level.diffs) {
      for (const id of order) {
        if (chosen.length >= level.diffs) break;
        const e = elements[id];
        if (!chosen.includes(e) && chosen.every((t) => Math.hypot(t.x - e.x, t.y - e.y) >= 104)) chosen.push(e);
      }
    }
    return chosen;
  }
  let elements = placeCast();
  let targets = chooseTargets(elements);
  for (let attempt = 0; attempt < 60 && targets.length < level.diffs; attempt++) {
    const retryElements = placeCast();
    const retryTargets = chooseTargets(retryElements);
    if (retryTargets.length > targets.length) { elements = retryElements; targets = retryTargets; }
  }

  const right = elements.map((e) => ({ ...e }));
  const diffs = [];
  const kinds = [...MUTATIONS].sort(() => rand() - 0.5);
  targets.forEach((target, i) => {
    const kind = kinds[i % kinds.length];
    const twin = right.find((e) => e.id === target.id);
    const diff = { id: i, kind, x: target.x, y: target.y, r: 40, type: target.type, found: false };
    if (kind === 'vanish') {
      twin.hidden = true;
      diff.label = `the ${target.type} is missing`;
    } else if (kind === 'recolor') {
      const others = level.palette.filter((c) => c !== target.color);
      twin.color = others[Math.floor(rand() * others.length)];
      diff.label = `the ${target.type} changed colour`;
    } else if (kind === 'shift') {
      // Shift away from the nearest other target so click circles stay apart.
      const others = targets.filter((t) => t !== target);
      const nearest = others.sort((a, b) => Math.hypot(a.x - target.x, a.y - target.y) - Math.hypot(b.x - target.x, b.y - target.y))[0];
      let dir = nearest && nearest.x > target.x ? -1 : 1;
      if (target.x + dir * 42 < 40 || target.x + dir * 42 > PANEL_W - 40) dir = -dir;
      twin.x = target.x + dir * (42 - levelIndex * 1.5);
      twin.y = target.y + (rand() < 0.5 ? -14 : 14);
      diff.x = (target.x + twin.x) / 2;
      diff.y = (target.y + twin.y) / 2;
      diff.label = `the ${target.type} moved`;
    } else if (kind === 'resize') {
      twin.s = target.s * (rand() < 0.5 ? 1.45 : 0.62);
      diff.label = `the ${target.type} changed size`;
    } else if (kind === 'variant') {
      twin.variant = (target.variant + 1 + Math.floor(rand() * 2)) % 3;
      twin.flip = -target.flip;
      diff.label = `the ${target.type} looks different`;
    } else { // extra: a newcomer appears only in the right picture
      const extraType = pick(level.cast.filter((t) => HABITAT[t][0] > 150));
      const [minY, maxY, size] = HABITAT[extraType];
      let spot = null;
      for (let tries = 0; tries < 240 && !spot; tries++) {
        const cand = { x: 72 + rand() * (PANEL_W - 144), y: minY + rand() * (maxY - minY) };
        const clearOfDiffs = diffs.every((d) => Math.hypot(d.x - cand.x, d.y - cand.y) >= 104)
          && targets.every((t) => Math.hypot(t.x - cand.x, t.y - cand.y) >= 104);
        const clearOfCast = elements.every((e) => Math.hypot(e.x - cand.x, e.y - cand.y) >= 62);
        if (clearOfDiffs && clearOfCast) spot = cand;
      }
      if (spot) {
        right.push({
          id: 1000 + i, type: extraType, x: spot.x, y: spot.y,
          s: size * (0.85 + rand() * 0.3), color: pick(level.palette),
          variant: Math.floor(rand() * 3), flip: rand() < 0.5 ? -1 : 1,
        });
        diff.x = spot.x; diff.y = spot.y; diff.type = extraType;
        diff.label = `an extra ${extraType} appeared`;
      } else {
        twin.hidden = true;
        diff.kind = 'vanish';
        diff.label = `the ${target.type} is missing`;
      }
    }
    diffs.push(diff);
  });

  const byDepth = (a, b) => a.y - b.y;
  return {
    level, levelIndex, seed, backdrop,
    left: [...elements].sort(byDepth),
    right: right.sort(byDepth),
    diffs,
  };
}

// Which unfound difference (if any) contains a panel-space point?
export function diffAt(scene, x, y) {
  return scene.diffs.find((d) => !d.found && Math.hypot(d.x - x, d.y - y) <= d.r) || null;
}
