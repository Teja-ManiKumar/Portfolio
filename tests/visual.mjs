
import assert from 'node:assert/strict';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {test} from 'node:test';
import {chromium} from 'playwright';
import {PNG} from 'pngjs';
import {openServer} from './browser-server.mjs';

const baselines = new URL('./visual/', import.meta.url);
const update = process.env.PORTFOLIO_UPDATE_VISUAL === '1';
const regions = [
  {name:'home-desktop', width:1440, height:900},
  {name:'home-mobile', width:390, height:844},
  {name:'selected-work', width:1440, height:900, section:'work', image:'.terminal-media img'},
  {name:'freedom', width:1440, height:850, section:'freedom'},
  {name:'signature-contact', width:1440, height:940, selector:'.signature'},
  {name:'observatory',width:1440,height:900,route:'demos/solar-system.html'},
  {name:'wing',width:1440,height:900,route:'demos/playground.html#wing'},
  {name:'minds',width:1440,height:900,section:'minds',image:'.minds-entry:first-of-type img'},
  {name:'minds-new-entries',width:390,height:844,section:'inspiration-kalam',image:'#inspiration-kalam img, #inspiration-aryabhata img'},
  {name:'portrait-education',width:1440,height:900,selector:'.about-details',image:'.comparison-stage img'},
  {name:'ocean', width:768, height:840, route:'demos/playground.html#ocean'},
  {name:'connections', width:1440, height:850, selector:'.disciplines'},
  {name:'identity', width:390, height:844, section:'numerical-identity'},
  {name:'playground-preview', width:768, height:840, section:'playground', image:'.play-previews img'}
];

function differences(old, next, lastRow = old.height) {
  assert.equal(next.width, old.width);
  assert.equal(next.height, old.height);
  // Average the pixels in an 8×8 block so font-edge antialiasing can vary across platforms.
  let changed = 0;
  let blocks = 0;
  for (let y = 0; y + 7 < lastRow; y += 8) {
    for (let x = 0; x + 7 < old.width; x += 8) {
      let contrast = 0;
      for (let dy = 0; dy < 8; dy++) {
        for (let dx = 0; dx < 8; dx++) {
          const index = 4 * ((y + dy) * old.width + x + dx);
          const luma = image => .2126 * image.data[index] + .7152 * image.data[index + 1] + .0722 * image.data[index + 2];
          contrast += luma(old) - luma(next);
        }
      }
      if (Math.abs(contrast / 64) > 23) changed++;
      blocks++;
    }
  }
  return changed / blocks;
}

test('Desktop and phone compositions match the reviewed screenshots', {timeout: 90000}, async t => {
  const {server, base} = await openServer({publicTracks:false});
  let browser;
  try {
    browser = await chromium.launch({channel: process.env.PORTFOLIO_CHROMIUM_CHANNEL});
    const context = await browser.newContext({
      reducedMotion:'reduce', deviceScaleFactor:1, locale:'en-US', colorScheme:'dark'
    });
    const page = await context.newPage();
    await page.route('**/media/local-audio.json', route => route.fulfill({json:{installed:false}}));
    if (update) await mkdir(baselines, {recursive:true});
    const selected = update && process.env.PORTFOLIO_VISUAL_REGIONS?.split(',');
    for (const {name, width, height, section, image, route, selector} of regions) {
      if (selected && !selected.includes(name)) continue;
      await page.setViewportSize({width, height});
      await page.goto(base + (route || ''));
      if (!route) {
        await page.locator('[data-solar].is-rendering').waitFor();
        await page.locator('.planet-horizon.is-rendering').waitFor();
      }
      await page.evaluate(() => document.fonts.ready);
      if (route) {
        await page.waitForFunction(() => [...document.querySelectorAll('main canvas')].some(c => c.checkVisibility() && c.width !== 800 && c.width !== 300));
        await page.evaluate(()=>scrollTo(0,0));
      }
      if (section) await page.evaluate(id => document.getElementById(id).scrollIntoView({block:'start',behavior:'instant'}), section);
      if (selector) await page.locator(selector).evaluate(element => element.scrollIntoView({block:'start',behavior:'instant'}));
      if (section === 'freedom' || ['.signature','.disciplines'].includes(selector)) {
        await page.waitForFunction(() => [...document.querySelectorAll('[data-chapter-art]')].some(canvas => {
          const bounds = canvas.getBoundingClientRect();
          return bounds.top < innerHeight && bounds.bottom > 0 && canvas.width > 300;
        }));
      }
      if (image) await page.locator(image).evaluateAll(imgs => Promise.all(imgs.map(img => img.decode())));
      if (section === 'numerical-identity') await page.locator('.identity-controls').waitFor();
      if (section) await page.evaluate(id => document.getElementById(id).scrollIntoView({block:'start',behavior:'instant'}), section);
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      const screenshot = await page.screenshot({animations:'disabled'});
      const known = new URL(name + '.png', baselines);
      if (update) {
        await writeFile(known, screenshot);
      } else {
        // The reference for the connection artwork also contains the portrait section below it.
        const lastRow = name === 'connections' ? await page.locator(selector)
          .evaluate(el=>Math.floor(el.getBoundingClientRect().bottom)) : undefined;
        const changed = differences(PNG.sync.read(await readFile(known)), PNG.sync.read(screenshot), lastRow);
        t.diagnostic(name + ': ' + (changed * 100).toFixed(2) + '% visually different blocks');
        assert.ok(changed <= .045, name + ' exceeds the 4.5% changed-block threshold');
      }
    }
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
});
