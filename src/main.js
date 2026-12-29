import './style.css';
import {zig} from './art.js';
import {cam} from './camera.js';
import {state, newRoll} from './state.js';
import {$, toast} from './ui.js';
import {start, allow, setup} from './screens/before.js';
import {cute, classic, vintage} from './screens/shoot.js';
import {develop, banner, finish} from './screens/after.js';
import {fog} from './screens/fog.js';

const SCREENS = {start, allow, setup, cute, classic, vintage, develop, banner, finish, fog};
const CAMERA = ['setup', 'cute', 'classic', 'vintage', 'fog'], PHOTOS = ['develop', 'banner', 'finish'];

const stage = $('#stage');
document.documentElement.style.setProperty('--zig', zig(34, 9));
let leave = null, board = null, here = '';

function fit() {
  if (!board) return;
  const s = Math.min(innerWidth / 1280, innerHeight / 800);
  board.style.transform = `translate(${(innerWidth - 1280 * s) / 2}px, ${(innerHeight - 800 * s) / 2}px) scale(${s})`;
}
addEventListener('resize', fit);

function show(name) {
  if (CAMERA.includes(name) && !cam.on) { state.next = name; name = 'allow'; }
  if (PHOTOS.includes(name) && !state.photos.length) name = 'start';
  leave?.();
  leave = null;
  here = name;
  // The camera light goes off once the photos are taken.
  if (!CAMERA.includes(name)) cam.stop();
  const screen = SCREENS[name]();
  board = Object.assign(document.createElement('div'), {className: 'board', innerHTML: screen.html});
  document.body.style.background = document.documentElement.style.background = screen.ground;
  stage.replaceChildren(board);
  fit();
  leave = screen.mount?.(board, go) || null;
  $('h1', board)?.setAttribute('tabindex', '-1');
}

function go(name) {
  // 'again' starts a new strip with the same choices.
  if (name === 'again') { newRoll(); name = state.theme; }
  if (location.hash.slice(1) !== name) history.pushState(null, '', name === 'start' ? location.pathname + location.search : `#${name}`);
  show(name);
}

addEventListener('popstate', () => {
  const name = location.hash.slice(1);
  // Going back into a finished session would start the countdown again, so it goes to set up.
  show(['cute', 'classic', 'vintage', 'develop'].includes(name) ? 'setup' : SCREENS[name] ? name : 'start');
});
stage.addEventListener('click', (e) => {
  const to = e.target.closest('[data-go]');
  if (to) go(to.dataset.go);
});
cam.addEventListener('lost', () => {
  if (CAMERA.includes(here)) { toast('The camera stopped. Plug it back in or turn it on again.'); go('allow'); }
});
addEventListener('pagehide', () => cam.stop());

show('start');
if (location.hash) history.replaceState(null, '', location.pathname + location.search);
