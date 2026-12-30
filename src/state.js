import {Clip} from './clip.js';
import {EFFECTS} from './effects.js';

// What was chosen on the set up screen, and fog or snow, is remembered for next time. Photos never are.
const KEY = 'picobooth', FIRST = {theme: 'cute', shots: 4, timer: 5, effect: 'none', glass: 'fog'};
const OK = {theme: ['cute', 'classic', 'vintage'], shots: [1, 2, 4, 6, 8], timer: [3, 5, 10], effect: Object.keys(EFFECTS), glass: ['fog', 'snow']};

let kept = {};
try { kept = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* private window */ }

export const state = {
  ...Object.fromEntries(Object.entries(FIRST).map(([k, v]) => [k, OK[k].includes(kept[k]) ? kept[k] : v])),
  photos: [], picks: [], filter: 'natural', border: 'strawberry', banner: null, own: null, seed: 1,
  clip: new Clip(), next: 'setup',
};

export function remember() {
  try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(Object.keys(FIRST).map((k) => [k, state[k]])))); } catch { /* private window */ }
}

export function newRoll() {
  Object.assign(state, {
    photos: [], picks: [], banner: null, seed: 1 + Math.floor(Math.random() * 1e9),
    filter: {cute: 'natural', classic: 'natural', vintage: 'silver'}[state.theme],
    border: {cute: 'strawberry', classic: 'black', vintage: 'paper'}[state.theme],
  });
}

export const chosen = () => (state.theme === 'classic' ? state.picks.map((i) => state.photos[i]) : state.photos);
export const look = () => ({theme: state.theme, shots: state.shots, filter: state.filter, border: state.border, banner: state.banner, own: state.own, effect: state.effect, seed: state.seed});
