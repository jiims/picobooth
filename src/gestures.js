// Reads a hand from its 21 points, and a blowing mouth from the face scores.
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));

// A finger is out when its tip is clearly further from the wrist than its middle joint.
const FINGERS = [[8, 6], [12, 10], [16, 14], [20, 18]];

export function readHand(p) {
  const wrist = p[0];
  const out = FINGERS.map(([tip, joint]) => far(p[tip], wrist) > far(p[joint], wrist) * 1.12);
  const count = out.filter(Boolean).length;
  if (count === 4) return 'open';
  if (out[0] && !out[2] && !out[3]) return 'point';
  if (count === 0) return 'fist';
  return null;
}

// Pursed lips or a round "hooo". Some mouths score high for these at rest, so what counts is the
// change from that person's own resting mouth, which is learned as it goes.
export function breath() {
  let rest = null;
  return (scores) => {
    const s = (k) => scores[k] || 0;
    const now = {pucker: s('mouthPucker'), funnel: s('mouthFunnel')};
    rest ??= {...now};
    const blowing = s('mouthSmileLeft') + s('mouthSmileRight') < .6
      && (now.pucker - rest.pucker > .45 || now.funnel - rest.funnel > .3);
    for (const k in rest) rest[k] += (now[k] - rest[k]) * (now[k] < rest[k] ? .3 : .015);
    return blowing;
  };
}

// Holds the last sure answer until a new one has been seen `need` times in a row.
export function steady(need = 3) {
  let now = null, next = null, seen = 0;
  return (v) => {
    if (v === now) { next = null; seen = 0; return now; }
    if (v === next) seen++; else { next = v; seen = 1; }
    if (seen >= need) { now = v; next = null; seen = 0; }
    return now;
  };
}
