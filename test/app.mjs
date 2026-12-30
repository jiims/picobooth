// Runs the built app in Chrome with a pretend webcam and walks through every kind of session.
// npm run build, then: CHROME=/path/to/chrome CAMERA=/path/to/video.y4m npm run test:app
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {preview} from 'vite';
import {chromium} from 'playwright-core';

const OUT = new URL('./out/', import.meta.url).pathname;
await mkdir(OUT, {recursive: true});
const {CHROME, CAMERA, ONLY, PORT = 4179} = process.env;
const server = await preview({preview: {port: +PORT, strictPort: true}, logLevel: 'error'});
const browser = await chromium.launch({
  executablePath: CHROME, channel: CHROME ? undefined : 'chrome',
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', ...(CAMERA ? [`--use-file-for-fake-video-capture=${CAMERA}`] : [])],
});
const problems = [];

async function visit(name, size, run, more = {}) {
  if (ONLY && !name.includes(ONLY)) return;
  const ctx = await browser.newContext({viewport: size, permissions: ['camera'], acceptDownloads: true, ...more});
  const page = await ctx.newPage();
  page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));
  // Only what really got out counts: the page's own rules stop the rest.
  page.on('requestfinished', (r) => { if (!/^(http:\/\/localhost:|data:|blob:)/.test(r.url())) problems.push(`${name}: asked ${r.url()}`); });
  const shot = (n) => page.screenshot({path: `${OUT}${name}-${n}.png`});
  await page.goto(`http://localhost:${PORT}/`);
  await page.evaluate(() => document.fonts.ready);
  try { await run(page, shot); } catch (e) { await shot('failed'); problems.push(`${name}: ${e.message}`); }
  await ctx.close();
  console.log('done', name);
}

const download = async (page, button, path) => {
  const [d] = await Promise.all([page.waitForEvent('download', {timeout: 90000}), page.click(button)]);
  await d.saveAs(OUT + path + d.suggestedFilename().slice(d.suggestedFilename().lastIndexOf('.')));
  return d.suggestedFilename();
};
async function setUp(page, picks) {
  await page.click('[data-go=setup]');
  await page.waitForSelector('#go');
  for (const p of picks) await page.click(p);
}

const LAPTOP = {width: 1440, height: 780}, SMALL = {width: 1280, height: 640}, TALL = {width: 1180, height: 900}, WIDE = {width: 1920, height: 940};

const cute = (n, size) => visit(`cute${n}`, size, async (page, shot) => {
  if (n === 4) await shot('start');
  await setUp(page, [`[data-shots="${n}"]`, '[data-timer="3"]']);
  await page.waitForTimeout(2500);
  if (n === 4) {
    await page.click('[data-effect=cat]');
    assert.match(await page.textContent('#rEffect'), /Loading|Cat/);
    await page.waitForFunction(() => document.querySelector('#rEffect').textContent === 'Cat', null, {timeout: 30000});
    await page.waitForTimeout(1500);
    await shot('setup');
  }
  await page.click('#go');
  await page.waitForSelector('#count:not([hidden])', {timeout: 60000});
  if (n === 4) await page.waitForSelector('.st.got', {timeout: 9000}); // one by the timer, the rest by hand
  await shot('shoot');
  while (await page.isHidden('#see')) { await page.keyboard.press('Space'); await page.waitForTimeout(250); }
  assert.equal(await page.locator('.st.got').count(), n);
  await page.waitForTimeout(500);
  await shot('done');
  await page.click('#see');
  await page.waitForSelector('.sheet canvas');
  await page.click(`[data-banner=${{1: 'love', 2: 'boba', 4: 'festival', 6: 'moon', 8: 'lucky'}[n]}]`);
  await page.waitForTimeout(900);
  await shot('border');
  if (n === 2) { await page.click('[data-banner=none]'); assert.ok(await page.isDisabled('[data-border=banner]')); }
  if (n === 6) await page.click('[data-border=gingham]');
  await page.click('#next');
  await page.waitForSelector('.sheet canvas');
  await page.waitForTimeout(2500);
  await page.click(`[data-effect=${{1: 'mouth', 2: 'hearts', 4: 'cat', 6: 'bear', 8: 'eyes'}[n]}]`);
  if (n === 8) await page.click('[data-filter=mono]');
  await page.waitForTimeout(1200);
  await shot('finish');
  await page.waitForTimeout(700);
  assert.match(await download(page, '#strip', `cute${n}-strip`), /^picobooth-.*\.png$/);
  if (n === 4) assert.match(await download(page, '#clip', 'cute4-clip'), /\.(mp4|webm)$/);
});

const classic = (n, size) => visit(`classic${n}`, size, async (page, shot) => {
  await setUp(page, ['[data-theme=classic]', `[data-shots="${n}"]`]);
  if (n === 4) { await page.waitForTimeout(800); await shot('setup'); }
  await page.click('#go');
  await page.waitForFunction(() => document.querySelector('#num')?.textContent, null, {timeout: 60000});
  assert.ok(await page.isDisabled('#done'));
  for (let i = 0; i < 8; i++) {
    while (await page.locator('.tk.got').count() === i) { await page.keyboard.press('Space'); await page.waitForTimeout(150); }
    if (i === 5) await shot('shoot');
  }
  assert.equal(await page.locator('.tk.got').count(), 8);
  await page.click('#done');
  await page.waitForSelector('.sheet canvas');
  if (n === 4) {
    await page.click('[data-take="1"]');
    assert.ok(await page.isDisabled('#next'));
    await page.click('[data-take="6"]');
    await page.click('[data-take="7"]'); // a fifth pick is refused
    assert.equal(await page.locator('.t.on').count(), 4);
  }
  await page.waitForTimeout(600);
  await page.click('[data-border=white]');
  await shot('border');
  await page.click('#next');
  await page.waitForTimeout(1500);
  await page.click('[data-filter=mono]');
  await shot('finish');
  await page.waitForTimeout(500);
  await download(page, '#strip', `classic${n}-strip`);
});

const vintage = (n, size) => visit(`vintage${n}`, size, async (page, shot) => {
  await setUp(page, ['[data-theme=vintage]', `[data-shots="${n}"]`]);
  await page.click('#go');
  await page.waitForSelector('.bulb.cur', {timeout: 60000});
  await shot('shoot');
  while (await page.isHidden('#see')) { await page.click('#snap', {timeout: 500}).catch(() => {}); await page.waitForTimeout(200); }
  await shot('done');
  await page.click('#see');
  await page.waitForTimeout(2500);
  await shot('develop');
  await page.click('[data-go=border]');
  await page.waitForTimeout(900);
  await page.click('[data-border=dark]');
  await shot('border');
  await page.click('#next');
  await page.waitForTimeout(1500);
  await page.click('[data-filter=sepia]');
  await shot('finish');
  await page.waitForTimeout(500);
  await download(page, '#strip', `vintage${n}-strip`);
  await page.click('#again');
  await page.waitForSelector('.bulb');
});

const fog = () => visit('fog', LAPTOP, async (page, shot) => {
  await page.click('[data-go=fog]');
  await page.waitForFunction(() => /finger|mouse/.test(document.querySelector('#say')?.textContent) || document.querySelector('.gs.live'), null, {timeout: 60000});
  await page.waitForTimeout(2500);
  if (process.env.GESTURE) await page.waitForSelector(`.gs.live[data-tool=${process.env.GESTURE}]`, {timeout: 30000});
  console.log('gesture seen:', await page.locator('.gs.live b').allTextContents());
  const b = await page.locator('canvas').boundingBox(), drag = async (y) => {
    await page.mouse.move(b.x + 200, b.y + y); await page.mouse.down();
    await page.mouse.move(b.x + 700, b.y + y + 60, {steps: 15}); await page.mouse.up();
  };
  await drag(120);
  await page.click('[data-tool=open]'); await drag(260);
  await page.click('[data-tool=fist]'); await drag(420);
  await page.waitForTimeout(300);
  await shot('drawn');
  await download(page, '#save', 'fog');
  // Full screen: only the fog, and Escape leaves it.
  await page.click('#full');
  await page.waitForFunction(() => document.fullscreenElement?.id === 'glass');
  await page.waitForTimeout(1500);
  assert.equal(await page.locator('.ui:visible').count(), 0);
  const all = await page.locator('#glass canvas').boundingBox(), win = await page.evaluate(() => [innerWidth, innerHeight]);
  assert.deepEqual([all.width, all.height], win);
  await shot('full');
  await page.evaluate(() => document.exitFullscreen()); // a test browser has no Escape of its own
  await page.waitForFunction(() => !document.fullscreenElement);
  await page.waitForTimeout(300);
  await page.click('[data-tool=blow]');
  await page.waitForTimeout(1600);
  await shot('blown');
});

// 6 7. PAIR=1 says that the pretend webcam shows two hands with their palms up.
const sixseven = () => visit('sixseven', LAPTOP, async (page, shot) => {
  const drawn = (where) => page.waitForFunction((where) => {
    const c = document.querySelector(where), px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    return px.some((v, i) => i % 4 === 3 && v > 200);
  }, where, {timeout: 30000});
  await setUp(page, ['[data-shots="4"]', '[data-timer="3"]', '[data-effect=cat]', '[data-effect=sixseven]']);
  assert.match(await page.textContent('#toast'), /palms up/);
  await page.waitForFunction(() => document.querySelector('#rEffect').textContent === '6 7', null, {timeout: 40000});
  if (process.env.PAIR) await drawn('.over');
  await page.waitForTimeout(600);
  await shot('setup');
  await page.click('[data-effect=cat]'); // from hands to faces and back
  await page.waitForFunction(() => document.querySelector('#rEffect').textContent === 'Cat', null, {timeout: 40000});
  await page.click('[data-effect=sixseven]');
  await page.click('#go');
  await page.waitForSelector('.st.got', {timeout: 60000});
  if (process.env.PAIR) await drawn('.over');
  await shot('shoot');
  while (await page.isHidden('#see')) { await page.keyboard.press('Space'); await page.waitForTimeout(250); }
  await page.click('#see');
  await page.click('#next');
  await page.waitForTimeout(4000);
  await shot('finish');
  await page.click('[data-effect=none]');
  await page.waitForTimeout(300);
  await page.click('[data-effect=sixseven]');
  await page.waitForTimeout(1500);
  assert.equal(await page.locator('#toast.on', {hasText: 'No 6 7 hands'}).count(), process.env.PAIR ? 0 : 1);
  await download(page, '#strip', 'sixseven-strip');
  await download(page, '#clip', 'sixseven-clip');
});

// Snow: the same drawing under another cover, flakes that move, and snow that comes back.
const covered = (page) => page.evaluate(() => {
  const c = document.querySelector('#glass canvas'), px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let n = 0;
  for (let i = 3; i < px.length; i += 4) n += px[i] > 200;
  return n / (px.length / 4);
});
const snow = () => visit('snow', LAPTOP, async (page, shot) => {
  await page.click('[data-go=fog]');
  await page.waitForSelector('#glass canvas');
  assert.equal(await page.getAttribute('[data-glass=fog]', 'aria-pressed'), 'true', 'it opens with fog');
  await page.waitForTimeout(1500);
  const b = await page.locator('#glass canvas').boundingBox(), drag = async (y) => {
    await page.mouse.move(b.x + 200, b.y + y); await page.mouse.down();
    await page.mouse.move(b.x + 700, b.y + y + 60, {steps: 15}); await page.mouse.up();
    await page.waitForTimeout(400);
  };
  await drag(120);
  await page.click('[data-glass=snow]');
  assert.match(await page.textContent('[data-tool=blow]'), /snow it up/);
  await page.waitForTimeout(400);
  assert.ok(await covered(page) < .995, 'the drawing stays when the fog turns to snow');
  await page.click('[data-tool=open]'); await drag(260);
  await page.click('[data-tool=fist]'); await drag(420);
  await shot('drawn');
  const wiped = await covered(page);
  assert.ok(wiped < .9, 'an open hand wipes the snow');
  await download(page, '#save', 'snow');
  await page.click('[data-tool=blow]');
  await page.waitForTimeout(350);
  await shot('gust');
  await page.waitForTimeout(1500);
  assert.ok(await covered(page) > .99, 'blowing snows it up again');
  await page.click('#full');
  await page.waitForFunction(() => document.fullscreenElement?.id === 'glass');
  await page.waitForTimeout(500);
  assert.equal(await page.locator('.ui:visible').count(), 0);
  await shot('full');
  await page.evaluate(() => document.exitFullscreen());
  await page.reload();
  await page.click('[data-go=fog]');
  await page.waitForSelector('[data-glass=snow].on'); // remembered for next time
});

// Phones: everything by touch, nothing outside the screen, and nothing too small to tap.
const UPRIGHT = {width: 390, height: 664}, SMALLEST = {width: 375, height: 553}, SIDEWAYS = {width: 750, height: 342}, TABLET = {width: 820, height: 1106};
const TOUCH = {hasTouch: true, isMobile: true, deviceScaleFactor: 2};

async function fits(page, where) {
  const wrong = await page.evaluate(() => {
    const out = [];
    if (document.documentElement.scrollWidth > innerWidth) out.push('the page is too wide');
    for (const b of document.querySelectorAll('.board button, .board h1:not(.sr)')) {
      const r = b.getBoundingClientRect(), rolls = b.closest('.setup .sets'), name = b.textContent.trim().slice(0, 20) || b.dataset.take;
      if (!r.width || b.closest('.out')) continue;
      if (!rolls && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)) out.push(`${name} is cut off`);
      if (b.matches('button') && Math.min(r.width, r.height) < 36) out.push(`${name} is ${Math.round(r.width)} by ${Math.round(r.height)}`);
      if (b.scrollWidth > b.clientWidth + 1 && !b.matches('.pbag')) out.push(`${name} doesn't fit its button`);
      const top = !rolls && b.matches('button:enabled') && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (top && !b.contains(top)) out.push(`${name} is covered`);
    }
    return out;
  });
  if (wrong.length) problems.push(`${where}: ${wrong.join(', ')}`);
}

const phone = (theme, n, size, tag) => visit(`phone-${tag}-${theme}${n}`, size, async (page, shot) => {
  const look = async (name) => { await page.waitForTimeout(500); await shot(name); await fits(page, `${tag} ${theme}${n} ${name}`); };
  await look('start');
  await page.tap('[data-go=setup]');
  await page.waitForSelector('#go');
  for (const p of [`[data-theme=${theme}]`, `[data-shots="${n}"]`, ...(theme === 'classic' ? [] : ['[data-timer="3"]'])]) await page.tap(p);
  await look('setup');
  await page.tap('#go');
  if (theme === 'classic') {
    await page.waitForFunction(() => document.querySelector('#num')?.textContent, null, {timeout: 60000});
    for (let i = 0; i < 8; i++) while (await page.locator('.tk.got').count() === i) { await page.tap(i % 2 ? '#snap' : '.view'); await page.waitForTimeout(150); if (i === 4) await look('shoot'); }
    await look('done');
    await page.tap('#done');
  } else {
    await page.waitForSelector(theme === 'cute' ? '#count:not([hidden])' : '.bulb.cur', {timeout: 60000});
    await look('shoot');
    while (await page.isHidden('#see')) { await page.tap(theme === 'cute' ? '.view' : '#snap', {timeout: 500}).catch(() => {}); await page.waitForTimeout(200); }
    await look('done');
    await page.tap('#see');
  }
  if (theme === 'vintage') { await page.waitForTimeout(1500); await look('develop'); await page.tap('[data-go=border]'); }
  await page.waitForSelector('.sheet canvas');
  if (theme === 'cute') await page.tap('[data-banner=boba]');
  await page.waitForTimeout(700);
  await look('border');
  if (theme === 'cute') assert.equal(await page.textContent('[data-called=banner]'), 'Boba run', 'the heading names the banner');
  // Turning the phone keeps the choices.
  if (tag === 'upright') {
    await page.setViewportSize({width: size.height, height: size.width});
    await look('turned');
    if (theme === 'cute') assert.equal(await page.locator('[data-banner=boba].on').count(), 1);
    await page.setViewportSize(size);
  }
  await page.tap('#next');
  await page.waitForTimeout(2500);
  await look('finish');
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('.all')].filter((a) => a.scrollWidth > a.clientWidth + 1).length), 0, 'every choice is in view');
  const box = await page.locator('.sheet').boundingBox(), show = await page.locator('.show').boundingBox();
  assert.ok(box.height > 80 && box.y >= show.y && box.y + box.height <= show.y + show.height + 1, 'the strip fits its place');
  assert.match(await download(page, '#strip', `phone-${tag}-${theme}${n}`), /\.png$/);
}, TOUCH);

const phoneFog = (size, tag, real, kind = 'fog') => visit(`phone${kind}-${tag}`, size, async (page, shot) => {
  // An iPhone has no full screen for pages.
  if (!real) await page.addInitScript(() => { Element.prototype.requestFullscreen = undefined; });
  await page.reload();
  await page.tap('[data-go=fog]');
  await page.waitForSelector('#glass canvas');
  await page.tap(`[data-glass=${kind}]`);
  await page.waitForTimeout(1500);
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, ...at) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: at.map(([x, y], id) => ({x, y, id}))});
  // How clear the glass is around a spot: 0 is foggy, 1 is clear. The middle one of a few looks next
  // to each other, so a snowflake that happens to be there doesn't count.
  const clear = (x, y) => page.evaluate(([x, y]) => {
    const c = document.querySelector('#glass canvas'), r = c.getBoundingClientRect(), t = c.getContext('2d');
    const at = (x) => 1 - t.getImageData((x - r.left) * c.width / r.width, (y - r.top) * c.height / r.height, 1, 1).data[3] / 255;
    return Array.from({length: 9}, (_, i) => at(x + (i - 4) * 14)).sort((a, b) => a - b)[4];
  }, [x, y]);
  const draw = async () => {
    const {width: w, height: h} = page.viewportSize(), a = h * .4, b = h * .6;
    await touch('touchStart', [w * .2, a], [w * .2, b]);
    for (let i = 1; i <= 12; i++) { await touch('touchMove', [w * (.2 + i * .05), a], [w * (.2 + i * .05), b]); await page.waitForTimeout(16); }
    const hidden = await page.locator('.out').evaluate((o) => o.classList.contains('away'));
    await touch('touchEnd');
    await page.waitForTimeout(500);
    assert.ok(hidden, 'the buttons hide while drawing');
    assert.ok(await clear(w * .5, a) > .8 && await clear(w * .5, b) > .8, 'two fingers draw two lines');
    assert.ok(await clear(w * .5, h * .5) < .2, 'the fog between them stays');
  };
  await fits(page, `fog ${tag}`);
  await draw();
  await shot('drawn');
  assert.match(await download(page, '#save', `phone${kind}-${tag}`), /\.png$/);
  await page.tap('#full');
  await page.waitForSelector('.glass.filled');
  await page.waitForTimeout(800);
  assert.equal(await page.evaluate(() => !!document.fullscreenElement), !!real);
  const all = await page.locator('#glass canvas').boundingBox(), win = await page.evaluate(() => [innerWidth, innerHeight]);
  assert.ok(Math.abs(all.width - win[0]) < 2 && Math.abs(all.height - win[1]) < 2, 'the fog fills the screen');
  assert.equal(await page.locator('.ui:visible').count(), 0);
  assert.ok(await clear(win[0] / 2, win[1] * .4) < .1, 'full screen starts with fresh fog');
  await draw();
  await shot('full');
  await page.waitForTimeout(3000);
  assert.ok(await page.locator('.out').evaluate((o) => getComputedStyle(o).opacity === '0'), 'the buttons go away by themselves');
  if (!real) {
    await page.setViewportSize({width: size.height, height: size.width});
    await page.waitForTimeout(500);
    await shot('turned');
    await page.setViewportSize(size);
    await page.goBack(); // the phone's own back leaves full screen, not the mirror
    await page.waitForSelector('.glass:not(.filled)');
    await page.tap('#full');
  }
  await page.tap('.glass canvas', {position: {x: 30, y: 300}});
  await page.tap('#refog');
  await page.waitForTimeout(1200);
  assert.ok(await clear(win[0] / 2, win[1] * .4) < .1, 'fog up');
  await page.tap('#out');
  await page.waitForSelector('.glass:not(.filled)');
  await page.tap('[data-go=start]');
  await page.waitForSelector('.home');
}, TOUCH);

const permission = () => visit('phone-allow', UPRIGHT, async (page, shot) => {
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('no', 'NotAllowedError'); }; navigator.permissions.query = async () => ({state: 'prompt'}); });
  await page.reload();
  await page.tap('[data-go=fog]');
  await page.waitForTimeout(400);
  await shot('ask'); await fits(page, 'allow');
  await page.setViewportSize(SIDEWAYS); await page.waitForTimeout(200); await shot('sideways'); await fits(page, 'allow sideways'); await page.setViewportSize(UPRIGHT);
  await page.tap('#on');
  await page.waitForTimeout(300);
  await shot('blocked'); await fits(page, 'blocked');
}, TOUCH);

// Tracking in Chrome on an iPhone, which the hand and face library doesn't know, and without workers.
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0.7499.92 Mobile/15E148 Safari/604.1';
const tracking = (tag, more, script) => visit(`phonetrack-${tag}`, UPRIGHT, async (page, shot) => {
  if (script) { await page.addInitScript(script); await page.reload(); }
  await setUp(page, []);
  await page.tap('[data-effect=cat]');
  await page.waitForFunction(() => document.querySelector('#rEffect').textContent === 'Cat', null, {timeout: 40000});
  await page.waitForTimeout(1500);
  assert.equal(await page.textContent('#rEffect'), 'Cat', 'the effect keeps running');
  await shot('setup');
  await page.tap('[data-go=start]');
  await page.tap('[data-go=fog]');
  await page.waitForFunction(() => /point at the camera/.test(document.querySelector('#say')?.textContent) || document.querySelector('.gs.live'), null, {timeout: 40000});
}, {...TOUCH, ...more});

await Promise.all([tracking('chrome', {userAgent: IPHONE}), tracking('noworker', {}, () => { window.Worker = class { constructor() { throw new Error('no workers'); } }; })]);
await Promise.all([phone('cute', 4, UPRIGHT, 'upright'), phone('classic', 4, UPRIGHT, 'upright'), phone('vintage', 4, UPRIGHT, 'upright'), permission()]);
await Promise.all([phone('cute', 8, SMALLEST, 'small'), phone('classic', 8, SMALLEST, 'small'), phone('vintage', 8, SMALLEST, 'small')]);
await Promise.all([phone('cute', 6, SIDEWAYS, 'sideways'), phone('classic', 1, SIDEWAYS, 'sideways'), phone('vintage', 8, SIDEWAYS, 'sideways')]);
await Promise.all([phone('cute', 1, TABLET, 'tablet'), phoneFog(UPRIGHT, 'iphone', false), phoneFog({width: 412, height: 780}, 'android', true)]);
await Promise.all([phoneFog(SMALLEST, 'small', false, 'snow'), phoneFog(SIDEWAYS, 'sideways', true, 'snow')]);
await Promise.all([cute(4, LAPTOP), classic(4, LAPTOP), vintage(4, LAPTOP)]);
await Promise.all([cute(1, TALL), cute(8, SMALL), classic(1, WIDE), classic(8, SMALL)]);
await Promise.all([cute(2, SMALL), cute(6, WIDE), vintage(8, WIDE), vintage(1, TALL), fog()]);
await snow();
await sixseven();

await browser.close();
await new Promise((r) => server.httpServer.close(r));
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log('Every session worked');
process.exit(0);
