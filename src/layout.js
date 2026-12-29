// Where everything goes on a strip, in design pixels. The saved picture is SCALE times bigger.
export const SCALE = 4;

const CUTE = {
  1: {pad: 18, cw: 304, ch: 360, cols: 1, gap: 0, foot: 102, logo: 27},
  2: {pad: 17, cw: 276, ch: 218, cols: 1, gap: 13, foot: 104, logo: 26},
  4: {pad: 15, cw: 196, ch: 135, cols: 1, gap: 10, foot: 87, logo: 21},
  6: {pad: 14, cw: 160, ch: 168, cols: 2, gap: 11, foot: 84, logo: 24},
  8: {pad: 14, cw: 160, ch: 131, cols: 2, gap: 10, foot: 82, logo: 23},
};
const CLASSIC = {
  1: {cw: 300, ch: 340, cols: 1},
  2: {cw: 260, ch: 200, cols: 1},
  4: {cw: 196, ch: 135, cols: 1},
  6: {cw: 156, ch: 168, cols: 2},
  8: {cw: 156, ch: 130, cols: 2},
};

export function layout({theme, shots, banner}) {
  let o;
  if (theme === 'vintage') o = {px: 17, top: 13, cw: 172, ch: 154, cols: 1, gap: 7, foot: 14, logo: 0};
  else if (theme === 'classic') o = {px: 28, top: 15, gap: 10, foot: 72, logo: 15, ...CLASSIC[shots]};
  else {
    o = {...CUTE[shots]};
    if (banner && shots === 4) Object.assign(o, {pad: 16, cw: 220, ch: 121, gap: 8});
    o.px = o.top = o.pad;
    if (banner) { o.foot = 54; o.logo = Math.min(o.logo, 21); }
  }
  const w = o.px * 2 + o.cols * o.cw + (o.cols - 1) * o.gap;
  const header = theme === 'cute' && banner ? Math.round(w * 108 / 252) : 0;
  const top = header ? header + 6 : o.top;
  const rows = Math.ceil(shots / o.cols);
  const cells = Array.from({length: shots}, (_, i) => ({
    x: o.px + (i % o.cols) * (o.cw + o.gap),
    y: top + Math.floor(i / o.cols) * (o.ch + o.gap),
    w: o.cw, h: o.ch,
  }));
  const end = top + rows * o.ch + (rows - 1) * o.gap;
  return {w, h: end + o.foot, cells, header, logoY: end + o.foot / 2, logo: o.logo, px: o.px};
}

// The part of a picture that fills a box without stretching.
export function cover(sw, sh, w, h) {
  const k = Math.min(sw / w, sh / h);
  return [(sw - w * k) / 2, (sh - h * k) / 2, w * k, h * k];
}
