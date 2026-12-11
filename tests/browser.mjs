
import assert from 'node:assert/strict';
import {openServer} from './browser-server.mjs';
import {test} from 'node:test';
import {chromium, firefox, webkit} from 'playwright';
import AxeBuilder from '@axe-core/playwright';

const engines = {chromium, firefox, webkit};
const requested = (process.env.PORTFOLIO_BROWSERS || 'chromium').split(',');
async function ax(page, label) {
  const results = await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice']).analyze();
  assert.deepEqual(results.violations.map(issue => [issue.id, issue.nodes.map(node => node.target)]), [], label);
}

for (const engine of requested) {
  test(engine + ' portfolio flows at /Portfolio/', {timeout: 120000}, async t => {
    assert.ok(engines[engine], 'Unknown browser: ' + engine);
    const {server, base} = await openServer({publicTracks:false});
    let browser;
    try {
      const channel = engine === 'chromium' ? process.env.PORTFOLIO_CHROMIUM_CHANNEL : undefined;
      browser = await engines[engine].launch({channel});
      const context = await browser.newContext({viewport: {width: 1440, height: 900}, reducedMotion: 'reduce'});
      const page = await context.newPage();
      await page.route('**/media/local-audio.json', route => route.fulfill({json:{installed:false}}));
      page.setDefaultTimeout(8000);
      const runtimeErrors = [];
      page.on('pageerror', error => runtimeErrors.push(error.message));
      page.on('response', response => {
        if (response.status() >= 400 && response.url().startsWith(base)) runtimeErrors.push(response.status() + ' ' + response.url());
      });
      await page.addInitScript(() => {
        window.orbitGuidePaints = 0;
        const stroke = CanvasRenderingContext2D.prototype.stroke;
        CanvasRenderingContext2D.prototype.stroke = function (...args) {
          if (this.canvas.matches('#hero-cosmos, #cosmos') && args[0] instanceof Path2D) window.orbitGuidePaints++;
          return stroke.apply(this, args);
        };
      });
      await page.goto(base);
      await page.locator('.hero-section.is-rendering').waitFor();
      await page.locator('.planet-horizon.is-rendering').waitFor();
      const transparent = await page.locator('#hero-cosmos').evaluate(c => {
        const ctx = c.getContext('2d');
        const alpha = ctx.getImageData(0, 0, c.width, c.height).data;
        let occupied = 0;
        for (let index = 3; index < alpha.length; index += 4) if (alpha[index]) occupied++;
        return occupied / (c.width * c.height);
      });
      assert.ok(transparent > .01 && transparent < .20, 'the solar system draws visible content over a transparent field');
      assert.equal(await page.evaluate(() => window.orbitGuidePaints), 0);
      assert.equal(await page.getByText('Things that inspire me', {exact:true}).count(), 0);
      // WebKit defaults to Tab navigation between form controls.
      if (engine === 'webkit') await page.getByRole('link', {name: 'Skip to content'}).focus();
      else await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement.textContent.trim()), 'Skip to content');
      await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'main');

      const solarMotion = page.getByRole('button', {name: 'Resume motion'});
      await solarMotion.waitFor();
      const canvas = page.locator('#hero-cosmos');
      const readCanvas = () => canvas.evaluate(el => el.toDataURL());
      await canvas.scrollIntoViewIfNeeded();
      const still = await readCanvas();
      await solarMotion.click();
      await page.waitForFunction(initial => document.querySelector('#hero-cosmos').toDataURL() !== initial, still);
      await page.getByRole('button', {name: 'Pause motion'}).click();
      const paused = await readCanvas();
      const sky = () => page.locator('.site-sky').evaluate(el => el.toDataURL());
      const stillSky = await sky();
      await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 120)));
      assert.equal(await readCanvas(), paused);
      assert.equal(await sky(), stillSky);

      await page.getByRole('button', {name: 'Games', exact: true}).click();
      assert.equal(await page.locator('.project-card:visible').count(), 2);
      await page.locator('#project-search').fill('undefined project name');
      await page.getByText('No projects match this search.').waitFor();
      await page.getByRole('button', {name: 'Clear filters'}).click();
      assert.equal(await page.locator('.project-card:visible').count(), 13);
      await page.getByRole('button', {name: 'Details about MEG', exact: true}).click();
      await page.getByRole('dialog', {name: 'MEG', exact: true}).waitFor();
      assert.equal(await page.locator('#dialog-link').getAttribute('href'), 'https://github.com/Teja-ManiKumar/MEG');
      await page.keyboard.press('Escape');
      await page.locator('#project-dialog').waitFor({state: 'hidden'});
      await page.getByRole('button', {name: 'Details about Snap Notes', exact: true}).click();
      await page.locator('#dialog-preview img').waitFor();
      await page.locator('#dialog-preview img').evaluate(img => img.decode());
      await page.keyboard.press('Escape');

      await page.locator('#playground').scrollIntoViewIfNeeded();
      assert.equal(await page.locator('#terminal-disclosure').getAttribute('open'),null);
      assert.equal(await page.locator('script[src="js/project-terminal.js"]').count(),0);
      assert.equal(await page.locator('#playground .play-previews a').count(),3);
      assert.equal(await page.locator('#playground #interactive').count(),0);
      await page.locator('#terminal-disclosure summary').click();
      const command = page.getByRole('textbox', {name: 'Portfolio command'});
      await command.fill('view meg');
      await page.getByRole('button',{name:'Run command'}).click();
      await page.locator('#feature-title').filter({hasText:/^MEG$/}).waitFor();
      assert.equal(await page.locator('#model-motion').textContent(), 'Resume rotation');
      await command.fill('theme');
      await command.press('Enter');
      assert.ok(await page.locator('body.terminal-soft').count());
      await command.fill('history');
      await command.press('Enter');
      assert.match(await page.locator('#command-result').textContent(), /view meg/);
      const stage = page.locator('.model-stage');
      const angle = await page.locator('#model-angle').textContent();
      await stage.focus();
      await page.keyboard.press('ArrowRight');
      assert.notEqual(await page.locator('#model-angle').textContent(), angle);
      await command.focus();
      await command.press('ArrowUp');
      assert.equal(await command.inputValue(), 'history');
      await command.fill('source');
      await command.press('Enter');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'feature-source');
      await command.fill('clear');
      await command.press('Enter');
      await page.locator('#command-result').waitFor({state:'hidden'});
      await command.fill('find offline');
      await command.press('Enter');
      assert.equal(await page.locator('#project-search').inputValue(), 'offline');

      const compare = page.getByRole('slider', {name:'Reveal low-poly artwork'});
      await compare.fill('63');
      assert.equal(await compare.getAttribute('aria-valuetext'), '63% artwork');
      const sliderStage = page.locator('.comparison-stage');
      await sliderStage.scrollIntoViewIfNeeded();
      await sliderStage.click({position:{x:24,y:24}});
      assert.notEqual(await compare.inputValue(), '63');

      const opener = page.getByRole('link', {name: 'Open Above the Ordinary'});
      await opener.focus();
      await page.keyboard.press('Enter');
      await page.getByRole('dialog', {name: 'Above the Ordinary'}).waitFor();
      await page.keyboard.press('ArrowRight');
      const image = page.locator('#gallery-image');
      await image.dispatchEvent('pointerdown', {pointerType:'touch', isPrimary:true, pointerId:3, clientX:180, clientY:140});
      await image.dispatchEvent('pointerup', {pointerType:'touch', isPrimary:true, pointerId:3, clientX:274, clientY:144});
      assert.equal(await page.locator('#gallery-caption').textContent(), 'Above the Ordinary');
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.locator('#gallery-caption').textContent(), 'Standing Alone');
      await page.waitForFunction(() => document.querySelector('#gallery-image').naturalWidth > 0);
      if (engine === 'chromium') await ax(page, 'Open gallery dialog');
      await page.keyboard.press('Escape');
      await page.locator('#gallery-dialog').waitFor({state: 'hidden'});
      await page.waitForFunction(() => document.activeElement.getAttribute('aria-label') === 'Open Above the Ordinary');

      await page.locator('#contact-email').scrollIntoViewIfNeeded();
      assert.equal(await page.locator('#contact-email').getAttribute('href'), 'mailto:god88844@gmail.com');
      assert.equal(await page.locator('#contact-phone').textContent(), 'xxxxxxxxxx');
      assert.equal(await page.locator('#contact-phone').getAttribute('href'), null);
      assert.equal(await page.getByRole('button', {name:'Copy phone number'}).count(), 0);
      assert.equal(await page.locator('#copyright-year').textContent(), String(new Date().getFullYear()));
      await page.evaluate(() => {
        Object.defineProperty(navigator, 'clipboard', {configurable:true, value: {
          writeText: async value => { window.copyValue = value; }
        }});
      });
      await page.getByRole('button', {name:'Copy email address'}).click();
      await page.getByText('Email address copied.').waitFor();
      assert.equal(await page.evaluate(() => window.copyValue), 'god88844@gmail.com');
      await page.evaluate(() => {
        Object.defineProperty(navigator, 'clipboard', {configurable:true, value: {
          writeText: async () => { throw new Error('Clipboard access denied'); }
        }});
      });
      await page.getByRole('button', {name:'Copy email address'}).click();
      await page.getByText('Email address selected.', {exact:false}).waitFor();
      assert.equal(await page.evaluate(() => getSelection().toString()), 'god88844@gmail.com');

      await page.locator('#project-search').fill('');
      await page.getByRole('link',{name:/Play browser challenge/}).click();
      await page.locator('#interactive[open]').waitFor();
      await page.clock.install();
      await page.getByRole('button', {name: 'Start round'}).click();
      await page.getByRole('button', {name: 'Tap here'}).press('Enter');
      await page.clock.fastForward(10200);
      await page.getByText('1 tap in 10 seconds.').waitFor();
      if (engine === 'chromium') await ax(page, 'Homepage');

      await page.setViewportSize({width: 320, height: 840});
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320, 'mobile layout overflow');
      const menu = page.getByRole('button', {name: 'Menu', exact: true});
      await menu.press('Enter');
      assert.equal(await menu.getAttribute('aria-expanded'), 'true');
      await page.keyboard.press('Escape');
      assert.equal(await menu.getAttribute('aria-expanded'), 'false');
      await menu.press('Enter');
      await page.getByRole('navigation').getByRole('link', {name: 'Gallery'}).press('Enter');
      assert.equal(await menu.getAttribute('aria-expanded'), 'false');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'gallery');
      if (engine === 'chromium') await ax(page, 'Homepage at 320px');

      if (engine === 'chromium') {
        for (const width of [360, 390, 430, 768, 844, 1024, 1280, 1440, 1920, 2560]) {
          await page.setViewportSize({width, height:width === 844 ? 390 : 850});
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no overflow at ' + width);
        }
        await page.setViewportSize({width:320, height:840});
      }

      for (const name of ['meg', 'aerodynamics-lab', 'electrophysics-lab']) {
        await page.goto(base + 'projects/' + name + '.html');
        assert.equal(await page.getByRole('heading', {level: 1}).count(), 1);
        if (engine === 'chromium') await ax(page, 'Case study: ' + name);
      }
      await page.goto(base + 'demos/solar-system.html');
      await page.locator('[data-solar].is-rendering').waitFor();
      await page.getByRole('combobox', {name: 'Planet', exact:true}).selectOption('Saturn');
      await page.getByText('Saturn ·', {exact:false}).waitFor();
      assert.equal(await page.evaluate(() => window.orbitGuidePaints), 0);
      await page.getByRole('checkbox', {name:'Show orbital guides'}).check();
      await page.waitForFunction(() => window.orbitGuidePaints >= 8);
      const solarPixels = () => page.locator('#cosmos').evaluate(canvas => canvas.toDataURL());
      const beforePan = await solarPixels();
      await page.getByRole('group', {name:'Solar system view'}).press('ArrowRight');
      assert.ok(await solarPixels() !== beforePan, 'keyboard pan changes the view');
      await page.getByRole('slider', {name:'Zoom'}).fill('2.2');
      assert.equal(await page.getByRole('slider', {name:'Zoom'}).getAttribute('aria-valuetext'), '2.2 times');
      await page.getByRole('button', {name:'Reset view'}).click();
      assert.equal(await page.getByRole('combobox', {name:'Planet', exact:true}).inputValue(),'');
      assert.equal(await page.getByRole('slider', {name:'Zoom'}).inputValue(),'1');
      if (engine === 'chromium') await ax(page, 'Standalone solar study');

      await page.goto(base + 'demos/playground.html#flow');
      const studies = [
        ['flow', 'Cylinder', 'Freestream direction', '-31','heading','-31°'],
        ['wing', 'Wing', 'Angle of attack', '-4','angle','-4°'],
        ['dipole', 'Electric field', 'Positive charge X', '-2.5','px','-2.5'],
        ['lorenz', 'Lorenz', 'Initial separation', '.021','delta','0.021'],
        ['ocean', 'Waves', 'Crossing-wave amplitude', '.16','crossing','0.16'],
        ['rc', 'Capacitor', 'Resistance in kΩ', '15','resistance','15 kΩ'],
      ];
      const scenes = page.getByRole('navigation',{name:'Experiments'});
      for (const [id, scene, label, value, param, text] of studies) {
        await scenes.getByRole('link',{name:scene,exact:true}).click();
        assert.equal(new URL(page.url()).hash,'#'+id);
        assert.equal(await page.locator('[data-experiment]:visible').count(),1);
        const slide = page.getByRole('slider',{name:label});
        const plot = page.locator('#'+id+' canvas');
        await plot.scrollIntoViewIfNeeded();
        await page.waitForFunction(id => document.querySelector('#'+id+' canvas').width !== 800, id);
        const snapshot = await plot.evaluate(canvas => canvas.toDataURL());
        await slide.fill(value);
        assert.equal(await page.locator('#'+id+' [data-value='+param+']').textContent(),text);
        if (id !== 'rc') assert.ok(await plot.evaluate(canvas=>canvas.toDataURL()) !== snapshot,id + ' input changes canvas');
        if (engine === 'chromium') await ax(page, 'Playground: '+id);
      }
      const charge = page.getByRole('button',{name:'Charge circuit',exact:true});
      await charge.click();
      assert.equal(await charge.getAttribute('aria-pressed'),'false');
      await page.getByRole('button',{name:'Reset',exact:true}).click();
      assert.equal(await page.locator('#rc-readout').textContent(),'0.00 V · 0.50 mA · τ 1.00 s');
      await page.goBack();
      assert.equal(new URL(page.url()).hash,'#ocean');
      await page.locator('#ocean canvas').waitFor();
      if (engine === 'chromium') {
        await page.goto(base+'demos/playground.html#dipole');
        const field = page.locator('#dipole canvas');
        await field.scrollIntoViewIfNeeded();
        const box = await field.boundingBox();
        const unit = Math.min(box.width/11.7,box.height/6.3);
        const fieldX = box.x + box.width/2 - 1.45*unit;
        const fieldY = box.y + box.height/2;
        const before = await page.getByRole('slider',{name:'Positive charge X'}).inputValue();
        await page.mouse.move(fieldX,fieldY);
        await page.mouse.down();
        await page.mouse.move(fieldX - unit*.5,fieldY + unit*.2,{steps:4});
        await page.mouse.up();
        assert.notEqual(await page.getByRole('slider',{name:'Positive charge X'}).inputValue(),before);
      }

      await page.goto(base + '?inspect=1');
      await page.getByRole('complementary', {name:'Rendering inspection'}).waitFor();
      await page.getByRole('button', {name:'Close inspection'}).click();
      assert.equal(await page.getByRole('complementary', {name:'Rendering inspection'}).count(), 0);

      if (engine === 'chromium') {
        const hosted = await context.newPage();
        let mediaRequests = 0;
        await hosted.route('http://portfolio.test/Portfolio/**', async route => {
          const requested = new URL(route.request().url());
          if (requested.pathname.includes('/media/local-audio/')) mediaRequests++;
          const relative = requested.pathname.slice('/Portfolio/'.length) + requested.search;
          const response = await route.fetch({url:base + relative});
          await route.fulfill({response});
        });
        await hosted.goto('http://portfolio.test/Portfolio/');
        assert.ok(await hosted.locator('#soundtrack').isHidden());
        assert.equal(await hosted.locator('audio').count(), 0);
        assert.equal(mediaRequests, 0);
        await hosted.close();
      }

      const staticPage = await browser.newPage({javaScriptEnabled: false});
      await staticPage.goto(base);
      assert.equal(await staticPage.locator('.project-card:visible').count(), 13);
      assert.ok(await staticPage.locator('img.solar-fallback').evaluate(el => el.complete && el.naturalWidth > 0));
      const photoURL = base + 'media/gallery/above-the-ordinary.webp';
      await staticPage.getByRole('link', {name: 'Open Above the Ordinary'}).click();
      await staticPage.waitForURL(photoURL);
      assert.deepEqual(runtimeErrors, []);
    } finally {
      await browser?.close();
      await new Promise(resolve => server.close(resolve));
    }
  });
}

test('Active scenes animate, freeze on pause, and respond to touch', {timeout:45000}, async () => {
  const {server,base}=await openServer({publicTracks:false});
  let browser;
  try {
    browser=await chromium.launch({channel:process.env.PORTFOLIO_CHROMIUM_CHANNEL});
    const page=await browser.newPage({viewport:{width:1120,height:810},hasTouch:true,reducedMotion:'reduce'});
    await page.route('**/media/local-audio.json',route=>route.fulfill({json:{installed:false}}));
    await page.goto(base+'demos/playground.html#flow');
    const nav=page.getByRole('navigation',{name:'Experiments'});
    for(const [id,name] of [['flow','Cylinder'],['wing','Wing'],['dipole','Electric field'],['lorenz','Lorenz'],['ocean','Waves'],['rc','Capacitor']]){
      await nav.getByRole('link',{name,exact:true}).tap();
      const selector='#'+id+' canvas', plot=page.locator(selector);
      await plot.scrollIntoViewIfNeeded();
      const before=await plot.evaluate(canvas=>canvas.toDataURL());
      await page.getByRole('button',{name:'Resume motion'}).tap();
      await page.waitForFunction(({selector,before})=>document.querySelector(selector).toDataURL() !== before,{selector,before});
      await page.getByRole('button',{name:'Pause motion'}).tap();
      const paused=await plot.evaluate(canvas=>canvas.toDataURL());
      await page.waitForTimeout(130);
      assert.ok(await plot.evaluate(canvas=>canvas.toDataURL()) === paused,id+' freezes');
    }
    await page.setViewportSize({width:390,height:844});
    await page.goto(base+'demos/solar-system.html');
    const camera=page.getByRole('group',{name:'Solar system view'});
    await camera.waitFor();
    await page.locator('[data-solar].is-rendering').waitFor();
    const bounds=await camera.boundingBox();
    const x=bounds.width*.51, y=bounds.height*.5, scale=Math.min(bounds.width*.46,bounds.height*.84);
    const eccentricity=.046, factor=.88, mean=.48;
    let E=mean;
    for(let i=0;i<8;i++) E-=(E-eccentricity*Math.sin(E)-mean)/(1-eccentricity*Math.cos(E));
    const px=factor*(Math.cos(E)-eccentricity), py=factor*Math.sqrt(1-eccentricity**2)*Math.sin(E);
    const tx=bounds.x+x+scale*(px*Math.cos(-.32)-py*.64*Math.sin(-.32));
    const ty=bounds.y+y+scale*(px*Math.sin(-.32)+py*.64*Math.cos(-.32));
    await page.touchscreen.tap(tx,ty);
    assert.equal(await page.getByRole('combobox',{name:'Planet',exact:true}).inputValue(),'Uranus');
  } finally {
    await browser?.close();
    await new Promise(resolve=>server.close(resolve));
  }
});
test('Case studies keep every word readable through narrow, wide and enlarged layouts', {timeout:45000}, async () => {
  const {server,base}=await openServer({publicTracks:false});
  let browser;
  try {
    browser=await chromium.launch({channel:process.env.PORTFOLIO_CHROMIUM_CHANNEL});
    const page=await browser.newPage({reducedMotion:'reduce'});
    await page.route('**/media/local-audio.json',route=>route.fulfill({json:{installed:false}}));
    for(const id of ['meg','aerodynamics-lab','electrophysics-lab']){
      await page.goto(base+'projects/'+id+'.html');
      await page.evaluate(()=>document.fonts.ready);
      const fits = async (width,style={}) => {
        await page.setViewportSize({width,height:900});
        const issue=await page.evaluate(style=>{
          Object.assign(document.documentElement.style, {fontSize:style.fontSize||'',zoom:style.zoom||''});
          const heading=document.querySelector('.case-hero h1'), picture=document.querySelector('.case-hero figure').getBoundingClientRect();
          const column=heading.parentElement.getBoundingClientRect();
          const range=document.createRange();
          range.selectNodeContents(heading);
          for(const line of range.getClientRects()){
            if(line.left<column.left-2 || line.right>column.right+2 || line.left < -2 || line.right > innerWidth+2) return 'heading extends beyond its text column';
            if(line.left < picture.right && line.right > picture.left && line.top < picture.bottom && line.bottom > picture.top) return 'heading overlaps the picture';
          }
          if (document.documentElement.scrollWidth > innerWidth+1) return 'document scrolls horizontally';
          return '';
        },style);
        assert.equal(issue,'',id+' at '+width+'px '+JSON.stringify(style));
      };
      for (const width of [320,360,390,430,670,768,1024,1280,1440,1920,2560]) await fits(width);
      for (const width of [320,768,1440,2560]) await fits(width,{fontSize:'200%'});
      for (const width of [640,1024,1440,2560]) await fits(width,{zoom:'2'});
    }
  } finally {
    await browser?.close();
    await new Promise(resolve=>server.close(resolve));
  }
});

test('Project links open the appropriate scenes and preserve browser history', {timeout:65000}, async () => {
  const {server,base}=await openServer({publicTracks:false});
  let browser;
  try {
    browser=await chromium.launch({channel:process.env.PORTFOLIO_CHROMIUM_CHANNEL});
    const context=await browser.newContext({reducedMotion:'reduce'});
    const page=await context.newPage();
    await context.route('**/media/local-audio.json',route=>route.fulfill({json:{installed:false}}));
    await page.goto(base);
    for (const [name, url] of [['Try the wing model','demos/playground.html#wing'],['Try the circuit model','demos/playground.html#rc'],
      ['Explore orbits','demos/solar-system.html'],['Case study: Aerodynamics Lab','projects/aerodynamics-lab.html'],
      ['Case study: Electrophysics Lab','projects/electrophysics-lab.html'],['Case study: MEG','projects/meg.html']]){
      await page.getByRole('link',{name,exact:name.startsWith('Case study:')}).first().click();
      await page.waitForURL(base+url);
      await page.goBack();
      await page.waitForURL(base);
    }
    for(const [pageName,link,hash] of [['aerodynamics-lab','Explore the wing model','wing'],['electrophysics-lab','Explore the charging circuit','rc']]){
      await page.goto(base+'projects/'+pageName+'.html');
      await page.getByRole('link',{name:link,exact:true}).click();
      await page.waitForURL(base+'demos/playground.html#'+hash);
      await page.locator('#'+hash+' .experiment-controls').waitFor();
    }
    for (const id of ['flow','wing','dipole','lorenz','ocean','rc']) {
      await page.goto(base+'demos/playground.html#'+id);
      await page.reload();
      await page.locator('#'+id+' .experiment-controls').waitFor();
      assert.equal(await page.locator('[data-experiment]:visible').count(),1);
    }
    await page.getByRole('navigation',{name:'Experiments'}).getByRole('link',{name:'Waves',exact:true}).click();
    await page.goBack();
    await page.locator('#rc .experiment-controls').waitFor();
    await page.goForward();
    await page.locator('#ocean .experiment-controls').waitFor();
    for(const [legacy,id] of [['wing-demo','wing'],['circuit-demo','rc']]){
      await page.goto(base+'index.html#'+legacy);
      await page.waitForURL(base+'demos/playground.html#'+id);
      await page.locator('#'+id+' .experiment-controls').waitFor();
    }
    await context.route(url=>new URL(url).origin!==new URL(base).origin, route=>route.fulfill({status:200,body:'External destination intercepted by test.'}));
    await page.goto(base);
    const cards=page.locator('#projects .project-card');
    for (let i=0;i<await cards.count();i++){
      const card=cards.nth(i), source=card.locator('.source-link');
      const href=await source.getAttribute('href');
      await card.locator('.details-trigger').click();
      await page.locator('#dialog-link').waitFor();
      assert.equal(await page.locator('#dialog-link').getAttribute('href'),href);
      await page.keyboard.press('Escape');
      await page.locator('#project-dialog').waitFor({state:'hidden'});
      const actions=card.locator('.project-actions a');
      for(let j=0;j<await actions.count();j++){
        const anchor=actions.nth(j);
        const expected=await anchor.evaluate(a=>a.href);
        if(await anchor.getAttribute('target')==='_blank') {
          const [popup]=await Promise.all([page.waitForEvent('popup'),anchor.click()]);
          await popup.waitForURL(expected);
          await popup.close();
        } else {
          await anchor.click();
          await page.waitForURL(expected);
          await page.goBack();
        }
      }
    }
  } finally {
    await browser?.close();
    await new Promise(resolve=>server.close(resolve));
  }
});

test('Selected planets stay centered at zoom and manual panning releases follow', {timeout:35000}, async () => {
  const {server,base}=await openServer({publicTracks:false});
  let browser;
  try{
    browser=await chromium.launch({channel:process.env.PORTFOLIO_CHROMIUM_CHANNEL});
    const page=await browser.newPage({viewport:{width:1280,height:850},reducedMotion:'reduce'});
    await page.route('**/media/local-audio.json',route=>route.fulfill({json:{installed:false}}));
    await page.goto(base+'demos/solar-system.html');
    const canvas=page.locator('#cosmos');
    const planets=page.getByRole('combobox',{name:'Planet',exact:true});
    const follow=page.getByRole('checkbox',{name:'Follow planet'});
    await planets.selectOption('Saturn');
    await page.getByRole('slider',{name:'Zoom'}).fill('3');
    const center=()=>canvas.evaluate(c=>[Number(c.dataset.selectedX),Number(c.dataset.selectedY)]);
    assert.deepEqual(await center(),[.5,.5]);
    const camera=page.getByRole('group',{name:'Solar system view'});
    await camera.press('ArrowRight');
    assert.equal(await follow.isChecked(),false);
    assert.ok((await center())[0]>.5);
    const where=await canvas.boundingBox();
    const [x,y]=await center();
    await page.mouse.click(where.x+x*where.width,where.y+y*where.height);
    assert.equal(await planets.inputValue(),'Saturn');
    await follow.check();
    assert.deepEqual(await center(),[.5,.5]);
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.getByRole('combobox',{name:'Orbit speed'}).selectOption('3');
    await planets.selectOption('Mercury');
    await page.waitForFunction(()=>{
      const d = document.getElementById('cosmos').dataset;
      return Math.abs(Number(d.selectedX)-.5)<.13 && Math.abs(Number(d.selectedY)-.5)<.13;
    });
    await page.waitForTimeout(500);
    assert.ok((await center()).every(n=> n>.25 && n<.75));
    await page.getByRole('button',{name:'Deselect'}).click();
    assert.equal(await planets.inputValue(),'');
    assert.equal(await follow.isDisabled(),true);
    await page.getByRole('button',{name:'Reset view'}).click();
    assert.equal(await page.getByRole('slider',{name:'Zoom'}).inputValue(),'1');
  }finally{
    await browser?.close();
    await new Promise(resolve=>server.close(resolve));
  }
});

test('Hosted Resonance plays all three public tracks and reacts without a local companion', {timeout:40000}, async () => {
  const {server,base}=await openServer();
  let browser;
  try {
    browser=await chromium.launch({channel:process.env.PORTFOLIO_CHROMIUM_CHANNEL});
    const page=await browser.newPage({viewport:{width:390,height:844}});
    await page.addInitScript(()=>localStorage.setItem('portfolio-soundtrack-v4','{"paused":true}'));
    const hosted='http://portfolio.test/Portfolio/';
    const seen=new Set();
    await page.route(hosted+'**',async route=>{
      const relative=route.request().url().slice(hosted.length);
      seen.add(relative);
      const response=await route.fetch({url:base+relative});
      await route.fulfill({response});
    });
    await page.goto(hosted);
    const dock=page.getByRole('complementary',{name:'Soundtrack'});
    const canvas=dock.locator('canvas');
    await page.waitForFunction(()=>document.querySelector('#soundtrack canvas')?.dataset.signal==='0');
    const resting=await canvas.evaluate(el=>el.toDataURL());
    await dock.getByRole('button',{name:'Play',exact:true}).click();
    async function liveSignal(name) {
      await page.waitForFunction(name=>{
        const audio=document.querySelector('#cosmic-audio'), art=document.querySelector('#soundtrack canvas');
        return audio.currentSrc.endsWith('/media/audio/'+name+'.mp3') && audio.currentTime>.2 &&
          !audio.paused && Number(art.dataset.rms)>.005;
      },name);
    }
    for (const [index,title] of ['Khaleja','Interstellar','Oppenheimer','Khaleja'].entries()) {
      if (index) await dock.getByRole('button',{name:'Next track'}).click();
      await liveSignal(title.toLowerCase());
      assert.equal(await dock.locator('#sound-track').textContent(),title);
      assert.notEqual(await canvas.evaluate(el=>el.toDataURL()),resting);
    }
    assert.equal(await dock.getByRole('link',{name:'Download current track'}).count(),0);
    await dock.getByRole('button',{name:'Pause',exact:true}).click();
    await page.waitForFunction(()=>document.querySelector('#soundtrack canvas').dataset.signal==='0');
    await page.goto(hosted+'#contact');
    await dock.waitFor();
    await page.waitForFunction(()=>{
      const dock=document.querySelector('#soundtrack').getBoundingClientRect();
      const viewport=document.body.getBoundingClientRect();
      const phone=document.querySelector('#contact-phone').getBoundingClientRect();
      return window.scrollY===0 && viewport.top===0 && Math.abs(viewport.bottom-dock.top)<1 &&
        phone.top>=0 && phone.bottom<=dock.top;
    });
    assert.equal(await page.locator('#contact-phone').textContent(),'xxxxxxxxxx');
    assert.ok(![...seen].some(path=>path.startsWith('media/local-audio')));
  } finally {
    await browser?.close();
    await new Promise(resolve=>server.close(resolve));
  }
});
