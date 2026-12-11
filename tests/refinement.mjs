import assert from 'node:assert/strict';
import {test} from 'node:test';
import {chromium} from 'playwright';
import {openServer} from './browser-server.mjs';
import identityMath from '../js/numerical-identity.js';

const options = {channel:process.env.PORTFOLIO_CHROMIUM_CHANNEL};

async function withBrowser(run, launch = {}) {
  const {server,base} = await openServer({publicTracks:false});
  let browser;
  try {
    browser = await chromium.launch({...options, ...launch});
    await run(browser, base);
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
}

test('Numerical identity supports all groups, keyboard, touch and the static fallback', {timeout:60000}, () =>
  withBrowser(async (browser,base) => {
    const page = await browser.newPage({viewport:{width:390,height:844}, hasTouch:true, reducedMotion:'reduce'});
    await page.goto(base+'?inspect=1#numerical-identity');
    const chapter = page.locator('#numerical-identity');
    const next = chapter.getByRole('button',{name:'Next pattern'});
    const previous = chapter.getByRole('button',{name:'Previous pattern'});
    await next.waitFor();
    assert.equal(await chapter.locator('select').count(),0);
    assert.equal(await chapter.locator('.active-cell').count(),0);
    assert.deepEqual(await chapter.locator('td').allTextContents(),['20','12','20','03','04','19','09','23','10','22','05','18','21','02','21','11']);
    const geometry = () => chapter.evaluate(el=>['table','output','.identity-words'].map(selector=>{
      const {x,y,width,height}=el.querySelector(selector).getBoundingClientRect();
      return [x,y-el.getBoundingClientRect().top,width,height].map(value=>Math.round(value*64)/64);
    }));
    await next.scrollIntoViewIfNeeded();
    const before = await geometry();
    await next.press('Enter');
    assert.equal(await chapter.locator('.identity-pattern').textContent(),'Row 1');
    assert.equal(await chapter.locator('.identity-equation').textContent(),'20 + 12 + 20 + 03 = 55');
    const labels = new Set();
    for(let i=0;i<18;i++) {
      labels.add(await chapter.locator('.identity-pattern').textContent());
      assert.equal(await chapter.locator('.active-cell').count(),4);
      const cells = await chapter.locator('.active-cell').allTextContents();
      assert.equal(cells.reduce((sum,value)=>sum+Number(value),0),55);
      assert.match(await chapter.locator('.identity-equation').textContent(), / = 55$/);
      assert.deepEqual(await geometry(),before);
      await next.tap();
    }
    assert.equal(labels.size,18);
    assert.equal(await chapter.locator('.identity-pattern').textContent(),'Row 1');
    await previous.press('Space');
    assert.equal(await chapter.locator('.identity-pattern').textContent(),'Outer vertical pairs');
    const rapid = Array.from({length:54},(_,i)=>i%4!==2 ? 1 : -1);
    const states = await chapter.evaluate((section, steps)=>steps.map(step=>{
      section.querySelector(step>0 ? '#identity-next' : '#identity-prev').click();
      return {
        label:section.querySelector('.identity-pattern').textContent,
        equation:section.querySelector('.identity-equation').textContent,
        cells:[...section.querySelectorAll('td')].flatMap((cell,i)=>cell.classList.contains('active-cell') ? [i] : [])
      };
    }),rapid);
    const count=identityMath.groups.length;
    let index=count-1;
    for(const [i,step] of rapid.entries()){
      index=(index+step+count)%count;
      const [label,cells]=identityMath.groups[index];
      const {cells:values,sum}=identityMath.evaluate(index);
      assert.deepEqual(states[i],{label,equation:values.map(identityMath.format).join(' + ')+' = '+sum,cells:[...cells].sort((a,b)=>a-b)});
    }
    assert.equal(await chapter.getAttribute('data-duals'),'12/30/20 · 20/30/12');
    assert.match(await page.locator('.render-inspection').textContent(),/Numerical groups/);
    await page.getByRole('button',{name:'Close inspection'}).click();
    assert.equal(await page.locator('.render-inspection').count(),0);
    for (const [id, file] of [['meg','meg'],['aero','aerodynamics-lab'],['electro','electrophysics-lab']]) {
      await page.goto(base+'index.html#code-'+id);
      await page.waitForURL(base+'projects/'+file+'.html#code-'+id);
      assert.ok(await page.locator('#code-'+id+' summary').isVisible());
    }
    await page.close();
    const fallback = await browser.newPage({javaScriptEnabled:false});
    await fallback.goto(base+'#numerical-identity');
    assert.equal(await fallback.locator('#numerical-identity td').count(),16);
    assert.equal(await fallback.locator('#identity-next').isVisible(),false);
    assert.ok(await fallback.getByText('The pattern always returns to the same truth.', {exact:true}).isVisible());
  }));

test('Compact Playground lazily opens the original terminal and suspends it when closed', {timeout:45000}, () =>
  withBrowser(async (browser,base)=>{
    const page=await browser.newPage({viewport:{width:900,height:740}});
    await page.route('**/media/local-audio.json',route=>route.fulfill({json:{installed:false}}));
    await page.goto(base+'#playground');
    const disclosure=page.locator('#terminal-disclosure');
    await disclosure.waitFor();
    assert.equal(await disclosure.getAttribute('open'),null);
    assert.equal(await page.locator('script[src="js/project-terminal.js"]').count(),0);
    await disclosure.locator('summary').press('Enter');
    await page.locator('#terminal').waitFor();
    const app=page.locator('.model-stage');
    await app.scrollIntoViewIfNeeded();
    await page.waitForFunction(()=>portfolioMotion.report().active.includes('Terminal'));
    const angle=await page.locator('#model-angle').textContent();
    await app.press('ArrowLeft');
    assert.notEqual(await page.locator('#model-angle').textContent(),angle);
    await disclosure.locator('summary').click();
    await page.waitForFunction(()=>!portfolioMotion.report().active.includes('Terminal'));
    assert.equal(await page.locator('#terminal').isVisible(),false);
    for(const [name,id] of [['Cylinder flow','flow'],['Crossing waves','ocean'],['Lorenz attractor','lorenz']]){
      await page.getByRole('link',{name,exact:true}).press('Enter');
      await page.waitForURL(base+'demos/playground.html#'+id);
      assert.ok(await page.locator('#'+id).isVisible());
      await page.goto(base+'#playground');
    }
    await page.goto(base+'?model=meg#terminal');
    await page.waitForFunction(()=>document.querySelector('#feature-title').textContent==='MEG');
    await page.goto(base+'#interactive');
    await page.locator('#interactive[open]').waitFor();
    await page.getByRole('button',{name:'Start round'}).click();
    await page.getByRole('button',{name:'Tap here'}).press('Enter');
    assert.equal(await page.locator('#tap-count').textContent(),'1');
  }));

test('The wing responds at zero airspeed and the two motion controls stay independent', {timeout:45000}, () =>
  withBrowser(async (browser,base) => {
    const page=await browser.newPage({viewport:{width:844,height:530}});
    await page.goto(base+'demos/playground.html#wing');
    const canvas=page.locator('#wing canvas');
    await canvas.scrollIntoViewIfNeeded();
    await page.locator('#wing-angle').fill('5');
    await page.locator('#wing-speed').fill('0');
    assert.match(await page.locator('#wing .scene-readout').textContent(),/lift 0\.0 N\/m/);
    await page.locator('#wing-speed').fill('25');
    assert.doesNotMatch(await page.locator('#wing .scene-readout').textContent(),/lift 0\.0 N\/m/);
    await page.getByRole('button',{name:'Pause motion',exact:true}).click();
    await page.getByRole('button',{name:'Pause visuals',exact:true}).click();
    await page.getByRole('button',{name:'Resume visuals',exact:true}).click();
    assert.equal(await page.getByRole('button',{name:'Resume motion',exact:true}).isEnabled(),true);
    await canvas.scrollIntoViewIfNeeded();
    const frame=await canvas.evaluate(el=>el.toDataURL());
    await page.waitForTimeout(380);
    assert.equal(await canvas.evaluate(el=>el.toDataURL()),frame);
    await page.getByRole('button',{name:'Resume motion',exact:true}).click();
    await canvas.scrollIntoViewIfNeeded();
    await page.waitForFunction(earlier=>document.querySelector('#wing canvas').toDataURL()!==earlier,frame);
    await page.locator('#wing-angle').fill('-9');
    assert.match(await page.locator('#wing-readout').textContent(),/Cₗ -.*lift -/);
    await page.getByRole('button',{name:'Reset',exact:true}).click();
    assert.equal(await page.locator('#wing-angle').inputValue(),'5');
    assert.equal(await page.locator('#wing-speed').inputValue(),'20');
    await page.getByRole('link',{name:'Cylinder',exact:true}).click();
    await page.locator('#flow canvas').waitFor();
    await page.getByRole('link',{name:'Wing',exact:true}).click();
    await canvas.waitFor();
  }));

test('Reality / Geometry owns mouse and touch drags without disabling page selection', {timeout:45000}, () =>
  withBrowser(async (browser,base)=>{
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
    await page.route('**/media/local-audio.json',route=>route.fulfill({json:{installed:false}}));
    await page.goto(base+'#highlights');
    const stage=page.locator('.comparison-stage');
    await stage.scrollIntoViewIfNeeded();
    await stage.locator('img').evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
    await stage.evaluate(el=>{
      window.portraitDragStarts=0;
      el.addEventListener('dragstart',()=>window.portraitDragStarts++);
    });
    const bounds=await stage.boundingBox();
    const y=Math.round(bounds.y+bounds.height/2);
    const slider=page.getByRole('slider',{name:'Reveal low-poly artwork'});
    await page.mouse.move(bounds.x+bounds.width*.12,y);
    await page.mouse.down();
    await page.mouse.move(bounds.x+bounds.width*.87,y,{steps:12});
    assert.equal(await slider.inputValue(),'87');
    assert.equal(await page.evaluate(()=>window.portraitDragStarts),0);
    assert.equal(await page.evaluate(()=>getSelection().type),'None');
    await page.mouse.up();
    await slider.press('ArrowLeft');
    assert.equal(await slider.getAttribute('aria-valuetext'),'86% artwork');
    await stage.scrollIntoViewIfNeeded();
    const touch=await stage.boundingBox();
    const client=await page.context().newCDPSession(page);
    const touchY=Math.round(touch.y+touch.height/2);
    const send=(type,share)=>client.send('Input.dispatchTouchEvent',{
      type,touchPoints:share===undefined ? [] : [{x:Math.round(touch.x+touch.width*share),y:touchY}]
    });
    await send('touchStart',.71);
    await send('touchMove',.55);
    await send('touchMove',.32);
    await send('touchEnd');
    assert.ok(Math.abs(Number(await slider.inputValue())-32)<=1);
    assert.equal(await page.locator('.about-copy p').first().evaluate(el=>getComputedStyle(el).userSelect),'auto');
  }));

test('Intellectual inspirations remain readable as five alternating editorial entries', {timeout:45000}, () =>
  withBrowser(async (browser,base)=>{
    const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
    await page.route('**/media/local-audio.json',route=>route.fulfill({json:{installed:false}}));
    await page.goto(base+'#minds');
    const section=page.locator('#minds');
    assert.deepEqual(await section.getByRole('heading',{level:3}).allTextContents(),
      ['Nikola Tesla','Albert Einstein','Leonardo da Vinci','A. P. J. Abdul Kalam','Aryabhata']);
    await section.locator('img').evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
    assert.equal(await section.locator('figcaption a[href^="https://commons.wikimedia.org/"]').count(),5);
    const figures=await section.locator('img').evaluateAll(images=>images.map(image=>{
      const r=image.getBoundingClientRect();
      return [image.naturalWidth,image.naturalHeight,r.width/r.height];
    }));
    for(const [w,h,ratio] of figures)assert.ok(w>400 && Math.abs(ratio-w/h)<.002);
    for(const width of [320,390,671,708,959,960,1440]){
      await page.setViewportSize({width,height:width===671?390:860});
      const rows=await section.locator('article').evaluateAll(articles=>articles.map(article=>{
        const image=article.querySelector('figure').getBoundingClientRect();
        const copy=article.querySelector('div').getBoundingClientRect();
        const heading=article.querySelector('h3');
        const range=document.createRange();range.selectNodeContents(heading);
        const fits=[...range.getClientRects()].every(r=>r.left>=copy.left-.5&&r.right<=copy.right+.5);
        return {imageLeft:image.left,imageRight:image.right,imageBottom:image.bottom,copyLeft:copy.left,copyRight:copy.right,copyTop:copy.top,fits};
      }));
      for(const [index,row] of rows.entries()){
        assert.ok(row.fits,width+' '+index);
        if(width<=670) assert.ok(row.imageBottom<=row.copyTop);
        else assert.ok(index%2 ? row.copyRight<row.imageLeft : row.imageRight<row.copyLeft);
      }
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    }
    const kali=page.locator('#inspiration-kalam');
    await kali.getByRole('link',{name:'Aerodynamics Lab',exact:true}).press('Enter');
    await page.waitForURL(base+'projects/aerodynamics-lab.html');
    await page.goto(base+'#inspiration-aryabhata');
    await page.locator('#inspiration-aryabhata').getByRole('link',{name:'Solar observatory',exact:true}).press('Enter');
    await page.waitForURL(base+'demos/solar-system.html');
  }));

test('Local Resonance uses one audio graph, real signal, seek and mute, and preserves the scroll area', {timeout:65000}, () =>
  withBrowser(async (browser,base) => {
    const page=await browser.newPage({viewport:{width:390,height:844}});
    await page.addInitScript(() => {
      const AudioContextClass=window.AudioContext;
      window.graphs={contexts:0,sources:0};
      window.AudioContext=class extends AudioContextClass {
        constructor(...args) { super(...args); window.graphs.contexts++; }
        createMediaElementSource(audio) { window.graphs.sources++; return super.createMediaElementSource(audio); }
      };
    });
    await page.goto(base);
    const art=page.locator('#soundtrack canvas');
    await art.waitFor();
    const play=page.locator('#sound-play');
    await page.waitForFunction(()=>!document.querySelector('audio').paused &&
      Number(document.querySelector('#soundtrack canvas').dataset.signal)>.015);
    assert.equal(await art.getAttribute('data-analysis'),'active');
    assert.deepEqual(await page.evaluate(()=>window.graphs),{contexts:1,sources:1});
    const seek=page.getByRole('slider',{name:'Soundtrack position'});
    await seek.press('ArrowRight');
    assert.equal(await page.locator('#sound-track').textContent(),'Khaleja');
    await seek.fill('12');
    await page.waitForFunction(()=>document.querySelector('audio').currentTime>=12);
    await page.getByRole('button',{name:'Mute soundtrack'}).click();
    assert.equal(await page.locator('audio').evaluate(el=>el.muted),true);
    await page.getByRole('button',{name:'Mute soundtrack'}).click();
    await page.getByRole('button',{name:'Next track'}).click();
    await page.waitForFunction(()=>document.querySelector('audio').currentSrc.endsWith('interstellar.mpeg'));
    await page.waitForFunction(()=>Number(document.querySelector('#soundtrack canvas').dataset.signal)>.015);
    assert.deepEqual(await page.evaluate(()=>window.graphs),{contexts:1,sources:1});
    await play.click();
    await page.waitForFunction(()=>document.querySelector('#soundtrack canvas').dataset.signal==='0');
    assert.notEqual(await art.evaluate(el=>el.toDataURL()),'');
    for(const [width,height] of [[320,844],[390,844],[480,740],[601,351],[667,375],[840,650],[1440,900]]) {
      await page.setViewportSize({width,height});
      const title = await page.locator('#sound-track').evaluate(el=>({
        text:el.textContent, fits:el.scrollWidth <= el.clientWidth+1
      }));
      assert.deepEqual(title,{text:'Interstellar',fits:true});
      const rail = await seek.evaluate(el=>{
        const timeline=getComputedStyle(el.parentElement,'::before'), input=getComputedStyle(el);
        return [timeline.height,input.borderTopWidth,el.getBoundingClientRect().height];
      });
      assert.deepEqual(rail,['1.5px','0px',24]);
      await page.waitForFunction(()=>{
        const dock=document.querySelector('#soundtrack').getBoundingClientRect();
        return Math.abs(document.body.getBoundingClientRect().bottom-dock.top)<2;
      });
      for(const fraction of [0,.2,.4,.6,.8,1]) {
        const overlap=await page.evaluate(fraction=>{
          const body=document.body;
          body.scrollTo({top:(body.scrollHeight-body.clientHeight)*fraction,behavior:'instant'});
          const bar=document.querySelector('#soundtrack').getBoundingClientRect();
          return Math.abs(bar.bottom-innerHeight)>2 || body.getBoundingClientRect().bottom>bar.top+1 ||
            body.scrollWidth>body.clientWidth+1;
        },fraction);
        assert.equal(overlap,false,width+'×'+height+' at '+fraction);
      }
    }
    await page.setViewportSize({width:390,height:844});
    await page.locator('#gallery .gallery-open').first().tap().catch(()=>page.locator('#gallery .gallery-open').first().click());
    assert.ok(await page.locator('#gallery-dialog').evaluate(dialog=>dialog.open));
    const close=page.getByRole('button',{name:'Close',exact:false}).last();
    assert.ok(await close.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }));
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#gallery-dialog').evaluate(dialog=>dialog.open),false);
    for (const route of ['projects/meg.html','projects/aerodynamics-lab.html','projects/electrophysics-lab.html','demos/playground.html#rc','demos/solar-system.html']) {
      await page.goto(base+route);
      await page.locator('#soundtrack').waitFor();
      await page.waitForFunction(()=>Math.abs(document.body.getBoundingClientRect().bottom-document.querySelector('#soundtrack').getBoundingClientRect().top)<2);
    }
  },{args:['--autoplay-policy=no-user-gesture-required']}));

test('Without Web Audio, native playback and the static artwork remain available', {timeout:35000}, () =>
  withBrowser(async (browser,base) => {
    const page=await browser.newPage();
    await page.addInitScript(()=>{
      window.AudioContext=undefined;
      localStorage.setItem('portfolio-soundtrack-v4','{"paused":true}');
    });
    await page.goto(base);
    const art=page.locator('#soundtrack canvas');
    await art.waitFor();
    await page.getByRole('button',{name:'Play',exact:true}).click();
    await page.waitForFunction(()=>document.querySelector('audio')?.currentTime>.2);
    assert.equal(await art.getAttribute('data-analysis'),'static');
  },{args:['--autoplay-policy=no-user-gesture-required']}));

test('Resonance settles during actual PCM silence and honors reduced motion while playback continues', {timeout:35000}, () =>
  withBrowser(async (browser,base) => {
    const rate=16000, samples=rate*14;
    const wave=Buffer.alloc(44+samples*2);
    wave.write('RIFF',0);
    wave.writeUInt32LE(wave.length-8,4);
    wave.write('WAVEfmt ',8);
    wave.writeUInt32LE(16,16);
    wave.writeUInt16LE(1,20);
    wave.writeUInt16LE(1,22);
    wave.writeUInt32LE(rate,24);
    wave.writeUInt32LE(rate*2,28);
    wave.writeUInt16LE(2,32);
    wave.writeUInt16LE(16,34);
    wave.write('data',36);
    wave.writeUInt32LE(samples*2,40);
    const frequencies=[110,920,4300];
    for(let i=0;i<rate*9;i++) {
      const frequency=frequencies[Math.floor(i/(rate*3))];
      wave.writeInt16LE(Math.round(15000*Math.sin(i*2*Math.PI*frequency/rate)),44+i*2);
    }
    const page=await browser.newPage();
    await page.addInitScript(()=>{
      const read = AnalyserNode.prototype.getFloatTimeDomainData;
      AnalyserNode.prototype.getFloatTimeDomainData=function(buffer){
        read.call(this,buffer);
        window.recordedRms=Math.sqrt(Array.from(buffer).reduce((sum,sample)=>sum+sample*sample,0)/buffer.length);
      };
    });
    await page.route('**/media/local-audio/audio%20khaleja.mp3', route=>route.fulfill({contentType:'audio/wav',body:wave}));
    await page.goto(base);
    const artwork=page.locator('#soundtrack canvas');
    await artwork.waitFor();
    const seek = page.getByRole('slider',{name:'Soundtrack position'});
    const frames = new Set();
    for(const index of [0,1,2]) {
      if(index) await seek.fill(String(index*3+.35));
      await page.waitForFunction(target=>{
        const art=document.querySelector('#soundtrack canvas');
        if(!art.dataset.bands)return false;
        const values=art.dataset.bands.split(' / ').map(Number);
        return values[target]>.025 && values.every((amount,i)=>i===target || values[target]>3*amount);
      },index);
      const measurement = await artwork.evaluate(el=>({rms:Number(el.dataset.rms),reference:window.recordedRms,volume:document.querySelector('audio').volume}));
      assert.ok(Math.abs(measurement.rms-measurement.reference)<.0001);
      const expected=15000/32768/Math.sqrt(2);
      assert.ok(Math.abs(measurement.rms-expected)<.018 || Math.abs(measurement.rms-expected*measurement.volume)<.018);
      frames.add(await artwork.evaluate(canvas=>canvas.toDataURL()));
    }
    assert.equal(frames.size,3);
    await seek.fill('10');
    await page.waitForFunction(()=>{
      const sound=document.querySelector('audio');
      const art=document.querySelector('#soundtrack canvas');
      return !sound.paused && sound.currentTime>10 && Number(art.dataset.rms)<.001 && Number(art.dataset.signal)<.004;
    });
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(()=>document.querySelector('#soundtrack canvas').dataset.signal==='0');
    assert.equal(await page.locator('audio').evaluate(el=>el.paused),false);
    assert.equal(await page.evaluate(()=>portfolioMotion.report().active.includes('Resonance')),false);
  },{args:['--autoplay-policy=no-user-gesture-required']}));


test('Local Resonance preserves the first activation and visibly follows both original tracks', {timeout:65000}, () =>
  withBrowser(async (browser,base) => {
    const page=await browser.newPage({viewport:{width:1100,height:790}});
    await page.addInitScript(() => {
      localStorage.setItem('portfolio-soundtrack-v4','{"paused":true}');
      window.audioGraph={activations:[],sources:0};
      window.AudioContext=class extends AudioContext {
        constructor(...args) {
          super(...args);
          window.audioGraph.activations.push(navigator.userActivation.isActive);
        }
        createMediaElementSource(element) {
          window.audioGraph.sources++;
          return super.createMediaElementSource(element);
        }
      };
    });
    const gate=Promise.withResolvers();
    const request=Promise.withResolvers();
    await page.route('**/js/resonance.js',async route=>{
      request.resolve();
      await gate.promise;
      await route.continue();
    });
    await page.goto(base,{waitUntil:'domcontentloaded'});
    const art=page.locator('#soundtrack canvas');
    const play=page.getByRole('button',{name:'Play',exact:true});
    const pause=page.getByRole('button',{name:'Pause',exact:true});
    const seek=page.getByRole('slider',{name:'Soundtrack position'});
    await request.promise;
    let firstActivation;
    try {
      await play.click();
      await page.waitForFunction(()=>document.querySelector('audio').currentTime>.15);
      firstActivation=await page.evaluate(()=>window.audioGraph);
    } finally {
      gate.resolve();
    }
    assert.deepEqual(firstActivation,{activations:[true],sources:0});
    await page.waitForFunction(()=>document.querySelector('#soundtrack canvas').dataset.analysis==='active');
    await pause.click();
    await page.waitForFunction(()=>document.querySelector('#soundtrack canvas').dataset.signal==='0');
    const stillInk=()=>art.evaluate(canvas=>{
      const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
      return Array.from(pixels.filter((_,index)=>index%4===3));
    });
    async function assertResting(resting) {
      const ink=await stillInk();
      assert.equal(ink.length,resting.length);
      const delta=ink.reduce((sum,pixel,index)=>sum+Math.abs(pixel-resting[index]),0);
      const baseline=resting.reduce((sum,pixel)=>sum+pixel,0);
      assert.ok(delta/baseline<.08,'Resting shape changed: '+delta/baseline);
    }
    await play.click();

    async function widthsAt(passages) {
      const widths=[];
      for (const second of passages) {
        await seek.fill(String(second));
        await page.waitForFunction(time=>document.querySelector('audio').currentTime>=time+.22,second);
        const frame=await art.evaluate(canvas=>{
          const {width,height}=canvas;
          const pixels=canvas.getContext('2d').getImageData(0,0,width,height).data;
          let minX=width,minY=height,maxX=-1,maxY=-1;
          for(let y=0;y<height;y++)for(let x=0;x<width;x++){
            if(pixels[(y*width+x)*4+3]<=13) continue;
            minX=Math.min(minX,x); maxX=Math.max(maxX,x);
            minY=Math.min(minY,y); maxY=Math.max(maxY,y);
          }
          return {width:maxX-minX+1,gutter:Math.min(minX,minY,width-1-maxX,height-1-maxY),rms:Number(canvas.dataset.rms)};
        });
        assert.ok(frame.gutter>=1 && frame.rms>.005,JSON.stringify(frame));
        widths.push(frame.width);
      }
      return widths;
    }

    const first=await widthsAt([.4,2,8,12,19,22,27]);
    await page.getByRole('button',{name:'Next track'}).click();
    await page.waitForFunction(()=>document.querySelector('audio').currentSrc.endsWith('interstellar.mpeg') &&
      document.querySelector('audio').currentTime>.18);
    const second=await widthsAt([.4,2,4,8,10,19,27]);
    assert.ok(Math.max(...first)-Math.min(...first)>=4,JSON.stringify(first));
    assert.ok(Math.max(...second)-Math.min(...second)>=3,JSON.stringify(second));
    assert.ok(Math.max(...first)-Math.min(...second)>=12);
    assert.deepEqual(await page.evaluate(()=>window.audioGraph),{activations:[true],sources:1});

    await pause.click();
    await page.waitForFunction(()=>document.querySelector('#soundtrack canvas').dataset.signal==='0');
    const resting=await stillInk();
    await seek.fill('8');
    await play.click();
    await page.waitForFunction(()=>Number(document.querySelector('#soundtrack canvas').dataset.signal)>.02);
    await page.evaluate(()=>portfolioMotion.setVisuals(false));
    await assertResting(resting);
    assert.equal(await page.locator('audio').evaluate(audio=>audio.paused),false);
    await page.evaluate(()=>portfolioMotion.setVisuals(true));
    await page.waitForFunction(()=>Number(document.querySelector('#soundtrack canvas').dataset.signal)>.02);
  }));
