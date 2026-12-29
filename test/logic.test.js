import test from 'node:test';
import assert from 'node:assert/strict';
import {layout, cover} from '../src/layout.js';
import {FILTERS, applyMatrix} from '../src/filters.js';
import {Brush} from '../src/brush.js';
import {readHand, breath, steady} from '../src/gestures.js';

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
test('hands', () => {
  assert.equal(readHand(hand(1, 1, 1, 1)), 'open');
  assert.equal(readHand(hand(1, 0, 0, 0)), 'point');
  assert.equal(readHand(hand(0, 0, 0, 0)), 'fist');
  assert.equal(readHand(hand(0, 0, 1, 1)), null);
});

test('blowing is a change from the resting mouth', () => {
  const calm = breath();
  for (let i = 0; i < 20; i++) assert.ok(!calm({mouthPucker: .1}));
  assert.ok(calm({mouthPucker: .9}));
  assert.ok(!calm({mouthPucker: .1}));
  assert.ok(calm({mouthPucker: .1, mouthFunnel: .5, jawOpen: .4}));
  // laughing
  assert.ok(!calm({jawOpen: .8, mouthSmileLeft: .7, mouthSmileRight: .7, mouthFunnel: .4}));

  // a face that looks puckered all the time, as some do
  const pouty = breath();
  for (let i = 0; i < 20; i++) assert.ok(!pouty({mouthPucker: .99, mouthFunnel: .08}));
  assert.ok(pouty({mouthPucker: .99, mouthFunnel: .5}));
});

test('one odd frame does not change the gesture', () => {
  const s = steady(3);
  ['open', 'open', 'open'].forEach(s);
  assert.equal(s('fist'), 'open');
  assert.equal(s('open'), 'open');
  s('fist'); s('fist');
  assert.equal(s('fist'), 'fist');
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
