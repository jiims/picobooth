// A brush that glides after the finger instead of jumping to it. A point chases the finger and the
// brush chases that point, so shaky or missing positions come out as one round line.
const GAP = {point: 4, open: 8, fist: 14};
const mid = (a, b) => ({x: (a.x + b.x) / 2, y: (a.y + b.y) / 2});
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export class Brush {
  // `draw(tool, from, bend, to)` paints one curve. `delay` is how many seconds each chase takes.
  constructor(draw, delay) { this.draw = draw; this.delay = delay; this.tool = null; }

  to(tool, p) {
    if (tool !== this.tool || this.lifted) {
      this.finish();
      this.tool = tool;
      this.lead = {...p}; this.at = {...p}; this.dot = {...p}; this.end = {...p};
      this.draw(tool, p, p, p);
    }
    this.goal = {...p}; this.lifted = false;
  }

  // The finger left the glass: the brush still glides to where it was.
  lift() { this.lifted = true; }

  finish() {
    if (this.tool) this.draw(this.tool, this.end, this.dot, this.goal);
    this.tool = null; this.lifted = false;
  }

  step(dt) {
    // Small steps give the same line on slow and fast screens.
    for (let left = dt; left > 0 && this.tool; left -= .004) {
      const k = 1 - Math.exp(-Math.min(left, .004) / this.delay);
      for (const [p, q] of [[this.lead, this.goal], [this.at, this.lead]]) { p.x += (q.x - p.x) * k; p.y += (q.y - p.y) * k; }
      if (far(this.at, this.dot) >= GAP[this.tool]) {
        const next = mid(this.dot, this.at);
        this.draw(this.tool, this.end, this.dot, next);
        this.end = next; this.dot = {...this.at};
      }
      if (this.lifted && far(this.at, this.goal) < 1) this.finish();
    }
  }
}
