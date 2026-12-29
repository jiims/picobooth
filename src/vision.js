// Hand and face tracking. The models load the first time they are needed, from this site only, and
// run in workers. No picture is sent anywhere.
import loader from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_module_internal.js?url';
import binary from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_module_internal.wasm?url';
import {cam} from './camera.js';

const full = (path) => new URL(path, document.baseURI).href;
const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
const WIDE = 640, WARM = 3, TRIES = 9;

function open(kind, delegate, onMessage) {
  const w = new Worker(new URL('./vision.worker.js', import.meta.url), {type: 'module'});
  w.onmessage = ({data}) => onMessage(data);
  w.onerror = (e) => onMessage({failed: e.message});
  w.postMessage({kind, delegate, model: full(`models/${kind === 'hands' ? 'hand' : 'face'}_landmarker.task`), files: {wasmLoaderPath: full(loader), wasmBinaryPath: full(binary)}});
  return w;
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
      if (!best[kind] && kind !== 'mouths') this.race();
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
    this.next = now + this.every;
    this.onTake?.();
    for (const one of free) this.send(one, now);
  }

  async send(one, now) {
    one.busy = true;
    one.at = now;
    const w = Math.min(WIDE, cam.width);
    const picture = await createImageBitmap(cam.video, {resizeWidth: w, resizeHeight: Math.round(w * cam.height / cam.width)}).catch(() => null);
    if (picture && !this.stopped) one.worker.postMessage({picture}, [picture]);
    else one.busy = false;
  }

  stop() {
    this.stopped = true;
    this.now?.worker.terminate();
    this.rival?.worker.terminate();
  }
}

// Finds the faces in a photo. Resolves to a list of faces, each 478 points from 0 to 1.
let photos = null, id = 0;
const waiting = new Map(), found = new WeakMap();
export function facesIn(photo) {
  if (!found.has(photo)) {
    photos ??= open('photos', 'CPU', (m) => {
      if (m.ready) return;
      if (m.id === undefined) { photos = null; for (const go of waiting.values()) go(null); waiting.clear(); return; }
      waiting.get(m.id)?.(m.found || null);
      waiting.delete(m.id);
    });
    const worker = photos;
    const ask = async (x, w) => {
      const mine = ++id, picture = await createImageBitmap(photo, x, 0, w, photo.height);
      const faces = await new Promise((go) => { waiting.set(mine, go); worker.postMessage({picture, id: mine}, [picture]); });
      return faces?.map((f) => f.map((p) => ({x: (x + p.x * w) / photo.width, y: p.y})));
    };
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
