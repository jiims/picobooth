// The fogged glass. The camera shows below it as an ordinary video; this canvas lies on top and
// holds only the fog: a blurred copy of the picture, as thick as `thick` says. Snow lies on the same
// glass and uses the same `thick`, so a drawing stays when people switch between the two.
import {cam} from './camera.js';
import {cover} from './layout.js';
import {Tracker} from './vision.js';
import {Brush} from './brush.js';
import {readHand, breath, steady} from './gestures.js';
import {smoother} from './smooth.js';
import {Snow} from './snow.js';

const canvas = (w, h) => Object.assign(document.createElement('canvas'), {width: w, height: h});
const SIZE = {point: 26, open: 150, fist: 110}, WIDE = 1140, MOST = 1440, LEAST = 760;
let most = MOST; // kept for the visit once a computer turned out to need less

export class Fog {
  constructor(view, {snowy, onTool, onState, onAim}) {
    this.view = view;
    this.snow = new Snow();
    this.snowy = snowy;
    this.x = view.getContext('2d');
    this.thick = canvas(1, 1);
    this.soft = canvas(160, 90);
    this.spare = canvas(160, 90);
    this.onTool = onTool;
    this.onAim = onAim; // where the hand is, from 0 to 1
    this.tool = 'point';
    const draw = (...a) => this.stroke(...a);
    this.finger = new Brush(draw, .03);
    this.pens = new Map(); // one for each finger on the glass
    this.newPen = () => new Brush(draw, .025);
    this.touched = -1e9;
    this.lose();
    this.breath = this.mist = 0;
    this.mouths = [breath(), breath()];
    this.blowing = steady(400); // so saying "oh" does not fog the glass
    this.fit();
    this.fill(1);
    this.sizes = new ResizeObserver(this.fit);
    this.sizes.observe(view);
    addEventListener('resize', this.fit);
    this.mouse();
    onState('loading');
    this.trackers = [
      new Tracker('hands', {
        onReady: () => { if (!this.stopped) onState('ready'); },
        onFail: () => { this.lose(); this.show(null); onState('mouse'); },
        onFound: (found, at) => { if (!this.touching) this.hand(found[0], at); },
      }),
      new Tracker('mouths', {every: 200, onFound: (found, at) => { if (!this.touching) this.mouth(found, at); }}), // without it, the Blow button still works
    ];
    this.last = performance.now();
    this.paceAt = this.last + 1500;
    this.loop();
  }

  // The hand is gone. The next one starts fresh.
  lose() {
    this.finger.lift();
    this.sign = null;
    // Quick to start a line, slow to end one: soon after drawing, a finger that the camera lost for a
    // moment can look like a fist or an open hand, and that must not smudge or wipe the drawing.
    this.read = steady((v, at) => (v === 'point' ? 70 : at - this.drawn < 1200 ? 500 : v ? 250 : 220));
    this.drawn = -1e4;
    this.smooth = null;
    this.handAt = 0;
    this.goal = this.aim = null;
  }

  stop() {
    this.stopped = true;
    cancelAnimationFrame(this.raf);
    this.trackers.forEach((t) => t.stop());
    this.sizes.disconnect();
    removeEventListener('resize', this.fit);
  }

  // As sharp as the screen, up to a limit that small graphics cards manage. A drawing is kept.
  fit = () => {
    const r = this.view.getBoundingClientRect();
    if (!r.width) return;
    const long = Math.max(r.width, r.height), k = Math.min(most / long, devicePixelRatio), w = Math.round(r.width * k), h = Math.round(r.height * k);
    if (w === this.w && h === this.h) return;
    const old = this.thick;
    this.thick = canvas(w, h);
    const t = this.thick.getContext('2d');
    if (Math.abs(Math.log((w / h) / (old.width / old.height))) < .25) t.drawImage(old, 0, 0, w, h);
    else {
      // The phone was turned: the drawing keeps its shape, with fresh fog around it.
      const s = Math.min(w / old.width, h / old.height), ow = old.width * s, oh = old.height * s, x = (w - ow) / 2, y = (h - oh) / 2;
      t.fillStyle = '#fff'; t.fillRect(0, 0, w, h);
      t.clearRect(x, y, ow, oh); t.drawImage(old, x, y, ow, oh);
    }
    for (const c of [this.soft, this.spare]) { c.width = Math.round(160 * w / Math.max(w, h)); c.height = Math.round(160 * h / Math.max(w, h)); }
    this.view.width = this.w = w; this.view.height = this.h = h;
    for (const b of this.brushes) b.tool = null;
    this.seen = null;
  };

  // Fog or snow.
  cover(snowy) { this.snowy = snowy; this.seen = null; this.changed = true; }

  get brushes() { return [...this.pens.values(), this.finger]; }

  // --- changing the fog. Positions are in canvas pixels.
  // Fog is added, never mixed in, so it always ends up perfectly even and leaves no old marks.
  fill(alpha) {
    const t = this.thick.getContext('2d');
    t.globalCompositeOperation = 'lighter';
    t.fillStyle = `rgba(255,255,255,${alpha})`;
    t.fillRect(0, 0, this.w, this.h);
    this.changed = true;
  }

  stroke(tool, from, bend, to) {
    const t = this.thick.getContext('2d'), size = SIZE[tool] * Math.max(this.w, this.h) / WIDE;
    this.changed = true;
    t.globalCompositeOperation = 'destination-out';
    if (tool === 'fist') {
      // A soft smear that never clears the glass fully.
      const {x, y} = to, g = t.createRadialGradient(x, y, 0, x, y, size);
      g.addColorStop(0, 'rgba(0,0,0,.13)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      t.fillStyle = g; t.fillRect(x - size, y - size, size * 2, size * 2);
      return;
    }
    t.lineCap = t.lineJoin = 'round';
    t.lineWidth = size;
    t.beginPath(); t.moveTo(from.x, from.y); t.quadraticCurveTo(bend.x, bend.y, to.x, to.y + .01); t.stroke();
    if (this.snowy) { this.snow.fit(this.w, this.h); this.snow.crumble(t, to, size); }
  }

  blow() { this.breath = 1; }

  // --- the mouse, a pen or a finger on a touch screen
  mouse() {
    const at = (e) => {
      const r = this.view.getBoundingClientRect();
      return {x: (e.clientX - r.left) * this.w / r.width, y: (e.clientY - r.top) * this.h / r.height};
    };
    const {pens, view} = this;
    view.addEventListener('pointerdown', (e) => {
      view.setPointerCapture(e.pointerId);
      pens.get(e.pointerId)?.finish();
      const pen = this.newPen();
      pen.held = true;
      pens.set(e.pointerId, pen);
      pen.to(this.tool, at(e));
      this.touch(e);
    });
    view.addEventListener('pointermove', (e) => { const pen = pens.get(e.pointerId); if (pen?.held) { pen.to(this.tool, at(e)); this.touch(e); } });
    for (const n of ['pointerup', 'pointercancel']) view.addEventListener(n, (e) => { const pen = pens.get(e.pointerId); if (pen) { pen.held = false; pen.lift(); this.touch(e); } });
  }

  // The camera sees the hand that is drawing on a phone. It mustn't draw a second line, or fog the
  // glass, so the camera is only looked at again a moment after the last touch.
  touch(e) {
    if (e.pointerType === 'mouse') return;
    this.touched = performance.now();
    this.lose();
    this.show(null);
  }

  get touching() { return performance.now() - this.touched < 1500; }

  // --- the camera. Points come from the picture as filmed, so they are mirrored here.
  place(p) {
    const {width: w, height: h} = cam, [sx, sy, sw, sh] = cover(w, h, this.w, this.h);
    return {x: ((1 - p.x) * w - sx) * this.w / sw, y: (p.y * h - sy) * this.h / sh};
  }

  hand(h, at) {
    // A hand may be missed for a moment, in a fast move for example, without ending the line.
    if (!h) { if (this.handAt && at - this.handAt > 250) { this.lose(); this.show(null); } return; }
    this.handAt = at;
    const seen = readHand(h.world, this.sign), sign = this.read(seen, at);
    this.sign = sign;
    if (seen === 'point' && sign === 'point') this.drawn = at;
    // Unsure in the middle of something: wait where it is, so the line goes on from there.
    if (sign && seen !== sign) return;
    if (!sign) this.finger.lift();
    // Drawing aims with the fingertip, the rest with the middle of the hand.
    const whole = sign === 'open' || sign === 'fist';
    if (whole !== this.whole) { this.whole = whole; this.smooth = null; }
    const p = this.place(h.points[whole ? 9 : 8]), k = WIDE / this.w;
    this.smooth ??= smoother(1.6, .012);
    const [x, y] = this.smooth([p.x * k, p.y * k], at);
    this.goal = {x: x / k / this.w, y: y / k / this.h};
    if (sign) this.finger.to(sign, {x: x / k, y: y / k});
    this.show(this.breath > 0 ? 'blow' : sign);
  }

  // The cursor glides after the hand just like the brush does.
  point(dt) {
    if (!this.goal) { if (this.pointing) { this.pointing = false; this.onAim?.(null); } return; }
    if (!this.aim) this.aim = {...this.goal};
    const k = 1 - Math.exp(-dt / .045);
    for (const d of ['x', 'y']) this.aim[d] += (this.goal[d] - this.aim[d]) * k;
    this.pointing = true;
    this.onAim?.(this.aim);
  }

  mouth(mouths, at) {
    if (!this.blowing(mouths.slice(0, 2).map((m, i) => this.mouths[i](m)).includes(true), at)) return;
    this.breath = Math.max(this.breath, .35);
    this.show('blow');
  }

  show(tool) { if (tool !== this.shown) { this.shown = tool; this.onTool(tool); } }

  // When the screen can't keep up, the fog is drawn a little smaller. It is soft anyway.
  pace(ms, now) {
    if (ms > 200) return; // the tab was in the background
    this.took = this.took ? this.took + (ms - this.took) * .05 : ms;
    if (now < this.paceAt || this.pens.size) return; // never in the middle of a line
    this.paceAt = now + 1000;
    if (this.took > 21 && most > LEAST) { most = Math.max(LEAST, Math.round(Math.min(most, Math.max(this.w, this.h)) * .75)); this.took = 0; this.fit(); }
  }

  loop = () => {
    if (this.stopped) return;
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now(), dt = Math.min(.1, (now - this.last) / 1000), {video} = cam;
    this.pace(now - this.last, now);
    this.last = now;
    for (const b of this.brushes) b.step(dt);
    this.point(dt);
    for (const [id, pen] of this.pens) if (!pen.held && !pen.tool) this.pens.delete(id);
    if (this.snowy) { this.snow.fit(this.w, this.h); this.snow.step(dt, this.breath > 0, this.thick); }
    if (this.breath > 0) { this.fill(dt * 1.8); this.breath -= dt; }
    // Old strokes mist over again in about half a minute.
    this.mist += dt * 7;
    if (this.mist >= 1) { this.fill(Math.floor(this.mist) / 255); this.mist %= 1; }
    const fresh = cam.on && video.readyState >= 2 && video.currentTime !== this.seen;
    if (fresh) { this.seen = video.currentTime; this.blur(); }
    if (!this.touching) for (const t of this.trackers) t.look(now);
    if (fresh || this.changed || this.snowy) this.draw();
  };

  // A small copy, spread out a few times by laying shifted copies over each other. It is smooth
  // enough to be stretched over the whole screen, and quick in every browser.
  blur() {
    let from = this.soft, to = this.spare;
    const {width: w, height: h} = from, x = from.getContext('2d');
    x.imageSmoothingQuality = 'high';
    cam.paint(x, w, h);
    for (const d of [1.5, 2.5, 3.5, 4.5, 2.5]) {
      const t = to.getContext('2d');
      t.globalAlpha = 1;
      t.drawImage(from, 0, 0);
      [[-d, -d], [d, -d], [-d, d], [d, d]].forEach(([a, b], i) => { t.globalAlpha = 1 / (i + 2); t.drawImage(from, a, b); });
      t.globalAlpha = 1;
      [from, to] = [to, from];
    }
    [this.soft, this.spare] = [from, to];
    if (this.snowy) return; // the snow has its own white
    const s = from.getContext('2d');
    s.fillStyle = 'rgba(229,238,243,.64)';
    s.fillRect(0, 0, w, h);
  }

  draw() {
    const {x, w, h} = this;
    this.changed = false;
    x.imageSmoothingQuality = 'high';
    if (this.snowy) return this.snow.draw(x, this.soft, this.thick);
    x.globalCompositeOperation = 'copy';
    x.drawImage(this.soft, 0, 0, w, h);
    x.globalCompositeOperation = 'destination-in';
    x.drawImage(this.thick, 0, 0);
  }

  // The camera and the fog together, for saving.
  picture() {
    const k = 1920 / Math.max(this.w, this.h), c = canvas(Math.round(this.w * k), Math.round(this.h * k)), x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    cam.paint(x, c.width, c.height);
    x.drawImage(this.view, 0, 0, c.width, c.height);
    return c;
  }
}
