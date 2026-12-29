import {ic} from './art.js';

export const $ = (s, from = document) => from.querySelector(s);
export const $$ = (s, from = document) => [...from.querySelectorAll(s)];

export const canvas = (w, h) => Object.assign(document.createElement('canvas'), {width: Math.round(w), height: Math.round(h)});

export const back = (to, label) => `<button type="button" class="back" data-go="${to}">${ic.back}${label}</button>`;

// A button in a group where one is chosen.
export const pick = (group, key, on, cls, inner, style = '') =>
  `<button type="button" data-${group}="${key}" aria-pressed="${on}" class="${cls} ${on ? 'on' : ''}" style="${style}">${inner}</button>`;

export function choose(root, group, key) {
  for (const b of $$(`[data-${group}]`, root)) {
    const on = b.dataset[group] === String(key);
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
  }
}

let hide = 0;
export function toast(words) {
  const t = $('#toast');
  t.textContent = words;
  t.classList.add('on');
  clearTimeout(hide);
  hide = setTimeout(() => t.classList.remove('on'), 5000);
}

export function save(blob, ext) {
  const d = new Date(), two = (n) => String(n).padStart(2, '0');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `picobooth-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.${ext}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

export const toBlob = (c, type = 'image/png') => new Promise((yes, no) => c.toBlob((b) => (b ? yes(b) : no(new Error('Could not make the picture'))), type));

export const NUMBER = {1: 'One', 2: 'Two', 4: 'Four', 6: 'Six', 8: 'Eight'};
