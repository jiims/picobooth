// Photo filters as colour matrices. Working on the pixels keeps the preview and the saved strip
// identical in every browser (Safari has no canvas filters).
const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
const mix = (a, m) => m.map((v, i) => I[i] * (1 - a) + v * a);

export const sepia = (a) => mix(a, [.393, .769, .189, 0, .349, .686, .168, 0, .272, .534, .131, 0]);
export const saturate = (s) => mix(1 - s, [.213, .715, .072, 0, .213, .715, .072, 0, .213, .715, .072, 0]);
export const gray = (a) => saturate(1 - a);
export const brightness = (b) => [b, 0, 0, 0, 0, b, 0, 0, 0, 0, b, 0];
export const contrast = (c) => {
  const o = 127.5 * (1 - c);
  return [c, 0, 0, o, 0, c, 0, o, 0, 0, c, o];
};

// The matrix that applies `list` from first to last.
export const chain = (...list) => list.reduce((a, b) => {
  const r = [];
  for (let y = 0; y < 3; y++) {
    for (let x = 0; x < 4; x++) {
      r.push(b[y * 4] * a[x] + b[y * 4 + 1] * a[4 + x] + b[y * 4 + 2] * a[8 + x] + (x === 3 ? b[y * 4 + 3] : 0));
    }
  }
  return r;
}, I);

export const FILTERS = {
  natural: {name: 'Natural', m: null},
  warm: {name: 'Warm', m: chain(sepia(.32), saturate(1.35))},
  cool: {name: 'Cool', m: chain(saturate(.82), [.94, 0, 0, 0, 0, 1.03, 0, 2, 0, 0, 1.12, 6])},
  soft: {name: 'Soft', m: chain(brightness(1.1), contrast(.86), saturate(.85))},
  mono: {name: 'Black & white', m: chain(gray(1), contrast(1.12))},
  silver: {name: 'Black & white', m: chain(gray(1), contrast(1.18), sepia(.2))},
  sepia: {name: 'Sepia', m: chain(gray(1), contrast(1.08), sepia(.85), brightness(.95))},
};

export function applyMatrix(px, m) {
  if (!m) return px;
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i], g = px[i + 1], b = px[i + 2];
    px[i] = m[0] * r + m[1] * g + m[2] * b + m[3];
    px[i + 1] = m[4] * r + m[5] * g + m[6] * b + m[7];
    px[i + 2] = m[8] * r + m[9] * g + m[10] * b + m[11];
  }
  return px;
}
