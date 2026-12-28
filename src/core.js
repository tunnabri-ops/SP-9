'use strict';
/* SP-9 core: a request (or a seed) becomes a 2D game character with a full
 * animation set, a tile map, and a playable one-file game — all drawn by
 * deterministic code on a 24x24 pixel grid. No image model, no network, no
 * dependencies. The same file runs in Node and in the browser studio. */

const SIZE = 24;
const ANCHOR = { x: 12, y: 23 }; // feet centre, in pixels

/* ---------- deterministic random ---------- */

function hashSeed(text) {
  let h = 2166136261;
  const s = String(text == null ? 'sp-9' : text);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed) {
  let a = hashSeed(seed) || 1;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(rand, list) { return list[Math.floor(rand() * list.length)]; }
function int(rand, lo, hi) { return lo + Math.floor(rand() * (hi - lo + 1)); }

/* ---------- catalogue ---------- */

const KINDS = {
  knight: { label: 'Knight', weapon: 'sword', headgear: 'helmet', offhand: 'shield', ears: 'none', tail: false, cape: true, stats: [120, 14, 16, 6] },
  mage:   { label: 'Mage',   weapon: 'staff', headgear: 'wizard', offhand: 'none',   ears: 'none', tail: false, cape: true, stats: [80, 20, 7, 7] },
  archer: { label: 'Archer', weapon: 'bow',   headgear: 'hood',   offhand: 'none',   ears: 'pointy', tail: false, cape: false, stats: [95, 17, 9, 11] },
  rogue:  { label: 'Rogue',  weapon: 'dagger', headgear: 'hood',  offhand: 'dagger', ears: 'none', tail: false, cape: false, stats: [90, 18, 8, 14] },
  robot:  { label: 'Robot',  weapon: 'hammer', headgear: 'antenna', offhand: 'none', ears: 'none', tail: false, cape: false, stats: [150, 16, 18, 5] },
  slime:  { label: 'Slime',  weapon: 'none',  headgear: 'none',   offhand: 'none',   ears: 'none', tail: false, cape: false, stats: [70, 10, 6, 8] },
  cat:    { label: 'Cat',    weapon: 'dagger', headgear: 'cap',   offhand: 'none',   ears: 'cat', tail: true, cape: false, stats: [85, 15, 8, 15] },
  fox:    { label: 'Fox',    weapon: 'staff', headgear: 'none',   offhand: 'none',   ears: 'fox', tail: true, cape: true, stats: [92, 17, 9, 13] },
};

/* Palette roles: K outline, S skin/fur, H hair, A outfit, B outfit shade,
 * C accent, W light metal, M metal, D dark cloth, E eye, P cheek, G glow. */
const PALETTES = {
  ember:  { K: '#2b1a12', S: '#f2c49b', H: '#8a3b1d', A: '#c1442e', B: '#8f2f20', C: '#f4b942', W: '#f7e8d0', M: '#b8b0a4', D: '#4a2c1e', E: '#241611', P: '#e88a6a', G: '#ffb347' },
  forest: { K: '#14251a', S: '#eec39e', H: '#3d2b1a', A: '#2e7d4f', B: '#1f5c39', C: '#d9c25a', W: '#eef3e4', M: '#aeb8ad', D: '#2c3a2a', E: '#16241a', P: '#e39a7a', G: '#9be15d' },
  ocean:  { K: '#10222e', S: '#f0c8a8', H: '#173f5f', A: '#1d6fa5', B: '#144e75', C: '#5fd4c4', W: '#e8f4f8', M: '#a9bfc9', D: '#1c3444', E: '#0e1e28', P: '#e89a7e', G: '#54d8ff' },
  violet: { K: '#211433', S: '#f2cdb4', H: '#4b2a6e', A: '#7a4fb5', B: '#57347f', C: '#f2c14e', W: '#f3ecfb', M: '#bdb2cc', D: '#33204a', E: '#1c1029', P: '#ea9a8a', G: '#c792ff' },
  sand:   { K: '#2e2413', S: '#d9a06b', H: '#241a10', A: '#c9a24b', B: '#97762f', C: '#a63d2a', W: '#f7eed3', M: '#c2b498', D: '#57452a', E: '#241a0e', P: '#c97e52', G: '#ffd166' },
  rose:   { K: '#33161f', S: '#f6cfba', H: '#7a2e43', A: '#d45d7e', B: '#a63f5c', C: '#f7d154', W: '#fdeef2', M: '#c9b3ba', D: '#4c2432', E: '#2a1219', P: '#f093a8', G: '#ff9ec4' },
  slate:  { K: '#161a20', S: '#e8bd97', H: '#2c3138', A: '#4a5568', B: '#333c49', C: '#e2b33c', W: '#eef1f5', M: '#9aa5b1', D: '#23272e', E: '#11141a', P: '#e09a7c', G: '#7dd3fc' },
  mint:   { K: '#12302a', S: '#f0c9a4', H: '#14532d', A: '#2aa198', B: '#1c7268', C: '#f4d35e', W: '#ecf7f2', M: '#aec4bb', D: '#1e4038', E: '#0f2620', P: '#e89a7e', G: '#6ee7b7' },
};

const WEAPONS = ['sword', 'staff', 'bow', 'dagger', 'hammer', 'axe', 'wand', 'none'];
const HEADGEAR = ['helmet', 'wizard', 'hood', 'cap', 'crown', 'antenna', 'none'];

const NAME_A = ['Ka', 'Mi', 'Tor', 'Sel', 'Ari', 'Brun', 'Fen', 'Ila', 'Cor', 'Nym', 'Rho', 'Tal', 'Ves', 'Wren', 'Zel', 'Odo'];
const NAME_B = ['ra', 'lin', 'dor', 'wyn', 'ka', 'mir', 'sa', 'tho', 'na', 'ric', 'la', 'ven', 'is', 'mo'];
const NAME_C = ['', '', ' the Bold', ' the Quiet', ' of the Vale', ' Swiftfoot', ' Emberhand', ' the Small'];

/* ---------- request parsing ---------- */

const KIND_WORDS = [
  ['knight', ['knight', 'paladin', 'warrior', 'soldier', 'guard']],
  ['mage', ['mage', 'wizard', 'witch', 'sorcerer', 'warlock']],
  ['archer', ['archer', 'ranger', 'hunter', 'bowman']],
  ['rogue', ['rogue', 'thief', 'assassin', 'ninja', 'scout']],
  ['robot', ['robot', 'android', 'mech', 'bot', 'golem']],
  ['slime', ['slime', 'blob', 'jelly', 'ooze']],
  ['cat', ['cat', 'kitten', 'neko']],
  ['fox', ['fox', 'kitsune']],
];
const PALETTE_WORDS = [
  ['ember', ['ember', 'fire', 'red', 'flame', 'orange', 'lava']],
  ['forest', ['forest', 'green', 'leaf', 'moss', 'woodland']],
  ['ocean', ['ocean', 'blue', 'sea', 'water', 'ice', 'frost']],
  ['violet', ['violet', 'purple', 'arcane', 'void', 'star']],
  ['sand', ['sand', 'desert', 'gold', 'golden', 'dune']],
  ['rose', ['rose', 'pink', 'blossom', 'sakura']],
  ['slate', ['slate', 'grey', 'gray', 'iron', 'stone', 'dark']],
  ['mint', ['mint', 'teal', 'jade', 'spring']],
];
const WEAPON_WORDS = [
  ['sword', ['sword', 'blade', 'katana']],
  ['staff', ['staff']],
  ['bow', ['bow', 'arrow']],
  ['dagger', ['dagger', 'knife', 'kunai']],
  ['hammer', ['hammer', 'mace']],
  ['axe', ['axe']],
  ['wand', ['wand']],
  ['none', ['unarmed', 'no weapon']],
];

function findWord(text, table) {
  for (const [value, words] of table) {
    for (const word of words) {
      if (new RegExp('\\b' + word + '\\b').test(text)) return value;
    }
  }
  return null;
}

/** Turn a plain request like "a fox mage with a staff in violet" into options. */
function parseRequest(text) {
  const lower = String(text || '').toLowerCase();
  const options = { request: String(text || '') };
  const kind = findWord(lower, KIND_WORDS);
  const palette = findWord(lower, PALETTE_WORDS);
  const weapon = findWord(lower, WEAPON_WORDS);
  if (kind) options.kind = kind;
  /* "fox mage" / "cat rogue": the animal is the body, the class lends its
   * weapon and headgear. */
  const animal = ['fox', 'cat', 'slime', 'robot'].find((k) =>
    KIND_WORDS.find(([name]) => name === k)[1].some((w) => new RegExp('\\b' + w + '\\b').test(lower)));
  const role = ['knight', 'mage', 'archer', 'rogue'].find((k) =>
    KIND_WORDS.find(([name]) => name === k)[1].some((w) => new RegExp('\\b' + w + '\\b').test(lower)));
  if (animal && role) {
    options.kind = animal;
    if (!weapon) options.weapon = KINDS[role].weapon;
    options.headgear = KINDS[role].headgear;
    if (KINDS[role].offhand !== 'none') options.offhand = KINDS[role].offhand;
  }
  if (palette) options.palette = palette;
  if (weapon) options.weapon = weapon;
  if (/\bcape\b/.test(lower)) options.cape = true;
  if (/\bshield\b/.test(lower)) options.offhand = 'shield';
  if (/\bcrown\b/.test(lower)) options.headgear = 'crown';
  return options;
}

/* ---------- character spec ---------- */

function forge(options) {
  const opts = options || {};
  const fromRequest = opts.request ? parseRequest(opts.request) : {};
  const defined = Object.fromEntries(Object.entries(opts).filter(([, v]) => v !== undefined));
  const merged = Object.assign({}, fromRequest, defined);
  const seed = merged.seed != null ? String(merged.seed)
    : (merged.request ? 'req:' + merged.request : 'sp-9');
  const rand = rng(seed + '|' + (merged.kind || '') + '|' + (merged.palette || ''));

  const kindName = KINDS[merged.kind] ? merged.kind : pick(rand, Object.keys(KINDS));
  const kind = KINDS[kindName];
  const paletteName = PALETTES[merged.palette] ? merged.palette : pick(rand, Object.keys(PALETTES));
  const colors = Object.assign({}, PALETTES[paletteName]);
  if (kindName === 'slime') { colors.S = colors.G; colors.H = colors.C; }
  if (kindName === 'robot') { colors.S = colors.M; colors.H = colors.D; }
  if (kindName === 'fox') { colors.S = '#e8823c'; colors.H = '#c45f22'; colors.W = '#fdf3e3'; }
  if (kindName === 'cat') { colors.S = '#c9c2b8'; colors.H = '#8f877c'; }

  const weapon = WEAPONS.includes(merged.weapon) ? merged.weapon : kind.weapon;
  const headgear = HEADGEAR.includes(merged.headgear) ? merged.headgear : kind.headgear;
  const name = merged.name || (pick(rand, NAME_A) + pick(rand, NAME_B) + pick(rand, NAME_C));
  const jitter = () => int(rand, -3, 3);

  return {
    seed,
    request: merged.request || null,
    name,
    kind: kindName,
    kindLabel: kind.label,
    palette: paletteName,
    colors,
    parts: {
      weapon,
      headgear,
      offhand: merged.offhand || kind.offhand,
      ears: kind.ears,
      tail: kind.tail,
      cape: merged.cape != null ? !!merged.cape : kind.cape,
      hairStyle: int(rand, 0, 2),
      emblem: pick(rand, ['diamond', 'star', 'circle', 'bolt', 'none']),
    },
    stats: {
      hp: Math.max(10, kind.stats[0] + jitter() * 2),
      attack: Math.max(1, kind.stats[1] + jitter()),
      defence: Math.max(0, kind.stats[2] + jitter()),
      speed: Math.max(1, kind.stats[3] + jitter()),
    },
    size: SIZE,
    anchor: Object.assign({}, ANCHOR),
  };
}

/* ---------- pixel drawing ---------- */

function blankGrid() {
  return Array.from({ length: SIZE }, () => new Array(SIZE).fill('.'));
}

function plot(g, x, y, ch) {
  x = Math.round(x); y = Math.round(y);
  if (x >= 0 && x < SIZE && y >= 0 && y < SIZE) g[y][x] = ch;
}

function rect(g, x, y, w, h, ch) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) plot(g, x + i, y + j, ch);
}

function ellipse(g, cx, cy, rx, ry, ch) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) plot(g, x, y, ch);
    }
  }
}

function line(g, x0, y0, x1, y1, ch) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= steps; i++) {
    plot(g, x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps, ch);
  }
}

/* Outline pass: any filled pixel touching transparency on the outside edge
 * of the silhouette gets a dark rim where it borders empty space above or
 * beside it, which keeps the sprite readable at small sizes. */
function outline(g) {
  const src = g.map((row) => row.slice());
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (src[y][x] !== '.') continue;
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const nx = x + dx, ny = y + dy;
        return nx >= 0 && nx < SIZE && ny >= 0 && ny < SIZE && src[ny][nx] !== '.' && src[ny][nx] !== 'K';
      });
      if (near) g[y][x] = 'K';
    }
  }
}

function drawWeapon(g, weapon, handX, handY, stage, spec) {
  /* stage: 0 resting, 1 raised, 2 mid-swing, 3 follow-through */
  const glow = spec.colors.G;
  if (weapon === 'sword' || weapon === 'dagger') {
    const len = weapon === 'sword' ? 8 : 5;
    const dirs = [[1, 1], [1, -1], [1, 0], [1, 1]][stage];
    const tipX = handX + dirs[0] * len, tipY = handY + dirs[1] * len;
    line(g, handX, handY, tipX, tipY, 'W');
    line(g, handX, handY + 1, tipX, tipY + 1, 'M');
    plot(g, tipX, tipY, 'W');
    rect(g, handX - 1, handY - 1, 2, 2, 'C'); // guard
    if (stage === 2) { // slash arc
      for (let i = 0; i < 6; i++) plot(g, handX + 3 + i, handY - 4 + Math.round(i * 0.7), 'G');
      for (let i = 0; i < 5; i++) plot(g, handX + 4 + i, handY - 2 + Math.round(i * 0.7), 'W');
    }
  } else if (weapon === 'staff' || weapon === 'wand') {
    const topY = handY - (weapon === 'staff' ? 11 : 7);
    line(g, handX, handY + 4, handX, topY + 2, 'D');
    ellipse(g, handX, topY, 1.6, 1.6, 'G');
    plot(g, handX, topY, 'W');
    if (stage >= 2) { plot(g, handX - 3, topY - 1, 'G'); plot(g, handX + 3, topY + 1, 'G'); plot(g, handX + 2, topY - 3, 'C'); }
  } else if (weapon === 'bow') {
    for (let i = -5; i <= 5; i++) {
      const bend = Math.round(2.2 * (1 - (i / 5) * (i / 5)));
      plot(g, handX + bend, handY + i, 'D');
    }
    line(g, handX, handY - 5, handX, handY + 5, 'W');
    if (stage >= 1) {
      line(g, handX - 3, handY, handX + 4, handY, 'M');
      plot(g, handX + 5, handY, 'W'); plot(g, handX - 3, handY - 1, 'C'); plot(g, handX - 3, handY + 1, 'C');
    }
  } else if (weapon === 'hammer' || weapon === 'axe') {
    const dirs = [[1, 1], [1, -1], [1, 0], [1, 1]][stage];
    const hx = handX + dirs[0] * 5, hy = handY + dirs[1] * 5;
    line(g, handX, handY, hx, hy, 'D');
    if (weapon === 'hammer') { rect(g, hx - 1, hy - 2, 4, 4, 'M'); rect(g, hx, hy - 1, 2, 2, 'W'); }
    else { ellipse(g, hx + 1, hy, 2.2, 3, 'W'); rect(g, hx - 1, hy - 3, 2, 7, 'M'); }
    if (stage === 2) for (let i = 0; i < 5; i++) plot(g, handX + 2 + i, handY - 5 + i, 'G');
  }
  void glow;
}

function drawSlime(g, spec, pose) {
  const squash = pose.squash || 0;
  const bob = pose.bob || 0;
  const cy = 16 + bob + squash;
  ellipse(g, 11.5, cy, 7.5 + squash, 6.5 - squash, 'S');
  ellipse(g, 11.5, cy + 2, 6, 4, 'G');
  ellipse(g, 8.5, cy - 3, 2.2, 1.4, 'W'); // highlight
  const eyeY = cy - 1;
  rect(g, 8, eyeY, 2, 3, 'E'); rect(g, 14, eyeY, 2, 3, 'E');
  plot(g, 8, eyeY, 'W'); plot(g, 14, eyeY, 'W');
  if (pose.mouth === 'open') rect(g, 11, cy + 3, 3, 2, 'E');
  else { plot(g, 11, cy + 3, 'E'); plot(g, 12, cy + 3, 'E'); }
  plot(g, 6, cy + 2, 'P'); plot(g, 17, cy + 2, 'P');
  if (spec.parts.headgear === 'crown') drawCrown(g, 11.5, cy - 8);
  if (pose.orb) { ellipse(g, 20, 8, 2, 2, 'G'); plot(g, 20, 8, 'W'); }
  if (pose.flash) flashGrid(g);
  outline(g);
  return g;
}

function drawCrown(g, cx, topY) {
  rect(g, cx - 3, topY + 2, 7, 2, 'C');
  plot(g, cx - 3, topY, 'C'); plot(g, cx, topY - 1, 'C'); plot(g, cx + 3, topY, 'C');
  plot(g, cx, topY + 2, 'G');
}

function flashGrid(g) {
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (g[y][x] !== '.' && g[y][x] !== 'E') g[y][x] = (x + y) % 2 ? 'W' : 'P';
    }
  }
}

function drawCharacter(spec, pose) {
  const p = Object.assign({ bob: 0, legL: 0, legR: 0, armL: 0, armR: 0, weaponStage: 0, lean: 0, squash: 0, flash: false, orb: false, mouth: 'smile' }, pose || {});
  const g = blankGrid();
  if (spec.kind === 'slime') return drawSlime(g, spec, p);
  const bob = p.bob, lean = p.lean;
  const cx = 11.5 + lean;

  if (spec.parts.tail) {
    for (let i = 0; i < 6; i++) plot(g, 16 + i, 19 - Math.round(Math.sin(i / 2) * 2) + bob, 'H');
    for (let i = 0; i < 6; i++) plot(g, 16 + i, 20 - Math.round(Math.sin(i / 2) * 2) + bob, 'S');
    plot(g, 21, 17 + bob, 'W'); plot(g, 22, 18 + bob, 'W');
  }
  if (spec.parts.cape) {
    for (let y = 11; y <= 21; y++) {
      const spread = Math.round((y - 11) / 3);
      rect(g, cx - 6 - spread, y + bob, 3, 1, 'B');
      rect(g, cx + 4 + spread, y + bob, 3, 1, 'B');
    }
  }

  /* legs + boots */
  const legTop = 18 + bob;
  rect(g, cx - 4 + p.legL, legTop, 3, 4, 'D');
  rect(g, cx + 2 + p.legR, legTop, 3, 4, 'D');
  rect(g, cx - 5 + p.legL, 22, 4, 2, 'K');
  rect(g, cx + 2 + p.legR, 22, 4, 2, 'K');

  /* torso */
  for (let y = 12; y <= 18; y++) {
    const w = y < 14 ? 5 : 4;
    rect(g, cx - w, y + bob, w * 2 + 1, 1, y >= 17 ? 'B' : 'A');
  }
  rect(g, cx - 4, 17 + bob, 9, 1, 'D'); // belt
  plot(g, cx, 17 + bob, 'C');
  const emblem = spec.parts.emblem;
  if (emblem === 'diamond') { plot(g, cx, 13 + bob, 'C'); plot(g, cx - 1, 14 + bob, 'C'); plot(g, cx + 1, 14 + bob, 'C'); plot(g, cx, 15 + bob, 'C'); }
  else if (emblem === 'star') { plot(g, cx, 13 + bob, 'C'); rect(g, cx - 1, 14 + bob, 3, 1, 'C'); plot(g, cx, 15 + bob, 'C'); }
  else if (emblem === 'circle') ellipse(g, cx, 14 + bob, 1.4, 1.4, 'C');
  else if (emblem === 'bolt') { plot(g, cx + 1, 13 + bob, 'C'); plot(g, cx, 14 + bob, 'C'); plot(g, cx + 1, 14 + bob, 'C'); plot(g, cx - 1, 15 + bob, 'C'); }

  /* arms */
  const armLY = 13 + bob + p.armL, armRY = 13 + bob + p.armR;
  rect(g, cx - 7, armLY, 3, 5, 'A');
  rect(g, cx + 5, armRY, 3, 5, 'A');
  rect(g, cx - 7, armLY + 5, 3, 2, 'S');
  rect(g, cx + 5, armRY + 5, 3, 2, 'S');
  if (spec.parts.offhand === 'shield') {
    ellipse(g, cx - 8, armLY + 4, 3, 4.4, 'M');
    ellipse(g, cx - 8, armLY + 4, 2, 3.2, 'A');
    plot(g, cx - 8, armLY + 4, 'C');
  } else if (spec.parts.offhand === 'dagger') {
    line(g, cx - 7, armLY + 6, cx - 11, armLY + 9, 'W');
  }

  /* head */
  const headCy = 7 + bob;
  if (spec.kind === 'robot') {
    rect(g, cx - 5, headCy - 5, 11, 10, 'M');
    rect(g, cx - 5, headCy - 5, 11, 2, 'W');
    rect(g, cx - 4, headCy - 1, 3, 2, 'G');
    rect(g, cx + 2, headCy - 1, 3, 2, 'G');
    rect(g, cx - 2, headCy + 3, 5, 1, 'D');
    rect(g, cx - 7, headCy - 2, 2, 4, 'D');
    rect(g, cx + 6, headCy - 2, 2, 4, 'D');
  } else {
    ellipse(g, cx, headCy, 5.4, 5.4, 'S');
    /* ears */
    if (spec.parts.ears === 'cat' || spec.parts.ears === 'fox') {
      const tall = spec.parts.ears === 'fox' ? 5 : 4;
      for (let i = 0; i < tall; i++) {
        rect(g, cx - 5 + Math.floor(i / 2), headCy - 4 - i, 3 - Math.floor(i / 2), 1, 'H');
        rect(g, cx + 3 + Math.floor(i / 2) - (3 - Math.floor(i / 2)) + 1, headCy - 4 - i, 3 - Math.floor(i / 2), 1, 'H');
      }
      plot(g, cx - 4, headCy - 5, 'P'); plot(g, cx + 4, headCy - 5, 'P');
    } else if (spec.parts.ears === 'pointy') {
      line(g, cx - 5, headCy, cx - 8, headCy - 3, 'S');
      line(g, cx + 5, headCy, cx + 8, headCy - 3, 'S');
    }
    /* hair */
    if (!['helmet', 'wizard', 'hood'].includes(spec.parts.headgear)) {
      ellipse(g, cx, headCy - 3.4, 5.4, 2.8, 'H');
      if (spec.parts.hairStyle === 1) { rect(g, cx - 6, headCy - 3, 2, 6, 'H'); rect(g, cx + 5, headCy - 3, 2, 6, 'H'); }
      if (spec.parts.hairStyle === 2) plot(g, cx, headCy - 7, 'H'), plot(g, cx + 1, headCy - 6, 'H');
    }
    /* face */
    const look = p.lean;
    rect(g, cx - 3 + look, headCy, 2, 3, 'E');
    rect(g, cx + 2 + look, headCy, 2, 3, 'E');
    plot(g, cx - 3 + look, headCy, 'W');
    plot(g, cx + 2 + look, headCy, 'W');
    if (spec.kind === 'fox' || spec.kind === 'cat') {
      ellipse(g, cx, headCy + 3.4, 2.6, 1.6, 'W');
      plot(g, cx, headCy + 2.4, 'E');
    }
    if (p.mouth === 'open') rect(g, cx - 1, headCy + 3.6, 3, 2, 'E');
    else { plot(g, cx - 1, headCy + 3.8, 'E'); plot(g, cx, headCy + 4.2, 'E'); plot(g, cx + 1, headCy + 3.8, 'E'); }
    plot(g, cx - 5, headCy + 3, 'P'); plot(g, cx + 5, headCy + 3, 'P');
  }

  /* headgear */
  const hg = spec.parts.headgear;
  if (hg === 'helmet') {
    ellipse(g, cx, headCy - 2.4, 6, 4.4, 'M');
    rect(g, cx - 6, headCy - 1, 13, 1, 'W');
    rect(g, cx - 1, headCy - 8, 3, 3, 'C'); // plume
    plot(g, cx, headCy - 9, 'C');
  } else if (hg === 'wizard') {
    rect(g, cx - 7, headCy - 4, 15, 2, 'B');
    for (let i = 0; i < 7; i++) rect(g, cx - 4 + Math.floor(i / 2), headCy - 5 - i, 9 - i, 1, 'A');
    plot(g, cx + 1, headCy - 12, 'A'); plot(g, cx - 2, headCy - 7, 'C'); plot(g, cx + 2, headCy - 9, 'C');
  } else if (hg === 'hood') {
    ellipse(g, cx, headCy - 1, 6.6, 6.2, 'B');
    ellipse(g, cx, headCy + 0.6, 4.8, 4.8, 'S');
    rect(g, cx - 3 + p.lean, headCy, 2, 3, 'E');
    rect(g, cx + 2 + p.lean, headCy, 2, 3, 'E');
    plot(g, cx - 3 + p.lean, headCy, 'W'); plot(g, cx + 2 + p.lean, headCy, 'W');
    plot(g, cx - 1, headCy + 3.8, 'E'); plot(g, cx + 1, headCy + 3.8, 'E');
    plot(g, cx, headCy - 7, 'B');
  } else if (hg === 'cap') {
    ellipse(g, cx, headCy - 3.6, 5.6, 2.6, 'A');
    rect(g, cx + 3, headCy - 3, 5, 1, 'B');
    plot(g, cx, headCy - 6, 'C');
  } else if (hg === 'crown') {
    drawCrown(g, cx, headCy - 8);
  } else if (hg === 'antenna') {
    line(g, cx, headCy - 5, cx, headCy - 9, 'M');
    ellipse(g, cx, headCy - 10, 1.5, 1.5, p.orb ? 'G' : 'C');
  }

  /* weapon in the right hand, drawn last so it reads on top */
  drawWeapon(g, spec.parts.weapon, cx + 7, armRY + 6, p.weaponStage, spec);
  if (p.orb && spec.parts.weapon !== 'staff' && spec.parts.weapon !== 'wand') {
    ellipse(g, cx + 9, armRY - 2, 2, 2, 'G');
    plot(g, cx + 9, armRY - 2, 'W');
  }
  if (p.flash) flashGrid(g);
  outline(g);
  return g;
}

function gridToStrings(g) { return g.map((row) => row.join('')); }

/* ---------- animations ---------- */

const ANIMATIONS = {
  idle:   { fps: 6,  poses: [{ bob: 0 }, { bob: 0 }, { bob: 1 }, { bob: 0 }] },
  walk:   { fps: 10, poses: [
    { legL: -2, legR: 2, armL: 1, armR: -1, bob: 0 },
    { legL: -1, legR: 1, armL: 0, armR: 0, bob: -1 },
    { legL: 0, legR: 0, armL: 0, armR: 0, bob: 0 },
    { legL: 2, legR: -2, armL: -1, armR: 1, bob: 0 },
    { legL: 1, legR: -1, armL: 0, armR: 0, bob: -1 },
    { legL: 0, legR: 0, armL: 0, armR: 0, bob: 0 },
  ] },
  attack: { fps: 12, poses: [
    { weaponStage: 0, lean: 0 },
    { weaponStage: 1, lean: -1, armR: -3, mouth: 'open' },
    { weaponStage: 2, lean: 1, armR: -1, mouth: 'open' },
    { weaponStage: 3, lean: 1, armR: 1 },
    { weaponStage: 0, lean: 0 },
  ] },
  jump:   { fps: 10, poses: [
    { bob: 1, squash: 1, legL: -1, legR: 1 },
    { bob: -4, legL: -2, legR: 2, armL: -2, armR: -2 },
    { bob: -6, legL: -1, legR: 1, armL: -3, armR: -3, mouth: 'open' },
    { bob: -2, legL: 0, legR: 0, armL: -1, armR: -1 },
  ] },
  hurt:   { fps: 10, poses: [
    { lean: -2, flash: true, mouth: 'open' },
    { lean: -1, mouth: 'open' },
    { lean: 0 },
  ] },
  cast:   { fps: 9, poses: [
    { weaponStage: 0 },
    { weaponStage: 1, armR: -3, orb: true },
    { weaponStage: 2, armR: -3, orb: true, mouth: 'open' },
    { weaponStage: 2, armR: -2, orb: true },
    { weaponStage: 0 },
  ] },
};

function animationFrames(spec, name) {
  const anim = ANIMATIONS[name];
  if (!anim) throw new Error('unknown animation: ' + name + ' (have: ' + Object.keys(ANIMATIONS).join(', ') + ')');
  return anim.poses.map((pose) => gridToStrings(drawCharacter(spec, pose)));
}

function allAnimations(spec) {
  const out = {};
  for (const name of Object.keys(ANIMATIONS)) {
    out[name] = { fps: ANIMATIONS[name].fps, frames: animationFrames(spec, name) };
  }
  return out;
}

/* ---------- exports: sheet, atlas, svg, ppm ---------- */

function sheetLayout(spec) {
  const rows = Object.keys(ANIMATIONS).map((name) => ({
    name, fps: ANIMATIONS[name].fps, frames: animationFrames(spec, name),
  }));
  const cols = Math.max(...rows.map((r) => r.frames.length));
  return { rows, cols, width: cols * SIZE, height: rows.length * SIZE };
}

function atlas(spec) {
  const layout = sheetLayout(spec);
  const frames = {};
  layout.rows.forEach((row, r) => {
    row.frames.forEach((_, c) => {
      frames[row.name + '_' + c] = {
        x: c * SIZE, y: r * SIZE, w: SIZE, h: SIZE,
        durationMs: Math.round(1000 / row.fps),
        anchor: Object.assign({}, ANCHOR),
      };
    });
  });
  return {
    name: spec.name, kind: spec.kind, seed: spec.seed,
    image: 'sheet.svg', width: layout.width, height: layout.height,
    frameSize: SIZE, frames,
    animations: Object.fromEntries(layout.rows.map((r) => [r.name, { fps: r.fps, frames: r.frames.length }])),
  };
}

function frameRects(frame, colors, ox, oy, scale) {
  const rects = [];
  frame.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === '.' || !colors[ch]) { x++; continue; }
      let end = x;
      while (end + 1 < row.length && row[end + 1] === ch) end++;
      rects.push('<rect x="' + (ox + x * scale) + '" y="' + (oy + y * scale) +
        '" width="' + (end - x + 1) * scale + '" height="' + scale + '" fill="' + colors[ch] + '"/>');
      x = end + 1;
    }
  });
  return rects;
}

function sheetSvg(spec, scale) {
  const s = scale || 4;
  const layout = sheetLayout(spec);
  const parts = ['<svg xmlns="http://www.w3.org/2000/svg" width="' + layout.width * s +
    '" height="' + layout.height * s + '" viewBox="0 0 ' + layout.width * s + ' ' + layout.height * s +
    '" shape-rendering="crispEdges">'];
  layout.rows.forEach((row, r) => {
    row.frames.forEach((frame, c) => {
      parts.push(...frameRects(frame, spec.colors, c * SIZE * s, r * SIZE * s, s));
    });
  });
  parts.push('</svg>');
  return parts.join('\n');
}

function frameSvg(spec, animation, index, scale) {
  const frames = animationFrames(spec, animation || 'idle');
  const frame = frames[Math.min(index || 0, frames.length - 1)];
  const s = scale || 12;
  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + SIZE * s + '" height="' + SIZE * s +
    '" viewBox="0 0 ' + SIZE * s + ' ' + SIZE * s + '" shape-rendering="crispEdges">\n' +
    frameRects(frame, spec.colors, 0, 0, s).join('\n') + '\n</svg>';
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** ASCII PPM (P3) of the whole sheet; transparency becomes magenta so
 *  engines that key on a colour can strip it. */
function sheetPpm(spec) {
  const layout = sheetLayout(spec);
  const pixels = [];
  layout.rows.forEach((row) => {
    for (let y = 0; y < SIZE; y++) {
      const line = [];
      for (let c = 0; c < layout.cols; c++) {
        const frame = row.frames[c];
        for (let x = 0; x < SIZE; x++) {
          const ch = frame ? frame[y][x] : '.';
          const rgb = ch !== '.' && spec.colors[ch] ? hexToRgb(spec.colors[ch]) : [255, 0, 255];
          line.push(rgb.join(' '));
        }
      }
      pixels.push(line.join(' '));
    }
  });
  return 'P3\n' + layout.width + ' ' + layout.height + '\n255\n' + pixels.join('\n') + '\n';
}

/* ---------- tile maps ---------- */

const TILES = {
  '.': { name: 'grass', color: '#5da85c', solid: false },
  ',': { name: 'meadow', color: '#74bd6a', solid: false },
  '*': { name: 'flowers', color: '#86c96f', solid: false },
  '=': { name: 'path', color: '#d9bd8a', solid: false },
  '~': { name: 'water', color: '#3f8fc2', solid: true },
  'T': { name: 'tree', color: '#2e6b34', solid: true },
  'R': { name: 'rock', color: '#8b8f94', solid: true },
  'H': { name: 'house', color: '#b56a45', solid: true },
  'F': { name: 'fence', color: '#a97c50', solid: true },
};

function generateMap(options) {
  const opts = options || {};
  const width = Math.min(64, Math.max(10, opts.width || 24));
  const height = Math.min(64, Math.max(10, opts.height || 16));
  const seed = opts.seed != null ? String(opts.seed) : 'sp-9-map';
  const rand = rng('map:' + seed);
  const grid = Array.from({ length: height }, () => new Array(width).fill('.'));

  /* value-noise meadow + flower patches */
  const blobs = int(rand, 5, 9);
  for (let b = 0; b < blobs; b++) {
    const bx = int(rand, 1, width - 2), by = int(rand, 1, height - 2);
    const ch = rand() < 0.35 ? '*' : ',';
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const d = Math.hypot(x - bx, y - by);
      if (d < 2.6 && rand() < 0.8) grid[y][x] = ch;
    }
  }
  /* a pond */
  const px = int(rand, 3, width - 4), py = int(rand, 3, height - 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (Math.hypot((x - px) / 1.5, y - py) < 2.4) grid[y][x] = '~';
  }
  /* trees and rocks, kept off the border ring */
  for (let i = 0; i < width * height * 0.09; i++) {
    const x = int(rand, 1, width - 2), y = int(rand, 1, height - 2);
    if (grid[y][x] === '.' || grid[y][x] === ',') grid[y][x] = rand() < 0.75 ? 'T' : 'R';
  }
  /* one house with a fence stub */
  const hx = int(rand, 2, width - 5), hy = int(rand, 1, Math.max(2, height - 6));
  for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) grid[hy + y][hx + x] = 'H';
  grid[hy + 3][hx - 1] = 'F'; grid[hy + 3][hx + 3] = 'F';

  /* spawn bottom-left, goal top-right; carve an L path so a route always
   * exists no matter what the scatter did. */
  const spawn = { x: 1, y: height - 2 };
  const goal = { x: width - 2, y: 1 };
  let x = spawn.x, y = spawn.y;
  while (x !== goal.x) { grid[y][x] = '='; x += Math.sign(goal.x - x); }
  while (y !== goal.y) { grid[y][x] = '='; y += Math.sign(goal.y - y); }
  grid[goal.y][goal.x] = '=';
  grid[spawn.y][spawn.x] = '=';

  const rows = grid.map((r) => r.join(''));
  const counts = {};
  for (const row of rows) for (const ch of row) counts[ch] = (counts[ch] || 0) + 1;
  return { seed, width, height, rows, spawn, goal, counts, reachable: isReachable(rows, spawn, goal) };
}

function isReachable(rows, from, to) {
  const seen = new Set([from.x + ',' + from.y]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.x === to.x && cur.y === to.y) return true;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      const key = nx + ',' + ny;
      if (ny < 0 || ny >= rows.length || nx < 0 || nx >= rows[0].length || seen.has(key)) continue;
      if (TILES[rows[ny][nx]] && TILES[rows[ny][nx]].solid) continue;
      seen.add(key);
      queue.push({ x: nx, y: ny });
    }
  }
  return false;
}

function mapSvg(map, tile) {
  const t = tile || 24;
  const parts = ['<svg xmlns="http://www.w3.org/2000/svg" width="' + map.width * t + '" height="' +
    map.height * t + '" viewBox="0 0 ' + map.width * t + ' ' + map.height * t + '">'];
  map.rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      const info = TILES[ch] || TILES['.'];
      parts.push('<rect x="' + x * t + '" y="' + y * t + '" width="' + t + '" height="' + t + '" fill="' + info.color + '"/>');
      if (ch === 'T') parts.push('<circle cx="' + (x * t + t / 2) + '" cy="' + (y * t + t / 2) + '" r="' + t * 0.36 + '" fill="#1f4d26"/>');
      if (ch === 'H') parts.push('<polygon points="' + x * t + ',' + (y * t + t * 0.45) + ' ' + (x * t + t / 2) + ',' + y * t + ' ' + (x * t + t) + ',' + (y * t + t * 0.45) + '" fill="#7a3b2a"/>');
      if (ch === '*') parts.push('<circle cx="' + (x * t + t / 2) + '" cy="' + (y * t + t / 2) + '" r="' + t * 0.12 + '" fill="#f7d154"/>');
    });
  });
  parts.push('<circle cx="' + (map.spawn.x * t + t / 2) + '" cy="' + (map.spawn.y * t + t / 2) + '" r="' + t * 0.22 + '" fill="#ffffff"/>');
  parts.push('<polygon points="' + (map.goal.x * t + t / 2) + ',' + (map.goal.y * t + 3) + ' ' + (map.goal.x * t + t - 4) + ',' + (map.goal.y * t + t / 2) + ' ' + (map.goal.x * t + t / 2) + ',' + (map.goal.y * t + t - 3) + ' ' + (map.goal.x * t + 4) + ',' + (map.goal.y * t + t / 2) + '" fill="#f4b942"/>');
  parts.push('</svg>');
  return parts.join('\n');
}

/** Tiled-compatible JSON (orthogonal). GIDs follow the order tiles first
 *  appear in TILES; point Tiled at any tileset image with that many tiles. */
function mapTiled(map, tile) {
  const order = Object.keys(TILES);
  const data = [];
  for (const row of map.rows) for (const ch of row) data.push(order.indexOf(ch) + 1);
  return {
    type: 'map', orientation: 'orthogonal', renderorder: 'right-down',
    width: map.width, height: map.height, tilewidth: tile || 32, tileheight: tile || 32,
    infinite: false, version: '1.10', tiledversion: '1.10.2',
    layers: [{ id: 1, name: 'ground', type: 'tilelayer', width: map.width, height: map.height, opacity: 1, visible: true, x: 0, y: 0, data }],
    tilesets: [{ firstgid: 1, name: 'sp9-tiles', tilewidth: tile || 32, tileheight: tile || 32, tilecount: order.length, columns: order.length,
      tiles: order.map((ch, i) => ({ id: i, type: TILES[ch].name, properties: [{ name: 'solid', type: 'bool', value: TILES[ch].solid }] })) }],
  };
}

/* ---------- validation / QA ---------- */

function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function validate(spec) {
  const problems = [];
  const warnings = [];
  if (!spec || typeof spec !== 'object') return { ok: false, score: 0, problems: ['spec is not an object'], warnings };
  if (!KINDS[spec.kind]) problems.push('unknown kind: ' + spec.kind);
  if (!PALETTES[spec.palette]) warnings.push('custom palette: ' + spec.palette);
  for (const [role, hex] of Object.entries(spec.colors || {})) {
    if (!/^#[0-9a-f]{6}$/i.test(hex)) problems.push('colour ' + role + ' is not #rrggbb: ' + hex);
  }
  if (spec.colors && contrast(spec.colors.K, spec.colors.A) < 2) {
    warnings.push('outline vs outfit contrast is low (' + contrast(spec.colors.K, spec.colors.A).toFixed(2) + ':1)');
  }
  let framesChecked = 0, minPixels = Infinity, maxPixels = 0;
  const anims = allAnimations(spec);
  for (const [name, anim] of Object.entries(anims)) {
    const seen = new Set();
    anim.frames.forEach((frame, i) => {
      framesChecked++;
      if (frame.length !== SIZE || frame.some((r) => r.length !== SIZE)) {
        problems.push(name + ' frame ' + i + ' is not ' + SIZE + 'x' + SIZE);
      }
      const filled = frame.join('').replace(/\./g, '').length;
      minPixels = Math.min(minPixels, filled);
      maxPixels = Math.max(maxPixels, filled);
      if (filled < 60) problems.push(name + ' frame ' + i + ' is nearly empty (' + filled + ' px)');
      seen.add(frame.join('\n'));
    });
    if (anim.frames.length > 1 && seen.size === 1) warnings.push(name + ' animation never changes');
  }
  const idle = anims.idle.frames[0];
  const feetRow = idle.slice(SIZE - 3).join('');
  if (!/[^.]/.test(feetRow)) warnings.push('nothing drawn near the feet anchor row');
  const score = Math.max(0, 100 - problems.length * 25 - warnings.length * 5);
  return { ok: problems.length === 0, score, problems, warnings, framesChecked, minPixels, maxPixels };
}

/* ---------- playable one-file game ---------- */

function gameHtml(spec, map) {
  const hero = allAnimations(spec);
  const slime = forge({ seed: spec.seed + '-slime', kind: 'slime', palette: spec.palette });
  const enemy = allAnimations(slime);
  const data = {
    name: spec.name, kindLabel: spec.kindLabel, colors: spec.colors,
    enemyColors: slime.colors,
    hero: { idle: hero.idle.frames, walk: hero.walk.frames, attack: hero.attack.frames },
    enemy: { idle: enemy.idle.frames, walk: enemy.walk.frames },
    map: { rows: map.rows, spawn: map.spawn, goal: map.goal },
    tiles: Object.fromEntries(Object.entries(TILES).map(([ch, t]) => [ch, { color: t.color, solid: t.solid }])),
  };
  return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>' + escapeHtml(spec.name) + ' — an SP-9 game</title>' +
    '<style>body{margin:0;background:#101820;color:#e8eef2;font-family:system-ui,sans-serif;text-align:center}' +
    'canvas{image-rendering:pixelated;background:#5da85c;max-width:96vw;height:auto;border:3px solid #26313b;border-radius:8px}' +
    'button{font-size:20px;padding:10px 18px;margin:4px;border-radius:8px;border:0;background:#26313b;color:#fff}</style></head><body>' +
    '<h1>' + escapeHtml(spec.name) + ' the ' + escapeHtml(spec.kindLabel) + '</h1>' +
    '<p>Move with WASD or arrow keys. Attack with Space. Collect every coin, then reach the golden marker. R restarts.</p>' +
    '<canvas id="game" width="' + map.width * 32 + '" height="' + map.height * 32 + '"></canvas>' +
    '<p id="hud"></p><div><button data-k="up">↑</button></div>' +
    '<div><button data-k="left">←</button><button data-k="attack">⚔</button><button data-k="right">→</button></div>' +
    '<div><button data-k="down">↓</button></div>' +
    '<script>const DATA=' + JSON.stringify(data).replace(/</g, '\\u003c') + ';\n' + GAME_JS + '<\/script></body></html>\n';
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const GAME_JS = `
const T=32, rows=DATA.map.rows, H=rows.length, W=rows[0].length;
const ctx=document.getElementById('game').getContext('2d');
const hud=document.getElementById('hud');
let hero, coins, slimes, keys={}, tick=0, message='';
function solid(x,y){ if(x<0||y<0||x>=W||y>=H) return true; const t=DATA.tiles[rows[y][x]]; return !!(t&&t.solid); }
function freeTiles(){ const out=[]; for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++) if(!solid(x,y)) out.push({x,y}); return out; }
function reset(){
  hero={x:DATA.map.spawn.x,y:DATA.map.spawn.y,hp:5,dir:1,attack:0,cool:0,hurt:0};
  const free=freeTiles().filter(p=>Math.abs(p.x-hero.x)+Math.abs(p.y-hero.y)>4);
  coins=[]; for(let i=0;i<8&&free.length;i++) coins.push(free.splice((i*37+11)%free.length,1)[0]);
  slimes=[]; for(let i=0;i<4&&free.length;i++){ const p=free.splice((i*53+7)%free.length,1)[0]; slimes.push({x:p.x,y:p.y,hp:2,cool:0}); }
  message='';
}
function drawSprite(frames,colors,px,py,flip){
  const frame=frames[Math.floor(tick/8)%frames.length];
  for(let y=0;y<24;y++)for(let x=0;x<24;x++){
    const ch=frame[y][flip?23-x:x];
    if(ch==='.'||!colors[ch]) continue;
    ctx.fillStyle=colors[ch];
    ctx.fillRect(px+x*(T/24),py+y*(T/24),Math.ceil(T/24),Math.ceil(T/24));
  }
}
function step(){
  tick++;
  if(hero.hp<=0||message) return;
  let dx=0,dy=0;
  if(keys.left)dx=-1; if(keys.right)dx=1; if(keys.up)dy=-1; if(keys.down)dy=1;
  if(tick%6===0&&(dx||dy)){
    if(dx)hero.dir=dx;
    if(!solid(hero.x+dx,hero.y))hero.x+=dx;
    else if(!solid(hero.x,hero.y+dy))hero.y+=dy;
    coins=coins.filter(c=>!(c.x===hero.x&&c.y===hero.y));
    if(!coins.length&&hero.x===DATA.map.goal.x&&hero.y===DATA.map.goal.y) message='You win! Press R to play again.';
  }
  if(hero.attack>0)hero.attack--;
  if(hero.cool>0)hero.cool--;
  if(hero.hurt>0)hero.hurt--;
  if(keys.attack&&hero.cool===0){
    hero.attack=10; hero.cool=18;
    slimes.forEach(s=>{ if(Math.abs(s.x-hero.x)+Math.abs(s.y-hero.y)<=1) s.hp--; });
    slimes=slimes.filter(s=>s.hp>0);
  }
  if(tick%24===0) slimes.forEach(s=>{
    const mx=Math.sign(hero.x-s.x), my=Math.sign(hero.y-s.y);
    if(Math.abs(hero.x-s.x)>Math.abs(hero.y-s.y)){ if(!solid(s.x+mx,s.y))s.x+=mx; }
    else if(my&&!solid(s.x,s.y+my))s.y+=my;
    if(s.x===hero.x&&s.y===hero.y&&hero.hurt===0){ hero.hp--; hero.hurt=40; if(hero.hp<=0)message='Defeated. Press R to try again.'; }
  });
}
function draw(){
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const t=DATA.tiles[rows[y][x]]||{color:'#5da85c'};
    ctx.fillStyle=t.color; ctx.fillRect(x*T,y*T,T,T);
    if(rows[y][x]==='T'){ctx.fillStyle='#1f4d26';ctx.beginPath();ctx.arc(x*T+16,y*T+16,11,0,7);ctx.fill();}
    if(rows[y][x]==='H'){ctx.fillStyle='#7a3b2a';ctx.beginPath();ctx.moveTo(x*T,y*T+14);ctx.lineTo(x*T+16,y*T);ctx.lineTo(x*T+T,y*T+14);ctx.fill();}
  }
  ctx.fillStyle='#f4b942';
  ctx.beginPath();ctx.arc(DATA.map.goal.x*T+16,DATA.map.goal.y*T+16,9,0,7);ctx.fill();
  coins.forEach(c=>{ctx.fillStyle='#ffd166';ctx.beginPath();ctx.arc(c.x*T+16,c.y*T+16,6,0,7);ctx.fill();
    ctx.fillStyle='#b8860b';ctx.beginPath();ctx.arc(c.x*T+16,c.y*T+16,3,0,7);ctx.fill();});
  slimes.forEach(s=>drawSprite(DATA.enemy.walk,DATA.enemyColors,s.x*T,s.y*T-4,false));
  const frames=hero.attack>0?DATA.hero.attack:((keys.left||keys.right||keys.up||keys.down)?DATA.hero.walk:DATA.hero.idle);
  if(!(hero.hurt>0&&tick%6<3)) drawSprite(frames,DATA.colors,hero.x*T,hero.y*T-4,hero.dir<0);
  hud.textContent='HP '+'♥'.repeat(Math.max(0,hero.hp))+'  Coins left: '+coins.length+'  Slimes: '+slimes.length+(message?'  —  '+message:'');
}
const KEYMAP={ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',ArrowUp:'up',w:'up',ArrowDown:'down',s:'down',' ':'attack'};
addEventListener('keydown',e=>{ const k=KEYMAP[e.key]; if(k){keys[k]=true;e.preventDefault();} if(e.key==='r'||e.key==='R')reset(); });
addEventListener('keyup',e=>{ const k=KEYMAP[e.key]; if(k)keys[k]=false; });
document.querySelectorAll('button').forEach(b=>{
  const k=b.dataset.k;
  b.addEventListener('pointerdown',()=>keys[k]=true);
  b.addEventListener('pointerup',()=>keys[k]=false);
  b.addEventListener('pointerleave',()=>keys[k]=false);
});
reset();
setInterval(()=>{step();draw();},1000/30);
`;

const api = {
  SIZE, ANCHOR, KINDS, PALETTES, WEAPONS, HEADGEAR, ANIMATIONS, TILES,
  hashSeed, rng, parseRequest, forge, drawCharacter, animationFrames,
  allAnimations, sheetLayout, atlas, sheetSvg, frameSvg, sheetPpm,
  generateMap, isReachable, mapSvg, mapTiled, validate, contrast, gameHtml,
};

if (typeof module !== 'undefined' && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.SP9 = api;
