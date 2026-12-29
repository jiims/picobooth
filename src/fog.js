// The fogged glass. The camera shows below it as an ordinary video; this canvas lies on top and
// holds only the fog: a blurred copy of the picture, as thick as `thick` says.
import {cam} from './camera.js';
import {cover} from './layout.js';
import {Tracker} from './vision.js';
import {Brush} from './brush.js';
import {readHand, breath, steady} from './gestures.js';

const canvas = (w, h) => Object.assign(document.createElement('canvas'), {width: w, height: h});
const SIZE = {point: 26, open: 150, fist: 110}, WIDE = 1140, MOST = 1440;

export class Fog {
  constructor(view, {onTool, onState}) {
    this.view = view;
    this.x = view.getContext('2d');
    this.thick = canvas(1, 1);
    this.soft = canvas(160, 90);
    this.spare = canvas(160, 90);
    this.onTool = onTool;
    this.tool = 'point';
    const draw = (...a) => this.stroke(...a);
    this.hands = [1, 2].map(() => ({...this.newHand(), brush: new Brush(draw, .06)}));
    this.pen = new Brush(draw, .025);
    this.breath = this.mist = 0;
    this.mouths = [breath(), breath()];
    this.blowing = steady(4); // about half a second, so saying "oh" does not fog the glass
    this.fit();
    this.fill(1);
    this.sizes = new ResizeObserver(this.fit);
    this.sizes.observe(view);
    addEventListener('resize', this.fit);
    this.mouse();
    onState('loading');
    this.tracker = new Tracker({
      onReady: () => { if (!this.stopped) onState('ready'); },
      onFail: () => { if (!this.stopped) { this.show(null); onState('mouse'); } },
      onFound: (found) => this.found(found),
    });
    this.last = performance.now();
    this.loop();
  }

  newHand() { return {read: steady(3), palm: null, lost: 0}; }

  stop() {
    this.stopped = true;
    cancelAnimationFrame(this.raf);
    this.tracker.stop();
    this.sizes.disconnect();
    removeEventListener('resize', this.fit);
  }

  // As sharp as the screen, up to a limit that small graphics cards manage. A drawing is kept.
  fit = () => {
    const r = this.view.getBoundingClientRect();
    if (!r.width) return;
    const w = Math.round(Math.min(MOST, r.width * devicePixelRatio)), h = Math.round(w * r.height / r.width);
    if (w === this.w && h === this.h) return;
    const old = this.thick;
    this.thick = canvas(w, h);
    this.thick.getContext('2d').drawImage(old, 0, 0, w, h);
    this.view.width = this.w = w; this.view.height = this.h = h;
    for (const b of this.brushes) b.tool = null;
    this.seen = null;
  };

  get brushes() { return [this.pen, ...this.hands.map((h) => h.brush)]; }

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
    const t = this.thick.getContext('2d'), size = SIZE[tool] * this.w / WIDE;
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
  }

  blow() { this.breath = 1; }

  // --- the mouse, a pen or a finger on a touch screen
  mouse() {
    let down = false;
    const at = (e) => {
      const r = this.view.getBoundingClientRect();
      return {x: (e.clientX - r.left) * this.w / r.width, y: (e.clientY - r.top) * this.h / r.height};
    };
    this.view.addEventListener('pointerdown', (e) => { down = true; this.view.setPointerCapture(e.pointerId); this.pen.to(this.tool, at(e)); });
    this.view.addEventListener('pointermove', (e) => { if (down) this.pen.to(this.tool, at(e)); });
    for (const n of ['pointerup', 'pointercancel']) this.view.addEventListener(n, () => { down = false; this.pen.lift(); });
  }

  // --- the camera. Points come from the picture as filmed, so they are mirrored here.
  place(p) {
    const {width: w, height: h} = cam, [sx, sy, sw, sh] = cover(w, h, this.w, this.h);
    return {x: ((1 - p.x) * w - sx) * this.w / sw, y: (p.y * h - sy) * this.h / sh};
  }

  found({hands, mouths}) {
    const seen = hands.map((p) => ({p, tool: readHand(p), c: this.place(p[9])}));
    let shown = null;
    for (const h of this.hands) {
      // Follow the nearest hand, so two hands don't swap places.
      seen.sort((a, b) => h.palm ? Math.hypot(a.c.x - h.palm.x, a.c.y - h.palm.y) - Math.hypot(b.c.x - h.palm.x, b.c.y - h.palm.y) : 0);
      const f = seen.shift();
      if (!f) {
        if (++h.lost > 4) { h.brush.lift(); Object.assign(h, this.newHand()); }
        continue;
      }
      const tool = h.read(f.tool);
      if (tool) h.brush.to(tool, tool === 'point' ? this.place(f.p[8]) : f.c); else h.brush.lift();
      Object.assign(h, {palm: f.c, lost: 0});
      shown ??= tool;
    }
    if (mouths && this.blowing(mouths.map((m, i) => this.mouths[i](m)).includes(true))) this.breath = Math.max(this.breath, .35);
    this.show(this.breath > 0 ? 'blow' : shown);
  }

  show(tool) { if (tool !== this.shown) { this.shown = tool; this.onTool(tool); } }

  loop = () => {
    if (this.stopped) return;
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now(), dt = Math.min(.1, (now - this.last) / 1000), {video} = cam;
    this.last = now;
    for (const b of this.brushes) b.step(dt);
    if (this.breath > 0) { this.fill(dt * 1.8); this.breath -= dt; }
    // Old strokes mist over again in about half a minute.
    this.mist += dt * 7;
    if (this.mist >= 1) { this.fill(Math.floor(this.mist) / 255); this.mist %= 1; }
    const fresh = cam.on && video.readyState >= 2 && video.currentTime !== this.seen;
    if (fresh) { this.seen = video.currentTime; this.blur(); this.tracker.look(now); }
    if (fresh || this.changed) this.draw();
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
    const s = from.getContext('2d');
    s.fillStyle = 'rgba(229,238,243,.64)';
    s.fillRect(0, 0, w, h);
  }

  draw() {
    const {x, w, h} = this;
    this.changed = false;
    x.imageSmoothingQuality = 'high';
    x.globalCompositeOperation = 'copy';
    x.drawImage(this.soft, 0, 0, w, h);
    x.globalCompositeOperation = 'destination-in';
    x.drawImage(this.thick, 0, 0);
  }

  // The camera and the fog together, for saving.
  picture() {
    const c = canvas(1920, Math.round(1920 * this.h / this.w)), x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    cam.paint(x, c.width, c.height);
    x.drawImage(this.view, 0, 0, c.width, c.height);
    return c;
  }
}
