import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {chromium, firefox} from 'playwright';
import {openServer} from './browser-server.mjs';

const selections = [
  {title:'Khaleja', file:'audio%20khaleja.mp3', hash:'ce25e07e8fec717dff8879fd6b96356786e273b0ae8947f6c04fd36d3c975aa1'},
  {title:'Interstellar', file:'interstellar.mpeg', hash:'d12b5818cb0109c9f2efd321388f984ce834aa5e247168e5a30f78865730ed53'},
];

for (const [name, engine, options] of [
  ['Chromium', chromium, {channel:process.env.PORTFOLIO_CHROMIUM_CHANNEL}],
  ['Firefox', firefox, {}],
]) {
  test(name + ' plays both original local tracks and remembers pause', {timeout:65000}, async () => {
    for (const item of selections) {
      const asset = await readFile(new URL('../media/local-audio/' + item.file, import.meta.url));
      assert.equal(createHash('sha256').update(asset).digest('hex'), item.hash);
    }
    const {server, base} = await openServer();
    let browser;
    try {
      browser = await engine.launch(options);
      const page = await browser.newPage({reducedMotion:'reduce', acceptDownloads:true});
      await page.addInitScript(() => {
        const play = HTMLMediaElement.prototype.play;
        window.startAttempts = 0;
        HTMLMediaElement.prototype.play = function () {
          if (++window.startAttempts === 1 && !localStorage.getItem('blockedAutoplayExercised')) {
            localStorage.setItem('blockedAutoplayExercised', '1');
            return Promise.reject(new DOMException('Tested browser block', 'NotAllowedError'));
          }
          return play.call(this);
        };
      });
      await page.goto(base);
      const track = page.locator('#sound-track');
      await page.getByText('Press Play to start the soundtrack.').waitFor();
      assert.equal(await track.textContent(),selections[0].title);
      assert.ok(await page.locator('audio').evaluate(el => el.paused && !el.autoplay));
      await page.getByRole('button', {name:'Play', exact:true}).click();
      for (const [index, item] of selections.entries()) {
        if (index) await page.getByRole('button',{name:'Next track'}).click();
        assert.equal(await track.textContent(),item.title);
        await page.waitForFunction(file => {
          const audio = document.querySelector('audio');
          return audio.currentSrc.endsWith(file) && audio.currentTime > .18 && Math.abs(audio.duration - 30) < .15;
        }, item.file);
        const download = page.getByRole('link', {name:'Download current track'});
        assert.match(await download.getAttribute('href'), new RegExp(item.file + '$'));
      }
      const downloadEvent = page.waitForEvent('download');
      await page.getByRole('link', {name:'Download current track'}).click();
      const downloaded = await readFile(await (await downloadEvent).path());
      assert.equal(createHash('sha256').update(downloaded).digest('hex'), selections[1].hash);

      await page.getByRole('navigation').getByRole('link', {name:'Gallery'}).click();
      assert.equal(new URL(page.url()).hash, '#gallery');
      assert.equal(await page.locator('audio').evaluate(el => el.paused), false);

      await page.setViewportSize({width:320,height:840});
      await page.locator('#gallery').evaluate(element => element.scrollIntoView({block:'start'}));
      await page.waitForFunction(() => {
        const dock = document.getElementById('soundtrack').getBoundingClientRect();
        const body = document.body.getBoundingClientRect();
        return Math.abs(dock.bottom - innerHeight) < 2 && body.bottom - dock.top < 2 && dock.top - body.bottom < 12 &&
          document.body.scrollWidth === document.body.clientWidth;
      }).catch(async error => {
        const layout=await page.evaluate(() => {
          const bar=document.getElementById('soundtrack').getBoundingClientRect();
          return [bar.top,bar.bottom,document.body.getBoundingClientRect().bottom,innerHeight,
            document.body.scrollWidth,document.body.clientWidth,document.body.style.getPropertyValue('--sound-height')];
        });
        throw new Error('Dock and scroll area: '+JSON.stringify(layout),{cause:error});
      });
      const footerLink = page.getByRole('link',{name:'Project GitHub',exact:true});
      await footerLink.focus();
      assert.ok(await footerLink.evaluate(link => {
        const box = link.getBoundingClientRect(), dock = document.getElementById('soundtrack').getBoundingClientRect();
        return box.top >= 0 && box.bottom <= dock.top;
      }));
      await page.locator('audio').evaluate(el=>{el.currentTime=12;});
      await page.waitForFunction(()=>document.querySelector('audio').currentTime >= 12);
      await page.goto(base+'demos/playground.html#flow');
      await track.waitFor();
      assert.equal(await track.textContent(),selections[1].title);
      await page.waitForFunction(()=>document.querySelector('audio').currentTime >= 11.8);
      const pause = page.getByRole('button',{name:'Pause',exact:true});
      if (!await pause.isVisible()) {
        await page.getByRole('button',{name:'Play',exact:true}).click();
        await pause.waitFor();
      }
      await pause.click();
      await page.getByRole('link',{name:'Solar system study',exact:true}).click();
      await track.waitFor();
      assert.equal(await track.textContent(),selections[1].title);
      await page.waitForFunction(()=>document.querySelector('audio').currentTime >= 11.8);
      assert.ok(await page.locator('audio').evaluate(el => el.paused));
      assert.equal(await page.evaluate(()=>window.startAttempts),0);
      await page.reload();
      await track.waitFor();
      await page.waitForFunction(()=>document.querySelector('audio').currentTime >= 11.8);
      assert.equal(await page.evaluate(()=>window.startAttempts),0);
      await page.goto(base+'projects/meg.html');
      await track.waitFor();
      assert.equal(await track.textContent(),selections[1].title);
      assert.equal(await page.evaluate(()=>window.startAttempts),0);

      await page.route('**/media/local-audio/audio%20khaleja.mp3',route=>route.abort());
      await page.getByRole('button',{name:'Previous track'}).click();
      await page.getByRole('button',{name:'Play',exact:true}).click();
      await page.getByText(/The track could not be loaded|This track is unavailable or unsupported/).waitFor();
    } finally {
      await browser?.close();
      await new Promise(resolve => server.close(resolve));
    }
  });
}

test('Fresh Chromium session starts audible media when browser policy allows it', {timeout:30000}, async () => {
  // Browser policy is varied only in this test, never by the site.
  const {server,base}=await openServer();
  let browser;
  try {
    browser=await chromium.launch({channel:process.env.PORTFOLIO_CHROMIUM_CHANNEL,
      args:['--autoplay-policy=no-user-gesture-required']});
    const page=await browser.newPage({reducedMotion:'reduce'});
    await page.goto(base+'demos/playground.html#rc');
    await page.waitForFunction(()=> {
      const audio=document.querySelector('audio');
      return audio && !audio.muted && audio.volume>0 && audio.volume<.5 && !audio.paused && audio.currentTime>.2;
    });
  } finally {
    await browser?.close();
    await new Promise(resolve=>server.close(resolve));
  }
});


test('Resonance keeps its clock and selected track across documents and stops at the end', {timeout:55000}, async () => {
  const {server,base}=await openServer();
  let browser;
  try {
    browser=await chromium.launch({channel:process.env.PORTFOLIO_CHROMIUM_CHANNEL,args:['--autoplay-policy=no-user-gesture-required']});
    const page=await browser.newPage({reducedMotion:'reduce'});
    await page.goto(base);
    const sound=page.locator('audio');
    const title=page.locator('#sound-track');
    const progress=page.getByRole('slider',{name:'Soundtrack position'});
    await page.getByRole('button',{name:'Pause',exact:true}).waitFor();
    await page.getByRole('button',{name:'Next track'}).click();
    await progress.fill('11');
    await page.waitForFunction(()=>document.querySelector('audio').currentTime>11);
    let previousProgress = await progress.evaluate(el=>parseFloat(el.parentElement.style.getPropertyValue('--track-progress')));
    await page.waitForFunction(earlier=>parseFloat(document.querySelector('.resonance-timeline').style.getPropertyValue('--track-progress'))>earlier+.3,previousProgress);
    for(const route of ['projects/meg.html','projects/aerodynamics-lab.html','projects/electrophysics-lab.html','demos/playground.html#wing','demos/solar-system.html','index.html']){
      const previous = await sound.evaluate(el=>el.currentTime);
      await page.goto(base+route);
      await page.waitForFunction(last=>{
        const audio=document.querySelector('audio');
        return audio && !audio.paused && audio.currentTime>=last-.1;
      },previous);
      assert.equal(await title.textContent(),'Interstellar');
      assert.ok(await sound.evaluate((el,last)=>el.currentTime<last+2,previous));
    }
    const duration=await sound.evaluate(el=>el.duration);
    await progress.fill(String(duration-.22));
    await page.waitForFunction(()=>document.querySelector('audio').ended);
    assert.equal(await title.textContent(),'Interstellar');
    assert.equal(await sound.evaluate(el=>el.paused),true);
    await page.reload();
    await page.waitForFunction(minutes=>{
      const audio=document.querySelector('audio');
      return audio && audio.paused && Math.abs(audio.currentTime-minutes)<.05;
    },duration);
    assert.equal(await title.textContent(),'Interstellar');
    await page.getByRole('button',{name:'Play',exact:true}).click();
    await page.waitForFunction(()=> {
      const audio=document.querySelector('audio');
      return !audio.paused && audio.currentTime>.05 && audio.currentTime<2;
    });
    assert.equal(await title.textContent(),'Interstellar');
  }finally {
    await browser?.close();
    await new Promise(resolve=>server.close(resolve));
  }
});


test('Contact and all homepage navigation use one viewport with the original soundtrack installed', {timeout:65000}, async () => {
  const {server,base}=await openServer({publicTracks:false});
  let browser;
  try {
    browser=await chromium.launch({channel:process.env.PORTFOLIO_CHROMIUM_CHANNEL});
    const page=await browser.newPage({viewport:{width:1100,height:790}, reducedMotion:'reduce', hasTouch:true});
    await page.addInitScript(() => {
      if (!localStorage.getItem('portfolio-soundtrack-v4')) {
        localStorage.setItem('portfolio-soundtrack-v4','{"paused":true}');
      }
    });
    const hash=fragment=>page.waitForURL(url=>url.hash===fragment);
    const bodyPosition=()=>page.locator('body').evaluate(body=>body.scrollTop);
    const dockViewport=()=>page.waitForFunction(()=>{
      const body=document.body, root=document.documentElement;
      const bar=document.querySelector('#soundtrack');
      if (!bar || root.scrollTop || window.scrollY) return false;
      const content=body.getBoundingClientRect(), dock=bar.getBoundingClientRect();
      return Math.abs(content.top)<1 && Math.abs(content.bottom-dock.top)<1 &&
        Math.abs(dock.bottom-innerHeight)<1 && root.scrollHeight===innerHeight &&
        body.scrollWidth===body.clientWidth &&
        Math.abs(parseFloat(body.style.getPropertyValue('--sound-height'))-dock.height)<1;
    });
    const footerVisible=()=>page.waitForFunction(()=>{
      const dock=document.querySelector('#soundtrack')?.getBoundingClientRect();
      const footer=document.querySelector('.contact-end').getBoundingClientRect();
      return dock && footer.top>=0 && footer.bottom<=dock.top+1;
    },null,{timeout:5500});
    const nav=page.locator('#main-navigation');
    const contact=nav.getByRole('link',{name:'Contact',exact:true});
    const top=page.getByRole('link',{name:/Back to top/});
    const audio=page.locator('audio');
    await page.goto(base);
    await dockViewport();
    await page.getByRole('button',{name:'Play',exact:true}).click();
    await page.waitForFunction(()=>document.querySelector('audio').currentTime>.15);
    await page.getByRole('slider',{name:'Soundtrack position'}).fill('12');
    await page.waitForFunction(()=>document.querySelector('audio').currentTime>12);
    await page.getByRole('button',{name:'Next track'}).click();
    await page.waitForFunction(()=>document.querySelector('audio').currentSrc.endsWith('interstellar.mpeg') &&
      document.querySelector('audio').currentTime>.15);
    await page.getByRole('button',{name:'Pause',exact:true}).click();
    await contact.click();
    await hash('#contact');
    await dockViewport();
    await footerVisible();
    const atContact=await bodyPosition();
    assert.ok(atContact>1000);
    assert.ok(await audio.evaluate(el=>el.paused));

    await page.mouse.move(530,320);
    await page.mouse.wheel(0,-220);
    await page.waitForFunction(start=>document.body.scrollTop<start-180,atContact);
    await page.waitForFunction(()=>{
      const signature=document.querySelector('.signature').getBoundingClientRect();
      return signature.top>=0 && signature.bottom<=document.body.getBoundingClientRect().bottom;
    });
    await dockViewport();
    await page.mouse.wheel(0,300);
    await footerVisible();
    await top.click();
    await hash('#top');
    await page.waitForFunction(()=>document.body.scrollTop===0);
    await dockViewport();

    for (const fragment of await nav.locator('a[href^="#"]').evaluateAll(links=>links.map(link=>link.hash))) {
      await nav.locator('a[href="'+fragment+'"]').click();
      await hash(fragment);
      await dockViewport();
      await page.locator(fragment).evaluate(target=>{
        const box=target.getBoundingClientRect();
        if (box.bottom<0 || box.top>=document.body.clientHeight) throw new Error('Anchor missed '+target.id);
      });
    }
    await page.goBack();
    await hash('#highlights');
    await dockViewport();
    await page.goForward();
    await hash('#contact');
    await dockViewport();
    await footerVisible();

    await page.goto(base+'?direct=1#contact');
    await dockViewport();
    await footerVisible();
    await page.reload();
    await dockViewport();
    await footerVisible();
    assert.ok(await audio.evaluate(el=>el.paused));
    const beforePageUp=await bodyPosition();
    await page.keyboard.press('PageUp');
    await page.waitForFunction(start=>document.body.scrollTop<start-200,beforePageUp,{timeout:3500});
    await dockViewport();

    for (const viewport of [{width:320,height:740},{width:390,height:844},{width:667,height:375},{width:844,height:390}]) {
      await page.setViewportSize(viewport);
      await dockViewport();
      await page.goto(base+'?viewport='+viewport.width+'#contact');
      await dockViewport();
      await page.waitForFunction(()=>{
        const heading=document.querySelector('#contact-title').getBoundingClientRect();
        return heading.top>=0 && heading.bottom<=document.body.clientHeight;
      },null,{timeout:3500});
      await page.keyboard.press('End');
      await footerVisible();
    }
    await page.setViewportSize({width:390,height:844});
    await top.tap();
    await page.waitForFunction(()=>document.body.scrollTop===0);
    await page.getByRole('button',{name:'Menu'}).tap();
    await contact.tap();
    await hash('#contact');
    await footerVisible();
    await dockViewport();

    await page.route('**/media/local-audio.json',route=>route.fulfill({json:{installed:false}}));
    await page.setViewportSize({width:1100,height:790});
    await page.goto(base);
    await contact.click();
    await hash('#contact');
    await page.waitForFunction(()=>window.scrollY>1000 && document.documentElement.scrollTop===window.scrollY);
    assert.equal(await page.locator('#soundtrack').count(),0);
    await top.click();
    await page.waitForFunction(()=>window.scrollY===0);
  } finally {
    await browser?.close();
    await new Promise(resolve=>server.close(resolve));
  }
});
