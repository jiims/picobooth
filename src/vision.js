// Hand and face tracking. The models load the first time they are needed, from this site only, and
// run in a worker. No picture is sent anywhere.
import loader from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_module_internal.js?url';
import binary from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_module_internal.wasm?url';
import {cam} from './camera.js';

const full = (path) => new URL(path, document.baseURI).href;
let worker = null;

// Calls `onReady` when hands can be seen, `onFound` for every picture looked at, and `onFail` if
// this computer can't do it.
export class Tracker {
  constructor({onReady, onFound, onFail}) {
    this.small = Object.assign(document.createElement('canvas'), {width: 640, height: Math.round(640 * cam.height / cam.width)});
    this.busy = false; this.next = this.mouthAt = 0;
    const fresh = !worker;
    if (fresh) {
      worker = new Worker(new URL('./vision.worker.js', import.meta.url), {type: 'module'});
      worker.postMessage({files: {wasmLoaderPath: full(loader), wasmBinaryPath: full(binary)}, hands: full('models/hand_landmarker.task'), faces: full('models/face_landmarker.task')});
    }
    const ready = () => { worker.ready = this.on = true; onReady(); };
    const fail = (why) => { console.warn(why); this.on = false; worker?.terminate(); worker = null; onFail(); };
    worker.onerror = (e) => fail(e.message);
    worker.onmessage = ({data}) => {
      if (data.failed) return fail(data.failed);
      if (data.ready) return ready();
      this.busy = false;
      // Rest a little after a slow look, so a small graphics card has time for the screen.
      this.next = performance.now() + Math.min(60, data.took / 2);
      if (this.on) onFound(data.found);
    };
    if (worker.ready) queueMicrotask(ready);
  }

  // Sends the newest picture, unless the last one is still being looked at.
  async look(now) {
    if (!this.on || this.busy || now < this.next) return;
    this.busy = true;
    const {width: w, height: h} = this.small, mouths = now - this.mouthAt > 120;
    if (mouths) this.mouthAt = now;
    this.small.getContext('2d').drawImage(cam.video, 0, 0, w, h);
    const picture = await createImageBitmap(this.small);
    if (this.on) worker.postMessage({picture, mouths}, [picture]);
  }

  stop() { this.on = false; }
}
