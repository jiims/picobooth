// Start, allow your camera, and set up.
import {PINK, BLUE, onigiri, mini, burst, zig, ic, SMILE} from '../art.js';
import {cam} from '../camera.js';
import {state, remember, newRoll} from '../state.js';
import {EFFECTS, LiveEffect} from '../effects.js';
import {$, back, pick, choose, toast} from '../ui.js';

const art = (name) => `./art/${name}.webp`;

export const BAGS = {
  booth: `<span class="pk" style="background:${PINK}"><span class="sheen"></span>
<span class="d abs" style="top:58px;left:0;right:0;text-align:center;font-size:55px;line-height:1.02;color:#fff;letter-spacing:-.02em;text-shadow:0 4px 0 #9c1c45">Photo<br>booth</span>
<span class="abs" style="left:26px;top:196px;width:260px;height:206px;border-radius:50%;overflow:hidden;border:7px solid #fffdf6;background:#fbe08a"><img src="${art('p1')}" alt="" style="width:100%;height:100%;object-fit:cover;object-position:50% 100%"></span>
<span class="k abs" lang="ko" aria-hidden="true" style="left:0;right:0;bottom:52px;text-align:center;font-size:52px;color:#fffdf6">찰칵!</span></span>
<span class="d abs" style="right:-34px;top:372px;width:122px;height:122px;background:#fffdf6;clip-path:${burst(16)};display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:15px;color:#d93420"><span style="font-size:27px">1 to 8</span><span style="margin-top:5px">photos</span></span>`,
  fog: `<span class="pk" style="background:${BLUE}"><span class="sheen"></span>
<span class="d abs" style="top:56px;left:0;right:0;text-align:center;font-size:54px;line-height:1.02;color:#fff;letter-spacing:-.02em;text-shadow:0 4px 0 #0f4a74">Fog<br>mirror</span>
<span class="abs" style="left:28px;top:192px;width:234px;height:188px;border-radius:30px;overflow:hidden;border:7px solid #fffdf6"><img src="${art('fog')}" alt="" style="width:100%;height:100%;object-fit:cover"><svg aria-hidden="true" viewBox="0 0 100 100" width="104" class="abs" style="left:58px;top:34px"><path d="${SMILE}" fill="none" stroke="#4d5f73" stroke-width="9" stroke-linecap="round"/></svg></span>
<span class="k abs" lang="ko" aria-hidden="true" style="left:0;right:0;bottom:50px;text-align:center;font-size:46px;color:#fffdf6">뽀득뽀득</span></span>`,
};

export const start = () => ({
  ground: '#ffcb2e',
  html: `
<div class="abs" style="left:64px;top:72px;width:520px">
<h1 class="d" style="font-size:128px;line-height:1.13;margin-top:-18px;color:#d93420;letter-spacing:-.02em">pico<br>booth</h1>
<p style="margin-top:14px;font-size:25px;line-height:1.4;width:390px">A photobooth for your laptop. Pick something off the shelf.</p></div>
<div class="abs" style="left:92px;top:440px">${onigiri(184)}</div>
<div class="abs" style="left:318px;top:430px;transform:rotate(3deg)">${mini(5, 134, 188)}</div>
<div class="rail" style="top:618px;height:66px"></div>
<button type="button" class="pack shelf" data-go="setup" style="position:absolute;left:560px;top:86px;width:312px;height:534px">${BAGS.booth}</button>
<button type="button" class="pack shelf" data-go="fog" style="position:absolute;left:924px;top:128px;width:290px;height:492px">${BAGS.fog}</button>
<div class="tag abs" style="left:606px;top:628px;width:220px;height:46px;font-size:19px">Take a photo strip</div>
<div class="tag abs" style="left:962px;top:628px;width:214px;height:46px;font-size:19px">Draw on fog or snow</div>
<div aria-hidden="true" class="abs" style="left:-3000px;right:-3000px;top:684px;height:3000px;background:#0b6b40"><div class="abs" style="left:1890px;top:34px;display:flex;gap:4px">${Array.from({length: 23}, (_, i) => mini(i)).join('')}</div><div class="abs" style="inset:0 0 auto;height:116px;background:linear-gradient(rgba(20,40,10,.5),rgba(20,40,10,0) 60%)"></div></div>`,
});

const PROBLEMS = {
  NotAllowedError: ['Camera is blocked', 'Click the camera icon in your browser’s address bar, choose <b>Allow</b>, then try again.', 'Open the site settings next to the web address, set Camera to <b>Allow</b>, then try again.'],
  NotFoundError: ['No camera found', 'Plug in a webcam, or open its privacy cover, then try again.', 'This browser can’t find a camera. Try Safari or Chrome.'],
  NotReadableError: ['Camera is busy', 'Another app is using it. Close video calls and other camera apps, then try again.'],
  Insecure: ['Wrong kind of link', 'Browsers only share the camera with secure pages. Open picobooth with https, or on this computer as localhost.'],
};

export const allow = () => ({
  ground: '#ffcb2e',
  html: `
<div aria-hidden="true" class="abs" style="left:-3000px;right:-3000px;top:690px;height:3000px;background:#0b6b40;border-top:16px solid #fffdf6"></div>
<div class="abs" style="left:48px;top:26px">${back('start', 'Shelf')}</div>
<div class="abs" style="left:64px;top:128px;width:500px"><h1 class="d" style="font-size:68px;line-height:1.04;color:#d93420">Allow your camera</h1>
<p id="how" role="status" style="margin-top:26px;font-size:24px;line-height:1.45;width:450px">Your browser will ask to use the webcam. Choose <b style="font-weight:800">Allow</b> and we’ll open the booth.</p>
<button type="button" id="on" class="btn d" style="margin-top:36px;width:360px;height:84px;font-size:27px">${ic.cam}<span>Turn on camera</span></button>
<p style="margin-top:34px;font-size:19px;line-height:1.45;width:430px">Your photos stay on this computer. Nothing is uploaded.</p></div>
<div aria-hidden="true" class="abs" style="left:640px;top:166px;width:560px;height:400px;border-radius:34px 34px 0 0;background:#2a1710;padding:46px 22px 22px"><div style="position:relative;width:516px;height:332px;border-radius:12px;overflow:hidden;background:${PINK}"><div class="abs" style="left:141px;top:92px">${onigiri(234)}</div></div>
<span class="led abs" style="left:270px;top:14px;width:20px;height:20px;border-radius:50%;background:#7dff9f;border:4px solid #fffdf6"></span></div>
<div aria-hidden="true" class="abs" style="left:586px;top:566px;width:668px;height:124px;background:#fffdf6;clip-path:polygon(8.1% 0,91.9% 0,100% 82%,100% 100%,0 100%,0 82%)"><div class="abs" style="left:104px;right:104px;top:16px;height:52px;background:repeating-linear-gradient(90deg,#2a1710 0 34px,transparent 34px 42px);-webkit-mask:repeating-linear-gradient(#000 0 13px,transparent 13px 19px);mask:repeating-linear-gradient(#000 0 13px,transparent 13px 19px)"></div><div class="abs" style="left:264px;top:78px;width:140px;height:24px;border-radius:6px;background:#eadfc6"></div></div>
<div class="d abs" aria-hidden="true" style="left:944px;top:44px;width:148px;height:148px;background:#d93420;color:#fff;clip-path:${burst(16)};display:flex;align-items:center;justify-content:center;text-align:center;font-size:21px;line-height:1.15">Look<br>here</div>`,
  mount(root, go) {
    let gone = false;
    const button = $('#on', root), ask = async () => {
      button.disabled = true;
      try {
        await cam.start();
        if (gone) return cam.stop();
        go(state.next);
      } catch (e) {
        if (gone) return;
        const [title, help, touch = help] = PROBLEMS[e.name] || ['Camera didn’t start', 'Check that the camera works in another app, then try again.'];
        $('h1', root).textContent = title;
        $('#how', root).innerHTML = root.classList.contains('phone') ? touch : help;
        $('span', button).textContent = 'Try again';
        button.disabled = false;
      }
    };
    button.addEventListener('click', ask);
    // No need to explain a question the browser won't ask.
    navigator.permissions?.query({name: 'camera'}).then((p) => { if (p.state === 'granted' && !gone && !button.disabled) ask(); }).catch(() => {});
    return () => { gone = true; };
  },
});

const duo = (a, b, style, img = '') => `<span class="duo" style="${style}">${[a, b].map((k) => `<img src="${art('p' + k)}" alt="" style="${img}">`).join('')}</span>`;
export const THEMES = [
  ['cute', 'Cute', 60, PINK, '#fff', 46, duo(1, 2, 'background:#fff;border-radius:14px', 'background:#d8c6ff')],
  ['classic', 'Classic', 318, '#d93420', '#fff6e0', 37, duo(3, 4, 'background:#191210', 'background:#c3d0d8')],
  ['vintage', 'Vintage', 576, '#efe4cb', '#2a1710', 36, duo(2, 4, 'background:#fff', 'background:#ddd;filter:grayscale(1) contrast(1.2) sepia(.18)')],
];
const NAMES = {cute: 'Cute', classic: 'Classic', vintage: 'Vintage'};

export const setup = () => ({
  ground: '#ffcb2e',
  html: `
<div class="abs" style="left:48px;top:26px;display:flex;align-items:center;gap:20px">${back('start', 'Shelf')}<h1 class="d" style="font-size:32px">Fill your basket</h1></div>
<div class="rail" style="top:392px;height:36px;right:422px;border-radius:0 8px 8px 0"></div>
${THEMES.map(([k, name, x, bg, ink, size, frames]) => pick('theme', k, state.theme === k, 'pack th', `<span class="pk" style="background:${bg}"><span class="sheen"></span><span class="d abs" style="top:48px;left:0;right:0;text-align:center;font-size:${size}px;color:${ink}">${name}</span>${frames}</span><span class="chosen d" aria-hidden="true">Chosen</span>`, `position:absolute;left:${x}px;top:104px;width:222px;height:290px`)).join('')}
<div class="abs opts" style="left:60px;top:462px"><h2>How many photos?</h2><div style="display:flex;gap:12px">${[1, 2, 4, 6, 8].map((n) => pick('shots', n, state.shots === n, 'tag big', n)).join('')}</div></div>
<div class="abs opts" style="left:536px;top:462px"><h2 id="tt">Time between photos</h2><div style="display:flex;gap:12px" id="times">${[3, 5, 10].map((n) => pick('timer', n, state.timer === n, 'tag md', `${n} sec`)).join('')}</div><p id="self" style="font-size:19px;line-height:1.4;width:310px">In Classic you press the button yourself, so take your time.</p></div>
<div class="abs opts" style="left:60px;top:634px;width:790px"><h2>Effect</h2><div style="display:grid;grid-template-columns:repeat(9,auto);gap:8px">${Object.entries(EFFECTS).map(([k, name]) => pick('effect', k, state.effect === k, 'tag fx', name)).join('')}</div></div>
<div class="abs" style="left:894px;top:0;width:340px;height:780px"><div class="abs" style="inset:0;filter:drop-shadow(0 12px 14px rgba(90,52,0,.3))"><div class="abs" style="left:0;right:0;top:-3000px;height:3001px;background:#fffdf6"></div><div class="abs" style="inset:0;background:#fffdf6;clip-path:${zig(30, 9, false, true)}"></div></div><div class="abs" style="inset:0;padding:32px 28px 0">
<video class="cam" muted playsinline role="img" aria-label="Your camera" style="width:284px;height:200px;border-radius:10px;background:#ffd3df"></video><canvas class="over" aria-hidden="true" style="left:28px;top:32px;width:284px;height:200px;border-radius:10px"></canvas>
<div class="d" style="text-align:center;font-size:27px;margin:26px 0 18px">picobooth</div>
<div style="border-top:3px dashed #2a1710;border-bottom:3px dashed #2a1710;padding:20px 0;display:grid;gap:15px">${['Theme', 'Strip', 'Timer', 'Effect'].map((n) => `<div class="row"><span>${n}</span><b id="r${n}"></b></div>`).join('')}</div>
<button type="button" id="go" class="btn d" style="margin-top:26px;width:284px;height:80px;font-size:29px">Start</button>
<div aria-hidden="true" style="margin:30px auto 0;width:220px;height:56px;background:repeating-linear-gradient(90deg,#2a1710 0 3px,transparent 3px 6px,#2a1710 6px 7px,transparent 7px 12px,#2a1710 12px 17px,transparent 17px 19px)"></div>
<div class="k" lang="ko" aria-hidden="true" style="text-align:center;margin-top:10px;font-size:19px">감사합니다</div></div></div>`,
  mount(root, go) {
    const set = (id, v) => { const at = $(`#r${id}`, root); if (at) at.textContent = v; }; // phones only show the face effect
    const update = () => {
      const self = state.theme === 'classic';
      set('Theme', NAMES[state.theme]);
      set('Strip', state.shots === 1 ? '1 photo' : `${state.shots} photos`);
      set('Timer', self ? 'You press' : `${state.timer} seconds`);
      set('Effect', state.effect === 'none' || face.ready ? EFFECTS[state.effect] : 'Loading…');
      $('#tt', root).textContent = self ? 'Timer' : 'Time between photos';
      $('#times', root).hidden = self;
      $('#self', root).hidden = !self;
    };
    root.addEventListener('click', (e) => {
      for (const k of ['theme', 'shots', 'timer', 'effect']) {
        const b = e.target.closest(`[data-${k}]`);
        if (!b) continue;
        state[k] = typeof state[k] === 'number' ? +b.dataset[k] : b.dataset[k];
        choose(root, k, state[k]);
        update();
        remember();
        if (k === 'effect') {
          face.set(state.effect);
          if (state.effect === 'sixseven') toast('Hold up both hands, palms up, and bob them like 6 7.');
        }
      }
    });
    $('#go', root).addEventListener('click', () => { newRoll(); go(state.theme); });
    const face = new LiveEffect($('.over', root), () => {
      state.effect = 'none';
      choose(root, 'effect', 'none');
      update();
      toast('Effects can’t run in this browser.');
    }, () => update());
    face.set(state.effect);
    update();
    const stop = cam.show($('.cam', root));
    return () => { face.stop(); stop(); };
  },
});
