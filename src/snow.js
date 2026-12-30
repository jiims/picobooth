// Snow on the glass: what it looks like, the flakes that fall in front of it, and where they stick.
// It works on the same mask as the fog, so drawing, wiping and smudging are the same for both.
const canvas = (w, h) => Object.assign(document.createElement('canvas'), {width: w, height: h});
const FALLING = 70, MOST = 170;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// Smooth random hills, from 0 to 1, with the bumps `size` apart.
function hills(w, h, size) {
  const cols = Math.ceil(w / size) + 2, dots = Float32Array.from({length: cols * (Math.ceil(h / size) + 2)}, Math.random);
  const ease = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const i = Math.floor(x / size), j = Math.floor(y / size), a = ease(x / size - i), b = ease(y / size - j), n = j * cols + i;
    return (dots[n] * (1 - a) + dots[n + 1] * a) * (1 - b) + (dots[n + cols] * (1 - a) + dots[n + cols + 1] * a) * b;
  };
}

// The snow itself: soft lumps lit from the top left, with fine grains. Made once for each size.
function cover(w, h) {
  const k = 420 / Math.max(w, h), sw = Math.round(w * k), sh = Math.round(h * k), small = canvas(sw, sh), x = small.getContext('2d');
  const big = hills(sw, sh, 46), mid = hills(sw, sh, 17), fine = hills(sw, sh, 6);
  const high = (i, j) => big(i, j) * 11 + mid(i, j) * 3 + fine(i, j) * .7;
  const px = x.createImageData(sw, sh);
  for (let j = 0, n = 0; j < sh; j++) for (let i = 0; i < sw; i++, n += 4) {
    const here = high(i, j), light = Math.max(-1, Math.min(1, ((high(i + 1, j) - here) + (high(i, j + 1) - here)) * 1.1));
    px.data[n] = 241 + light * 14; px.data[n + 1] = 247 + light * 8; px.data[n + 2] = 254 + light;
    px.data[n + 3] = 234;
  }
  x.putImageData(px, 0, 0);
  const c = canvas(w, h), t = c.getContext('2d'), u = Math.max(w, h) / 1140;
  t.imageSmoothingQuality = 'high';
  t.drawImage(small, 0, 0, w, h);
  for (const [n, color] of [[2600, 'rgba(255,255,255,.8)'], [1500, 'rgba(126,160,196,.22)']]) {
    t.fillStyle = color;
    t.beginPath();
    for (let i = 0; i < n; i++) { const r = (.5 + Math.random() * .9) * u, a = Math.random() * w, b = Math.random() * h; t.moveTo(a + r, b); t.arc(a, b, r, 0, 7); }
    t.fill();
  }
  return c;
}

const puff = (stops) => {
  const c = canvas(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [at, alpha] of stops) g.addColorStop(at, `rgba(255,255,255,${alpha})`);
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return c;
};

export class Snow {
  flakes = [];
  wind = 0;
  flake = puff([[0, 1], [.45, .95], [1, 0]]);
  clump = puff([[0, 1], [.55, .9], [1, 0]]);

  fit(w, h) {
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h; this.u = Math.max(w, h) / 1140;
    this.top = cover(w, h);
    this.shade = canvas(Math.round(w / 3), Math.round(h / 3));
    this.flakes = calm.matches ? [] : Array.from({length: FALLING}, () => this.fresh(Math.random() * h));
  }

  fresh(y = -10 * this.u) {
    const near = Math.random() ** 2; // most are far away: small and slow
    return {x: Math.random() * this.w, y, r: (2.4 + near * 5) * this.u, fall: (55 + near * 95) * this.u, sway: Math.random() * 7, stick: Math.random() < .6 ? Math.random() * this.h : 1e9};
  }

  // A line through the snow has crumbly edges, and a little of the snow drops off.
  crumble(t, {x, y}, size) {
    t.fillStyle = '#000';
    t.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = Math.random() * 7, r = (1 + Math.random() * Math.min(size * .13 / this.u, 9)) * this.u, cx = x + Math.cos(a) * size / 2, cy = y + Math.sin(a) * size / 2;
      t.moveTo(cx + r, cy); t.arc(cx, cy, r, 0, 7);
      if (i || calm.matches || this.flakes.length >= MOST || Math.random() > .35) continue;
      this.flakes.push({x: cx, y: cy, r: (2 + Math.random() * 3) * this.u, fall: (190 + Math.random() * 160) * this.u, sway: a, stick: 1e9, loose: true});
    }
    t.fill();
  }

  // Moves the flakes. Some stick to the glass and grow the snow back, many more in a gust.
  step(dt, gust, mask) {
    if (calm.matches) return;
    const {w, h, u} = this, t = mask.getContext('2d');
    t.globalCompositeOperation = 'lighter';
    const land = (x, y, r) => t.drawImage(this.clump, x - r, y - r, r * 2, r * 2);
    this.wind += ((gust ? 900 : 0) - this.wind) * (1 - Math.exp(-dt / (gust ? .12 : .5)));
    if (gust) {
      for (let i = 0; i < dt * 900; i++) land(Math.random() * w, Math.random() * h, (12 + Math.random() * 40) * u);
      while (this.flakes.length < MOST) this.flakes.push({...this.fresh(Math.random() * h), x: -Math.random() * w * .4, loose: true});
    }
    this.flakes = this.flakes.filter((f) => {
      f.sway += dt * 1.6;
      f.x += (Math.sin(f.sway) * 16 * u + this.wind * u) * dt;
      f.y += f.fall * dt;
      const stuck = f.y > f.stick;
      if (stuck) land(f.x, f.y, f.r * (3 + Math.random() * 2.5));
      if (!stuck && f.y < h + f.r && f.x < w + f.r) return true;
      if (!f.loose) Object.assign(f, this.fresh());
      return !f.loose;
    });
  }

  // `back` is the blurred camera, `mask` where the snow lies.
  draw(x, back, mask) {
    const {w, h, u, shade} = this;
    const s = shade.getContext('2d');
    s.imageSmoothingQuality = 'medium';
    s.globalCompositeOperation = 'copy';
    s.drawImage(mask, 0, 0, shade.width, shade.height);
    s.globalCompositeOperation = 'source-in';
    s.fillStyle = 'rgba(38,66,104,.5)';
    s.fillRect(0, 0, shade.width, shade.height);
    x.globalCompositeOperation = 'copy';
    x.drawImage(back, 0, 0, w, h);
    x.globalCompositeOperation = 'source-over';
    x.drawImage(this.top, 0, 0);
    x.globalCompositeOperation = 'destination-in';
    x.drawImage(mask, 0, 0);
    // The snow is thick, so its edge throws a soft shadow on the glass.
    x.globalCompositeOperation = 'destination-over';
    x.drawImage(shade, 2.5 * u, 5 * u, w, h);
    x.globalCompositeOperation = 'source-over';
    for (const f of this.flakes) x.drawImage(this.flake, f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
  }
}
