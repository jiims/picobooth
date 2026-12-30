// Hand and face tracking. The models load the first time they are needed, from this site only, and
// run in workers. No picture is sent anywhere.
import loader from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_module_internal.js?url';
import binary from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_module_internal.wasm?url';
import {cam} from './camera.js';
import {finding} from './finder.js';

const full = (path) => new URL(path, document.baseURI).href;
const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
const WIDE = 640, WARM = 3, TRIES = 9;

// Starts a finder in a worker. If it can't start there, as in some phone browsers, it runs in the page
// itself. That is slower, but it works.
let inPage = false; // kept for the visit once a worker turned out not to do
function open(kind, delegate, onMessage) {
  const start = {kind, delegate, model: full(`models/${/hand|pairs/.test(kind) ? 'hand' : 'face'}_landmarker.task`), files: {wasmLoaderPath: full(loader), wasmBinaryPath: full(binary)}};
  let ready = false, worked = false, closed = false, worker = null, take = null;
  const early = []; // pictures sent before it started, which would be lost with a worker that fails
  const send = (m) => { const move = m.picture ? [m.picture] : []; if (take) take(m); else worker.postMessage(m, move); };
  const say = (m) => {
    if (closed) return;
    if (m.ready) {
      // It was ready before, in the worker, and lost a picture there.
      if (ready) return onMessage({found: [], took: 0});
      ready = true;
      for (const e of early.splice(0)) send(e);
    }
    if (m.found) worked = true;
    onMessage(m);
  };
  const here = () => {
    if (closed || take) return;
    worker?.terminate(); worker = null;
    inPage = true;
    take = finding(say);
    take(start);
  };
  const failed = (why) => {
    if (closed) return;
    // Only the plain kind is worth a second try. The graphics card is an extra.
    if (worked || take || delegate !== 'CPU') return say({failed: why});
    console.warn(why);
    here();
  };
  if (inPage) here();
  else {
    try {
      worker = new Worker(new URL('./vision.worker.js', import.meta.url), {type: 'module'});
      worker.onmessage = ({data}) => (data.failed && data.id === undefined ? failed(data.failed) : say(data));
      worker.onerror = (e) => failed(e.message || 'The worker did not start');
      worker.postMessage(start);
    } catch (e) { failed(String(e)); }
  }
  return {
    postMessage(m) { if (ready) send(m); else early.push(m); },
    terminate() { closed = true; worker?.terminate(); },
  };
}

// The newest camera picture, made small. Not every browser can make one straight from a video.
let direct = true;
const small = Object.assign(document.createElement('canvas'), {width: 1, height: 1});
async function snap(w, h) {
  if (direct) {
    try {
      const b = await createImageBitmap(cam.video, {resizeWidth: w, resizeHeight: h});
      if (b.width === w && b.height === h) return b;
      b.close();
    } catch { /* the canvas does it */ }
    if (!cam.on) return null;
    direct = false;
  }
  if (small.width !== w || small.height !== h) { small.width = w; small.height = h; }
  small.getContext('2d').drawImage(cam.video, 0, 0, w, h);
  return createImageBitmap(small);
}

// Which one won, the graphics card or the processor, for the rest of this visit.
const best = {};

// Follows hands, mouths or faces in the camera picture. Calls `onReady` once, `onFound` with what was
// found and when the picture was taken, `onTake` just before a picture is taken, and `onFail` if this computer can't do it.
export class Tracker {
  constructor(kind, {onReady, onFound, onFail, onTake, every = 0}) {
    Object.assign(this, {kind, onFound, onTake, every, next: 0, seen: -1});
    this.now = this.begin(best[kind] || 'CPU', () => {
      onReady?.();
      // Mouths are looked at so seldom that the processor is always fine.
      // iPhones have little memory to spare for a second one, and in the page it would be in the way.
      if (!best[kind] && kind !== 'mouths' && !inPage && !('standalone' in navigator)) this.race();
    }, (why) => { console.warn(why); this.stop(); onFail?.(); });
  }

  begin(delegate, onReady, onFail) {
    const one = {delegate, ready: false, busy: false, times: [], at: 0};
    one.worker = open(this.kind, delegate, (m) => {
      if (this.stopped) return;
      if (m.failed) return onFail(m.failed);
      if (m.ready) { one.ready = true; onReady(); return; }
      one.busy = false;
      one.times.push(m.took);
      if (one === this.now) this.onFound(m.found, one.at);
      if (this.rival) this.judge();
      this.look(performance.now());
    });
    return one;
  }

  // The processor starts at once. The graphics card warms up beside it and takes over if it turns
  // out to be clearly faster, which depends on the computer.
  race() {
    this.rival = this.begin('GPU', () => { this.now.times = []; }, () => this.settle(this.now));
  }

  judge() {
    const {now, rival} = this;
    if (now.times.length < 3 || rival.times.length <= WARM) return;
    // No need to finish the race when the card is far behind.
    if (Math.min(...rival.times.slice(WARM)) > middle(now.times) * 1.5) return this.settle(now);
    if (rival.times.length < WARM + TRIES) return;
    this.settle(middle(rival.times.slice(WARM)) < middle(now.times) * .75 ? rival : now);
  }

  settle(winner) {
    for (const one of [this.now, this.rival]) if (one !== winner) one?.worker.terminate();
    this.now = winner;
    this.rival = null;
    best[this.kind] = winner.delegate;
  }

  // Sends the newest picture, unless it was sent before or the last one is still being looked at.
  look(now) {
    const {video} = cam;
    if (this.stopped || !cam.on || video.readyState < 2 || now < this.next || video.currentTime === this.seen) return;
    const free = [this.now, this.rival].filter((one) => one?.ready && !one.busy);
    if (!free.includes(this.now)) return;
    this.seen = video.currentTime;
    this.next = now + Math.max(this.every, inPage ? 60 : 0);
    this.onTake?.();
    for (const one of free) this.send(one, now);
  }

  async send(one, now) {
    one.busy = true;
    one.at = now;
    const w = Math.min(WIDE, cam.width);
    const picture = await snap(w, Math.round(w * cam.height / cam.width)).catch(() => null);
    if (picture && !this.stopped) one.worker.postMessage({picture});
    else one.busy = false;
  }

  stop() {
    this.stopped = true;
    this.now?.worker.terminate();
    this.rival?.worker.terminate();
  }
}

// A finder for photos, started with the first one. Looks at `w` pixels of the photo from `x` on, and
// resolves to what it found there, or null if it can't.
function photoFinder(kind) {
  let worker = null, id = 0;
  const waiting = new Map();
  return async (photo, x = 0, w = photo.width) => {
    worker ??= open(kind, 'CPU', (m) => {
      if (m.ready) return;
      if (m.id === undefined) { worker = null; for (const go of waiting.values()) go(null); waiting.clear(); return; }
      waiting.get(m.id)?.(m.found || null);
      waiting.delete(m.id);
    });
    const to = worker, mine = ++id, picture = await createImageBitmap(photo, x, 0, w, photo.height);
    return new Promise((go) => { waiting.set(mine, go); to.postMessage({picture, id: mine}); });
  };
}

// Finds the hands in a photo.
const findHands = photoFinder('handphotos'), hands = new WeakMap();
export function handsIn(photo) {
  if (!hands.has(photo)) {
    hands.set(photo, findHands(photo).catch(() => null).then((list) => {
      if (!list) hands.delete(photo); // try again next time
      return list || [];
    }));
  }
  return hands.get(photo);
}

// Finds the faces in a photo. Resolves to a list of faces, each 478 points from 0 to 1.
const findFaces = photoFinder('photos'), found = new WeakMap();
export function facesIn(photo) {
  if (!found.has(photo)) {
    const ask = async (x, w) => (await findFaces(photo, x, w))?.map((f) => f.map((p) => ({x: (x + p.x * w) / photo.width, y: p.y})));
    found.set(photo, (async () => {
      // The finder looks at a small square, so people further back are easier to see in parts of
      // the photo than in all of it.
      const {width: w, height: h} = photo, parts = [[0, w]], all = [];
      if (w > h * 1.2) parts.push([0, h], [Math.round((w - h) / 2), h], [w - h, h]);
      const lists = await Promise.all(parts.map((p) => ask(...p))).catch(() => [null]);
      if (lists.includes(null) || lists.includes(undefined)) { found.delete(photo); return []; } // try again next time
      for (const f of lists.flat()) {
        const size = Math.hypot(f[234].x - f[454].x, f[234].y - f[454].y);
        if (!all.some((o) => Math.hypot(o[4].x - f[4].x, o[4].y - f[4].y) < size * .6)) all.push(f);
      }
      return all;
    })());
  }
  return found.get(photo);
}
