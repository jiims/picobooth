// 6 7: two open hands, palms up, like weighing something. A 6 pops up over the hand on the left and
// a 7 over the one on the right. Works from one still picture, so photos get their numbers too.
import {palms} from './gestures.js';
import {smoother} from './smooth.js';

const FACE = '"Dela Gothic One"', INK = '#2a1710', PAPER = '#fffdf6';
const LOOKS = [['6', '#ffcb2e', -.13], ['7', '#ff6f96', .13]];
const KEEP = 350, SHRINK = 160, POP = 380;

export const sixSevenFont = () => document.fonts.load(`100px ${FACE}`, '67').catch(() => { /* the spare font does it */ });

function digit(x, [word, colour, turn], cx, cy, size, grow) {
  x.save();
  x.translate(cx, cy); x.rotate(turn); x.scale(size * grow / 100, size * grow / 100);
  x.font = `100px ${FACE}, "Arial Black", sans-serif`;
  x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineJoin = 'round';
  // White around the dark edge, so it stands out in front of anything.
  for (const [w, c] of [[30, PAPER], [16, INK]]) { x.lineWidth = w; x.strokeStyle = c; x.strokeText(word, 0, 0); }
  x.fillStyle = colour; x.fillText(word, 0, 0);
  x.restore();
}

// `pair` is what `palms` gives: two spots from 0 to 1, each with the size of the hand.
export function paintPair(x, pair, grow = 1) {
  const {width: w, height: h} = x.canvas;
  const size = Math.min(.42, Math.max(.16, (pair[0].size + pair[1].size) * .85)) * h;
  // The hand that is up gets the bigger number, like the heavier side of a scale the wrong way round.
  const lean = Math.max(-1, Math.min(1, (pair[1].y - pair[0].y) * h / size));
  pair.forEach((hand, i) => {
    const s = size * (1 + (i ? -.22 : .22) * lean);
    // Kept inside the picture, also when the hands are held high.
    const cx = Math.max(s * .5, Math.min(w - s * .5, hand.x * w)), cy = Math.max(s * .95, hand.y * h - s * .2);
    digit(x, LOOKS[i], cx, cy, s, grow);
  });
}

// Both numbers in the corners of a small picture, for the button.
export function paintButton(x) {
  const {width: w, height: h} = x.canvas, s = Math.min(w * .5, h * .55);
  digit(x, LOOKS[0], w * .24, h - s * .16, s, 1);
  digit(x, LOOKS[1], w * .76, h - s * .16, s, 1);
}

// The pairs in the live picture. Each keeps its own smoothing and pops in and out.
export class LivePairs {
  list = [];

  // `at` is when the picture was taken. On a slow computer that can be a while ago.
  found(hands, aspect, at) {
    const now = performance.now(), old = this.list, next = [];
    for (const pair of palms(hands, aspect)) {
      const near = (o) => Math.hypot(o.now[0].x - pair[0].x, o.now[0].y - pair[0].y) + Math.hypot(o.now[1].x - pair[1].x, o.now[1].y - pair[1].y) < .5;
      const i = old.findIndex(near), o = i < 0 ? {smooth: smoother(3, 8), looks: 0} : old.splice(i, 1)[0];
      const flat = o.smooth(pair.flatMap((p) => [p.x, p.y, p.size]), at);
      o.now = [0, 3].map((k) => ({x: flat[k], y: flat[k + 1], size: flat[k + 2]}));
      // Two looks in a row, so a hand passing by doesn't set it off.
      if (++o.looks === 2) o.born = now;
      o.seen = now;
      next.push(o);
    }
    this.list = [...next, ...old];
  }

  // The pairs on screen, without the ones that have been gone for a while.
  shown(now) {
    this.list = this.list.filter((o) => now - o.seen < (o.born ? KEEP + SHRINK : KEEP));
    return this.list.filter((o) => o.born);
  }

  draw(x, now) {
    for (const o of this.shown(now)) {
      const t = Math.min(1, (now - o.born) / POP), gone = Math.max(0, (now - o.seen - KEEP) / SHRINK);
      // Grows past its size and settles, like a spring.
      paintPair(x, o.now, Math.max(.01, (1 - Math.exp(-6 * t) * Math.cos(9 * t)) * (1 - gone)));
    }
  }
}
