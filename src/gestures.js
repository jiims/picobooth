// Reads a hand from its 21 points, and a blowing mouth from the face scores.
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));

// How straight a finger is: the distance from knuckle to tip over the length of its bones. About 1
// when it is out and under .6 when it is folded, whichever way the hand is turned.
const straight = (p, k) => far(p[k], p[k + 3]) / (far(p[k], p[k + 1]) + far(p[k + 1], p[k + 2]) + far(p[k + 2], p[k + 3]));

// `p` is best in metres (the model's world points), so depth counts as much as width. `last` is what
// the hand was doing: it keeps the benefit of the doubt, so a half-seen finger doesn't end a line.
export function readHand(p, last = null) {
  const [index, ...rest] = [5, 9, 13, 17].map((k) => straight(p, k));
  const out = (v, stay) => v > (stay ? .74 : .84), others = Math.max(rest[1], rest[2]);
  if (out(index, last === 'open') && rest.filter((v) => out(v, last === 'open')).length === 3) return 'open';
  if (out(index, last === 'point') && others < (last === 'point' ? .84 : .76) && index - others > .12) return 'point';
  if ([index, ...rest].every((v) => v < (last === 'fist' ? .8 : .72))) return 'fist';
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

// Holds the last sure answer until a new one has lasted `hold` milliseconds. Counting time instead of
// pictures makes it feel the same on slow and fast computers.
export function steady(hold) {
  const NONE = {}; // `null` is an answer too
  let now = null, next = NONE, since = 0;
  return (v, at) => {
    if (v === now) next = NONE;
    else if (v !== next) { next = v; since = at; }
    if (v !== now && at - since >= (typeof hold === 'function' ? hold(v) : hold)) { now = v; next = NONE; }
    return now;
  };
}
