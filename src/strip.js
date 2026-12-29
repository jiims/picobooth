// Draws the finished strip. The page shows this same drawing, so what you see is what you save.
import {layout, cover, SCALE} from './layout.js';
import {FILTERS, applyMatrix} from './filters.js';
import {BANNERS, BOARD, bannerImage} from './banners.js';

const canvas = (w, h) => Object.assign(document.createElement('canvas'), {width: Math.round(w), height: Math.round(h)});

export const BORDERS = {
  cute: {strawberry: 'Strawberry', gingham: 'Gingham', melon: 'Melon', milk: 'Milk', seaweed: 'Seaweed', soda: 'Soda'},
  classic: {black: 'Black', white: 'White', red: 'Red'},
  vintage: {paper: 'White', aged: 'Aged', dark: 'Black'},
};
const FLAT = {strawberry: '#ff8fb1', milk: '#fffdf6', seaweed: '#16211b', black: '#191210', white: '#ffffff', red: '#d93420', paper: '#fbf6e8', aged: '#e3cfa0', dark: '#1d1510'};
const INK = {gingham: '#d93420', milk: '#d93420', white: '#191210', black: '#fff6e0', red: '#fff6e0'};

const tile = (w, h, draw) => { const c = canvas(w, h); draw(c.getContext('2d')); return c; };
const PATTERNS = {
  gingham: () => tile(28, 28, (x) => {
    [['#ffe48c', 0, 0], ['#ffcb2e', 14, 0], ['#fff6d2', 0, 14], ['#ffe48c', 14, 14]].forEach(([c, a, b]) => { x.fillStyle = c; x.fillRect(a, b, 14, 14); });
  }),
  melon: () => tile(40, 40, (x) => {
    x.fillStyle = '#0e8a52'; x.fillRect(0, 0, 40, 40);
    x.strokeStyle = '#7ccf8b'; x.lineWidth = 14;
    for (const d of [-40, 0, 40]) { x.beginPath(); x.moveTo(d - 10, 50); x.lineTo(d + 50, -10); x.stroke(); }
  }),
  soda: () => tile(26, 26, (x) => {
    x.fillStyle = '#57b4ec'; x.fillRect(0, 0, 26, 26);
    x.fillStyle = '#fff'; x.beginPath(); x.arc(9, 9, 4.2, 0, 7); x.fill();
  }),
};

export function paintBorder(x, key, w, h) {
  if (PATTERNS[key]) {
    // Drawn big and scaled down, so the pattern stays sharp on the saved strip.
    const t = tile(1, 1, () => {}), src = PATTERNS[key]();
    t.width = src.width * SCALE; t.height = src.height * SCALE;
    const tx = t.getContext('2d');
    tx.imageSmoothingEnabled = key !== 'gingham';
    tx.imageSmoothingQuality = 'high';
    tx.drawImage(src, 0, 0, t.width, t.height);
    const p = x.createPattern(t, 'repeat');
    p.setTransform(new DOMMatrix().scale(1 / SCALE));
    x.fillStyle = p;
  } else x.fillStyle = FLAT[key];
  x.fillRect(0, 0, w, h);
}

// One photo, cropped and filtered. Kept, because changing the border shouldn't redo the filters.
const cache = new WeakMap();
export function picture(photo, filter, w, h) {
  const key = `${filter} ${w}x${h}`;
  if (!cache.has(photo)) cache.set(photo, new Map());
  const kept = cache.get(photo);
  if (!kept.has(key)) {
    const c = canvas(w, h), x = c.getContext('2d', {willReadFrequently: true});
    x.imageSmoothingQuality = 'high';
    x.drawImage(photo, ...cover(photo.width, photo.height, c.width, c.height), 0, 0, c.width, c.height);
    const m = FILTERS[filter].m;
    if (m) {
      const d = x.getImageData(0, 0, c.width, c.height);
      applyMatrix(d.data, m);
      x.putImageData(d, 0, 0);
    }
    kept.set(key, c);
  }
  return kept.get(key);
}

const fonts = (size, words, face = '"Dela Gothic One"') => document.fonts.load(`${size}px ${face}`, words);

function spaced(x, words, cx, cy, gap) {
  const widths = [...words].map((c) => x.measureText(c).width);
  let at = cx - (widths.reduce((a, b) => a + b, 0) + gap * (words.length - 1)) / 2;
  x.textAlign = 'left';
  [...words].forEach((c, i) => { x.fillText(c, at, cy); at += widths[i] + gap; });
}

function filmEdge(x, l, ink) {
  x.fillStyle = ink;
  x.font = '800 13px "M PLUS Rounded 1c"';
  x.textBaseline = 'middle';
  x.textAlign = 'center';
  const words = ['1 ▸ 1A', 'picobooth', '2 ▸ 2A', 'snack shop roll', '3 ▸ 3A', 'picobooth', '4 ▸ 4A'].slice(0, l.h < 560 ? 5 : 7);
  for (const at of [14, l.w - 14]) {
    words.forEach((t, i) => {
      x.save();
      x.translate(at, l.h * (i + .5) / words.length);
      x.rotate(Math.PI / 2);
      x.fillText(t, 0, 0);
      x.restore();
    });
  }
}

// Old-booth flaws: grain, a pale patch and a chemical ring. `seed` keeps them in place while the
// tone and paper change, and a new strip gets new ones.
function age(x, l, seed) {
  let s = seed || 1;
  const rnd = () => ((s = Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5 | 0) >>> 0) / 4294967296;
  const g = canvas(180, 180), gx = g.getContext('2d'), d = gx.createImageData(180, 180);
  for (let i = 0; i < d.data.length; i += 4) {
    d.data[i] = d.data[i + 1] = d.data[i + 2] = rnd() < .5 ? 0 : 255;
    d.data[i + 3] = rnd() * 34;
  }
  gx.putImageData(d, 0, 0);
  for (const c of l.cells) {
    x.save();
    x.beginPath(); x.rect(c.x, c.y, c.w, c.h); x.clip();
    const p = x.createPattern(g, 'repeat');
    p.setTransform(new DOMMatrix().scale(.5));
    x.fillStyle = p; x.fillRect(c.x, c.y, c.w, c.h);
    const v = x.createRadialGradient(c.x + c.w / 2, c.y + c.h / 2, c.h * .4, c.x + c.w / 2, c.y + c.h / 2, c.w * .72);
    v.addColorStop(0, 'rgba(30,16,6,0)'); v.addColorStop(1, 'rgba(30,16,6,.34)');
    x.fillStyle = v; x.fillRect(c.x, c.y, c.w, c.h);
    x.restore();
  }
  const blot = (cx, cy, r, a) => {
    const b = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    b.addColorStop(0, `rgba(255,250,230,${a})`); b.addColorStop(1, 'rgba(255,250,230,0)');
    x.fillStyle = b; x.fillRect(cx - r, cy - r, r * 2, r * 2);
  };
  blot(l.w * (rnd() < .5 ? .08 : .92), l.h * (.2 + rnd() * .6), 58, .75);
  blot(l.w * rnd(), l.h * rnd(), 26, .4);
  x.strokeStyle = 'rgba(140,92,40,.26)'; x.lineWidth = 5;
  x.beginPath(); x.ellipse(l.w * (.15 + rnd() * .7), l.h * (.1 + rnd() * .8), 31, 28, rnd() * 3, 0, 7); x.stroke();
}

/**
 * look: {theme, shots, filter, border, banner, own, seed}. `border` 'banner' takes the banner's colour,
 * and `own` is the picture used when the banner is 'own'. Missing photos leave an empty frame.
 */
export async function drawStrip(photos, look, scale = 2) {
  const l = layout(look);
  const banner = look.theme === 'cute' ? look.banner : null;
  const b = banner && BANNERS[banner];
  const words = b ? b.text.map((t) => t[4]).join('') : '';
  const [art] = await Promise.all([
    b ? bannerImage(banner) : null,
    fonts(20, 'picobooth' + words),
    fonts('800 13', 'picobooth', '"M PLUS Rounded 1c"'),
  ]);

  const c = canvas(l.w * scale, l.h * scale), x = c.getContext('2d');
  x.scale(scale, scale);
  x.imageSmoothingQuality = 'high';
  let ink = INK[look.border] || '#ffffff';
  if (look.border === 'banner') {
    x.fillStyle = b ? b.bg : '#fffdf6';
    x.fillRect(0, 0, l.w, l.h);
    ink = b ? b.ink : '#2a1710';
  } else paintBorder(x, look.border, l.w, l.h);

  if (l.header) {
    if (b) {
      x.drawImage(art, 0, 0, l.w, l.header);
      x.save();
      x.scale(l.w / BOARD[0], l.w / BOARD[0]);
      x.textAlign = 'center';
      for (const [tx, ty, size, colour, t] of b.text) {
        x.font = `${size}px "Dela Gothic One"`;
        x.fillStyle = colour;
        x.fillText(t, tx, ty);
      }
      x.restore();
    } else if (look.own) {
      x.drawImage(look.own, ...cover(look.own.width, look.own.height, l.w, l.header), 0, 0, l.w, l.header);
    }
  }

  // Filters always work at the saved size, so the preview can't drift from the file.
  l.cells.forEach((cell, i) => {
    if (photos[i]) x.drawImage(picture(photos[i], look.filter, cell.w * SCALE, cell.h * SCALE), cell.x, cell.y, cell.w, cell.h);
    else { x.fillStyle = 'rgba(127,127,127,.35)'; x.fillRect(cell.x, cell.y, cell.w, cell.h); }
  });

  if (look.theme === 'classic') filmEdge(x, l, ink);
  if (look.theme === 'vintage') age(x, l, look.seed);
  if (l.logo) {
    x.font = `${l.logo}px "Dela Gothic One"`;
    x.textBaseline = 'middle';
    x.textAlign = 'center';
    if (look.border === 'melon') {
      const w = x.measureText('picobooth').width;
      x.fillStyle = '#0b6b40';
      x.beginPath(); x.roundRect(l.w / 2 - w / 2 - 12, l.logoY - l.logo * .84, w + 24, l.logo * 1.68, 8); x.fill();
    }
    x.fillStyle = ink;
    if (look.theme === 'classic') spaced(x, 'PICOBOOTH', l.w / 2, l.logoY, 4);
    else x.fillText('picobooth', l.w / 2, l.logoY);
  }
  return {canvas: c, w: l.w, h: l.h};
}
