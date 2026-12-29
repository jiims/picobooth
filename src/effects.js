// Face effects. Everything is drawn from the 478 face points, so the live picture, the photos and
// the saved strip all use the same code.
import {cam} from './camera.js';
import {Tracker, facesIn} from './vision.js';
import {smoother} from './smooth.js';

const canvas = (w, h) => Object.assign(document.createElement('canvas'), {width: w, height: h});
const K = '#2a1710', W = '#fffdf6', PINK = '#ff9dbb', RED = '#d93420';

export const EFFECTS = {
  none: 'None', cat: 'Cat', bunny: 'Bunny', bear: 'Bear', hearts: 'Hearts', eyes: 'Big eyes', mouth: 'Big mouth', cheeks: 'Chubby',
};

// The points the effects use, by their number in the face model.
const AT = {top: 10, chin: 152, sideA: 234, sideB: 454, nose: 4, eyeA1: 33, eyeA2: 133, eyeB1: 362, eyeB2: 263, mouthA: 61, mouthB: 291, lipTop: 0, lipLow: 17, cheekA: 50, cheekB: 280, lowA: 207, lowB: 427};
const NAMES = Object.keys(AT);

// Where things are on one face, in pixels. `u` is the width of the face and `turn` its tilt.
function measure(p) {
  const mid = (a, b) => ({x: (a.x + b.x) / 2, y: (a.y + b.y) / 2}), far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  // The picture may be mirrored, so left and right are told apart by where they are.
  const pair = (a, b) => (a.x <= b.x ? [a, b] : [b, a]);
  const eyes = pair(mid(p.eyeA1, p.eyeA2), mid(p.eyeB1, p.eyeB2)), sides = pair(p.sideA, p.sideB);
  const turn = Math.atan2(eyes[1].y - eyes[0].y, eyes[1].x - eyes[0].x);
  // A face turned to the side looks narrow. Its height keeps the size steady.
  const u = Math.max(far(...sides), far(p.top, p.chin) * .72);
  // The highest point of the model is the hairline. Ears belong a little above it.
  const crown = {x: p.top.x + Math.sin(turn) * u * .13, y: p.top.y - Math.cos(turn) * u * .13};
  return {p, u, turn, crown, eyes, sides, cheeks: pair(p.cheekA, p.cheekB), low: pair(p.lowA, p.lowB), mouth: mid(p.lipTop, p.lipLow), far, mid, wide: far(p.mouthA, p.mouthB)};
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

// Magnifies a round patch, most in the middle and not at all at the edge. It is laid down in rings
// from the outside in, which needs nothing but drawImage and so works in every browser.
function bulge(x, source, c, r, much) {
  const rings = Math.min(36, Math.max(10, Math.round(r / 2.5))), {width: w, height: h} = x.canvas;
  for (let i = rings; i > 0; i--) {
    const at = i / rings, s = 1 + (much - 1) * (1 - at * at) ** 2, q = r * at, half = q / s;
    x.save();
    x.beginPath(); x.arc(c.x, c.y, q, 0, 7); x.clip();
    const kx = source.width / w, ky = source.height / h;
    x.drawImage(source, (c.x - half) * kx, (c.y - half) * ky, half * 2 * kx, half * 2 * ky, c.x - q, c.y - q, q * 2, q * 2);
    x.restore();
  }
}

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
  eyes(x, f, source) {
    const r = Math.min(f.u * .27, f.far(...f.eyes) * .5);
    for (const e of f.eyes) bulge(x, source, e, r, 2.3);
  },
  mouth(x, f, source) { bulge(x, source, f.mouth, Math.max(f.wide * .95, f.u * .32), 1.9); },
  cheeks(x, f, source) {
    for (const c of f.low) bulge(x, source, c, f.u * .3, 1.9);
    blush(x, f);
  },
};

// Draws the effect over a picture. `faces` are lists of named points from 0 to 1, and `source` is
// the picture without the effect.
function paint(x, effect, faces, source) {
  const {width: w, height: h} = x.canvas;
  for (const face of faces) {
    x.save();
    DRAW[effect](x, measure(Object.fromEntries(NAMES.map((n) => [n, {x: face[n].x * w, y: face[n].y * h}]))), source);
    x.restore();
  }
}
const named = (points, mirror) => Object.fromEntries(NAMES.map((n) => { const p = points[AT[n]]; return [n, {x: mirror ? 1 - p.x : p.x, y: p.y}]; }));

// A photo with the effect on every face, kept because the filters and borders change more often.
const dressed = new WeakMap();
export function dress(photo, effect) {
  if (!DRAW[effect]) return photo;
  if (!dressed.has(photo)) dressed.set(photo, {});
  return dressed.get(photo)[effect] ??= (async () => {
    const faces = (await facesIn(photo)).map((p) => named(p));
    if (!faces.length) return photo;
    const c = canvas(photo.width, photo.height), x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(photo, 0, 0);
    paint(x, effect, faces, photo);
    return c;
  })();
}

// The effect over the live camera. It has a clear canvas of its own, so the camera stays an ordinary
// video and costs nothing extra when there is no effect.
export class LiveEffect {
  constructor(view = canvas(1, 1), onFail, onReady) {
    this.view = view;
    this.faces = [];
    this.onFail = onFail;
    this.onReady = onReady;
    this.ready = false; // the first time, the face model still has to be downloaded
    this.plain = canvas(1, 1);
  }

  set(effect) {
    this.effect = DRAW[effect] ? effect : null;
    if (this.effect && !this.tracker) {
      this.tracker = new Tracker('faces', {onReady: () => { this.ready = true; this.onReady?.(); }, onFound: (f, at) => this.found(f, at), onFail: () => { this.stop(); this.onFail?.(); }});
      this.loop();
    } else if (!this.effect) this.stop();
    this.stale = true;
  }

  // Keeps each face with its own smoothing by matching it to the nearest one from before.
  found(list, at) {
    const old = this.faces, next = [];
    for (const points of list) {
      const face = named(points, true), size = Math.hypot(face.sideA.x - face.sideB.x, face.sideA.y - face.sideB.y);
      const i = old.findIndex((o) => Math.hypot(o.now.nose.x - face.nose.x, o.now.nose.y - face.nose.y) < size);
      const o = i < 0 ? {smooth: smoother(2, 6)} : old.splice(i, 1)[0];
      const flat = o.smooth(NAMES.flatMap((n) => [face[n].x, face[n].y]), at);
      o.now = Object.fromEntries(NAMES.map((n, k) => [n, {x: flat[k * 2], y: flat[k * 2 + 1]}]));
      o.at = at;
      next.push(o);
    }
    // A face that is missed for a moment keeps its ears.
    this.faces = [...next, ...old.filter((o) => at - o.at < 250)];
    this.stale = true;
  }

  loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    this.tracker.look(performance.now());
    const warps = ['eyes', 'mouth', 'cheeks'].includes(this.effect), fresh = cam.video.currentTime !== this.seen;
    if (!this.stale && !(warps && fresh && this.faces.length)) return;
    this.seen = cam.video.currentTime;
    this.stale = false;
    const {view, plain} = this, w = Math.min(960, cam.width), h = Math.round(w * cam.height / cam.width);
    if (!w) return;
    if (view.width !== w || view.height !== h) { view.width = w; view.height = h; }
    const x = view.getContext('2d');
    x.clearRect(0, 0, w, h);
    if (!this.faces.length) return;
    if (warps) {
      if (plain.width !== w || plain.height !== h) { plain.width = w; plain.height = h; }
      cam.paint(plain.getContext('2d'), w, h);
    }
    paint(x, this.effect, this.faces.map((f) => f.now), plain);
  };

  stop() {
    cancelAnimationFrame(this.raf);
    this.tracker?.stop();
    this.tracker = null;
    this.faces = [];
    this.view.getContext('2d').clearRect(0, 0, this.view.width, this.view.height);
  }
}
