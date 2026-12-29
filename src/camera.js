// The webcam, mirrored, with the plain booth backdrop when it is on. `cam.out` always holds the
// newest full picture. Previews, photos and the clip are all taken from it.
import {cover} from './layout.js';
import {loadCutout, tick} from './vision.js';

const canvas = (w, h) => Object.assign(document.createElement('canvas'), {width: w, height: h});
const MW = 256, MH = 144;

class Camera extends EventTarget {
  video = Object.assign(document.createElement('video'), {muted: true, playsInline: true, autoplay: true});
  out = canvas(1280, 720);
  person = canvas(1280, 720);
  small = canvas(MW, MH);
  mask = canvas(MW, MH);
  soft = null;
  stream = null;
  backdrop = null;
  cutout = null;
  frames = 0;
  raf = 0;

  get on() { return this.stream?.active ?? false; }

  async start() {
    if (this.on) return;
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('No camera access here'), {name: 'Insecure'});
    this.stream = await navigator.mediaDevices.getUserMedia({
      video: {width: {ideal: 1280}, height: {ideal: 720}, facingMode: 'user'}, audio: false,
    });
    this.stream.getVideoTracks()[0].addEventListener('ended', () => {
      this.stop();
      this.dispatchEvent(new Event('lost'));
    });
    this.video.srcObject = this.stream;
    await this.video.play();
    const {videoWidth: w, videoHeight: h} = this.video;
    for (const c of [this.out, this.person]) { c.width = w; c.height = h; }
    this.frames = 0;
    this.loop();
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video.srcObject = null;
  }

  // A colour for the plain booth, or null for the room as it is.
  async setBackdrop(colour) {
    this.backdrop = colour;
    this.soft = null;
    if (!colour || this.cutout) return;
    try {
      this.cutout = await loadCutout();
    } catch (e) {
      this.backdrop = null;
      throw e;
    }
  }

  loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    if (this.video.readyState < 2 || this.video.currentTime === this.seen) return;
    this.seen = this.video.currentTime;
    this.draw();
    this.frames++;
  };

  draw() {
    const {width: w, height: h} = this.out;
    const plain = this.backdrop && this.cutout;
    const x = (plain ? this.person : this.out).getContext('2d');
    x.setTransform(-1, 0, 0, 1, w, 0);
    x.globalCompositeOperation = 'copy';
    x.drawImage(this.video, 0, 0, w, h);
    x.setTransform(1, 0, 0, 1, 0, 0);
    if (!plain) return;
    this.cut();
    x.imageSmoothingQuality = 'high';
    x.globalCompositeOperation = 'destination-in';
    x.drawImage(this.mask, 0, 0, w, h);
    const o = this.out.getContext('2d');
    o.globalCompositeOperation = 'source-over';
    o.fillStyle = this.backdrop;
    o.fillRect(0, 0, w, h);
    o.drawImage(this.person, 0, 0);
  }

  cut() {
    this.small.getContext('2d').drawImage(this.person, 0, 0, MW, MH);
    const result = this.cutout.segmentForVideo(this.small, tick());
    const m = result.confidenceMasks[0].getAsFloat32Array();
    // A little of the frame before keeps the outline from flickering.
    if (this.soft?.length !== m.length) this.soft = Float32Array.from(m);
    const im = new ImageData(MW, MH);
    for (let i = 0; i < m.length; i++) {
      const v = this.soft[i] += (m[i] - this.soft[i]) * .65;
      const t = Math.min(1, Math.max(0, (v - .45) / .4));
      im.data[i * 4 + 3] = 255 * t * t * (3 - 2 * t);
    }
    result.close();
    this.mask.getContext('2d').putImageData(im, 0, 0);
  }

  // Resolves when the picture, and the backdrop if it is on, are showing.
  async ready() {
    const from = this.frames;
    while (this.on && this.frames < from + 3) await new Promise((r) => setTimeout(r, 60));
  }

  photo() {
    const c = canvas(this.out.width, this.out.height);
    c.getContext('2d').drawImage(this.out, 0, 0);
    return c;
  }

  // Shows the live picture in a canvas on the page. Returns a function that stops it.
  show(view) {
    const x = view.getContext('2d');
    let id = 0, seen = -1;
    const f = () => {
      id = requestAnimationFrame(f);
      if (seen === this.frames || !this.on) return;
      seen = this.frames;
      x.drawImage(this.out, ...cover(this.out.width, this.out.height, view.width, view.height), 0, 0, view.width, view.height);
    };
    f();
    return () => cancelAnimationFrame(id);
  }
}

export const cam = new Camera();
