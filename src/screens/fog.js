import {ic} from '../art.js';
import {cam} from '../camera.js';
import {Fog} from '../fog.js';
import {state, remember} from '../state.js';
import {$, $$, back, pick, choose, toast, keep, toBlob} from '../ui.js';

export const TOOLS = [['point', 'Point', 'to draw', 'Draw'], ['open', 'Open hand', 'to wipe', 'Wipe'], ['fist', 'Fist', 'to smudge', 'Smudge'], ['blow', 'Blow', 'to fog it up', 'Fog up']];
// What changes with what is on the glass.
const GLASS = {fog: {name: 'Fog mirror', again: 'Fog up', blow: 'to fog it up', label: 'Your camera behind fogged glass'}, snow: {name: 'Snow mirror', again: 'Snow up', blow: 'to snow it up', label: 'Your camera behind snowy glass'}};
export const covers = () => `<div class="covers" role="group" aria-label="On the glass">${[['fog', 'Fog'], ['snow', 'Snow']].map(([k, name]) => pick('glass', k, state.glass === k, '', `${ic[k]}<span>${name}</span>`)).join('')}</div>`;
const SAY = {
  loading: 'Getting ready to see your hands',
  ready: 'Point one finger to draw, or use the mouse',
  mouse: 'Hand tracking can’t run here, so use the mouse',
};
const TOUCH = {
  loading: 'Draw with your finger. Hand signs are loading',
  ready: 'Draw here, or point at the camera',
  mouse: 'Hand signs can’t run in this browser',
};

// The glass itself, with whatever lies on top of it.
const glass = (inner, style = '') => `<div id="glass" class="abs glass" style="${style}"><video class="cam" muted playsinline aria-hidden="true"></video><canvas role="img" aria-label="Your camera behind fogged glass"></canvas><div class="aim" aria-hidden="true"><i></i></div>
${inner}
<div class="out away"><button type="button" id="refog">${ic.blow}<span>Fog up</span></button><button type="button" id="out">${ic.close}Close</button></div></div>`;

export const fog = () => ({
  glass,
  ground: '#dfe6ea',
  html: `
<div class="d abs" style="left:-3000px;right:-3000px;top:-3000px;height:3084px;background:#e64674;box-shadow:inset 0 -8px 0 #c52f5c"></div>
<h1 class="d abs" style="left:0;right:0;top:0;height:84px;display:flex;align-items:center;justify-content:center;font-size:38px;color:#fff;text-shadow:0 4px 0 #9c1c45">${GLASS[state.glass].name}</h1>
<div class="abs" style="left:26px;top:18px">${back('start', 'Shelf')}</div>
<div class="abs" style="right:212px;top:18px">${covers()}</div>
<button type="button" id="full" class="back abs" style="right:26px;top:18px;padding:0 18px 0 14px;gap:9px">${ic.full}Full screen</button>
${glass(`<div id="say" role="status" class="pill ui" style="left:50%;top:20px;transform:translateX(-50%);white-space:nowrap"></div>
<div class="abs ui" style="left:24px;right:24px;bottom:22px;display:flex;justify-content:space-between;pointer-events:none">${TOOLS.map(([k, name, does]) => `<button type="button" class="gs ${k === 'point' ? 'on' : ''}" data-tool="${k}" ${k === 'blow' ? '' : `aria-pressed="${k === 'point'}"`} style="pointer-events:auto">${ic[k]}<span><b>${name}</b><span>${does}</span></span></button>`).join('')}<button type="button" id="save" class="btn d" style="pointer-events:auto;height:88px;padding:0 26px;font-size:20px">${ic.cam}Save</button></div>`, 'left:34px;top:106px;width:1140px;height:668px')}
<div aria-hidden="true" class="abs" style="right:30px;top:250px;width:34px;height:330px;border-radius:18px;background:linear-gradient(90deg,#fff,#a9b7bf);box-shadow:0 10px 16px rgba(30,50,60,.35)"></div>`,
  mount(root) {
    const view = $('canvas', root), say = $('#say', root), buttons = $$('[data-tool]', root);
    const box = $('#glass', root), stop = cam.show($('.cam', root));
    const aim = $('.aim', root);
    let calm = 0, still = 0;
    const mirror = new Fog(view, {
      snowy: state.glass === 'snow',
      onTool(tool) {
        buttons.forEach((b) => b.classList.toggle('live', b.dataset.tool === tool));
        if (tool) say.hidden = true;
      },
      // A small cross where the hand is aiming.
      onAim(p) {
        aim.classList.toggle('seen', !!p);
        if (p) aim.style.transform = `translate(${p.x * view.clientWidth}px, ${p.y * view.clientHeight}px)`;
      },
      onState(s) {
        say.hidden = false;
        say.textContent = (matchMedia('(pointer: coarse)').matches ? TOUCH : SAY)[s];
        clearTimeout(calm);
        if (s !== 'loading') calm = setTimeout(() => { say.hidden = true; }, 9000);
      },
    });
    for (const b of buttons) {
      b.addEventListener('click', () => {
        if (b.dataset.tool === 'blow') return mirror.blow();
        mirror.tool = b.dataset.tool;
        for (const o of buttons) if (o.dataset.tool !== 'blow') { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', o === b); }
      });
    }
    const cover = () => {
      const {name, again, blow, label} = GLASS[state.glass], b = $('[data-tool=blow]', root);
      choose(root, 'glass', state.glass);
      $('h1', root).textContent = name;
      $('#refog span', root).textContent = again;
      // Phones have one word on this button, laptops a name and what it does.
      $('span span', b) ? $('span span', b).textContent = blow : $('span', b).textContent = again;
      view.setAttribute('aria-label', label);
      mirror.cover(state.glass === 'snow');
    };
    for (const b of $$('[data-glass]', root)) b.addEventListener('click', () => { state.glass = b.dataset.glass; remember(); cover(); });
    cover();
    $('#save', root).addEventListener('click', async () => {
      try { await keep(await toBlob(mirror.picture()), 'png'); } catch { toast('The picture couldn’t be saved. Please try again.'); }
    });
    // Full screen is the fog and nothing else. The browser leaves it on Escape. An iPhone can't give a
    // page the whole screen, so there the fog fills the page, and going back leaves it.
    const out = $('.out', root), phone = root.classList.contains('phone');
    let filled = false, faked = false, hide = 0;
    const peek = () => { out.classList.remove('away'); clearTimeout(hide); hide = setTimeout(() => out.classList.add('away'), 2500); };
    const fill = (on) => {
      if (on === filled) return;
      box.classList.toggle('filled', filled = on);
      if (on) { mirror.fill(1); peek(); }
    };
    const change = () => fill(document.fullscreenElement === box), popped = () => { if (faked) fill(faked = false); };
    document.addEventListener('fullscreenchange', change);
    addEventListener('popstate', popped);
    $('#full', root).addEventListener('click', async () => {
      try { await box.requestFullscreen({navigationUI: 'hide'}); } catch {
        if (!phone) return toast('This browser can’t show the mirror full screen.');
        faked = true;
        history.pushState(null, '', '#fog');
        fill(true);
      }
    });
    $('#out', root).addEventListener('click', () => (faked ? history.back() : document.exitFullscreen()));
    $('#refog', root).addEventListener('click', () => { mirror.blow(); peek(); });
    // The buttons keep out of the way of a drawing and come back once the finger is lifted.
    view.addEventListener('pointerdown', () => { clearTimeout(hide); out.classList.add('away'); });
    for (const n of ['pointerup', 'pointercancel']) view.addEventListener(n, () => { if (filled) peek(); });
    // A mouse that isn't moving shouldn't lie on the glass either.
    const moved = () => {
      box.classList.remove('still');
      clearTimeout(still);
      still = setTimeout(() => box.classList.add('still'), 1200);
    };
    box.addEventListener('pointermove', moved);
    box.addEventListener('fullscreenchange', moved);
    return () => { clearTimeout(calm); clearTimeout(still); clearTimeout(hide); document.removeEventListener('fullscreenchange', change); removeEventListener('popstate', popped); mirror.stop(); stop(); };
  },
});
