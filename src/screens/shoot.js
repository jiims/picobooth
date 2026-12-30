// The three ways to shoot. Cute counts down by itself, Classic waits for the button, and Vintage
// flashes without showing you the picture.
import {PINK, burst, ic} from '../art.js';
import {cam} from '../camera.js';
import {LiveEffect, dress} from '../effects.js';
import {picture} from '../strip.js';
import {layout, cover} from '../layout.js';
import {state} from '../state.js';
import {$, $$, toast, NUMBER} from '../ui.js';

export const TAKES = 8;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const FILMING = `<span class="dot"></span>Filming your clip`;
const LOOK = `${ic.up}Look at the webcam`;

// Everything the three share: getting the camera ready, the flash, the space bar and the clip.
function session(root, {press, begin}) {
  let live = true;
  const effect = new LiveEffect($('.over', root) || undefined, () => toast('Effects can’t run in this browser.'));
  effect.set(state.effect);
  const key = (e) => {
    if (e.code !== 'Space' || e.repeat || e.target.closest?.('[data-go]')) return;
    e.preventDefault();
    press();
  };
  addEventListener('keydown', key);
  $('#snap', root).addEventListener('click', press);
  $('.view', root)?.addEventListener('click', press); // on a phone the picture is a button too
  (async () => {
    await cam.ready();
    if (!live) return;
    state.clip.start((x, w, h) => {
      cam.paint(x, w, h);
      const {view} = effect;
      if (effect.effect && view.width > 1) x.drawImage(view, ...cover(view.width, view.height, w, h), 0, 0, w, h);
    });
    begin();
  })();
  return {
    get live() { return live; },
    take() {
      const photo = cam.photo();
      state.photos.push(photo);
      effect.note(photo);
      const f = $('.flash', root);
      f.classList.add('go');
      setTimeout(() => f.classList.remove('go'), 140);
    },
    end() { state.clip.stop(); },
    leave() { live = false; state.clip.stop(); effect.stop(); removeEventListener('keydown', key); },
  };
}

// Counts down once per photo. `now()` skips the rest of the count.
function countdown(s, {seconds, count, onTick, onPhoto, onDone}) {
  let skip = null;
  (async () => {
    for (let i = 0; i < count; i++) {
      let hurry = false;
      const early = new Promise((r) => { skip = () => { hurry = true; r(); }; });
      for (let left = seconds; left > 0 && !hurry; left--) {
        if (!s.live) return;
        onTick(left, i);
        await Promise.race([wait(1000), early]);
      }
      skip = null;
      if (!s.live) return;
      s.take();
      onPhoto(i);
      await wait(900);
    }
    if (s.live) { s.end(); onDone(); }
  })();
  return () => skip?.();
}

// Shows what the strip will crop away, so nobody ends up half out of the picture.
function shades(w, h) {
  const {cells: [c]} = layout({theme: state.theme, shots: state.shots, banner: null}), side = (w - h * c.w / c.h) / 2;
  if (side < w * .04) return '';
  return ['left', 'right'].map((s) => `<div class="shade" style="top:0;bottom:0;${s}:0;width:${side}px"></div>`).join('');
}

// A little print of a photo. The face effect lands on it as soon as the face is found.
const small = (photo, w, h) => {
  const c = picture(photo, 'natural', w * 2, h * 2);
  c.setAttribute('aria-hidden', 'true');
  Promise.resolve(dress(photo, state.effect)).then((p) => { if (p !== photo) c.getContext('2d').drawImage(picture(p, 'natural', w * 2, h * 2), 0, 0); });
  return c;
};

export const cute = () => {
  const n = state.shots, two = n > 4;
  const [w, h] = two ? [92, 122] : [196, 122];
  return {
    ground: '#ffcb2e',
    html: `
<h1 class="sr">Taking your photos</h1>
<div class="abs" style="left:44px;top:30px;width:930px;height:742px"><div class="pack behind"><div class="pk" style="background:${PINK}"></div></div>
<div class="abs" style="left:32px;top:54px;width:866px;height:578px;border-radius:26px;overflow:hidden;border:8px solid #fffdf6;background:#ffd3df"><video class="cam" muted playsinline role="img" aria-label="Your camera" style="width:850px;height:562px"></video><canvas class="over" aria-hidden="true" style="width:850px;height:562px"></canvas>${shades(850, 562)}<div class="flash"></div>
<div class="pill" style="left:18px;top:18px">${FILMING}</div></div>
<div id="count" class="d abs" aria-hidden="true" hidden style="right:-26px;top:-4px;width:228px;height:228px;background:#d93420;clip-path:${burst(18, .86)};display:flex;align-items:center;justify-content:center;font-size:122px;color:#fff;padding-bottom:10px"></div>
<div class="abs" style="left:32px;right:32px;bottom:44px;height:58px;display:flex;align-items:center;justify-content:space-between"><div id="say" role="status" class="d" style="font-size:27px;color:#fff;text-shadow:0 3px 0 #9c1c45">Opening the booth</div><div style="display:flex;align-items:center;gap:8px;font-size:20px;color:#fff;font-weight:800">${LOOK}</div></div></div>
<div class="abs" style="left:1012px;top:42px;width:232px;${n === 4 ? 'height:578px;' : ''}background:#fffdf6;border-radius:20px;padding:16px 18px;display:grid;grid-template-columns:repeat(${two ? 2 : 1},${w}px);gap:12px;align-content:start;box-shadow:0 10px 14px rgba(90,52,0,.22)">${Array.from({length: n}, (_, i) => `<div class="st" style="width:${w}px;height:${h}px;${two ? '--n:30px;--b:32px' : ''}"><span class="d num">${i + 1}</span></div>`).join('')}</div>
<button type="button" id="snap" class="btn d abs" style="left:1012px;top:648px;width:232px;height:68px;font-size:24px">Snap now</button>
<button type="button" id="see" hidden data-go="border" class="btn d abs" style="left:1012px;top:648px;width:232px;height:68px;font-size:24px">See strip</button>
<div id="hint" class="abs" style="left:1012px;top:734px;width:232px;text-align:center;font-size:17px">or press the space bar</div>`,
    mount(root) {
      let now = () => {};
      const stop = cam.show($('.cam', root)), count = $('#count', root), slots = $$('.st', root);
      const s = session(root, {
        press: () => now(),
        begin() {
          now = countdown(s, {
            seconds: state.timer, count: n,
            onTick(left, i) {
              count.hidden = false;
              count.textContent = left;
              count.classList.remove('pop'); void count.offsetWidth; count.classList.add('pop');
              const say = `Photo ${i + 1} of ${n}`;
              if ($('#say', root).textContent !== say) $('#say', root).textContent = say;
              slots.forEach((x, k) => x.classList.toggle('cur', k === i));
            },
            onPhoto(i) {
              count.hidden = true;
              slots[i].classList.replace('cur', 'got') || slots[i].classList.add('got');
              slots[i].prepend(small(state.photos[i], w, h));
            },
            onDone() {
              $('#say', root).textContent = 'All done!';
              $('#snap', root).hidden = $('#hint', root).hidden = true;
              $('#see', root).hidden = false;
              $('#see', root).focus({focusVisible: false});
            },
          });
        },
      });
      return () => { s.leave(); stop(); };
    },
  };
};

const holes = (top) => `<span aria-hidden="true" class="holes" style="top:${top}px">${'<i></i>'.repeat(18)}</span>`;

export const classic = () => ({
  ground: '#d93420',
  html: `
<h1 class="sr">Taking your photos</h1>
<div class="abs" style="left:44px;top:30px;width:868px;height:742px"><div class="pack behind"><div class="pk" style="background:#191210"></div></div>
${holes(48)}<div class="abs" style="left:32px;top:80px;width:804px;height:536px;overflow:hidden;background:#c3d0d8"><video class="cam" muted playsinline role="img" aria-label="Your camera" style="width:804px;height:536px"></video><canvas class="over" aria-hidden="true" style="width:804px;height:536px"></canvas>${shades(804, 536)}<div class="flash"></div>
<div class="pill" style="left:18px;top:18px">${FILMING}</div><div class="pill" style="right:18px;top:18px;gap:8px">${LOOK}</div></div>${holes(630)}
<div class="d abs" style="left:36px;right:36px;bottom:42px;display:flex;justify-content:space-between;font-size:20px;color:#fff6e0"><span id="say">Opening the booth</span><span id="num" role="status" style="color:#ffcb2e"></span></div></div>
<div class="d abs" aria-hidden="true" style="left:952px;top:36px;width:288px;height:86px;border-radius:18px;background:#fff6e0;border:7px solid #191210;display:flex;align-items:center;justify-content:center;gap:16px;font-size:32px;color:#d93420;box-shadow:0 0 44px rgba(255,226,150,.9)"><span class="dot" style="width:20px;height:20px"></span>On air</div>
<div class="abs" style="left:952px;top:146px;width:288px;height:462px;background:#191210;padding:16px 16px 0"><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">${Array.from({length: TAKES}, (_, i) => `<div class="tk"><span class="d no">${i + 1}</span></div>`).join('')}</div><p style="margin-top:10px;font-size:16px;line-height:1.25;color:#fff6e0;text-align:center">${state.shots === TAKES ? 'Take all 8 for this strip' : `Take up to 8, keep your best ${state.shots === 1 ? 'one' : state.shots}`}</p></div>
<button type="button" id="snap" class="btn ink d abs" style="left:952px;top:628px;width:288px;height:66px;font-size:25px">${ic.cam}Snap</button>
<div id="full" hidden class="d abs" style="left:952px;top:628px;width:288px;height:66px;font-size:21px;color:#fff6e0;display:flex;align-items:center;justify-content:center">Roll finished!</div>
<button type="button" id="done" disabled data-go="border" class="btn milk d abs" style="--edge:#8f1b0c;left:952px;top:708px;width:288px;height:58px;font-size:20px"></button>`,
  mount(root) {
    const stop = cam.show($('.cam', root)), boxes = $$('.tk', root), done = $('#done', root);
    let open = false;
    const update = () => {
      const have = state.photos.length, need = state.shots - have, full = have === TAKES;
      boxes.forEach((b, i) => b.classList.toggle('cur', i === have));
      $('#num', root).textContent = full ? '' : `Photo ${have + 1}`;
      $('#say', root).textContent = full ? 'Nice roll!' : root.classList.contains('phone') ? 'Your turn!' : 'Your turn: press space to snap';
      done.disabled = need > 0;
      done.textContent = need > 0 ? `${need} more to go` : 'I’m done';
      $('#snap', root).hidden = full;
      $('#full', root).hidden = !full;
      if (full) { s.end(); done.focus({focusVisible: false}); }
    };
    const s = session(root, {
      press() {
        const i = state.photos.length;
        if (!open || i >= TAKES) return;
        open = false;
        s.take();
        boxes[i].classList.add('got');
        boxes[i].prepend(small(state.photos[i], 123, 92));
        if (state.picks.length < state.shots) state.picks.push(i);
        update();
        setTimeout(() => { open = true; }, 500);
      },
      begin() { open = true; update(); },
    });
    done.textContent = `${state.shots} more to go`;
    return () => { s.leave(); stop(); };
  },
});

const lights = (at) => `<div aria-hidden="true" class="lights" style="${at}:13px">${'<i></i>'.repeat(12)}</div>`;

export const vintage = () => {
  const n = state.shots, [size, gap] = n > 4 ? [42, 11] : [58, 22];
  return {
    ground: '#d9bd8a',
    html: `
<div aria-hidden="true" class="kraft"></div><div aria-hidden="true" class="curtain" style="right:1072px"></div><div aria-hidden="true" class="curtain" style="left:1072px"></div>
<div aria-hidden="true" class="abs" style="left:-3000px;right:-3000px;top:-3000px;height:3026px;background:#3a2417"></div>
<h1 class="d abs" style="left:390px;top:46px;width:500px;height:76px;font-size:32px;background:#f5ead0;color:#3a2417;border:5px solid #3a2417;border-radius:10px;display:flex;align-items:center;justify-content:center">${NUMBER[n]} flash${n > 1 ? 'es' : ''}. No peeking!</h1>
<div class="abs" style="left:252px;top:146px;width:776px;height:436px;border-radius:22px;background:#3a2417;padding:46px">${lights('top')}${lights('bottom')}
<div style="position:relative;width:684px;height:344px;overflow:hidden;border-radius:8px;background:linear-gradient(118deg,transparent 0 30%,rgba(255,255,255,.07) 30% 42%,transparent 42% 47%,rgba(255,255,255,.05) 47% 51%,transparent 51%),#140d09;color:#f5ead0">
<div class="abs" style="inset:64px 0 auto;display:flex;flex-direction:column;align-items:center;gap:26px"><span id="lamp" aria-hidden="true" class="lamp"></span><span id="say" role="status" class="d" style="font-size:34px">Closing the curtain</span></div>
<div class="tip abs" style="left:18px;bottom:16px;display:flex;align-items:center;gap:10px;font-size:17px"><span class="dot" style="background:#ff6a50"></span>Filming your clip</div><div class="tip abs" style="right:18px;bottom:16px;display:flex;align-items:center;gap:8px;font-size:17px">${LOOK}</div></div></div>
<div class="abs" style="left:252px;top:612px;width:460px;display:flex;flex-direction:column;gap:18px;color:#3a2417"><span id="num" class="d" style="font-size:27px">Flash 1 of ${n}</span><div style="display:flex;gap:${gap}px">${`<span class="bulb" style="width:${size}px;height:${size}px"></span>`.repeat(n)}</div></div>
<button type="button" id="snap" class="btn green d abs" style="left:728px;top:626px;width:300px;height:90px;font-size:27px">Flash now</button>
<button type="button" id="see" hidden data-go="develop" class="btn green d abs" style="left:728px;top:626px;width:300px;height:90px;font-size:25px">Get your strip</button>
<div class="flash" style="inset:-3000px"></div>`,
    mount(root) {
      let now = () => {};
      const bulbs = $$('.bulb', root), lamp = $('#lamp', root), say = $('#say', root);
      const s = session(root, {
        press: () => now(),
        begin() {
          now = countdown(s, {
            seconds: state.timer, count: n,
            onTick(left, i) {
              lamp.classList.toggle('hot', left <= 2);
              say.textContent = left <= 2 ? 'Hold still!' : 'Get ready';
              $('#num', root).textContent = `Flash ${i + 1} of ${n}`;
              bulbs.forEach((b, k) => b.classList.toggle('cur', k === i));
            },
            onPhoto(i) { lamp.classList.remove('hot'); bulbs[i].classList.remove('cur'); bulbs[i].classList.add('got'); },
            onDone() {
              lamp.hidden = true;
              say.style.marginTop = '70px';
              say.textContent = n === 1 ? 'That’s it!' : `That’s all ${NUMBER[n].toLowerCase()}!`;
              $('#num', root).textContent = 'All done';
              $$('.tip', root).forEach((t) => { t.hidden = true; });
              $('#snap', root).hidden = true;
              $('#see', root).hidden = false;
              $('#see', root).focus({focusVisible: false});
            },
          });
        },
      });
      return () => s.leave();
    },
  };
};
