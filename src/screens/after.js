// After the photos: developing (Vintage), then banner and border, then filter and face effect.
import {ic, onigiri} from '../art.js';
import {BANNERS, bannerSvg} from '../banners.js';
import {EFFECTS, dress, sixSevensIn} from '../effects.js';
import {paintButton, sixSevenFont} from '../sixseven.js';
import {FILTERS} from '../filters.js';
import {facesIn} from '../vision.js';
import {SCALE, cover} from '../layout.js';
import {BORDERS, drawStrip, paintBorder, picture} from '../strip.js';
import {state, chosen, look} from '../state.js';
import {$, $$, back, pick, choose, called, canvas, toast, keep, sheetFor, toBlob} from '../ui.js';

// Keeps a drawing of the strip on the page up to date, fitted into a box. On a phone the box is
// whatever room is left, which changes when the phone is turned.
function preview(sheet, box) {
  let turnNo = 0, size = null;
  const room = sheet.closest('.phone') && sheet.parentElement;
  const place = () => {
    if (!size) return;
    const {x, y, w, h, turn} = room ? {x: room.clientWidth / 2, y: room.clientHeight / 2, w: room.clientWidth - 24, h: room.clientHeight - 24, turn: 0} : box;
    const k = Math.min(1, w / size.w, h / size.h);
    Object.assign(sheet.style, {width: `${size.w * k}px`, height: `${size.h * k}px`, left: `${x - size.w * k / 2}px`, top: `${y - size.h * k / 2}px`, transform: `rotate(${turn}deg)`});
  };
  if (room) new ResizeObserver(place).observe(room);
  const update = async () => {
    const mine = ++turnNo;
    const s = await drawStrip(chosen(), look(), 2);
    if (mine !== turnNo) return;
    size = s;
    place();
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
    await keep(await toBlob(s.canvas), 'png');
  } catch (e) { console.warn(e); toast('The strip couldn’t be saved. Please try again.'); }
  button.disabled = false;
}

const CLIP = {cute: '#e64674', classic: '#191210', vintage: '#3a2417'};
async function saveClip(button) {
  if (!state.clip.possible) return toast('This browser can’t make videos. Try Chrome, Edge or Firefox.');
  const label = $('span', button), words = 'Save clip';
  // An iPhone only opens its save sheet right after a tap, and making the clip takes longer than that.
  if (button.made) {
    try { await keep(...button.made); } catch (e) { console.warn(e); toast('The clip couldn’t be saved. Please try again.'); }
    return;
  }
  button.disabled = true;
  try {
    const strip = (await drawStrip(chosen(), look(), 2)).canvas;
    const {blob, ext} = await state.clip.make({colour: CLIP[state.theme], strip, progress: (p) => { label.textContent = `Making it ${Math.round(p * 100)}%`; }});
    if (sheetFor(blob, ext)) { button.made = [blob, ext]; label.textContent = 'Clip ready'; toast('Your clip is ready. Tap it once more to save it.'); } else { await keep(blob, ext); label.textContent = words; }
  } catch (e) { console.warn(e); label.textContent = words; toast('The clip couldn’t be made. Please try again.'); }
  button.disabled = false;
}

export const filterButton = (k, h, name = FILTERS[k].name) => pick('filter', k, state.filter === k, 'o', `<span class="fl" style="--t:${h}px" data-thumb="${k}"></span><span>${name.replace('&', '&amp;')}</span>`);
const borderButton = (k, name, h) => pick('border', k, state.border === k, 'o', `<span class="sw" style="--t:${h}px" data-swatch="${k}"></span><span>${name}</span>`);
export const effectButton = ([k, name]) => pick('effect', k, state.effect === k, 'o', `<span class="fl" style="--t:92px" data-face="${k}"></span><span style="font-size:15px;white-space:nowrap">${name}</span>`);

// Fills the border buttons with their pattern.
function swatches(root) {
  for (const t of $$('[data-swatch]', root)) {
    const c = canvas(t.offsetWidth * 2, t.offsetHeight * 2), x = c.getContext('2d');
    x.scale(2, 2);
    if (t.dataset.swatch === 'banner') { x.fillStyle = BANNERS[state.banner]?.bg || '#fffdf6'; x.fillRect(0, 0, 999, 999); } else paintBorder(x, t.dataset.swatch, 999, 999);
    t.replaceChildren(c);
  }
}

// Fills the filter and face buttons with the first photo, so each shows what it does.
async function thumbs(root) {
  const photo = chosen()[0] || state.photos[0], fit = (t) => [260, Math.round(260 * t.offsetHeight / t.offsetWidth)];
  const filters = async () => {
    const p = await dress(photo, state.effect);
    for (const t of $$('[data-thumb]', root)) t.replaceChildren(picture(p, t.dataset.thumb, ...fit(t)));
  };
  filters();
  const buttons = $$('[data-face]', root);
  for (const t of buttons) {
    const [w, h] = fit(t), c = canvas(w, h);
    c.getContext('2d').drawImage(picture(photo, 'natural', w, h), 0, 0);
    t.replaceChildren(c);
  }
  // Not everyone holds up their hands in the first photo, so this button always shows its numbers.
  const numbers = (t) => t.dataset.face === 'sixseven' && paintButton($('canvas', t).getContext('2d'));
  await sixSevenFont();
  buttons.forEach(numbers);
  const [face] = await facesIn(photo);
  $('#noface', root).hidden = !!face;
  if (face) {
    // Close up on the first face, with room above for ears.
    const xs = face.map((p) => p.x * photo.width), ys = face.map((p) => p.y * photo.height), top = Math.min(...ys), tall = Math.max(...ys) - top;
    for (const t of buttons) {
      const [w, h] = fit(t), c = canvas(w, h), dh = tall * 1.95, dw = dh * w / h;
      c.getContext('2d').drawImage(t.dataset.face === 'sixseven' ? photo : await dress(photo, t.dataset.face), (Math.min(...xs) + Math.max(...xs)) / 2 - dw / 2, top - tall * .75, dw, dh, 0, 0, w, h);
      t.replaceChildren(c);
      numbers(t);
    }
  }
  return filters;
}

function choices(root, onPick) {
  root.addEventListener('click', (e) => {
    for (const k of ['filter', 'border', 'effect']) {
      const b = e.target.closest(`[data-${k}]`);
      if (!b) continue;
      state[k] = b.dataset[k];
      choose(root, k, state[k]);
      onPick(k);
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
<div style="display:flex;align-items:flex-end;gap:30px;margin-top:44px"><div class="sway">${onigiri(178)}</div><button type="button" class="btn green d" data-go="border" style="width:300px;height:84px;font-size:25px;margin-bottom:8px">Skip the wait</button></div></div>`,
  mount(root, go) {
    preview($('.sheet', root), SLOT);
    const t = setTimeout(() => go('border'), 13000);
    return () => clearTimeout(t);
  },
});

// How each theme dresses the two pages after the photos: first the frame, then the filter and faces.
export const SKIN = {
  cute: {ground: '#ffcb2e', side: '#0b6b40', last: '#ff9dbb', lastSide: '#ffcb2e', edge: '#b98d10', lastEdge: '#c98a9e', filters: ['natural', 'warm', 'cool', 'soft', 'mono']},
  classic: {ground: '#f3e6c8', side: '#d93420', last: '#f3e6c8', lastSide: '#d93420', edge: '#c9b88f', lastEdge: '#c9b88f', filters: ['natural', 'mono']},
  vintage: {ground: '#d9bd8a', last: '#d9bd8a', edge: '#a5854e', lastEdge: '#a5854e', filters: ['silver', 'sepia'], button: 'green'},
};
const strip = (side) => (side ? `<div aria-hidden="true" class="side" style="background:${side}"></div><div class="sheet"></div>` : `${machine}${slot('')}`);
const spot = () => (state.theme === 'vintage' ? SLOT : LEFT);
const head = (words, size = 46) => `<h1 class="d" style="font-size:${size}px">${words}</h1>`;
const sub = (words, top = 28) => `<h2 class="d" style="margin-top:${top}px;font-size:26px">${words}</h2>`;
const row = (n, gap, inner) => `<div style="display:grid;grid-template-columns:repeat(${n},1fr);gap:${gap}px;margin-top:14px">${inner}</div>`;

const TICK = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l5 5L19 7"/></svg>';
export const bannerButtons = () => `${pick('banner', 'none', !state.banner, 'bn', '<span class="fr add"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M5 19 19 5"/></svg></span><span class="nm">No banner</span>')}${Object.entries(BANNERS).map(([k, b]) => pick('banner', k, state.banner === k, 'bn', `<span class="fr">${bannerSvg(b)}</span><span class="nm">${b.name}</span>`)).join('')}<label class="bn upload" data-own><span class="fr add"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M12 4v16M4 12h16"/></svg></span><span class="nm">Your own</span><input type="file" accept="image/*"></label>`;
export const takeButtons = () => state.photos.map((_, i) => `<button type="button" class="t" data-take="${i}" aria-label="Photo ${i + 1}"><span class="ck">${TICK}</span></button>`).join('');
export const borderButtons = (h) => Object.entries(BORDERS[state.theme]).map(([k, name]) => borderButton(k, name, h)).join('') + (state.theme === 'cute' ? borderButton('banner', 'Match', h) : '');
const FRAME = {
  cute: () => `${head('Dress it up')}${sub('Banner', 24)}
<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:14px 14px;margin-top:14px">${bannerButtons()}</div>
${sub('Border')}${row(7, 14, borderButtons(96))}`,
  classic: () => `<div style="display:flex;align-items:baseline;justify-content:space-between">${head(`Pick your best ${state.shots === 1 ? 'one' : state.shots}`)}<span id="num" role="status" style="font-size:20px;font-weight:800"></span></div>
<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-top:26px">${takeButtons()}</div>
${sub('Border', 38)}${row(3, 16, borderButtons(100))}`,
  vintage: () => `${head('Fresh from the slot', 50)}${sub('Border', 46)}${row(3, 20, borderButtons(150))}`,
};
const side = (html) => `<div class="abs" style="${state.theme === 'vintage' ? 'left:548px;top:78px;width:660px;color:#3a2417' : 'left:470px;top:40px;width:762px'}">${html}</div>`;
const corner = (html) => `<div class="abs" style="left:44px;top:${state.theme === 'vintage' ? 18 : 32}px">${html}</div>`;

export const border = () => {
  const skin = SKIN[state.theme];
  return {
    ground: skin.ground,
    html: `${strip(skin.side)}${corner(back('setup', 'Start over'))}
${side(`${FRAME[state.theme]()}<button type="button" id="next" class="btn d ${skin.button || ''}" data-go="finish" style="margin-top:34px;height:84px;width:340px;font-size:26px">Next: filters${ic.next}</button>`)}`,
    mount(root) {
      const update = preview($('.sheet', root), spot());
      choices(root, update);
      swatches(root);
      if (state.theme === 'cute') banners(root, update);
      if (state.theme === 'classic') takes(root, update);
    },
  };
};

function banners(root, update) {
  const mine = $('[data-own]', root), match = $('[data-border=banner]', root);
  const mark = () => {
    choose(root, 'banner', state.banner || 'none');
    choose(root, 'border', state.border);
    mine.classList.toggle('on', state.banner === 'own');
    if (state.banner === 'own') called(root, 'banner', 'Your own');
    // Without a banner there is no colour to match.
    match.disabled = !state.banner;
    swatches(root);
  };
  const set = (k) => {
    // The border follows the banner until another one is picked.
    if (!state.banner && k) state.border = 'banner';
    if (!k && state.border === 'banner') state.border = 'strawberry';
    state.banner = k;
    mark();
    update();
  };
  const showOwn = () => {
    const c = canvas(504, 216), box = $('.fr', mine);
    c.getContext('2d').drawImage(state.own, ...cover(state.own.width, state.own.height, 504, 216), 0, 0, 504, 216);
    box.classList.remove('add');
    box.replaceChildren(c);
  };
  if (state.own) showOwn();
  mark();
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-banner]'); if (b) set(b.dataset.banner === 'none' ? null : b.dataset.banner); });
  $('input', mine).addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try { state.own = await createImageBitmap(file); } catch { return toast('That file isn’t a picture this browser can open. Try a PNG or JPG.'); }
    showOwn();
    set('own');
  });
}

function takes(root, update) {
  const all = $$('[data-take]', root), n = state.shots;
  for (const [i, t] of all.entries()) {
    Promise.resolve(dress(state.photos[i], state.effect)).then((p) => t.prepend(picture(p, 'natural', 357, 196)));
    t.addEventListener('click', () => {
      if (state.picks.includes(i)) state.picks = state.picks.filter((p) => p !== i);
      else if (n === 1) state.picks = [i];
      else if (state.picks.length < n) state.picks = [...state.picks, i].sort((a, b) => a - b);
      else return toast('Your strip is full. Tap a picked photo to take it out first.');
      mark();
      update();
    });
  }
  const mark = () => {
    all.forEach((t, i) => { const on = state.picks.includes(i); t.classList.toggle('on', on); t.setAttribute('aria-pressed', on); });
    $('#num', root).textContent = `${state.picks.length} of ${n} picked`;
    $('#next', root).disabled = state.picks.length !== n;
  };
  mark();
}

async function noHands() {
  const pairs = await Promise.all(chosen().map(sixSevensIn));
  if (state.effect === 'sixseven' && !pairs.flat().length) toast('No 6 7 hands in these photos. Hold up both hands, palms up, and try a new strip.');
}

export const finish = () => {
  const skin = SKIN[state.theme], n = skin.filters.length, old = state.theme === 'vintage';
  return {
    ground: skin.last,
    html: `${strip(skin.lastSide)}${corner(back('border', 'Borders'))}
${side(`${head('Finishing touches', old ? 50 : 46)}${sub(old ? 'Tone' : 'Filter', 30)}${row(Math.max(4, n), 16, skin.filters.map((k) => filterButton(k, 112, state.theme === 'classic' && k === 'natural' ? 'Colour' : undefined)).join(''))}
${sub('Effect', 32)}${row(9, 10, Object.entries(EFFECTS).map(effectButton).join(''))}<p id="noface" hidden style="margin-top:12px;font-size:17px">No face found in the first photo, so effects may not show.</p>
<div style="display:flex;gap:16px;margin-top:40px"><button type="button" id="strip" class="btn d ${skin.button || ''}" style="height:86px;flex:1.3;font-size:25px">${ic.down}<span>Save strip</span></button><button type="button" id="clip" class="btn milk d" style="--edge:${skin.lastEdge};height:86px;flex:1;font-size:21px">${ic.play}<span>Save clip</span></button><button type="button" id="again" class="btn milk d" style="--edge:${skin.lastEdge};height:86px;flex:1;font-size:21px">${ic.redo}New strip</button></div>`)}`,
    mount(root, go) {
      const update = preview($('.sheet', root), spot()), ready = thumbs(root);
      choices(root, async (k) => {
        update();
        // The clip ends on the strip, so a changed strip needs a new clip.
        const clip = $('#clip', root);
        if (clip.made) { clip.made = null; $('span', clip).textContent = 'Save clip'; }
        if (k !== 'effect') return;
        if (state.effect === 'sixseven') noHands();
        (await ready)();
      });
      $('#strip', root).addEventListener('click', (e) => saveStrip(e.currentTarget));
      $('#clip', root).addEventListener('click', (e) => saveClip(e.currentTarget));
      $('#again', root).addEventListener('click', () => go('again'));
    },
  };
};
