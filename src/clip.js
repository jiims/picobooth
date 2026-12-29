// The stop-motion clip: a small picture four times a second for the whole session, played back
// faster and saved as a video.
import {cover} from './layout.js';

const EVERY = 250, FPS = 10, MOST = 480;
const TYPES = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export class Clip {
  shots = [];
  timer = 0;
  small = Object.assign(document.createElement('canvas'), {width: 640, height: 400});

  start(source) {
    this.stop();
    this.shots = [];
    this.timer = setInterval(() => {
      const {width: w, height: h} = this.small;
      this.small.getContext('2d').drawImage(source, ...cover(source.width, source.height, w, h), 0, 0, w, h);
      const at = this.shots.length;
      this.shots.push(null);
      this.small.toBlob((b) => { this.shots[at] = b; }, 'image/jpeg', .82);
    }, EVERY);
  }

  stop() { clearInterval(this.timer); }

  get possible() { return typeof MediaRecorder !== 'undefined' && TYPES.some((t) => MediaRecorder.isTypeSupported(t)); }

  // Returns {blob, ext}. The strip is shown at the end.
  async make({colour, ink, strip, progress}) {
    const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
    // Very long sessions keep every second or third picture.
    const step = Math.max(1, Math.ceil(this.shots.length / MOST));
    const shots = this.shots.filter((s, i) => s && i % step === 0);
    const c = Object.assign(document.createElement('canvas'), {width: 720, height: 540}), x = c.getContext('2d');
    const ground = () => {
      x.fillStyle = colour; x.fillRect(0, 0, 720, 540);
      x.fillStyle = ink; x.font = '30px "Dela Gothic One"'; x.textAlign = 'center'; x.textBaseline = 'middle';
    };
    ground();
    const rec = new MediaRecorder(c.captureStream(FPS * 2), {mimeType, videoBitsPerSecond: 5e6});
    const parts = [];
    rec.ondataavailable = (e) => e.data.size && parts.push(e.data);
    const done = new Promise((r, no) => { rec.onstop = r; rec.onerror = (e) => no(e.error || new Error('Recording failed')); });
    rec.start(500);
    const HOLD = FPS * 2, total = shots.length + HOLD, t0 = performance.now();
    for (let i = 0; i < total; i++) {
      // Open the picture first. The recorder could otherwise catch the empty frame.
      const im = shots[i] && await createImageBitmap(shots[i]);
      ground();
      if (im) {
        x.drawImage(im, 32, 32, 656, 410);
        im.close();
        x.fillText('picobooth', 360, 492);
      } else {
        const k = Math.min(656 / strip.width, 492 / strip.height);
        x.drawImage(strip, 360 - strip.width * k / 2, 270 - strip.height * k / 2, strip.width * k, strip.height * k);
      }
      progress?.((i + 1) / total);
      await wait(Math.max(0, t0 + (i + 1) * 1000 / FPS - performance.now()));
    }
    rec.stop();
    await done;
    return {blob: new Blob(parts, {type: mimeType.split(';')[0]}), ext: mimeType.includes('mp4') ? 'mp4' : 'webm'};
  }
}
