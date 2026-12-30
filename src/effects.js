// Face effects, and one for hands. Everything on a face is drawn from the 478 face points, so the live
// picture, the photos and the saved strip all use the same code.
import {cam} from './camera.js';
import {Tracker, facesIn, handsIn} from './vision.js';
import {palms} from './gestures.js';
import {LivePairs, paintPair, sixSevenFont} from './sixseven.js';
import {smoother} from './smooth.js';
import {warp} from './warp.js';

const canvas = (w, h) => Object.assign(document.createElement('canvas'), {width: w, height: h});
const K = '#2a1710', W = '#fffdf6', PINK = '#ff9dbb', RED = '#d93420';

export const EFFECTS = {
  none: 'None', cat: 'Cat', bunny: 'Bunny', bear: 'Bear', hearts: 'Hearts', nerd: 'Nerd', sixseven: '6 7', eyes: 'Big eyes', mouth: 'Big mouth',
};

// The points the effects use, by their number in the face model.
const AT = {top: 10, chin: 152, sideA: 234, sideB: 454, nose: 4, eyeA1: 33, eyeA2: 133, eyeB1: 362, eyeB2: 263, mouthA: 61, mouthB: 291, lipTop: 0, lipLow: 17, gum: 13, cheekA: 50, cheekB: 280};
// The outer edge of the lips, all the way round.
const OUTER = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185];
// The edge of the face, the edge of each eye with its lids, and spots that are nearly always skin.
const RING = [10, 109, 103, 54, 162, 234, 132, 172, 150, 148, 152, 377, 379, 397, 361, 454, 389, 284, 332, 338];
const LID_A = [130, 247, 30, 29, 27, 28, 56, 190, 243, 112, 26, 22, 23, 24, 110, 25, 25, 25, 25, 25];
const LID_B = [359, 467, 260, 259, 257, 258, 286, 414, 463, 341, 256, 252, 253, 254, 339, 255, 255, 255, 255, 255];
const SKIN = [50, 280, 205, 425, 101, 330, 36, 266, 187, 411, 117, 346, 118, 347, 123, 352, 195, 5, 147, 376];
const LISTS = {r: RING, a: LID_A, b: LID_B, s: SKIN};
for (const [k, list] of Object.entries(LISTS)) list.forEach((n, i) => { AT[k + i] = n; });
OUTER.forEach((n, i) => { AT[`o${i}`] = n; });
const NAMES = Object.keys(AT);

// Where things are on one face, in pixels. `u` is the width of the face and `turn` its tilt.
function measure(p) {
  const mid = (a, b) => ({x: (a.x + b.x) / 2, y: (a.y + b.y) / 2}), far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const list = (k) => LISTS[k].map((_, i) => p[k + i]);
  // The picture may be mirrored, so left and right are told apart by where they are.
  const pair = (a, b) => (a.x <= b.x ? [a, b] : [b, a]);
  const eyes = pair(mid(p.eyeA1, p.eyeA2), mid(p.eyeB1, p.eyeB2)), sides = pair(p.sideA, p.sideB);
  const turn = Math.atan2(eyes[1].y - eyes[0].y, eyes[1].x - eyes[0].x);
  // A face turned to the side looks narrow. Its height keeps the size steady.
  const u = Math.max(far(...sides), far(p.top, p.chin) * .72);
  // The highest point of the model is the hairline. Ears belong a little above it.
  const crown = {x: p.top.x + Math.sin(turn) * u * .13, y: p.top.y - Math.cos(turn) * u * .13};
  return {p, u, turn, crown, eyes, sides, cheeks: pair(p.cheekA, p.cheekB), outer: OUTER.map((_, i) => p[`o${i}`]), ring: list('r'), lids: pair(p.eyeA1, p.eyeB1)[0] === p.eyeA1 ? [list('a'), list('b')] : [list('b'), list('a')], skin: list('s'), mouth: mid(p.lipTop, p.lipLow), far, mid, wide: far(p.mouthA, p.mouthB)};
}

// Draws with the face as the ruler: 1 is the width of the face, and up is up for the face.
function on(x, f, at, draw) {
  x.save();
  x.translate(at.x, at.y); x.rotate(f.turn); x.scale(f.u, f.u);
  x.lineCap = x.lineJoin = 'round';
  draw();
  x.restore();
}
const shape = (x, d, fill, line = .022) => {
  const p = new Path2D(d);
  if (fill) { x.fillStyle = fill; x.fill(p); }
  if (line) { x.strokeStyle = K; x.lineWidth = line; x.stroke(p); }
};
const both = (x, draw) => { for (const s of [-1, 1]) { x.save(); x.scale(s, 1); draw(); x.restore(); } };
const oval = (x, cx, cy, rx, ry, fill, line = 0) => {
  x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, 7);
  x.fillStyle = fill; x.fill();
  if (line) { x.strokeStyle = K; x.lineWidth = line; x.stroke(); }
};
const blush = (x, f) => { for (const c of f.cheeks) on(x, f, c, () => { x.globalAlpha *= .55; oval(x, 0, .03, .1, .062, PINK); }); };
const heart = (x, cx, cy, s, fill, line = .02) => {
  x.save(); x.translate(cx, cy); x.scale(s, s);
  shape(x, 'M0 .5C-.72 0-.66-.55-.3-.55-.14-.55-.04-.44 0-.33 .04-.44 .14-.55 .3-.55 .66-.55 .72 0 0 .5Z', fill, line / s);
  x.restore();
};
const whiskers = (x, f) => on(x, f, f.p.nose, () => both(x, () => {
  // A pale line under the dark one, so they show on any skin and beard.
  for (const [colour, w] of [[W, .034], [K, .016]]) {
    x.strokeStyle = colour; x.lineWidth = w;
    for (const [y, end] of [[-.01, -.07], [.045, .045], [.1, .16]]) { x.beginPath(); x.moveTo(.2, y); x.lineTo(.5, end); x.stroke(); }
  }
}));

const DRAW = {
  cat(x, f) {
    on(x, f, f.crown, () => both(x, () => {
      shape(x, 'M.12-.1C.16-.3 .33-.5 .42-.52 .5-.48 .56-.2 .52.06 .42-.06 .28-.12 .12-.1Z', W);
      shape(x, 'M.25-.15C.28-.27 .36-.38 .41-.4 .45-.35 .47-.2 .46-.07 .4-.12 .33-.15 .25-.15Z', PINK, 0);
    }));
    blush(x, f);
    whiskers(x, f);
    on(x, f, f.p.nose, () => shape(x, 'M-.055-.03Q0-.06 .055-.03 .05.02 0 .05-.05.02-.055-.03Z', '#ff7f9f', .014));
  },
  bunny(x, f) {
    on(x, f, f.crown, () => both(x, () => {
      x.translate(.21, -.06); x.rotate(.14);
      oval(x, 0, -.36, .125, .4, W, .022);
      oval(x, 0, -.35, .062, .29, PINK);
    }));
    blush(x, f);
    on(x, f, f.p.nose, () => shape(x, 'M-.05-.03Q0-.055 .05-.03 .045.015 0 .045-.045.015-.05-.03Z', '#ff7f9f', .014));
  },
  bear(x, f) {
    on(x, f, f.crown, () => both(x, () => {
      oval(x, .38, -.07, .2, .2, '#a8683a', .022);
      oval(x, .38, -.06, .11, .11, '#f0c79a');
    }));
    blush(x, f);
    on(x, f, f.p.nose, () => { oval(x, 0, .0, .075, .052, K); oval(x, -.022, -.018, .018, .01, W); });
  },
  hearts(x, f) {
    on(x, f, f.crown, () => {
      for (const [cx, cy, s, r, c] of [[-.5, .02, .15, -.5, PINK], [-.29, -.17, .19, -.25, RED], [0, -.26, .25, 0, '#ff6f96'], [.29, -.17, .19, .25, RED], [.5, .02, .15, .5, PINK]]) {
        x.save(); x.translate(cx, cy); x.rotate(r); heart(x, 0, 0, s, c); x.restore();
      }
    });
    for (const c of f.cheeks) on(x, f, c, () => heart(x, 0, .03, .13, '#ff6f96', 0));
  },
  // Erm, actually: thick glasses, two buck teeth and a raised finger.
  nerd(x, f) {
    const BLACK = '#17120f', apart = Math.max(.17, f.far(...f.eyes) / f.u / 2);
    on(x, f, f.p.gum, () => both(x, () => shape(x, 'M.002-.012H.074Q.082.06 .07.098 .062.112 .038.112 .012.112 .004.1Z', '#fffef8', .013)));
    on(x, f, f.mid(...f.eyes), () => {
      both(x, () => {
        const lens = new Path2D('M-.15-.105C-.08-.135 .1-.14 .165-.105 .19-.03 .17.07 .12.115 .06.15-.05.15-.1.11-.15.06-.17-.04-.15-.105Z');
        x.save();
        x.translate(apart + .015, .02); x.scale(1.17, 1.2);
        x.fillStyle = 'rgba(255,255,255,.12)'; x.fill(lens);
        x.strokeStyle = BLACK; x.lineWidth = .034; x.stroke(lens);
        // The heavy top of the frame, and the arm that goes back to the ear.
        x.lineWidth = .052; x.beginPath(); x.moveTo(-.145, -.108); x.quadraticCurveTo(.02, -.145, .175, -.108); x.stroke();
        x.lineWidth = .036; x.beginPath(); x.moveTo(.18, -.09); x.lineTo(Math.max(.2, .43 - apart), -.075); x.stroke();
        x.restore();
      });
      x.strokeStyle = BLACK; x.lineWidth = .036;
      x.beginPath(); x.moveTo(-apart + .15, -.04); x.quadraticCurveTo(0, -.09, apart - .15, -.04); x.stroke();
    });
    // The hand floats beside the chin, on the side where there is room for it.
    const side = f.sides[1].x + f.u * .66 > x.canvas.width ? -1 : 1;
    on(x, f, f.mouth, () => {
      x.translate(side * .8, .0); x.scale(side * 1.2, 1.2); x.rotate(.1);
      const skin = '#ffc93c', dark = '#c47a12', line = (d, w = .018) => { x.strokeStyle = dark; x.lineWidth = w; x.stroke(new Path2D(d)); };
      const part = (d) => { const p = new Path2D(d); x.fillStyle = skin; x.fill(p); x.strokeStyle = dark; x.lineWidth = .018; x.stroke(p); };
      part('M-.17-.02C-.18.12-.15.24-.04.27 .08.3 .2.26 .22.12 .23.04 .2-.04 .16-.06L-.1-.08Z');
      part('M-.165.02V-.34C-.165-.43-.04-.43-.04-.34V.02Z');
      for (const cx of [.2, .115, .025]) part(`M${cx - .055} .03V-.04C${cx - .055}-.12 ${cx + .055}-.12 ${cx + .055}-.04V.07C${cx + .055}.13 ${cx - .055}.13 ${cx - .055}.07Z`);
      part('M-.17.03C-.12-.02-.02.02.06.055 .12.085 .09.155.02.145-.03.14-.06.13-.08.14');
      line('M-.13-.355C-.12-.37-.09-.37-.08-.355', .012);
    });
  },
};
const HANDS = 'sixseven'; // reads hands instead of faces
const WARPS = ['eyes', 'mouth'], known = (effect) => WARPS.includes(effect) || effect in DRAW || effect === HANDS;

// Draws the effect over a picture. `faces` are lists of named points from 0 to 1, and `source` is
// the picture without the effect, which `mirror` says to flip.
function paint(x, effect, faces, source, mirror, fine) {
  const {width: w, height: h} = x.canvas;
  const all = faces.map((face) => measure(Object.fromEntries(NAMES.map((n) => [n, {x: face[n].x * w, y: face[n].y * h}]))));
  if (WARPS.includes(effect)) {
    const made = warp(source, mirror, effect, all, w, h, fine);
    if (made) x.drawImage(made, 0, 0);
    return;
  }
  for (const f of all) { x.save(); DRAW[effect](x, f); x.restore(); }
}
const named = (points, mirror) => Object.fromEntries(NAMES.map((n) => { const p = points[AT[n]]; return [n, {x: mirror ? 1 - p.x : p.x, y: p.y}]; }));

// The 6 7 hands in a photo. Hands that move are blurred in it, so what the live picture showed at that
// moment counts when nothing is found.
const noted = new WeakMap();
export async function sixSevensIn(photo) {
  const pairs = palms(await handsIn(photo), photo.width / photo.height);
  return pairs.length ? pairs : noted.get(photo) || [];
}

// A photo with the effect on every face, kept because the filters and borders change more often.
const dressed = new WeakMap();
export function dress(photo, effect) {
  if (!known(effect)) return photo;
  if (!dressed.has(photo)) dressed.set(photo, {});
  return dressed.get(photo)[effect] ??= (async () => {
    const faces = effect === HANDS ? await sixSevensIn(photo) : (await facesIn(photo)).map((p) => named(p));
    if (!faces.length) return photo;
    const c = canvas(photo.width, photo.height), x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(photo, 0, 0);
    if (effect === HANDS) { await sixSevenFont(); for (const pair of faces) paintPair(x, pair); } else paint(x, effect, faces, photo, false, true);
    return c;
  })();
}

// The effect over the live camera. It has a clear canvas of its own, so the camera stays an ordinary
// video and costs nothing extra when there is no effect.
let most = 960; // how wide a changed face is drawn, kept for the next time

export class LiveEffect {
  constructor(view = canvas(1, 1), onFail, onReady) {
    this.view = view;
    this.kept = canvas(1, 1);
    this.faces = [];
    this.pairs = new LivePairs();
    this.onFail = onFail;
    this.onReady = onReady;
    this.ready = false; // the first time, the face model still has to be downloaded
  }

  set(effect) {
    this.effect = known(effect) ? effect : null;
    const kind = this.effect === HANDS ? 'pairs' : 'faces';
    if (this.tracker && this.tracker.kind !== kind) this.stop();
    if (this.effect && !this.tracker) {
      this.ready = false;
      if (kind === 'pairs') sixSevenFont();
      this.tracker = new Tracker(kind, {onTake: () => this.take(), onReady: () => { this.ready = true; this.onReady?.(); }, onFound: (f, at) => this.found(f, at), onFail: () => { this.stop(); this.onFail?.(); }});
      this.loop();
    } else if (!this.effect) this.stop();
    this.stale = true;
  }

  // Keeps each face with its own smoothing by matching it to the nearest one from before.
  found(list, at) {
    if (this.effect === HANDS) return this.foundHands(list, at);
    const old = this.faces, next = [], warps = WARPS.includes(this.effect);
    for (const points of list) {
      const face = named(points, true), size = Math.hypot(face.sideA.x - face.sideB.x, face.sideA.y - face.sideB.y);
      const i = old.findIndex((o) => Math.hypot(o.now.nose.x - face.nose.x, o.now.nose.y - face.nose.y) < size);
      const o = i < 0 ? {smooth: warps ? smoother(6, 20) : smoother(2, 6)} : old.splice(i, 1)[0];
      const flat = o.smooth(NAMES.flatMap((n) => [face[n].x, face[n].y]), at);
      o.now = Object.fromEntries(NAMES.map((n, k) => [n, {x: flat[k * 2], y: flat[k * 2 + 1]}]));
      o.at = at;
      next.push(o);
    }
    // A face that is missed for a moment keeps its ears.
    this.faces = [...next, ...old.filter((o) => at - o.at < 250)];
    this.stale = true;
    if (warps) this.draw();
  }

  foundHands(list, at) {
    const flip = (points) => points.map((p) => ({...p, x: 1 - p.x})), turn = (points) => points.map((p) => ({...p, x: -p.x}));
    this.pairs.found(list.map(({points, world}) => ({points: flip(points), world: turn(world)})), cam.width / cam.height, at);
  }

  // Remembers the numbers that are on screen for the photo that was just taken.
  note(photo) {
    if (this.effect !== HANDS) return;
    const now = this.pairs.shown(performance.now()).map((o) => o.now);
    if (now.length) noted.set(photo, now);
  }

  // Keeps the camera picture that is about to be searched. A changed face is drawn from that same
  // picture, so the cut always sits exactly on the lips, however fast the face moves.
  take() {
    if (!WARPS.includes(this.effect)) return;
    // Sharper than the screen needs, because the eyes and the mouth are made much bigger.
    const w = Math.min(Math.round(most * 4 / 3), cam.width), h = Math.round(w * cam.height / cam.width), {kept} = this;
    if (kept.width !== w || kept.height !== h) { kept.width = w; kept.height = h; }
    kept.getContext('2d').drawImage(cam.video, 0, 0, w, h);
  }

  // When the screen can't keep up, a changed face is drawn a little smaller. Photos never are.
  pace(now, warps) {
    const ms = now - this.last;
    this.last = now;
    if (!warps || !this.faces.length || !(ms < 200)) { this.took = 0; this.paceAt = now + 700; return; }
    this.took = this.took ? this.took + (ms - this.took) * .06 : ms;
    if (now < this.paceAt) return;
    this.paceAt = now + 700;
    if (this.took > 21 && most > 400) { most = Math.max(400, Math.round(most * .75)); this.took = 0; }
  }

  loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    this.tracker.look(performance.now());
    const warps = WARPS.includes(this.effect);
    this.pace(performance.now(), warps);
    // The numbers pop and shrink by themselves, so they are drawn until they are gone.
    if (this.pairs.list.length) this.stale = true;
    if (this.stale && !warps) this.draw();
  };

  draw() {
    this.stale = false;
    const {view, kept} = this, warps = WARPS.includes(this.effect), w = Math.min(warps ? most : 960, cam.width), h = Math.round(w * cam.height / cam.width);
    if (!w) return;
    if (view.width !== w || view.height !== h) { view.width = w; view.height = h; }
    const x = view.getContext('2d');
    x.clearRect(0, 0, w, h);
    if (this.effect === HANDS) return this.pairs.draw(x, performance.now());
    if (!this.faces.length) return;
    if (warps) { x.save(); x.translate(w, 0); x.scale(-1, 1); x.drawImage(kept, 0, 0, w, h); x.restore(); }
    paint(x, this.effect, this.faces.map((f) => f.now), kept, true);
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.tracker?.stop();
    this.tracker = null;
    this.faces = [];
    this.pairs.list = [];
    this.view.getContext('2d').clearRect(0, 0, this.view.width, this.view.height);
  }
}
