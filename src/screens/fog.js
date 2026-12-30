import {ic} from '../art.js';
import {cam} from '../camera.js';
import {Fog} from '../fog.js';
import {$, $$, back, toast, save, toBlob} from '../ui.js';

const TOOLS = [['pinch', 'Pinch', 'to draw'], ['open', 'Open hand', 'to wipe'], ['fist', 'Fist', 'to smudge'], ['blow', 'Blow', 'to fog it up']];
const SAY = {
  loading: 'Getting ready to see your hands',
  ready: 'Touch thumb and finger together to draw, or use the mouse',
  mouse: 'Hand tracking can’t run here, so use the mouse',
};

export const fog = () => ({
  ground: '#dfe6ea',
  html: `
<div class="d abs" style="left:-3000px;right:-3000px;top:-3000px;height:3084px;background:#e64674;box-shadow:inset 0 -8px 0 #c52f5c"></div>
<h1 class="d abs" style="left:0;right:0;top:0;height:84px;display:flex;align-items:center;justify-content:center;font-size:38px;color:#fff;text-shadow:0 4px 0 #9c1c45">Fog mirror</h1>
<div class="abs" style="left:26px;top:18px">${back('start', 'Shelf')}</div>
<button type="button" id="full" class="back abs" style="right:26px;top:18px;padding:0 18px 0 14px;gap:9px">${ic.full}Full screen</button>
<div id="glass" class="abs glass" style="left:34px;top:106px;width:1140px;height:668px"><video class="cam" muted playsinline aria-hidden="true"></video><canvas role="img" aria-label="Your camera behind fogged glass"></canvas><div class="aim" aria-hidden="true"><i></i></div>
<div id="say" role="status" class="pill ui" style="left:50%;top:20px;transform:translateX(-50%);white-space:nowrap"></div>
<div class="abs ui" style="left:24px;right:24px;bottom:22px;display:flex;justify-content:space-between;pointer-events:none">${TOOLS.map(([k, name, does]) => `<button type="button" class="gs ${k === 'pinch' ? 'on' : ''}" data-tool="${k}" ${k === 'blow' ? '' : `aria-pressed="${k === 'pinch'}"`} style="pointer-events:auto">${ic[k]}<span><b>${name}</b><span>${does}</span></span></button>`).join('')}<button type="button" id="save" class="btn d" style="pointer-events:auto;height:88px;padding:0 26px;font-size:20px">${ic.cam}Save</button></div></div>
<div aria-hidden="true" class="abs" style="right:30px;top:250px;width:34px;height:330px;border-radius:18px;background:linear-gradient(90deg,#fff,#a9b7bf);box-shadow:0 10px 16px rgba(30,50,60,.35)"></div>`,
  mount(root) {
    const view = $('canvas', root), say = $('#say', root), buttons = $$('[data-tool]', root);
    const box = $('#glass', root), stop = cam.show($('.cam', root));
    const aim = $('.aim', root);
    let calm = 0, still = 0;
    const glass = new Fog(view, {
      onTool(tool) {
        buttons.forEach((b) => b.classList.toggle('live', b.dataset.tool === tool));
        if (tool) say.hidden = true;
      },
      // Shows where the hand is aiming: a ring, a full dot while it draws, and for wiping and
      // smudging a ring as wide as what it does.
      onAim(p, sign, wide) {
        aim.classList.toggle('seen', !!p);
        if (!p) return;
        const w = view.clientWidth, size = sign ? Math.max(20, wide * w) : 34;
        aim.dataset.sign = sign || '';
        aim.style.transform = `translate(${p.x * w}px, ${p.y * view.clientHeight}px)`;
        aim.style.setProperty('--size', `${Math.round(size)}px`);
      },
      onState(s) {
        say.hidden = false;
        say.textContent = SAY[s];
        clearTimeout(calm);
        if (s !== 'loading') calm = setTimeout(() => { say.hidden = true; }, 9000);
      },
    });
    for (const b of buttons) {
      b.addEventListener('click', () => {
        if (b.dataset.tool === 'blow') return glass.blow();
        glass.tool = b.dataset.tool;
        for (const o of buttons) if (o.dataset.tool !== 'blow') { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', o === b); }
      });
    }
    $('#save', root).addEventListener('click', async () => {
      try { save(await toBlob(glass.picture()), 'png'); } catch { toast('The picture couldn’t be saved. Please try again.'); }
    });
    // Full screen is the fog and nothing else. The browser leaves it on Escape.
    $('#full', root).addEventListener('click', async () => {
      try { await box.requestFullscreen(); glass.fill(1); } catch { toast('This browser can’t show the fog full screen.'); }
    });
    // A mouse that isn't moving shouldn't lie on the glass either.
    const moved = () => {
      box.classList.remove('still');
      clearTimeout(still);
      still = setTimeout(() => box.classList.add('still'), 1200);
    };
    box.addEventListener('pointermove', moved);
    box.addEventListener('fullscreenchange', moved);
    return () => { clearTimeout(calm); clearTimeout(still); glass.stop(); stop(); };
  },
});
