// The 1€ filter (Casiez, Roussel and Vogel, 2012): steady while something is nearly still, and
// almost without delay when it moves fast. `calm` is the cutoff at rest in Hz, and `quick` is how
// much each unit a second adds to it.
const share = (hz, dt) => 1 / (1 + 1 / (2 * Math.PI * hz * dt));

export function smoother(calm, quick) {
  let was = null, speed = null, at = 0;
  return (values, now) => {
    if (!was) { was = [...values]; speed = values.map(() => 0); at = now; return [...was]; }
    const dt = Math.max(.001, (now - at) / 1000);
    at = now;
    const d = share(1, dt);
    was = values.map((v, i) => {
      speed[i] += ((v - was[i]) / dt - speed[i]) * d;
      return was[i] + (v - was[i]) * share(calm + quick * Math.abs(speed[i]), dt);
    });
    return [...was];
  };
}
