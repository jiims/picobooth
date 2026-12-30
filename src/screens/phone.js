// The same screens for phones, upright and sideways. They use the ids and data names of the big
// ones, so what each screen does is written once, next to its big version.
import {PINK, burst, onigiri, ic} from '../art.js';
import {BANNERS} from '../banners.js';
import {EFFECTS} from '../effects.js';
import {FILTERS} from '../filters.js';
import {layout} from '../layout.js';
import {BORDERS} from '../strip.js';
import {state} from '../state.js';
import {back, pick, NUMBER} from '../ui.js';
import {BAGS, THEMES} from './before.js';
import {TAKES} from './shoot.js';
import {SKIN, bannerButtons, borderButtons, takeButtons, filterButton, effectButton} from './after.js';
import {TOOLS, covers} from './fog.js';

const TALL = 400, LOW = 580, SHORT = 400;

// Small in either direction, or simply upright.
export const isPhone = () => innerWidth / innerHeight < .85 || innerHeight < 500;

// The board fills the window: at least 400 wide when upright, and 400 high when sideways.
export function fitPhone(board) {
  const w = innerWidth, h = innerHeight, flat = w / h >= .85;
  const s = flat ? h / SHORT : Math.min(w / TALL, h / LOW, 1.35);
  board.classList.toggle('flat', flat);
  Object.assign(board.style, {width: `${w / s}px`, height: `${h / s}px`, transform: `scale(${s})`});
  board.style.setProperty('--s', s);
  board.style.setProperty('--h', h / s);
}

const bar = (to, label, title, after = '') => `<header class="bar">${back(to, label)}<h1 class="d">${title}</h1>${after}</header>`;
// All the choices at once, `n` next to each other.
const row = (label, group, n, name, inner) => `<section class="set"><h2>${label}: <span data-called="${group}">${name}</span></h2><div class="all ${group}s" style="--n:${n}">${inner}</div></section>`;
const bag = (go, w, h, inner, label) => `<button type="button" class="pbag shelf" data-go="${go}" style="--w:${w};--t:${h}"><span class="pack" style="width:${w}px;height:${h}px">${inner}</span></button><span class="tag">${label}</span>`;

// The camera has the shape of one photo, so what you see is what lands on the strip.
const view = (cls, inner = '') => {
  const {cells: [c]} = layout({theme: state.theme, shots: state.shots, banner: null});
  return `<div class="room"><div class="view ${cls}" style="--r:${c.w / c.h}"><video class="cam" muted playsinline role="img" aria-label="Your camera"></video><canvas class="over" aria-hidden="true"></canvas><div class="flash"></div><div class="pill"><span class="dot"></span>Filming</div>${inner}</div></div>`;
};

const after = (title, to, label, sets, buttons) => {
  const skin = SKIN[state.theme], old = state.theme === 'vintage';
  return `<div class="p after ${old ? 'old' : ''}">${old ? '<div aria-hidden="true" class="kraft"></div>' : ''}${bar(to, label, title)}<div class="show" style="background:${old ? '#241610' : skin.side}"><div class="sheet"></div></div><div class="sets">${sets}</div><div class="go">${buttons}</div></div>`;
};
const filterName = (k) => (state.theme === 'classic' && k === 'natural' ? 'Colour' : FILTERS[k].name);
const button = () => SKIN[state.theme].button || '';

export const PHONE = {
  start: () => `<div class="p home"><div class="hello"><h1 class="d">pico<br>booth</h1><p>A photobooth in your pocket. Pick something off the shelf.</p></div>
<div class="shop"><div>${bag('setup', 312, 534, BAGS.booth, 'Photo strip')}</div><div>${bag('fog', 290, 492, BAGS.fog, 'Draw on fog or snow')}</div></div><div class="floor" aria-hidden="true"></div></div>`,

  allow: () => `<div class="p allow">${back('start', 'Shelf')}<div class="face" aria-hidden="true" style="background:${PINK}"><span class="led"></span>${onigiri(120)}</div>
<div class="ask"><h1 class="d">Allow your camera</h1><p id="how" role="status">Your browser will ask to use the camera. Choose <b>Allow</b> and we’ll open the booth.</p>
<button type="button" id="on" class="btn d">${ic.cam}<span>Turn on camera</span></button><p class="note">Your photos stay on this phone. Nothing is uploaded.</p></div></div>`,

  setup: () => `<div class="p setup">${bar('start', 'Shelf', 'Fill your basket')}
<div class="room"><div class="view" style="--r:1.5"><video class="cam" muted playsinline role="img" aria-label="Your camera"></video><canvas class="over" aria-hidden="true"></canvas></div></div>
<div class="sets"><div class="bags">${THEMES.map(([k, name, , bg, ink, , frames]) => pick('theme', k, state.theme === k, 'pbag th', `<span class="pack" style="width:222px;height:290px"><span class="pk" style="background:${bg}"><span class="sheen"></span><span class="d abs" style="top:48px;left:0;right:0;text-align:center;font-size:42px;color:${ink}">${name}</span>${frames}</span></span>`, '--w:222;--t:290')).join('')}</div>
<section class="set"><h2>How many photos?</h2><div class="even">${[1, 2, 4, 6, 8].map((n) => pick('shots', n, state.shots === n, 'tag d', n)).join('')}</div></section>
<section class="set"><h2 id="tt">Time between photos</h2><div class="even" id="times">${[3, 5, 10].map((n) => pick('timer', n, state.timer === n, 'tag', `${n} sec`)).join('')}</div><p id="self">In Classic you press the button yourself.</p></section>
<section class="set"><h2>Face effect: <span id="rFace"></span></h2><div class="all" style="--n:4">${Object.entries(EFFECTS).map(([k, name]) => pick('effect', k, state.effect === k, 'tag', name)).join('')}</div></section></div>
<div class="go"><button type="button" id="go" class="btn d">Start</button></div></div>`,

  cute: () => `<div class="p shoot" style="background:${PINK}"><h1 class="sr">Taking your photos</h1>
${view('cute', `<div id="count" class="d" aria-hidden="true" hidden style="clip-path:${burst(18, .86)}"></div>`)}
<div class="desk"><div id="say" role="status" class="d">Opening the booth</div><div class="slots">${Array.from({length: state.shots}, (_, i) => `<div class="st"><span class="d num">${i + 1}</span></div>`).join('')}</div>
<button type="button" id="snap" class="btn d">Snap now</button><button type="button" id="see" hidden data-go="border" class="btn d">See strip</button><p id="hint">or tap the picture</p></div></div>`,

  classic: () => `<div class="p shoot film"><h1 class="sr">Taking your photos</h1>${view('')}
<div class="desk"><div class="line"><span id="say" class="d">Opening the booth</span><span id="num" role="status" class="d"></span></div><div class="takes">${Array.from({length: TAKES}, (_, i) => `<div class="tk"><span class="d no">${i + 1}</span></div>`).join('')}</div>
<div class="two"><button type="button" id="snap" class="btn d">${ic.cam}Snap</button><div id="full" hidden class="d">Roll finished!</div><button type="button" id="done" disabled data-go="border" class="btn milk d" style="--edge:#8f7d50"></button></div></div></div>`,

  vintage: () => `<div class="p shoot booth"><div aria-hidden="true" class="kraft"></div><h1 class="d sign">${NUMBER[state.shots]} flash${state.shots > 1 ? 'es' : ''}. No peeking!</h1>
<div class="mirror"><div class="dark"><span id="lamp" aria-hidden="true" class="lamp"></span><span id="say" role="status" class="d">Closing the curtain</span><span class="tip"><span class="dot"></span>Filming your clip</span></div></div>
<div class="desk"><span id="num" class="d">Flash 1 of ${state.shots}</span><div class="bulbs">${'<span class="bulb"></span>'.repeat(state.shots)}</div>
<button type="button" id="snap" class="btn green d">Flash now</button><button type="button" id="see" hidden data-go="develop" class="btn green d">Get your strip</button></div><div class="flash"></div></div>`,

  develop: () => `<div class="p after old"><div aria-hidden="true" class="kraft"></div><div class="show" style="background:#241610"><div class="sheet fall wet"></div></div>
<div class="sets"><h1 class="d">Developing your strip</h1><p>Give it a few seconds. Smudges and spots are part of the charm.</p></div><div class="go"><button type="button" class="btn green d" data-go="border">Skip the wait</button></div></div>`,

  border: () => after({cute: 'Dress it up', classic: `Pick your best ${state.shots === 1 ? 'one' : state.shots}`, vintage: 'Your fresh strip'}[state.theme], 'setup', 'Start over',
    (state.theme === 'cute' ? row('Banner', 'banner', 5, state.banner === 'own' ? 'Your own' : BANNERS[state.banner]?.name || 'No banner', bannerButtons()) : '')
    + (state.theme === 'classic' ? `<section class="set"><h2>Photos: <span id="num" role="status"></span></h2><div class="takes">${takeButtons()}</div></section>` : '')
    + row('Border', 'border', 7, state.border === 'banner' ? 'Match' : BORDERS[state.theme][state.border], borderButtons(44)), `<button type="button" id="next" class="btn d ${button()}" data-go="finish">Next: filters${ic.next}</button>`),

  finish: () => after('Finishing touches', 'border', 'Borders',
    row(state.theme === 'vintage' ? 'Tone' : 'Filter', 'filter', 5, filterName(state.filter), SKIN[state.theme].filters.map((k) => filterButton(k, 74, filterName(k))).join(''))
    + row('Face effect', 'effect', 4, EFFECTS[state.effect], Object.entries(EFFECTS).map(effectButton).join('')) + '<p id="noface" hidden>No face found in the first photo, so effects may not show.</p>',
    `<button type="button" id="strip" class="btn d ${button()}">${ic.down}<span>Save strip</span></button><div class="two"><button type="button" id="clip" class="btn milk d" style="--edge:${SKIN[state.theme].lastEdge}">${ic.play}<span>Save clip</span></button><button type="button" id="again" class="btn milk d" style="--edge:${SKIN[state.theme].lastEdge}">${ic.redo}New strip</button></div>`),

  // The fog fills the whole screen from the start. Full screen takes the buttons and the browser away too.
  fog: (glass) => `<div class="p"><h1 class="sr">Fog mirror</h1>${glass(`<div class="ui top">${back('start', 'Shelf')}<button type="button" id="full" class="back">${ic.full}Full screen</button></div>
<div class="ui kinds">${covers()}</div>
<div id="say" role="status" class="pill ui"></div>
<div class="ui tools">${TOOLS.map(([k, , , touch]) => `<button type="button" class="gs ${k === 'point' ? 'on' : ''}" data-tool="${k}" ${k === 'blow' ? '' : `aria-pressed="${k === 'point'}"`}>${ic[k]}<span>${touch}</span></button>`).join('')}<button type="button" id="save" class="btn">${ic.cam}<span>Save</span></button></div>`)}</div>`,
};
