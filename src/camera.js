// The webcam. Screens show it in a <video> of their own, so the browser paints it without any help
// from here. Photos, the clip and the fog take their pictures from `cam.video`.
import {cover} from './layout.js';

class Camera extends EventTarget {
  video = Object.assign(document.createElement('video'), {muted: true, playsInline: true, autoplay: true});
  stream = null;
  views = new Set([this.video]);

  constructor() {
    super();
    // Phones pause the picture while the browser is in the background.
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.on) for (const v of this.views) v.play().catch(() => { /* it starts with the next one */ });
    });
  }

  get on() { return this.stream?.active ?? false; }
  get width() { return this.video.videoWidth; }
  get height() { return this.video.videoHeight; }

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
  }

  stop() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video.srcObject = null;
  }

  // Resolves once a few pictures have come in.
  async ready() {
    for (let seen = -1, n = 0; this.on && n < 3;) {
      const {readyState, currentTime} = this.video;
      if (readyState >= 2 && currentTime !== seen) { seen = currentTime; n++; }
      await new Promise((r) => setTimeout(r, 40));
    }
  }

  // Draws the newest picture, mirrored and cropped to fill w by h.
  paint(x, w, h) {
    const [sx, sy, sw, sh] = cover(this.width, this.height, w, h);
    x.save();
    x.setTransform(-1, 0, 0, 1, w, 0);
    x.drawImage(this.video, sx, sy, sw, sh, 0, 0, w, h);
    x.restore();
  }

  photo() {
    const c = Object.assign(document.createElement('canvas'), {width: this.width, height: this.height});
    this.paint(c.getContext('2d'), c.width, c.height);
    return c;
  }

  // Shows the live picture in a <video class="cam"> on the page. Returns a function that stops it.
  show(view) {
    view.muted = true;
    view.srcObject = this.stream;
    this.views.add(view);
    view.play().catch(() => { /* the screen was left before it started */ });
    return () => { this.views.delete(view); view.srcObject = null; };
  }
}

export const cam = new Camera();
