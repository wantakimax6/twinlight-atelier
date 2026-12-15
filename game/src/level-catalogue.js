// Level catalogue and scene composition for TWINLIGHT ATELIER.
//
// Five scene families — amber atelier, teal harbor, crimson theatre,
// emerald greenhouse, violet observatory — each composed procedurally
// from 70+ placed elements (architecture, props, characters, signs, sky
// objects) driven by a seeded random stream. A level is a family plus a
// seed plus a difference count; the forger's copy is the same element
// list with 5–9 real, fair mutations applied as data: a prop vanishes, a
// colour swaps, an object moves, a sign's text changes, a guest appears,
// a pattern flips, a window light toggles. Because both panels render
// from data through the same painters, every declared difference is
// guaranteed to be a real visual difference — and the self-test proves it.

import { SeededRandom, clamp } from './seeded-random.js';
import { SCENE_W, SCENE_H, shade, FLIPPABLE, LIGHTABLE, TEXTUAL } from './scene-painters.js';

/* ------------------------------------------------------------------ */
/* Element factory                                                     */
/* ------------------------------------------------------------------ */

let elementSerial = 0;
function el(kind, x, y, w, h, c, c2, opts = {}) {
  return {
    id: elementSerial++,
    kind, x, y, w, h, c, c2: c2 || c,
    text: opts.text || '',
    flip: Boolean(opts.flip),
    lit: opts.lit !== false,
    seed: opts.seed ?? Math.floor(x * 7 + y * 13 + w),
    label: opts.label || kind,
    mutable: opts.mutable !== false,
  };
}

/* ------------------------------------------------------------------ */
/* Families                                                            */
/* ------------------------------------------------------------------ */

export const FAMILIES = {
  atelier: {
    name: 'Amber Atelier',
    colour: '#e8b34b',
    captions: ['The master\'s own hand', 'Painted overnight, almost perfect'],
  },
  harbor: {
    name: 'Teal Harbor',
    colour: '#2fd4c4',
    captions: ['Dawn over the working pier', 'The forger sailed at midnight'],
  },
  theatre: {
    name: 'Crimson Theatre',
    colour: '#ff5a6e',
    captions: ['Opening night, first act', 'An understudy repainted the set'],
  },
  greenhouse: {
    name: 'Emerald Greenhouse',
    colour: '#7ee08a',
    captions: ['The fernery at first light', 'Someone pruned the painting'],
  },
  observatory: {
    name: 'Violet Observatory',
    colour: '#b79cff',
    captions: ['Charts of a clear night', 'The stars were rearranged'],
  },
};

const COAT_COLOURS = ['#c94f4f', '#2f7f8f', '#e8b34b', '#5a4f9e', '#3f7a4a', '#d97b3f', '#b84a7a', '#3a5a8c'];
const ACCENT_COLOURS = ['#ffd166', '#2fd4c4', '#ff7d9c', '#c9a8ff', '#7ee08a', '#ffb34b', '#6fc3ff', '#f4ecd9'];

function scatterSparkles(list, rng, count, colour, yMax = 300) {
  for (let i = 0; i < count; i++) {
    list.push(el('sparkle', rng.range(24, SCENE_W - 24), rng.range(20, yMax),
      rng.range(13, 26), rng.range(13, 26), colour, colour,
      { mutable: false, seed: rng.int(1, 9999), label: 'sparkle' }));
  }
}

function scatterStars(list, rng, count) {
  for (let i = 0; i < count; i++) {
    const s = rng.range(11, 24);
    list.push(el(rng.chance(0.4) ? 'star' : 'sparkle',
      rng.range(20, SCENE_W - 20), rng.range(16, 330), s, s,
      rng.pick(['#ffd166', '#fff3cf', '#c9d8ff']), '#ffd166',
      { mutable: false, seed: rng.int(1, 9999), label: 'star' }));
  }
}

function addCharacter(list, rng, x, y, scale = 1, label = 'guest') {
  list.push(el('character', x, y, 62 * scale, 128 * scale,
    rng.pick(COAT_COLOURS), rng.pick(ACCENT_COLOURS),
    { flip: rng.chance(0.5), seed: rng.int(1, 99999), label }));
}

/* ------------------------------------------------------------------ */
/* Scene builders — each returns 70+ elements, back to front           */
/* ------------------------------------------------------------------ */

function buildAtelier(rng) {
  const L = [];
  // tall arched windows on the back wall
  L.push(el('window', 128, 168, 104, 196, '#8a5a30', '#7a2e3e', { lit: true, label: 'atelier window' }));
  L.push(el('window', 672, 168, 104, 196, '#8a5a30', '#2e5a6e', { lit: rng.chance(0.7), label: 'atelier window' }));
  // framed paintings between and above
  const paintingSpots = [[292, 128, 118, 92], [508, 128, 118, 92], [400, 238, 132, 96], [292, 268, 92, 76], [508, 268, 92, 76]];
  for (const [x, y, w, h] of paintingSpots) {
    L.push(el('painting', x + rng.range(-6, 6), y + rng.range(-5, 5), w, h,
      rng.pick(['#3a5a8c', '#7a4a8c', '#2e6b5e', '#a85a2e']), rng.pick(ACCENT_COLOURS),
      { seed: rng.int(1, 99999), label: 'framed painting' }));
  }
  // clock + sign high on the wall
  L.push(el('clock', 400, 96, 84, 84, '#8a5a30', '#c94f4f',
    { text: rng.pick(['7:05', '8:20', '6:45', '9:10']), label: 'wall clock' }));
  L.push(el('sign', 400, 356, 196, 62, '#5a3d24', '#f6d488',
    { text: rng.pick(['ATELIER', 'GALLERY 7', 'STUDIO', 'EXHIBIT 3']), label: 'atelier sign' }));
  // hanging lanterns + bunting
  for (const x of [196, 400, 604]) {
    L.push(el('lantern', x + rng.range(-14, 14), 84, 46, 58,
      rng.pick(['#e8873a', '#c94f4f', '#2f8f7f']), '#f6d488',
      { lit: rng.chance(0.85), label: 'paper lantern' }));
  }
  L.push(el('bunting', 400, 40, 560, 52, '#c94f4f', '#2fd4c4', { label: 'bunting string' }));
  // bookshelves with books and bottles, both sides
  for (const sx of [104, 696]) {
    L.push(el('shelf', sx, 392, 148, 196, '#7a5230', '#5a3d24', { mutable: false, label: 'bookshelf' }));
    L.push(el('books', sx, 330, 128, 52, '#c94f4f', '#2f7f8f', { seed: rng.int(1, 9999), label: 'row of books' }));
    L.push(el('bottles', sx, 396, 128, 54, '#2f8f7f', '#e8b34b', { seed: rng.int(1, 9999), label: 'pigment bottles' }));
    L.push(el('books', sx, 462, 128, 52, '#5a4f9e', '#d97b3f', { seed: rng.int(1, 9999), label: 'row of books' }));
  }
  // easels with works in progress
  L.push(el('easel', 258, 440, 128, 196, '#3a5a8c', '#7ee08a', { seed: rng.int(1, 99999), label: 'easel painting' }));
  L.push(el('easel', 548, 440, 128, 196, '#a83a5e', '#ffd166', { seed: rng.int(1, 99999), label: 'easel painting' }));
  // central table with teapot, candles, globe
  L.push(el('table', 400, 486, 252, 104, '#7a5230', '#a83a4e', { label: 'work table' }));
  L.push(el('teapot', 348, 424, 74, 62, '#2f7f8f', '#ffd166', { flip: rng.chance(0.5), label: 'teapot' }));
  L.push(el('candle', 452, 420, 44, 84, '#f4ecd9', '#e8b34b', { lit: true, label: 'candle' }));
  L.push(el('globe', 400, 408, 76, 104, '#2f6b8f', '#3f9e5a', { seed: rng.int(1, 9999), label: 'globe' }));
  L.push(el('books', 296, 446, 92, 40, '#3f7a4a', '#c94f4f', { seed: rng.int(1, 9999), label: 'sketchbooks' }));
  L.push(el('bottles', 506, 444, 96, 46, '#b84a7a', '#6fc3ff', { seed: rng.int(1, 9999), label: 'paint jars' }));
  // rug, chairs, plant, statue, cat, people
  L.push(el('rug', 400, 556, 430, 62, '#7a2e3e', '#2f7f8f', { label: 'patterned rug' }));
  L.push(el('chair', 196, 512, 72, 104, '#5a3d24', '#a83a4e', { label: 'studio chair' }));
  L.push(el('chair', 612, 512, 72, 104, '#5a3d24', '#2e6b5e', { label: 'studio chair' }));
  L.push(el('plant', 648, 452, 84, 124, '#3f9e5a', '#c96a3a', { seed: rng.int(1, 9999), label: 'potted plant' }));
  L.push(el('statue', 158, 452, 76, 132, '#cfc8b8', '#3f9e5a', { label: 'marble bust' }));
  addCharacter(L, rng, 318, 472, 0.96, 'the painter');
  addCharacter(L, rng, 486, 476, 0.92, 'the patron');
  L.push(el('cat', 428, 548, 62, 74, '#e8873a', '#c94f4f', { flip: rng.chance(0.5), label: 'atelier cat' }));
  L.push(el('bird', 128, 96, 56, 48, '#2fb3c4', '#ffd166', { flip: rng.chance(0.5), label: 'window bird' }));
  L.push(el('butterfly', 664, 300, 48, 42, '#b84a7a', '#ffd166', { label: 'butterfly' }));
  L.push(el('flowers', 238, 548, 120, 62, '#3f9e5a', '#ff7d9c', { seed: rng.int(1, 9999), label: 'flower row' }));
  L.push(el('flowers', 566, 548, 120, 62, '#3f9e5a', '#ffd166', { seed: rng.int(1, 9999), label: 'flower row' }));
  L.push(el('umbrella', 96, 512, 76, 110, '#c94f4f', '#f4ecd9', { flip: rng.chance(0.5), label: 'studio umbrella' }));
  L.push(el('crate', 700, 528, 56, 56, '#a87a48', '#2f7f8f', { label: 'canvas crate' }));
  L.push(el('barrel', 640, 536, 44, 58, '#8a5a30', '#3a4266', { label: 'brush barrel' }));
  scatterSparkles(L, rng, 26, '#ffd98a', 420);
  return L;
}

function buildHarbor(rng) {
  const L = [];
  L.push(el('sun', 656, 104, 104, 104, '#ffb34b', '#ff8a5c', { label: 'dawn sun' }));
  for (const [x, y, w] of [[150, 84, 170], [380, 62, 140], [560, 150, 120], [96, 168, 110]]) {
    L.push(el('cloud', x + rng.range(-16, 16), y, w, w * 0.36, '#d9f2f0', '#ffffff',
      { mutable: false, seed: rng.int(1, 9999), label: 'cloud' }));
  }
  L.push(el('balloon', 238, 128, 76, 104, '#c94f4f', '#ffd166', { label: 'hot-air balloon' }));
  L.push(el('kite', 486, 116, 72, 96, '#2fd4c4', '#ff7d9c', { flip: rng.chance(0.5), label: 'kite' }));
  for (let i = 0; i < 5; i++) {
    L.push(el('bird', 90 + i * 62 + rng.range(-12, 12), 196 + rng.range(-22, 22), 52, 44,
      rng.pick(['#e8f4f8', '#2fb3c4', '#ffb34b']), '#ff8a5c',
      { flip: rng.chance(0.6), label: 'gull' }));
  }
  // waterfront buildings with lit windows
  const buildingSpecs = [
    [92, 330, 128, 216, '#2e6b7a'], [222, 348, 116, 180, '#c96a4a'],
    [336, 330, 124, 216, '#3a7a6e'], [560, 344, 118, 188, '#8c5a7a'],
  ];
  for (const [x, y, w, h, c] of buildingSpecs) {
    L.push(el('building', x, y, w, h, c, rng.pick(ACCENT_COLOURS), { mutable: false, seed: rng.int(1, 9999), label: 'harbor building' }));
    for (let wy = 0; wy < 3; wy++) {
      for (let wx = 0; wx < 2; wx++) {
        L.push(el('window', x - w * 0.24 + wx * w * 0.48, y - h * 0.3 + wy * h * 0.26, 34, 46,
          '#5a4632', rng.pick(['#7a2e3e', '#2e5a6e', '#3f7a4a']),
          { lit: rng.chance(0.62), seed: rng.int(1, 9999), label: 'harbor window' }));
      }
    }
  }
  L.push(el('house', 452, 368, 112, 140, '#e8dcc0', '#c94f4f', { seed: rng.int(1, 9999), label: 'harbor cottage' }));
  L.push(el('lighthouse', 716, 322, 96, 268, '#d92f4c', '#2b2340',
    { lit: true, flip: rng.chance(0.5), label: 'lighthouse' }));
  L.push(el('sign', 222, 252, 168, 58, '#14424a', '#ffd166',
    { text: rng.pick(['PIER 9', 'HARBOR', 'FERRY 4', 'DOCK 12']), label: 'pier sign' }));
  L.push(el('clock', 560, 238, 76, 76, '#14424a', '#ff8a5c',
    { text: rng.pick(['6:15', '7:40', '5:55', '8:05']), label: 'dock clock' }));
  L.push(el('crane', 640, 392, 190, 208, '#d97b3f', '#2e6b7a', { flip: rng.chance(0.5), label: 'dock crane' }));
  // boats on the water
  L.push(el('boat', 168, 500, 196, 168, '#c94f4f', '#2fd4c4', { flip: rng.chance(0.5), label: 'sailing boat' }));
  L.push(el('boat', 428, 516, 168, 146, '#2f7f8f', '#ffd166', { flip: rng.chance(0.5), label: 'sailing boat' }));
  L.push(el('boat', 648, 528, 128, 112, '#5a4f9e', '#ff7d9c', { flip: rng.chance(0.5), label: 'little boat' }));
  // pier props and people
  for (const [x, y] of [[84, 486], [128, 492], [312, 496], [548, 492]]) {
    L.push(el('barrel', x, y, 46, 62, '#8a5a30', '#3a4266', { label: 'barrel' }));
  }
  for (const [x, y, s] of [[262, 492, 58], [330, 500, 48], [596, 500, 54], [96, 540, 52]]) {
    L.push(el('crate', x, y, s, s, '#a87a48', '#c94f4f', { label: 'cargo crate' }));
  }
  for (const x of [196, 404, 612]) {
    L.push(el('lamp', x, 452, 44, 128, '#14424a', '#ffd166',
      { lit: rng.chance(0.8), flip: rng.chance(0.5), label: 'pier lamp' }));
  }
  L.push(el('flag', 352, 428, 64, 132, '#d92f4c', '#ffd166', { flip: rng.chance(0.5), label: 'harbor flag' }));
  L.push(el('bunting', 400, 414, 520, 48, '#2fd4c4', '#ff7d9c', { label: 'festival bunting' }));
  addCharacter(L, rng, 238, 486, 0.9, 'the fisher');
  addCharacter(L, rng, 500, 490, 0.86, 'the sailor');
  addCharacter(L, rng, 700, 496, 0.82, 'the lookout');
  L.push(el('cat', 372, 536, 56, 66, '#4a4a5e', '#2fd4c4', { flip: rng.chance(0.5), label: 'dock cat' }));
  L.push(el('tree', 40, 430, 92, 150, '#2e7a5e', '#ffb34b', { seed: rng.int(1, 9999), label: 'pier tree' }));
  L.push(el('bush', 756, 508, 104, 62, '#2e7a5e', '#ff7d9c', { seed: rng.int(1, 9999), label: 'flowering bush' }));
  L.push(el('flowers', 452, 556, 150, 56, '#2e7a5e', '#ffd166', { seed: rng.int(1, 9999), label: 'flower row' }));
  L.push(el('rock', 720, 566, 110, 54, '#5e6e7a', '#2e7a5e', { seed: rng.int(1, 9999), label: 'harbor rock' }));
  scatterSparkles(L, rng, 12, '#bfefff', 260);
  return L;
}

function buildTheatre(rng) {
  const L = [];
  // proscenium arch + valance bunting
  L.push(el('arch', 400, 268, 560, 430, '#8a6420', '#c94f4f', { lit: true, mutable: false, label: 'proscenium arch' }));
  L.push(el('bunting', 400, 66, 620, 56, '#e8b34b', '#c94f4f', { label: 'gold bunting' }));
  // side curtains
  L.push(el('curtain', 76, 286, 132, 470, '#a81f38', '#f6d488', { mutable: false, label: 'stage curtain' }));
  L.push(el('curtain', 724, 286, 132, 470, '#a81f38', '#f6d488', { mutable: false, label: 'stage curtain' }));
  // backdrop paintings + masks + sign + clock
  L.push(el('painting', 262, 196, 150, 112, '#5a2e6e', '#ffd166', { seed: rng.int(1, 99999), label: 'backdrop painting' }));
  L.push(el('painting', 538, 196, 150, 112, '#2e4a7a', '#ff7d9c', { seed: rng.int(1, 99999), label: 'backdrop painting' }));
  L.push(el('mask', 168, 150, 76, 92, '#f4ecd9', '#c94f4f', { flip: false, label: 'comedy mask' }));
  L.push(el('mask', 632, 150, 76, 92, '#e8dcc8', '#5a4f9e', { flip: true, label: 'tragedy mask' }));
  L.push(el('sign', 400, 108, 220, 64, '#4a1220', '#f6d488',
    { text: rng.pick(['OPERA', 'ACT II', 'TONIGHT', 'ENCORE']), label: 'theatre sign' }));
  L.push(el('clock', 400, 196, 78, 78, '#8a6420', '#c94f4f',
    { text: rng.pick(['8:00', '7:30', '9:15', '6:45']), label: 'theatre clock' }));
  // chandeliers
  L.push(el('chandelier', 400, 268, 210, 130, '#f6d488', '#ffffff', { lit: true, label: 'grand chandelier' }));
  L.push(el('chandelier', 178, 238, 130, 96, '#f6d488', '#ffffff', { lit: rng.chance(0.85), label: 'side chandelier' }));
  L.push(el('chandelier', 622, 238, 130, 96, '#f6d488', '#ffffff', { lit: rng.chance(0.85), label: 'side chandelier' }));
  // performers on stage
  addCharacter(L, rng, 286, 412, 1.04, 'the soprano');
  addCharacter(L, rng, 400, 424, 1.1, 'the lead actor');
  addCharacter(L, rng, 514, 412, 1.04, 'the tenor');
  addCharacter(L, rng, 196, 432, 0.9, 'the dancer');
  addCharacter(L, rng, 606, 432, 0.9, 'the dancer');
  // stage props
  L.push(el('statue', 140, 420, 72, 128, '#cfc8b8', '#c94f4f', { label: 'stage statue' }));
  L.push(el('statue', 660, 420, 72, 128, '#cfc8b8', '#2f7f8f', { label: 'stage statue' }));
  L.push(el('plant', 228, 462, 72, 104, '#3f9e5a', '#8a6420', { seed: rng.int(1, 9999), label: 'stage plant' }));
  L.push(el('plant', 574, 462, 72, 104, '#3f9e5a', '#8a6420', { seed: rng.int(1, 9999), label: 'stage plant' }));
  L.push(el('table', 400, 482, 190, 84, '#6b4a2a', '#7a2e3e', { label: 'prop table' }));
  L.push(el('teapot', 362, 438, 62, 52, '#c94f4f', '#ffd166', { flip: rng.chance(0.5), label: 'prop teapot' }));
  L.push(el('candle', 438, 434, 40, 76, '#f4ecd9', '#e8b34b', { lit: true, label: 'stage candle' }));
  L.push(el('rug', 400, 512, 470, 56, '#7a1f30', '#e8b34b', { label: 'stage rug' }));
  L.push(el('cat', 330, 500, 54, 64, '#2b2340', '#e8b34b', { flip: rng.chance(0.5), label: 'theatre cat' }));
  L.push(el('bird', 486, 322, 54, 46, '#ff7d9c', '#ffd166', { flip: rng.chance(0.5), label: 'stage bird' }));
  L.push(el('butterfly', 316, 320, 46, 40, '#6fc3ff', '#ffd166', { label: 'butterfly' }));
  for (const x of [120, 680]) {
    L.push(el('lantern', x, 330, 44, 56, '#e8873a', '#f6d488', { lit: rng.chance(0.9), label: 'stage lantern' }));
  }
  L.push(el('flowers', 400, 540, 300, 48, '#3f7a4a', '#ff7d9c', { seed: rng.int(1, 9999), label: 'footlight flowers' }));
  L.push(el('umbrella', 236, 468, 70, 102, '#5a4f9e', '#f4ecd9', { flip: rng.chance(0.5), label: 'prop umbrella' }));
  L.push(el('crate', 566, 496, 52, 52, '#a87a48', '#c94f4f', { label: 'prop crate' }));
  L.push(el('globe', 400, 330, 66, 92, '#2f6b8f', '#3f9e5a', { seed: rng.int(1, 9999), label: 'prop globe' }));
  // front row of numbered seats
  const seatNumbers = rng.shuffled(['3', '5', '7', '9', '11', '13', '15']);
  for (let i = 0; i < 7; i++) {
    L.push(el('seat', 92 + i * 103, 552, 86, 92, '#a81f38', '#f6d488',
      { text: seatNumbers[i], label: 'theatre seat' }));
  }
  scatterSparkles(L, rng, 30, '#ffd98a', 380);
  return L;
}

function buildGreenhouse(rng) {
  const L = [];
  L.push(el('sun', 128, 96, 92, 92, '#ffd166', '#ffb34b', { label: 'morning sun' }));
  for (const [x, y, w] of [[330, 76, 150], [580, 64, 130], [700, 140, 104]]) {
    L.push(el('cloud', x, y, w, w * 0.34, '#e6f7e8', '#ffffff',
      { mutable: false, seed: rng.int(1, 9999), label: 'cloud' }));
  }
  // glasshouse arches
  L.push(el('arch', 400, 300, 620, 500, '#2e7a5e', '#ffd166', { lit: false, mutable: false, label: 'glass arch' }));
  L.push(el('arch', 400, 316, 440, 430, '#3f9e7a', '#ffb34b', { lit: true, mutable: false, label: 'glass arch' }));
  L.push(el('sign', 400, 120, 224, 62, '#14402c', '#a8ecb2',
    { text: rng.pick(['FERNERY', 'ORCHIDS', 'PALM 5', 'GARDEN']), label: 'greenhouse sign' }));
  L.push(el('clock', 648, 128, 74, 74, '#2e7a5e', '#ff7d9c',
    { text: rng.pick(['9:25', '10:10', '8:50', '11:05']), label: 'garden clock' }));
  L.push(el('bunting', 400, 178, 540, 50, '#7ee08a', '#ffd166', { label: 'garden bunting' }));
  // trees and palms framing the scene
  L.push(el('tree', 96, 360, 150, 250, '#2e8f4e', '#ff7d9c', { seed: rng.int(1, 99999), label: 'garden tree' }));
  L.push(el('tree', 704, 360, 150, 250, '#3f9e5a', '#ffd166', { seed: rng.int(1, 99999), label: 'garden tree' }));
  L.push(el('pine', 196, 386, 104, 210, '#1f6b44', '#ffb34b', { label: 'young pine' }));
  L.push(el('pine', 606, 386, 104, 210, '#25754c', '#ff7d9c', { label: 'young pine' }));
  // fountain centrepiece
  L.push(el('fountain', 400, 452, 252, 190, '#b8c4c0', '#2fb3c4', { seed: rng.int(1, 9999), label: 'fountain' }));
  // plant benches: orchids, ferns, potted plants
  const benchSpots = [
    ['orchid', 168, 500, '#c94f8c'], ['fern', 258, 506, '#2e9e5e'],
    ['plant', 330, 508, '#3f9e5a'], ['orchid', 478, 508, '#8c5ae0'],
    ['fern', 552, 506, '#35a86b'], ['plant', 640, 500, '#2e8f4e'],
  ];
  for (const [kind, x, y, c] of benchSpots) {
    L.push(el(kind, x, y, 88, 112, c, rng.pick(ACCENT_COLOURS),
      { seed: rng.int(1, 99999), label: kind === 'orchid' ? 'orchid' : kind === 'fern' ? 'fern' : 'potted plant' }));
  }
  L.push(el('orchid', 238, 404, 76, 100, '#e86aa8', '#ffd166', { seed: rng.int(1, 9999), label: 'orchid' }));
  L.push(el('orchid', 566, 404, 76, 100, '#6fc3ff', '#ff7d9c', { seed: rng.int(1, 9999), label: 'orchid' }));
  L.push(el('fern', 150, 424, 96, 104, '#2e9e5e', '#a8ecb2', { seed: rng.int(1, 9999), label: 'fern' }));
  L.push(el('fern', 652, 424, 96, 104, '#2e9e5e', '#a8ecb2', { seed: rng.int(1, 9999), label: 'fern' }));
  // bushes, flowers, mushrooms, rocks
  for (const [x, y, w] of [[110, 548, 150], [300, 560, 170], [506, 560, 170], [694, 548, 150]]) {
    L.push(el('bush', x, y, w, 72, '#2e8f4e', rng.pick(['#ff7d9c', '#ffd166', '#ffffff']),
      { seed: rng.int(1, 99999), label: 'flowering bush' }));
  }
  L.push(el('flowers', 206, 552, 170, 66, '#2e8f4e', '#ff7d9c', { seed: rng.int(1, 9999), label: 'flower bed' }));
  L.push(el('flowers', 598, 552, 170, 66, '#2e8f4e', '#c9a8ff', { seed: rng.int(1, 9999), label: 'flower bed' }));
  L.push(el('mushroom', 336, 540, 74, 62, '#d92f4c', '#ffffff', { seed: rng.int(1, 9999), label: 'toadstools' }));
  L.push(el('mushroom', 470, 544, 62, 54, '#e8873a', '#ffffff', { seed: rng.int(1, 9999), label: 'toadstools' }));
  L.push(el('rock', 128, 478, 92, 56, '#7a8a84', '#2e8f4e', { seed: rng.int(1, 9999), label: 'garden rock' }));
  L.push(el('rock', 676, 478, 92, 56, '#7a8a84', '#2e8f4e', { seed: rng.int(1, 9999), label: 'garden rock' }));
  // garden furniture + people + creatures
  L.push(el('table', 400, 344, 168, 76, '#6b4a2a', '#e8f7e8', { label: 'garden table' }));
  L.push(el('teapot', 372, 306, 62, 52, '#3f9e5a', '#ffd166', { flip: rng.chance(0.5), label: 'teapot' }));
  L.push(el('chair', 292, 366, 64, 94, '#2e7a5e', '#f4ecd9', { label: 'garden chair' }));
  L.push(el('chair', 512, 366, 64, 94, '#2e7a5e', '#f4ecd9', { label: 'garden chair' }));
  addCharacter(L, rng, 330, 452, 0.94, 'the gardener');
  addCharacter(L, rng, 476, 456, 0.9, 'the botanist');
  L.push(el('cat', 404, 556, 58, 68, '#f4ecd9', '#3f9e5a', { flip: rng.chance(0.5), label: 'garden cat' }));
  L.push(el('bird', 268, 252, 56, 48, '#35b86b', '#ffd166', { flip: rng.chance(0.5), label: 'songbird' }));
  L.push(el('bird', 540, 238, 52, 44, '#ff8a5c', '#2fb3c4', { flip: rng.chance(0.5), label: 'songbird' }));
  L.push(el('butterfly', 356, 262, 50, 44, '#e86aa8', '#ffd166', { label: 'butterfly' }));
  L.push(el('butterfly', 468, 286, 44, 38, '#6fc3ff', '#ffffff', { flip: true, label: 'butterfly' }));
  for (const x of [212, 400, 588]) {
    L.push(el('lantern', x, 222, 42, 54, rng.pick(['#7ee08a', '#ffd166', '#ff7d9c']), '#f6d488',
      { lit: rng.chance(0.8), label: 'garden lantern' }));
  }
  L.push(el('statue', 400, 262, 64, 108, '#cfc8b8', '#2e8f4e', { label: 'garden statue' }));
  scatterSparkles(L, rng, 16, '#d8ffd8', 360);
  return L;
}

function buildObservatory(rng) {
  const L = [];
  scatterStars(L, rng, 26);
  L.push(el('moon', 668, 108, 104, 104, '#f2e6c4', '#ffd166', { seed: rng.int(1, 9999), label: 'moon' }));
  L.push(el('planet', 150, 128, 148, 104, '#8c6ae0', '#f6d488', { label: 'ringed planet' }));
  L.push(el('comet', 430, 96, 150, 84, '#bfe8ff', '#ffffff', { flip: rng.chance(0.5), label: 'comet' }));
  L.push(el('balloon', 300, 168, 64, 92, '#5a4f9e', '#ffd166', { label: 'night balloon' }));
  for (const [x, y, w] of [[520, 170, 130], [96, 248, 110], [716, 232, 104]]) {
    L.push(el('cloud', x, y, w, w * 0.34, '#4a4478', '#6a62a8',
      { mutable: false, seed: rng.int(1, 9999), label: 'night cloud' }));
  }
  // observatory tower with dome
  L.push(el('tower', 400, 368, 150, 300, '#4a4478', '#8c6ae0', { flip: rng.chance(0.5), label: 'observatory tower' }));
  L.push(el('window', 400, 330, 44, 62, '#3a345e', '#b79cff', { lit: true, label: 'tower window' }));
  L.push(el('window', 400, 424, 40, 56, '#3a345e', '#2fd4c4', { lit: rng.chance(0.7), label: 'tower window' }));
  L.push(el('sign', 400, 506, 216, 58, '#241e4a', '#c9a8ff',
    { text: rng.pick(['OBSERVATORY', 'DOME 3', 'STAR HALL', 'TELESCOPE']), label: 'observatory sign' }));
  L.push(el('clock', 150, 300, 80, 80, '#4a4478', '#ffd166',
    { text: rng.pick(['11:55', '12:05', '10:40', '1:15']), label: 'star clock' }));
  L.push(el('painting', 648, 316, 128, 100, '#241e4a', '#ffd166', { seed: rng.int(1, 99999), label: 'star chart' }));
  L.push(el('painting', 150, 408, 112, 90, '#2e2a5e', '#6fc3ff', { seed: rng.int(1, 99999), label: 'star chart' }));
  // telescopes on the terrace
  L.push(el('telescope', 238, 452, 150, 176, '#b97f22', '#8c6ae0', { flip: false, label: 'brass telescope' }));
  L.push(el('telescope', 566, 452, 150, 176, '#8c6ae0', '#f6d488', { flip: true, label: 'violet telescope' }));
  // gears, globe, shelves of charts
  L.push(el('gear', 648, 438, 92, 92, '#b97f22', '#5a4f9e', { label: 'clockwork gear' }));
  L.push(el('gear', 716, 500, 64, 64, '#8c6ae0', '#f6d488', { flip: true, label: 'clockwork gear' }));
  L.push(el('gear', 92, 508, 70, 70, '#5a7a9e', '#ffd166', { label: 'clockwork gear' }));
  L.push(el('globe', 400, 430, 84, 112, '#3a5a9e', '#7ee08a', { seed: rng.int(1, 9999), label: 'celestial globe' }));
  L.push(el('shelf', 96, 356, 128, 150, '#3a345e', '#241e4a', { mutable: false, label: 'chart shelf' }));
  L.push(el('books', 96, 316, 110, 46, '#5a4f9e', '#ffd166', { seed: rng.int(1, 9999), label: 'star atlases' }));
  L.push(el('bottles', 96, 376, 110, 48, '#8c6ae0', '#2fd4c4', { seed: rng.int(1, 9999), label: 'ink bottles' }));
  // pines, lamps, people, cat
  L.push(el('pine', 44, 470, 96, 196, '#1f3a4a', '#ffd166', { label: 'night pine' }));
  L.push(el('pine', 758, 470, 96, 196, '#24445a', '#c9a8ff', { label: 'night pine' }));
  L.push(el('tree', 300, 500, 104, 150, '#2e4a6e', '#c9a8ff', { seed: rng.int(1, 9999), label: 'night tree' }));
  L.push(el('tree', 506, 500, 104, 150, '#2e4a6e', '#ffd166', { seed: rng.int(1, 9999), label: 'night tree' }));
  for (const x of [196, 608]) {
    L.push(el('lamp', x, 492, 42, 122, '#241e4a', '#ffd166',
      { lit: rng.chance(0.85), flip: rng.chance(0.5), label: 'terrace lamp' }));
  }
  addCharacter(L, rng, 338, 500, 0.92, 'the astronomer');
  addCharacter(L, rng, 468, 504, 0.88, 'the assistant');
  L.push(el('cat', 404, 556, 56, 66, '#2b2340', '#c9a8ff', { flip: rng.chance(0.5), label: 'observatory cat' }));
  L.push(el('bird', 556, 300, 52, 44, '#8c6ae0', '#ffd166', { flip: rng.chance(0.5), label: 'night bird' }));
  L.push(el('table', 648, 540, 150, 72, '#3a345e', '#5a4f9e', { label: 'chart table' }));
  L.push(el('candle', 612, 502, 40, 72, '#f4ecd9', '#c9a8ff', { lit: true, label: 'candle' }));
  L.push(el('books', 688, 512, 88, 40, '#8c6ae0', '#2fd4c4', { seed: rng.int(1, 9999), label: 'star atlases' }));
  L.push(el('rug', 400, 566, 380, 48, '#2e2a5e', '#8c6ae0', { label: 'star rug' }));
  L.push(el('flowers', 238, 562, 140, 52, '#2e4a6e', '#c9a8ff', { seed: rng.int(1, 9999), label: 'night flowers' }));
  L.push(el('flowers', 566, 562, 140, 52, '#2e4a6e', '#ffd166', { seed: rng.int(1, 9999), label: 'night flowers' }));
  L.push(el('mushroom', 150, 552, 64, 54, '#8c6ae0', '#ffffff', { seed: rng.int(1, 9999), label: 'glow toadstools' }));
  for (const x of [252, 400, 548]) {
    L.push(el('lantern', x, 196, 42, 54, rng.pick(['#8c6ae0', '#2fd4c4', '#e8873a']), '#f6d488',
      { lit: rng.chance(0.85), label: 'star lantern' }));
  }
  L.push(el('bunting', 400, 150, 500, 46, '#8c6ae0', '#ffd166', { label: 'star bunting' }));
  return L;
}

const BUILDERS = {
  atelier: buildAtelier,
  harbor: buildHarbor,
  theatre: buildTheatre,
  greenhouse: buildGreenhouse,
  observatory: buildObservatory,
};

/* ------------------------------------------------------------------ */
/* Backdrops — sky, distant silhouettes, ground, texture               */
/* ------------------------------------------------------------------ */

export function paintBackdrop(ctx, family, seed) {
  const rng = new SeededRandom(seed ^ 0x5eed);
  const skyStops = {
    atelier: ['#3a2418', '#5e3a1e', '#7a4e26'],
    harbor: ['#0e3a4a', '#16697a', '#e8a86b'],
    theatre: ['#2a0e1c', '#4a1226', '#5e1a30'],
    greenhouse: ['#0e3a2c', '#1c6b4a', '#a8e0b8'],
    observatory: ['#120e30', '#241e52', '#3a2e6e'],
  }[family];
  const sky = ctx.createLinearGradient(0, 0, 0, SCENE_H);
  sky.addColorStop(0, skyStops[0]);
  sky.addColorStop(0.62, skyStops[1]);
  sky.addColorStop(1, skyStops[2]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, SCENE_W, SCENE_H);

  if (family === 'atelier' || family === 'theatre') {
    // panelled wall: vertical stripes + picture rail + wainscot
    ctx.fillStyle = 'rgba(255,220,160,0.05)';
    for (let x = 0; x < SCENE_W; x += 64) ctx.fillRect(x, 0, 30, 470);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, 452, SCENE_W, 10);
    ctx.fillStyle = family === 'atelier' ? '#4a2e18' : '#380e20';
    ctx.fillRect(0, 462, SCENE_W, 138);
    // floor boards in perspective
    ctx.strokeStyle = 'rgba(255,214,150,0.14)';
    ctx.lineWidth = 2;
    for (let i = -6; i <= 6; i++) {
      ctx.beginPath();
      ctx.moveTo(400 + i * 46, 462);
      ctx.lineTo(400 + i * 128, 600);
      ctx.stroke();
    }
    for (const y of [486, 516, 552]) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(SCENE_W, y); ctx.stroke();
    }
    // warm light pools
    for (const [x, y, r] of [[200, 180, 240], [600, 180, 240], [400, 420, 300]]) {
      const g = ctx.createRadialGradient(x, y, 10, x, y, r);
      g.addColorStop(0, 'rgba(255,205,120,0.16)');
      g.addColorStop(1, 'rgba(255,205,120,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }

  if (family === 'harbor') {
    // distant headland + lighthouse rock silhouette
    ctx.fillStyle = 'rgba(10,44,56,0.55)';
    ctx.beginPath();
    ctx.moveTo(0, 430);
    ctx.quadraticCurveTo(180, 372, 360, 424);
    ctx.quadraticCurveTo(560, 466, 800, 410);
    ctx.lineTo(800, 470); ctx.lineTo(0, 470);
    ctx.closePath(); ctx.fill();
    // water with dawn glitter
    const water = ctx.createLinearGradient(0, 452, 0, 600);
    water.addColorStop(0, '#1c7a8c');
    water.addColorStop(1, '#0c4256');
    ctx.fillStyle = water;
    ctx.fillRect(0, 452, SCENE_W, 148);
    ctx.strokeStyle = 'rgba(255,230,180,0.5)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const x = rng.range(10, 770);
      const y = rng.range(462, 592);
      const len = rng.range(14, 52) * (0.5 + (y - 452) / 148);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(190,240,255,0.35)';
    for (let i = 0; i < 30; i++) {
      const x = rng.range(10, 770);
      const y = rng.range(458, 596);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + rng.range(10, 30), y); ctx.stroke();
    }
    // pier deck strip
    ctx.fillStyle = '#4a3421';
    ctx.fillRect(0, 440, SCENE_W, 16);
    ctx.fillStyle = 'rgba(255,220,170,0.16)';
    for (let x = 8; x < SCENE_W; x += 42) ctx.fillRect(x, 440, 3, 16);
  }

  if (family === 'greenhouse') {
    // glass dome ribs
    ctx.strokeStyle = 'rgba(220,255,230,0.28)';
    ctx.lineWidth = 3;
    for (const r of [180, 280, 380, 480]) {
      ctx.beginPath();
      ctx.ellipse(400, 470, r, r * 0.86, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI + (i / 8) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(400 + Math.cos(a) * 90, 470 + Math.sin(a) * 78);
      ctx.lineTo(400 + Math.cos(a) * 500, 470 + Math.sin(a) * 430);
      ctx.stroke();
    }
    // sunbeams
    ctx.fillStyle = 'rgba(255,246,200,0.09)';
    for (const [x0, x1] of [[120, 300], [340, 520], [560, 730]]) {
      ctx.beginPath();
      ctx.moveTo(x0, 0); ctx.lineTo(x0 + 70, 0);
      ctx.lineTo(x1 + 130, 600); ctx.lineTo(x1, 600);
      ctx.closePath(); ctx.fill();
    }
    // lawn + stone path
    const lawn = ctx.createLinearGradient(0, 462, 0, 600);
    lawn.addColorStop(0, '#2e8f4e');
    lawn.addColorStop(1, '#175c30');
    ctx.fillStyle = lawn;
    ctx.fillRect(0, 462, SCENE_W, 138);
    ctx.fillStyle = 'rgba(232,226,204,0.85)';
    for (let i = 0; i < 5; i++) {
      const y = 478 + i * 27;
      const w = 120 + i * 34;
      ctx.beginPath();
      ctx.ellipse(400, y, w / 2, 11 + i * 1.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(20,60,36,0.5)';
    for (let i = 0; i < 90; i++) {
      ctx.fillRect(rng.range(0, 800), rng.range(466, 596), 3, rng.range(5, 11));
    }
  }

  if (family === 'observatory') {
    // milky way band
    ctx.save();
    ctx.translate(400, 190);
    ctx.rotate(-0.42);
    const band = ctx.createLinearGradient(0, -90, 0, 90);
    band.addColorStop(0, 'rgba(190,200,255,0)');
    band.addColorStop(0.5, 'rgba(200,205,255,0.2)');
    band.addColorStop(1, 'rgba(190,200,255,0)');
    ctx.fillStyle = band;
    ctx.fillRect(-560, -90, 1120, 180);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 130; i++) {
      const x = rng.range(-540, 540);
      const y = (rng.next() + rng.next() - 1) * 78;
      ctx.globalAlpha = rng.range(0.25, 1);
      ctx.fillRect(x, y, rng.range(1.2, 2.8), rng.range(1.2, 2.8));
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    // distant hills + terrace
    ctx.fillStyle = 'rgba(16,12,44,0.8)';
    ctx.beginPath();
    ctx.moveTo(0, 478);
    ctx.quadraticCurveTo(200, 420, 420, 468);
    ctx.quadraticCurveTo(620, 508, 800, 452);
    ctx.lineTo(800, 600); ctx.lineTo(0, 600);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#241e4a';
    ctx.fillRect(0, 522, SCENE_W, 78);
    ctx.strokeStyle = 'rgba(183,156,255,0.3)';
    ctx.lineWidth = 2;
    for (let x = 0; x <= SCENE_W; x += 80) {
      ctx.beginPath(); ctx.moveTo(x, 522); ctx.lineTo(x - 26, 600); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(0, 556); ctx.lineTo(SCENE_W, 556); ctx.stroke();
  }

  // fine paper grain so flat areas never look empty
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 220; i++) {
    ctx.fillRect(rng.range(0, 800), rng.range(0, 600), 1.6, 1.6);
  }
  // vignette
  const vig = ctx.createRadialGradient(400, 300, 300, 400, 300, 620);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(5,4,18,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, SCENE_W, SCENE_H);
}

/* ------------------------------------------------------------------ */
/* The forger's mutations                                              */
/* ------------------------------------------------------------------ */

const RECOLOUR_POOL = [
  '#d92f4c', '#2fd4c4', '#ffd166', '#8c6ae0', '#3f9e5a',
  '#ff8a5c', '#2f7fdb', '#e86aa8', '#f4ecd9', '#14424a',
];

function colourDistance(a, b) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  return Math.abs((pa >> 16) - (pb >> 16))
    + Math.abs(((pa >> 8) & 0xff) - ((pb >> 8) & 0xff))
    + Math.abs((pa & 0xff) - (pb & 0xff));
}

const SIGN_ALTERNATIVES = {
  ATELIER: 'ATELIER 9', 'GALLERY 7': 'GALLERY 1', STUDIO: 'STUDIO 4', 'EXHIBIT 3': 'EXHIBIT 8',
  'PIER 9': 'PIER 6', HARBOR: 'HARBOR 2', 'FERRY 4': 'FERRY 7', 'DOCK 12': 'DOCK 21',
  OPERA: 'OPERA 2', 'ACT II': 'ACT III', TONIGHT: 'TOMORROW', ENCORE: 'FINALE',
  FERNERY: 'FERNERY 2', ORCHIDS: 'ORCHID 5', 'PALM 5': 'PALM 9', GARDEN: 'GARDEN 3',
  OBSERVATORY: 'OBSERVATORY 2', 'DOME 3': 'DOME 8', 'STAR HALL': 'MOON HALL', TELESCOPE: 'TELESCOPE 2',
};

function mutatedText(el, rng) {
  if (el.kind === 'sign') return SIGN_ALTERNATIVES[el.text] || `${el.text} 2`;
  if (el.kind === 'seat') return String(Number(el.text || '7') + rng.pick([2, 4, -2]));
  // clock: shift the hour so the hands visibly move
  const [hh, mm] = (el.text || '7:05').split(':').map(Number);
  const next = ((hh + rng.pick([2, 3, 9])) % 12) || 12;
  return `${next}:${String(mm).padStart(2, '0')}`;
}

export const MUTATION_INFO = {
  remove: { category: 'Missing prop', icon: '◌' },
  recolour: { category: 'Colour swap', icon: '◐' },
  move: { category: 'Moved object', icon: '⇄' },
  text: { category: 'Changed sign', icon: 'Aa' },
  flip: { category: 'Flipped pattern', icon: '◑' },
  light: { category: 'Window light', icon: '☀' },
  scale: { category: 'Resized prop', icon: '⤢' },
  add: { category: 'Extra guest', icon: '✚' },
};

function applicableMutations(el) {
  const kinds = ['recolour', 'move', 'scale'];
  if (el.w <= 170 && el.h <= 210) kinds.push('remove');
  if (FLIPPABLE.has(el.kind)) kinds.push('flip');
  if (LIGHTABLE.has(el.kind)) kinds.push('light');
  if (TEXTUAL.has(el.kind)) kinds.push('text');
  return kinds;
}

/**
 * Compose a level: the original element list, the forgery element list,
 * and the difference records the game checks clicks against. Deterministic
 * for a given (family, seed, diffCount).
 */
export function composeLevel(family, seed, diffCount) {
  elementSerial = 0;
  const rng = new SeededRandom(seed);
  const original = BUILDERS[family](rng.fork('scene'));
  const forgery = original.map((e) => ({ ...e }));
  const byId = new Map(forgery.map((e) => [e.id, e]));

  // Candidate props: mutable, fairly sized, comfortably inside the frame.
  const candidates = rng.shuffled(original.filter((e) =>
    e.mutable && e.w >= 34 && e.w <= 230 && e.h >= 34 && e.h <= 240
    && e.x > 44 && e.x < SCENE_W - 44 && e.y > 40 && e.y < SCENE_H - 36));

  const chosen = [];
  for (const minGap of [118, 96, 76, 56]) {
    for (const cand of candidates) {
      if (chosen.length >= diffCount) break;
      if (chosen.includes(cand)) continue;
      if (chosen.every((c) => Math.hypot(c.x - cand.x, c.y - cand.y) >= minGap)) {
        chosen.push(cand);
      }
    }
    if (chosen.length >= diffCount) break;
  }

  // Assign mutation kinds with variety: cycle a shuffled deck, honouring
  // what each element can actually undergo; one slot may become an
  // "extra guest" who only exists in the forgery.
  const deck = rng.shuffled(['remove', 'recolour', 'move', 'text', 'flip', 'light', 'scale', 'add', 'recolour', 'move']);
  const differences = [];
  const usedKinds = new Set();

  chosen.forEach((target, index) => {
    let kind = null;
    for (let probe = 0; probe < deck.length; probe++) {
      const offer = deck[(index + probe) % deck.length];
      if (offer === 'add') {
        if (!usedKinds.has('add') && target.y > 300) { kind = 'add'; break; }
        continue;
      }
      if (applicableMutations(target).includes(offer) && !usedKinds.has(offer)) {
        kind = offer;
        break;
      }
    }
    if (!kind) {
      const counts = {};
      for (const d of differences) counts[d.kind] = (counts[d.kind] || 0) + 1;
      const options = applicableMutations(target)
        .sort((a, b) => (counts[a] || 0) - (counts[b] || 0));
      kind = options[0] || 'recolour';
    }
    usedKinds.add(kind);
    const copy = byId.get(target.id);
    const info = MUTATION_INFO[kind];
    let diff = {
      id: index,
      kind,
      category: info.category,
      icon: info.icon,
      label: target.label,
      x: target.x,
      y: target.y,
      r: clamp(Math.max(target.w, target.h) * 0.6, 36, 60),
      found: false,
    };

    if (kind === 'remove') {
      forgery.splice(forgery.indexOf(copy), 1);
    } else if (kind === 'recolour') {
      const options = RECOLOUR_POOL.filter((c) => colourDistance(c, target.c) > 210);
      copy.c = rng.pick(options.length ? options : RECOLOUR_POOL);
      copy.c2 = rng.pick(RECOLOUR_POOL.filter((c) => c !== copy.c));
    } else if (kind === 'move') {
      const dx = rng.pick([-1, 1]) * rng.range(52, 78);
      const dy = rng.pick([-1, 1]) * rng.range(6, 30);
      copy.x = clamp(target.x + dx, 52, SCENE_W - 52);
      copy.y = clamp(target.y + dy, 48, SCENE_H - 48);
      if (Math.abs(copy.x - target.x) < 40) copy.x = clamp(target.x - dx, 52, SCENE_W - 52);
      diff.x = (target.x + copy.x) / 2;
      diff.y = (target.y + copy.y) / 2;
      diff.r = 62;
    } else if (kind === 'flip') {
      copy.flip = !target.flip;
    } else if (kind === 'light') {
      copy.lit = !target.lit;
    } else if (kind === 'text') {
      copy.text = mutatedText(target, rng);
    } else if (kind === 'scale') {
      const factor = rng.chance(0.55) ? 1.42 : 0.66;
      copy.w = Math.round(target.w * factor);
      copy.h = Math.round(target.h * factor);
      diff.r = clamp(Math.max(copy.w, copy.h) * 0.6, 38, 64);
    } else if (kind === 'add') {
      const guestKind = rng.pick(['character', 'cat', 'bird']);
      const gx = clamp(target.x + rng.pick([-1, 1]) * rng.range(76, 104), 56, SCENE_W - 56);
      const gy = guestKind === 'bird' ? rng.range(120, 240) : clamp(target.y + rng.range(-14, 20), 150, 520);
      const guest = guestKind === 'character'
        ? el('character', gx, gy, 60, 124, rng.pick(COAT_COLOURS), rng.pick(ACCENT_COLOURS),
          { flip: rng.chance(0.5), seed: rng.int(1, 99999), label: 'extra guest' })
        : guestKind === 'cat'
          ? el('cat', gx, gy + 26, 58, 68, rng.pick(['#e8873a', '#4a4a5e', '#f4ecd9']), rng.pick(ACCENT_COLOURS),
            { flip: rng.chance(0.5), label: 'extra cat' })
          : el('bird', gx, gy, 56, 48, rng.pick(ACCENT_COLOURS), '#ffd166',
            { flip: rng.chance(0.5), label: 'extra bird' });
      forgery.push(guest);
      diff = { ...diff, label: guest.label, x: gx, y: guest.y, r: 52 };
    }
    differences.push(diff);
  });

  return {
    family,
    seed,
    original,
    forgery,
    differences,
    elementCount: original.length,
  };
}

/* ------------------------------------------------------------------ */
/* The fifteen gallery levels + special modes                          */
/* ------------------------------------------------------------------ */

export const LEVELS = [
  { name: 'The Gilded Workshop', family: 'atelier', seed: 1042, diffs: 5, seconds: 170, difficulty: 'APPRENTICE' },
  { name: 'Dawn at Pier Nine', family: 'harbor', seed: 2210, diffs: 5, seconds: 170, difficulty: 'APPRENTICE' },
  { name: 'Opening Night', family: 'theatre', seed: 3371, diffs: 6, seconds: 180, difficulty: 'APPRENTICE' },
  { name: 'The Fernery', family: 'greenhouse', seed: 4519, diffs: 6, seconds: 180, difficulty: 'INSPECTOR' },
  { name: 'Charts of the Night', family: 'observatory', seed: 5623, diffs: 6, seconds: 175, difficulty: 'INSPECTOR' },
  { name: 'Varnish and Velvet', family: 'atelier', seed: 6741, diffs: 7, seconds: 185, difficulty: 'INSPECTOR' },
  { name: 'The Forger Sails', family: 'harbor', seed: 7853, diffs: 7, seconds: 185, difficulty: 'INSPECTOR' },
  { name: 'Act II, Repainted', family: 'theatre', seed: 8967, diffs: 7, seconds: 180, difficulty: 'CURATOR' },
  { name: 'Orchid Thief', family: 'greenhouse', seed: 9079, diffs: 8, seconds: 190, difficulty: 'CURATOR' },
  { name: 'Rearranged Stars', family: 'observatory', seed: 10193, diffs: 8, seconds: 190, difficulty: 'CURATOR' },
  { name: 'The Night Studio', family: 'atelier', seed: 11287, diffs: 8, seconds: 185, difficulty: 'CURATOR' },
  { name: 'Midnight Ferry', family: 'harbor', seed: 12391, diffs: 9, seconds: 200, difficulty: 'MASTER' },
  { name: 'Encore of Lies', family: 'theatre', seed: 13499, diffs: 9, seconds: 200, difficulty: 'MASTER' },
  { name: 'The Glass Garden', family: 'greenhouse', seed: 14607, diffs: 9, seconds: 195, difficulty: 'MASTER' },
  { name: 'The Final Forgery', family: 'observatory', seed: 15713, diffs: 9, seconds: 210, difficulty: 'MASTER' },
];

/** Deterministic daily level: same forgery for everyone, all day. */
export function forgeryOfTheDay(date = new Date()) {
  const stamp = `${date.getUTCFullYear()}-${date.getUTCMonth() + 1}-${date.getUTCDate()}`;
  const families = Object.keys(FAMILIES);
  let hash = 0;
  for (const ch of stamp) hash = (Math.imul(hash, 31) + ch.charCodeAt(0)) >>> 0;
  return {
    name: 'Forgery of the Day',
    family: families[hash % families.length],
    seed: 90000 + (hash % 89999),
    diffs: 8,
    seconds: 200,
    difficulty: 'CURATOR',
    dailyStamp: stamp,
  };
}

/** Endless mode escalates: more differences, tighter clock, new seed. */
export function endlessLevel(round) {
  const families = Object.keys(FAMILIES);
  const rng = new SeededRandom(500000 + round * 7919 + Math.floor(Math.random() * 100000));
  return {
    name: `Endless Gallery — Round ${round}`,
    family: families[(round - 1) % families.length],
    seed: rng.int(20000, 999999),
    diffs: Math.min(5 + Math.floor((round - 1) / 1), 12),
    seconds: Math.max(120, 205 - round * 7),
    difficulty: round < 3 ? 'INSPECTOR' : round < 6 ? 'CURATOR' : 'MASTER',
    endlessRound: round,
  };
}

export { shade };
