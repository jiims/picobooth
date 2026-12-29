// The fogged glass. A canvas holds how thick the fog is everywhere; hands, the mouse and breath
// change it, and the picture behind shows wherever it is thin.
import {cam} from './camera.js';
import {cover} from './layout.js';
import {loadHands, loadFace, tick} from './vision.js';
import {readHand, breath, steady} from './gestures.js';

const canvas = (w, h) => Object.assign(document.createElement('canvas'), {width: w, height: h});
const SIZE = {point: 26, open: 150, fist: 110};

export class Fog {
  constructor(view, {onTool, onState}) {
    this.view = view;
    this.x = view.getContext('2d');
    this.w = view.width; this.h = view.height;
    this.thick = canvas(this.w / 2, this.h / 2);
    this.layer = canvas(this.w, this.h);
    this.tiny = [canvas(96, 56), canvas(28, 16), canvas(96, 56)];
    this.onTool = onTool; this.onState = onState;
    this.tool = 'point';
    this.hands = [this.newHand(), this.newHand()];
    this.drips = [];
    this.breath = 0;
    this.mouths = [breath(), breath()];
    this.blowing = steady(4); // about half a second, so saying "oh" does not fog the glass
    this.fill(1);
    this.last = this.haze = this.faceAt = performance.now();
    this.mouse();
    this.load();
    this.loop();
  }

  newHand() { return {read: steady(3), at: null, tool: null, lost: 0}; }

  async load() {
    this.onState('loading');
    try {
      this.hand = await loadHands();
      this.onState('ready');
    } catch { return this.onState('mouse'); }
    try { this.face = await loadFace(); } catch { /* the Blow button still works */ }
  }

  stop() { cancelAnimationFrame(this.raf); this.stopped = true; }

  // --- changing the fog. Positions are in view pixels; `thick` is half that size.
  fill(alpha) {
    const t = this.thick.getContext('2d');
    t.globalCompositeOperation = 'source-over';
    t.fillStyle = `rgba(255,255,255,${alpha})`;
    t.fillRect(0, 0, this.thick.width, this.thick.height);
  }

  stroke(tool, a, b) {
    const t = this.thick.getContext('2d'), size = SIZE[tool] / 2;
    t.globalCompositeOperation = 'destination-out';
    if (tool === 'fist') {
      // A soft smear that never clears the glass fully.
      const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 14));
      for (let i = 1; i <= n; i++) {
        const x = (a.x + (b.x - a.x) * i / n) / 2, y = (a.y + (b.y - a.y) * i / n) / 2;
        const g = t.createRadialGradient(x, y, 0, x, y, size);
        g.addColorStop(0, 'rgba(0,0,0,.13)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        t.fillStyle = g; t.fillRect(x - size, y - size, size * 2, size * 2);
      }
      return;
    }
    t.lineCap = t.lineJoin = 'round';
    t.lineWidth = size;
    t.beginPath(); t.moveTo(a.x / 2, a.y / 2); t.lineTo(b.x / 2, b.y / 2 + .01); t.stroke();
    if (tool === 'point' && Math.random() < .012 && this.drips.length < 8) {
      this.drips.push({x: b.x, y: b.y, left: 60 + Math.random() * 150, v: 22 + Math.random() * 30});
    }
  }

  blow() { this.breath = 1; }

  // --- the mouse, a pen or a finger on a touch screen
  mouse() {
    let from = null;
    const at = (e) => {
      const r = this.view.getBoundingClientRect();
      return {x: (e.clientX - r.left) * this.w / r.width, y: (e.clientY - r.top) * this.h / r.height};
    };
    this.view.addEventListener('pointerdown', (e) => { from = at(e); this.view.setPointerCapture(e.pointerId); this.stroke(this.tool, from, from); });
    this.view.addEventListener('pointermove', (e) => { if (from) { const to = at(e); this.stroke(this.tool, from, to); from = to; } });
    for (const n of ['pointerup', 'pointercancel']) this.view.addEventListener(n, () => { from = null; });
  }

  // --- the camera. Points come from the picture as filmed, so they are mirrored here.
  place(p) {
    const {width: w, height: h} = cam.out, [sx, sy, sw, sh] = cover(w, h, this.w, this.h);
    return {x: ((1 - p.x) * w - sx) * this.w / sw, y: (p.y * h - sy) * this.h / sh};
  }

  look(now) {
    if (this.hand) {
      const found = this.hand.detectForVideo(cam.video, tick()).landmarks.map((p) => ({p, tool: readHand(p), c: this.place(p[9])}));
      let shown = null;
      for (const h of this.hands) {
        // Follow the nearest hand, so two hands don't swap places.
        found.sort((a, b) => h.palm ? Math.hypot(a.c.x - h.palm.x, a.c.y - h.palm.y) - Math.hypot(b.c.x - h.palm.x, b.c.y - h.palm.y) : 0);
        const f = found.shift();
        if (!f) {
          if (++h.lost > 4) Object.assign(h, this.newHand());
          continue;
        }
        const tool = h.read(f.tool);
        const to = tool === 'point' ? this.place(f.p[8]) : f.c;
        if (tool && tool === h.tool && h.at) {
          to.x = h.at.x + (to.x - h.at.x) * .6; to.y = h.at.y + (to.y - h.at.y) * .6;
          this.stroke(tool, h.at, to);
        }
        Object.assign(h, {tool, at: to, palm: f.c, lost: 0});
        shown ??= tool;
      }
      this.show(this.breath > 0 ? 'blow' : shown);
    }
    if (this.face && now - this.faceAt > 120) {
      this.faceAt = now;
      const all = this.face.detectForVideo(cam.video, tick()).faceBlendshapes;
      const some = all.map((f, i) => this.mouths[i](Object.fromEntries(f.categories.map((c) => [c.categoryName, c.score])))).includes(true);
      if (this.blowing(some)) { this.breath = Math.max(this.breath, .35); this.show('blow'); }
    }
  }

  show(tool) { if (tool !== this.shown) { this.shown = tool; this.onTool(tool); } }

  loop = () => {
    if (this.stopped) return;
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now(), dt = Math.min(.1, (now - this.last) / 1000);
    this.last = now;
    // On a slow computer the tracking rests as long as it worked, so the glass and the mouse stay smooth.
    if (cam.on && this.seen !== cam.frames && now >= (this.rest || 0)) {
      this.seen = cam.frames;
      try { this.look(now); } catch (e) { console.warn(e); this.hand = this.face = null; this.onState('mouse'); }
      const took = performance.now() - now;
      this.rest = took > 25 ? now + took * 2 : 0;
    }
    for (const d of this.drips) {
      const y = d.y + d.v * dt;
      this.line(d, y); d.left -= y - d.y; d.y = y;
    }
    this.drips = this.drips.filter((d) => d.left > 0);
    if (this.breath > 0) { this.fill(Math.min(.5, dt * 4)); this.breath -= dt; }
    // Old strokes mist over again, slowly.
    if (now - this.haze > 700) { this.haze = now; this.fill(.02); }
    this.draw();
  };

  line(d, y) {
    const t = this.thick.getContext('2d');
    t.globalCompositeOperation = 'destination-out';
    t.lineCap = 'round'; t.lineWidth = 3.5;
    t.beginPath(); t.moveTo(d.x / 2, d.y / 2); t.lineTo(d.x / 2, y / 2); t.stroke();
  }

  draw() {
    const {x, w, h} = this, src = cam.out, part = cover(src.width, src.height, w, h);
    x.drawImage(src, ...part, 0, 0, w, h);
    // Shrinking and growing the picture blurs it, in every browser.
    const [a, b, c] = this.tiny, size = (n) => [0, 0, n.width, n.height];
    const small = a.getContext('2d'), least = b.getContext('2d'), back = c.getContext('2d');
    for (const n of [small, least, back]) n.imageSmoothingQuality = 'high';
    small.drawImage(src, ...part, ...size(a));
    least.drawImage(a, ...size(b));
    back.drawImage(b, ...size(c));
    const l = this.layer.getContext('2d');
    l.imageSmoothingQuality = 'high';
    l.globalCompositeOperation = 'copy';
    l.drawImage(c, 0, 0, w, h);
    l.globalCompositeOperation = 'source-over';
    l.fillStyle = 'rgba(226,236,242,.58)';
    l.fillRect(0, 0, w, h);
    l.globalCompositeOperation = 'destination-in';
    l.drawImage(this.thick, 0, 0, w, h);
    x.drawImage(this.layer, 0, 0);
  }
}
