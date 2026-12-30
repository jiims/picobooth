import test from 'node:test';
import assert from 'node:assert/strict';
import {layout, cover} from '../src/layout.js';
import {FILTERS, applyMatrix} from '../src/filters.js';
import {Brush} from '../src/brush.js';
import {smoother} from '../src/smooth.js';
import {readHand, palms, breath, steady} from '../src/gestures.js';

test('every strip keeps its photos inside and apart', () => {
  for (const theme of ['cute', 'classic', 'vintage']) for (const shots of [1, 2, 4, 6, 8]) for (const banner of [null, 'boba']) {
    const l = layout({theme, shots, banner});
    assert.equal(l.cells.length, shots);
    for (const [i, a] of l.cells.entries()) {
      assert.ok(a.x >= 0 && a.y >= l.header && a.x + a.w <= l.w && a.y + a.h <= l.h, `${theme} ${shots} ${i}`);
      for (const b of l.cells.slice(i + 1)) {
        assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
      }
    }
    assert.equal(l.header > 0, theme === 'cute' && banner !== null);
  }
});

test('cover fills the box from the middle', () => {
  assert.deepEqual(cover(1280, 720, 100, 100), [280, 0, 720, 720]);
  assert.deepEqual(cover(100, 200, 100, 50), [0, 75, 100, 50]);
});

test('filters', () => {
  const px = () => Uint8ClampedArray.from([200, 100, 50, 255]);
  assert.deepEqual([...applyMatrix(px(), FILTERS.natural.m)], [200, 100, 50, 255]);
  const [r, g, b, a] = applyMatrix(px(), FILTERS.mono.m);
  assert.ok(Math.abs(r - g) <= 1 && Math.abs(g - b) <= 1);
  assert.equal(a, 255);
  const w = applyMatrix(px(), FILTERS.sepia.m);
  assert.ok(w[0] > w[1] && w[1] > w[2]);
});

// A made-up upright hand: each finger is either straight up or folded back to the palm.
const hand = (...out) => {
  const p = Array.from({length: 21}, () => ({x: .5, y: .9, z: 0}));
  [5, 9, 13, 17].forEach((base, f) => {
    const x = .4 + f * .06;
    p[base] = {x, y: .6}; p[base + 1] = {x, y: .5};
    p[base + 2] = {x, y: out[f] ? .42 : .56}; p[base + 3] = {x, y: out[f] ? .34 : .64};
  });
  return p;
};
// The camera lost the pointing finger among the folded ones: it looks bent, but still reaches far.
const lost = () => { const p = hand(0, 0, 0, 0); p[7] = {x: .4, y: .5}; p[8] = {x: .4, y: .56}; return p; };
test('hands', () => {
  assert.equal(readHand(hand(1, 1, 1, 1)), 'open');
  assert.equal(readHand(hand(1, 0, 0, 0)), 'point');
  assert.equal(readHand(hand(1, 0, 0, 1)), 'point');
  assert.equal(readHand(hand(0, 0, 0, 0)), 'fist');
  assert.equal(readHand(hand(0, 0, 1, 1)), null);
});

// A flat open hand at `x`. The palm looks up, down or at the camera, and the thumb is on its `side`.
const flat = (x, faces, side) => {
  const world = Array.from({length: 21}, () => ({x: 0, y: 0, z: 0}));
  [5, 9, 13, 17].forEach((base, f) => {
    // With the palm up the thumbs point away from each other, and with it down towards each other.
    const across = (f - 1.5) * .02 * (side === 'left' ? 1 : -1) * (faces === 'up' ? 1 : -1);
    for (let j = 0; j < 4; j++) { const out = .08 + j * .025; world[base + j] = faces === 'camera' ? {x: across, y: -out, z: 0} : {x: across, y: 0, z: -out}; }
  });
  return {world, points: world.map((p) => ({x: x + p.x, y: .6 + p.y - p.z * .3}))};
};
test('6 7 needs two open palms facing up', () => {
  const pair = palms([flat(.7, 'up', 'right'), flat(.3, 'up', 'left')], 16 / 9);
  assert.equal(pair.length, 1);
  assert.ok(pair[0][0].x < pair[0][1].x, 'the 6 is on the left');
  assert.equal(palms([flat(.3, 'up', 'left')], 1).length, 0);
  for (const other of ['down', 'camera']) assert.equal(palms([flat(.3, other, 'left'), flat(.7, other, 'right')], 16 / 9).length, 0, other);
  // two friends next to each other
  assert.equal(palms([flat(.1, 'up', 'left'), flat(.35, 'up', 'right'), flat(.6, 'up', 'left'), flat(.85, 'up', 'right')], 16 / 9).length, 2);
  // fists
  const fist = (h) => { for (const k of [5, 9, 13, 17]) h.world[k + 3] = {...h.world[k]}; return h; };
  assert.equal(palms([fist(flat(.3, 'up', 'left')), fist(flat(.7, 'up', 'right'))], 16 / 9).length, 0);
});

test('blowing is a change from the resting mouth', () => {
  const calm = breath();
  for (let i = 0; i < 20; i++) assert.ok(!calm({mouthPucker: .1}));
  assert.ok(calm({mouthPucker: .9}));
  assert.ok(!calm({mouthPucker: .1}));
  assert.ok(calm({mouthPucker: .1, mouthFunnel: .5, jawOpen: .4}));
  // an open "haaa", like on a real mirror
  assert.ok(calm({mouthPucker: .12, mouthFunnel: .04, jawOpen: .56}));
  // laughing
  assert.ok(!calm({jawOpen: .8, mouthSmileLeft: .7, mouthSmileRight: .7, mouthFunnel: .4}));

  // a face that looks puckered all the time, as some do
  const pouty = breath();
  for (let i = 0; i < 20; i++) assert.ok(!pouty({mouthPucker: .99, mouthFunnel: .08}));
  assert.ok(pouty({mouthPucker: .99, mouthFunnel: .5}));
});

test('a pointing finger that got lost is not a fist', () => {
  assert.equal(readHand(lost()), null);
  assert.equal(readHand(lost(), 'point'), null);
});

test('one odd look does not change the gesture', () => {
  const s = steady((v) => (v ? 70 : 220));
  s('open', 0);
  assert.equal(s('open', 80), 'open');
  assert.equal(s('fist', 110), 'open');
  assert.equal(s('open', 140), 'open');
  s('fist', 170);
  assert.equal(s('fist', 250), 'fist');
  s(null, 280);
  assert.equal(s(null, 400), 'fist');
  assert.equal(s(null, 510), null);
});

test('smoothing calms a still finger and keeps up with a fast one', () => {
  const still = smoother(1.6, .012), fast = smoother(1.6, .012);
  let worst = 0, end = 0;
  for (let i = 0; i < 60; i++) {
    const [v] = still([500 + (i % 2 ? 3 : -3)], i * 33);
    if (i > 10) worst = Math.max(worst, Math.abs(v - 500));
    [end] = fast([i * 40], i * 33); // 1200 pixels a second
  }
  assert.ok(worst < 1.5, `${worst}`);
  assert.ok(59 * 40 - end < 45, `${59 * 40 - end}`);
});

test('the brush rounds off a shaky line, trails the finger and still arrives', () => {
  const ends = [], brush = new Brush((tool, from, bend, to) => ends.push(to), .09);
  // a finger moving right at 15 looks a second, jumping 12 up and down
  for (let i = 0; i <= 30; i++) {
    brush.to('point', {x: i * 20, y: 100 + (i % 2 ? 12 : -12)});
    for (let f = 0; f < 4; f++) brush.step(1 / 60);
  }
  const line = ends.slice(20);
  assert.ok(Math.max(...line.map((p) => Math.abs(p.y - 100))) < 4);
  assert.ok(ends.at(-1).x < 580 && ends.at(-1).x > 500);
  brush.lift();
  for (let f = 0; f < 90; f++) brush.step(1 / 60);
  assert.deepEqual(ends.at(-1), {x: 600, y: 88});
  assert.equal(brush.tool, null);
});
