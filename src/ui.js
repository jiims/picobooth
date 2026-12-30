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
    if (on) called(root, group, (b.lastElementChild || b).textContent);
  }
}

// Phones have no room for a name under every choice, so the heading says which one is chosen.
export function called(root, group, name) {
  const at = $(`[data-called=${group}]`, root);
  if (at) at.textContent = name.trim();
}

let hide = 0;
export function toast(words) {
  const t = $('#toast');
  t.textContent = words;
  t.classList.add('on');
  clearTimeout(hide);
  hide = setTimeout(() => t.classList.remove('on'), 5000);
}

const named = (ext) => {
  const d = new Date(), two = (n) => String(n).padStart(2, '0');
  return `picobooth-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.${ext}`;
};

function save(blob, ext) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = named(ext);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

// On an iPhone or iPad a download ends up in Files. Its share sheet can put the picture in Photos.
// Only those have `navigator.standalone`. Everywhere else a download is what people expect.
export function sheetFor(blob, ext) {
  if (!('standalone' in navigator) || !navigator.canShare) return null;
  const files = [new File([blob], named(ext), {type: blob.type})];
  return navigator.canShare({files}) ? {files} : null;
}

export async function keep(blob, ext) {
  const sheet = sheetFor(blob, ext);
  if (!sheet) return save(blob, ext);
  try { await navigator.share(sheet); } catch (e) {
    // Closing the sheet is fine. If it wasn't allowed to open, a download still works.
    if (e.name !== 'AbortError') save(blob, ext);
  }
}

export const toBlob = (c, type = 'image/png') => new Promise((yes, no) => c.toBlob((b) => (b ? yes(b) : no(new Error('Could not make the picture'))), type));

export const NUMBER = {1: 'One', 2: 'Two', 4: 'Four', 6: 'Six', 8: 'Eight'};
