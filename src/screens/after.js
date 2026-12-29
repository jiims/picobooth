// After the photos: developing (Vintage), picking a banner (Cute), and the finish.
import {ic, onigiri} from '../art.js';
import {BANNERS, bannerSvg} from '../banners.js';
import {FILTERS} from '../filters.js';
import {SCALE, cover} from '../layout.js';
import {BORDERS, drawStrip, paintBorder, picture} from '../strip.js';
import {state, chosen, look} from '../state.js';
import {$, $$, back, pick, choose, canvas, toast, save, toBlob} from '../ui.js';

// Keeps a drawing of the strip on the page up to date, fitted into a box.
function preview(sheet, {x, y, w, h, turn}) {
  let turnNo = 0;
  const update = async () => {
    const mine = ++turnNo;
    const s = await drawStrip(chosen(), look(), 2);
    if (mine !== turnNo) return;
    const k = Math.min(1, w / s.w, h / s.h);
    Object.assign(sheet.style, {width: `${s.w * k}px`, height: `${s.h * k}px`, left: `${x - s.w * k / 2}px`, top: `${y - s.h * k / 2}px`, transform: `rotate(${turn}deg)`});
    s.canvas.setAttribute('role', 'img');
    s.canvas.setAttribute('aria-label', 'Your photo strip');
    sheet.replaceChildren(s.canvas);
  };
  update();
  return update;
}
const LEFT = {x: 214, y: 436, w: 330, h: 676, turn: -2};

async function saveStrip(button) {
  button.disabled = true;
  try {
    const s = await drawStrip(chosen(), look(), SCALE);
    save(await toBlob(s.canvas), 'png');
  } catch (e) { console.warn(e); toast('The strip couldn’t be saved. Please try again.'); }
  button.disabled = false;
}

const CLIP = {cute: ['#e64674', '#ffffff'], classic: ['#191210', '#fff6e0'], vintage: ['#3a2417', '#f5ead0']};
async function saveClip(button) {
  if (!state.clip.possible) return toast('This browser can’t make videos. Try Chrome, Edge or Firefox.');
  const label = $('span', button), words = label.textContent;
  button.disabled = true;
  try {
    const strip = (await drawStrip(chosen(), look(), 2)).canvas, [colour, ink] = CLIP[state.theme];
    const {blob, ext} = await state.clip.make({colour, ink, strip, progress: (p) => { label.textContent = `Making it ${Math.round(p * 100)}%`; }});
    save(blob, ext);
  } catch (e) { console.warn(e); toast('The clip couldn’t be made. Please try again.'); }
  label.textContent = words;
  button.disabled = false;
}

const savers = (a, b) => `<button type="button" id="strip" class="btn d ${a.cls || ''}" style="height:${a.h}px;flex:${a.flex};font-size:${a.size}px">${ic.down}<span>Save strip</span></button><button type="button" id="clip" class="btn milk d" style="--edge:${b.edge};height:${a.h}px;flex:1;font-size:${b.size}px">${ic.play}<span>Save clip</span></button>`;

function saving(root) {
  $('#strip', root).addEventListener('click', (e) => saveStrip(e.currentTarget));
  $('#clip', root).addEventListener('click', (e) => saveClip(e.currentTarget));
}

const filterButton = (k, h, name = FILTERS[k].name) => pick('filter', k, state.filter === k, 'o', `<span class="fl" style="height:${h}px" data-thumb="${k}"></span><span>${name.replace('&', '&amp;')}</span>`);
const borderButton = (k, name, h) => pick('border', k, state.border === k, 'o', `<span class="sw" style="height:${h}px" data-swatch="${k}"></span><span>${name}</span>`);

// Fills the filter buttons with the first photo, and the border buttons with their pattern.
function thumbs(root) {
  const photo = chosen()[0] || state.photos[0];
  for (const t of $$('[data-thumb]', root)) t.replaceChildren(picture(photo, t.dataset.thumb, 260, Math.round(260 * t.offsetHeight / t.offsetWidth)));
  for (const t of $$('[data-swatch]', root)) {
    const c = canvas(t.offsetWidth * 2, t.offsetHeight * 2), x = c.getContext('2d');
    x.scale(2, 2);
    if (t.dataset.swatch === 'banner') { x.fillStyle = BANNERS[state.banner]?.bg || '#fffdf6'; x.fillRect(0, 0, 999, 999); } else paintBorder(x, t.dataset.swatch, 999, 999);
    t.replaceChildren(c);
  }
}

function choices(root, update) {
  root.addEventListener('click', (e) => {
    for (const k of ['filter', 'border']) {
      const b = e.target.closest(`[data-${k}]`);
      if (!b) continue;
      state[k] = b.dataset[k];
      choose(root, k, state[k]);
      update();
    }
  });
}

const machine = `<div aria-hidden="true" class="kraft"></div><div aria-hidden="true" class="abs" style="right:810px;width:3000px;top:-3000px;height:6800px;background:repeating-linear-gradient(90deg,#6b4226 0 76px,#5a3620 76px 80px)"></div>
<div aria-hidden="true" class="abs" style="left:72px;top:78px;width:326px;height:710px;border-radius:26px;background:linear-gradient(100deg,#8f9a9c,#f2f5f4 24%,#a7b1b2 60%,#dfe5e4)"></div><div aria-hidden="true" class="abs" style="left:104px;top:102px;width:262px;height:3000px;border-radius:14px 14px 0 0;background:#241610"></div>`;
const SLOT = {x: 131, y: 341, w: 206, h: 664, turn: 0};
const slot = (cls) => `<div class="abs" style="left:104px;top:102px;width:262px;height:698px;overflow:hidden"><div class="sheet ${cls}"></div></div>`;

export const develop = () => ({
  ground: '#d9bd8a',
  html: `${machine}${slot('fall wet')}
<div class="abs" style="left:548px;top:150px;width:640px;color:#3a2417"><h1 class="d" style="font-size:66px;line-height:1.05">Developing your strip</h1><p style="margin-top:24px;font-size:24px;line-height:1.45;width:470px">Give it a few seconds. Smudges and spots are part of the charm, so no two strips match.</p>
<div style="display:flex;align-items:flex-end;gap:30px;margin-top:44px"><div class="sway">${onigiri(178)}</div><button type="button" class="btn green d" data-go="finish" style="width:300px;height:84px;font-size:25px;margin-bottom:8px">Skip the wait</button></div></div>`,
  mount(root, go) {
    preview($('.sheet', root), SLOT);
    const t = setTimeout(() => go('finish'), 13000);
    return () => clearTimeout(t);
  },
});

export const banner = () => {
  const now = state.banner || 'birthday';
  return {
    ground: '#ffcb2e',
    html: `
<div aria-hidden="true" class="side" style="background:#0b6b40"></div>
<div class="sheet"></div>
<div class="abs" style="left:44px;top:32px">${back('setup', 'Start over')}</div>
<div class="abs" style="left:470px;top:40px;width:762px"><h1 class="d" style="font-size:50px">Pick a banner</h1>
<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:20px 22px;margin-top:26px">${Object.entries(BANNERS).map(([k, b]) => pick('banner', k, now === k, 'bn', `<span class="fr">${bannerSvg(b)}</span><span class="nm">${b.name}</span>`)).join('')}<label class="bn upload" data-own><span class="fr add"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M12 4v16M4 12h16"/></svg></span><span class="nm">Add your own</span><input type="file" accept="image/*"></label></div>
<div style="display:flex;gap:18px;margin-top:34px"><button type="button" class="btn d" data-go="finish" style="height:84px;flex:1.3;font-size:26px">Use this banner</button><button type="button" id="none" class="btn milk d" style="--edge:#b98d10;height:84px;flex:1;font-size:22px">No banner</button></div></div>`,
    mount(root, go) {
      const mine = $('[data-own]', root);
      const set = (k) => {
        state.banner = k;
        state.border = 'banner';
        choose(root, 'banner', k);
        mine.classList.toggle('on', k === 'own');
        update();
      };
      const showOwn = () => {
        const c = canvas(504, 216), box = $('.fr', mine);
        c.getContext('2d').drawImage(state.own, ...cover(state.own.width, state.own.height, 504, 216), 0, 0, 504, 216);
        box.classList.remove('add');
        box.replaceChildren(c);
      };
      if (state.own) showOwn();
      state.banner = now;
      state.border = 'banner';
      mine.classList.toggle('on', now === 'own');
      const update = preview($('.sheet', root), LEFT);
      root.addEventListener('click', (e) => { const b = e.target.closest('[data-banner]'); if (b) set(b.dataset.banner); });
      $('input', mine).addEventListener('change', async (e) => {
        const file = e.target.files[0];
        e.target.value = '';
        if (!file) return;
        try { state.own = await createImageBitmap(file); } catch { return toast('That file isn’t a picture this browser can open. Try a PNG or JPG.'); }
        showOwn();
        set('own');
      });
      $('#none', root).addEventListener('click', () => { state.banner = null; state.border = 'strawberry'; go('finish'); });
    },
  };
};

const cuteFinish = () => ({
  ground: '#ff9dbb',
  html: `
<div aria-hidden="true" class="side" style="background:#ffcb2e"></div>
<div class="sheet"></div>
<div class="abs" style="left:44px;top:32px">${back('setup', 'Start over')}</div>
<div class="abs" style="left:470px;top:44px;width:762px"><h1 class="d" style="margin-bottom:44px;font-size:56px">Wrap it up</h1>
<h2 class="d" style="font-size:29px">Filter</h2><div style="display:grid;grid-template-columns:repeat(5,1fr);gap:16px;margin-top:14px">${['natural', 'warm', 'cool', 'soft', 'mono'].map((k) => filterButton(k, 112)).join('')}</div>
<h2 class="d" style="margin-top:38px;font-size:29px">Border</h2><div style="display:grid;grid-template-columns:repeat(${state.banner ? 7 : 6},1fr);gap:${state.banner ? 12 : 16}px;margin-top:14px">${state.banner ? borderButton('banner', 'Match', 100) : ''}${Object.entries(BORDERS.cute).map(([k, name]) => borderButton(k, name, 100)).join('')}</div>
<div style="display:flex;gap:18px;margin-top:50px">${savers({h: 88, flex: 1.3, size: 26}, {edge: '#c98a9e', size: 22})}</div></div>`,
  mount(root) {
    choices(root, preview($('.sheet', root), LEFT));
    thumbs(root);
    saving(root);
  },
});

const classicFinish = () => {
  const n = state.shots;
  return {
    ground: '#f3e6c8',
    html: `
<div aria-hidden="true" class="side" style="background:#d93420"></div>
<div class="sheet"></div>
<div class="abs" style="left:44px;top:32px">${back('setup', 'Start over')}</div>
<div class="abs" style="left:470px;top:40px;width:762px"><div style="display:flex;align-items:baseline;justify-content:space-between"><h1 class="d" style="font-size:46px">Pick your best ${n === 1 ? 'one' : n}</h1><span id="num" role="status" style="font-size:20px;font-weight:800"></span></div>
<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-top:26px">${state.photos.map((_, i) => `<button type="button" class="t" data-take="${i}" aria-label="Photo ${i + 1}"><span class="ck"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l5 5L19 7"/></svg></span></button>`).join('')}</div>
<div style="display:grid;grid-template-columns:1fr 1.5fr;gap:44px;margin-top:38px"><div><h2 class="d" style="font-size:27px">Filter</h2><div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:14px">${filterButton('natural', 92, 'Colour')}${filterButton('mono', 92)}</div></div>
<div><h2 class="d" style="font-size:27px">Border</h2><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:14px">${Object.entries(BORDERS.classic).map(([k, name]) => borderButton(k, name, 92)).join('')}</div></div></div>
<div style="display:flex;gap:18px;margin-top:42px">${savers({h: 84, flex: 1.3, size: 26}, {edge: '#c9b88f', size: 22})}</div></div>`,
    mount(root) {
      const update = preview($('.sheet', root), LEFT), takes = $$('[data-take]', root);
      takes.forEach((t, i) => t.prepend(picture(state.photos[i], 'natural', 357, 196)));
      const mark = () => {
        takes.forEach((t, i) => { const on = state.picks.includes(i); t.classList.toggle('on', on); t.setAttribute('aria-pressed', on); });
        $('#num', root).textContent = `${state.picks.length} of ${n} picked`;
        $('#strip', root).disabled = $('#clip', root).disabled = state.picks.length !== n;
      };
      for (const [i, t] of takes.entries()) {
        t.addEventListener('click', () => {
          if (state.picks.includes(i)) state.picks = state.picks.filter((p) => p !== i);
          else if (n === 1) state.picks = [i];
          else if (state.picks.length < n) state.picks = [...state.picks, i].sort((a, b) => a - b);
          else return toast('Your strip is full. Tap a picked photo to take it out first.');
          mark();
          update();
        });
      }
      mark();
      choices(root, update);
      thumbs(root);
      saving(root);
    },
  };
};

const vintageFinish = () => ({
  ground: '#d9bd8a',
  html: `${machine}${slot('')}
<div class="abs" style="left:44px;top:18px">${back('setup', 'Start over')}</div>
<div class="abs" style="left:548px;top:78px;width:660px;color:#3a2417"><h1 class="d" style="font-size:52px">Fresh from the slot</h1>
<h2 class="d" style="margin-top:46px;font-size:27px">Tone</h2><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin-top:14px">${['silver', 'sepia'].map((k) => filterButton(k, 120)).join('')}</div>
<h2 class="d" style="margin-top:36px;font-size:27px">Paper</h2><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin-top:14px">${Object.entries(BORDERS.vintage).map(([k, name]) => borderButton(k, name, 84)).join('')}</div>
<div style="display:flex;gap:18px;margin-top:48px">${savers({h: 86, flex: 1.2, size: 25, cls: 'green'}, {edge: '#a5854e', size: 21})}<button type="button" id="again" class="btn milk d" style="--edge:#a5854e;height:86px;flex:1;font-size:21px">${ic.redo}New strip</button></div></div>`,
  mount(root, go) {
    choices(root, preview($('.sheet', root), SLOT));
    thumbs(root);
    saving(root);
    $('#again', root).addEventListener('click', () => go('again'));
  },
});

export const finish = () => ({cute: cuteFinish, classic: classicFinish, vintage: vintageFinish})[state.theme]();
