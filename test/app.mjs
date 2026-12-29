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

async function visit(name, size, run) {
  if (ONLY && !name.includes(ONLY)) return;
  const ctx = await browser.newContext({viewport: size, permissions: ['camera'], acceptDownloads: true});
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
    assert.match(await page.textContent('#rFace'), /Loading|Cat/);
    await page.waitForFunction(() => document.querySelector('#rFace').textContent === 'Cat', null, {timeout: 30000});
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
  await page.click(`[data-effect=${{1: 'bunny', 2: 'hearts', 4: 'cat', 6: 'bear', 8: 'eyes'}[n]}]`);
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

await Promise.all([cute(4, LAPTOP), classic(4, LAPTOP), vintage(4, LAPTOP)]);
await Promise.all([cute(1, TALL), cute(8, SMALL), classic(1, WIDE), classic(8, SMALL)]);
await Promise.all([cute(2, SMALL), cute(6, WIDE), vintage(8, WIDE), vintage(1, TALL), fog()]);

await browser.close();
await new Promise((r) => server.httpServer.close(r));
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log('Every session worked');
process.exit(0);
