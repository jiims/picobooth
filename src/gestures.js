// Reads a hand from its 21 points, and a blowing mouth from the face scores.
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));

// How straight a finger is: the distance from knuckle to tip over the length of its bones. About 1
// when it is out and under .6 when it is folded, whichever way the hand is turned.
const straight = (p, k) => far(p[k], p[k + 3]) / (far(p[k], p[k + 1]) + far(p[k + 1], p[k + 2]) + far(p[k + 2], p[k + 3]));

// How far a finger reaches: from the wrist to its tip, over the wrist to its middle joint. A folded
// finger comes back towards the palm, so it stays under 1 even when the camera sees it end-on and
// can't tell how straight it is.
const reach = (p, k) => far(p[0], p[k + 3]) / far(p[0], p[k + 1]);

// `p` is best in metres (the model's world points), so depth counts as much as width. `last` is what
// the hand was doing: it keeps the benefit of the doubt, so a half-seen finger doesn't end a line.
export function readHand(p, last = null) {
  const s = [5, 9, 13, 17].map((k) => straight(p, k)), [index, middle, ring, little] = [5, 9, 13, 17].map((k) => reach(p, k));
  const kept = (sign, stay, start) => (last === sign ? stay : start);
  if (s.every((v) => v > kept('open', .74, .84))) return 'open';
  // Pointing is the index finger well ahead of the two beside it. It may look bent, as it does when it
  // points at the camera. The thumb and the little finger can do what they like.
  const ahead = index - Math.max(middle, ring);
  if (index > kept('point', .92, 1) && ahead > kept('point', .08, .16) && s[0] > kept('point', .55, .66) && s[0] > Math.max(s[1], s[2]) + .04) return 'point';
  // The camera sometimes loses a pointing finger among the folded ones. It still reaches further then
  // than in a real fist, so a fist only counts when every finger is tucked in.
  if (index < kept('fist', .88, .82) && Math.max(middle, ring, little) < kept('fist', 1, .92) && Math.max(...s) < kept('fist', .78, .72)) return 'fist';
  return null;
}

// How much a palm faces up, from -1 to 1, for a hand on the left of a person as you see them. For the
// hand on their right it is the other way round. Mirroring a picture swaps the hands as well, so it
// makes no difference.
function facing(p) {
  const a = {x: p[5].x - p[0].x, y: p[5].y - p[0].y, z: p[5].z - p[0].z}, b = {x: p[17].x - p[0].x, y: p[17].y - p[0].y, z: p[17].z - p[0].z};
  const n = {x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x};
  return -n.y / (Math.hypot(n.x, n.y, n.z) || 1);
}

// The "6 7" hands: open, palms up, side by side. Gives [left, right] for every person who does it,
// each with the spot above the hand and its size, as parts of the picture's height. `aspect` is
// the picture's width over its height.
// One palm may be hard to read, as long as the two together clearly face up.
const UP = .15, BOTH = .5, OPEN = .7;
export function palms(hands, aspect) {
  const all = hands.map(({points: p, world: w}) => {
    const at = (k) => ({x: p[k].x * aspect, y: p[k].y}), flat = (a, b) => far(at(a), at(b));
    const turn = facing(w), open = [5, 9, 13, 17].reduce((sum, k) => sum + straight(w, k), 0) / 4;
    return {
      x: (p[0].x + p[5].x + p[17].x + p[9].x) / 4, y: Math.min(...p.map((q) => q.y)),
      // A flat hand is seen from its edge, so the longest way across says most about its size.
      size: Math.max(flat(0, 9), flat(5, 17) * 1.2, flat(0, 5), flat(0, 17)),
      turn: Math.abs(turn), side: open < OPEN || Math.abs(turn) < UP ? null : turn > 0 ? 'left' : 'right',
    };
  }).sort((a, b) => a.x - b.x);
  const pairs = [];
  for (let i = 0; i + 1 < all.length; i++) {
    const [a, b] = [all[i], all[i + 1]], size = Math.max(a.size, b.size);
    // About as big as each other and within reach, so they belong to one person.
    const near = Math.min(a.size, b.size) > size * .45 && Math.hypot((a.x - b.x) * aspect, a.y - b.y) < size * 12;
    if (a.side !== 'left' || b.side !== 'right' || a.turn + b.turn < BOTH || !near) continue;
    pairs.push([a, b].map((hand) => ({x: hand.x, y: hand.y, size: hand.size})));
    i++;
  }
  return pairs;
}

// Pursed lips, a round "hooo" or an open "haaa", like breathing on a real mirror. Some mouths score high for these at rest, so what counts is the
// change from that person's own resting mouth, which is learned as it goes.
export function breath() {
  let rest = null;
  return (scores) => {
    const s = (k) => scores[k] || 0;
    const now = {pucker: s('mouthPucker'), funnel: s('mouthFunnel'), jaw: s('jawOpen')};
    rest ??= {...now};
    const blowing = s('mouthSmileLeft') + s('mouthSmileRight') < .6
      && (now.pucker - rest.pucker > .45 || now.funnel - rest.funnel > .3 || now.jaw - rest.jaw > .35);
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
    if (v !== now && at - since >= (typeof hold === 'function' ? hold(v, at) : hold)) { now = v; next = NONE; }
    return now;
  };
}
