const resonance = (() => {
  const limit = value => Math.min(1,Math.max(0,value));
  const bandRanges = [[35,180],[180,2500],[2500,10000]];
  const bandGains = [12,37,105];
  const knees = [.105,.062,.017,.12];
  const response = (value,knee) => value / (value + knee);
  let ambient = 0;
  function rms(signal) {
    let squared=0;
    for(const sample of signal) squared+=sample*sample;
    return Math.sqrt(squared/signal.length);
  }
  function binHz(index,sampleRate,fftSize) { return index*sampleRate/fftSize; }
  function bandPower(bins, sampleRate, fftSize, [low,high]) {
    const first = Math.max(1,Math.ceil(low/binHz(1,sampleRate,fftSize)));
    const end = Math.min(bins.length,Math.ceil(high/binHz(1,sampleRate,fftSize)));
    let sum=0;
    for(let i=first;i<end;i++) sum+=Number.isFinite(bins[i]) ? 10**(bins[i]/10) : 0;
    return end>first ? sum/(end-first) : 0;
  }
  function ease(value,target,seconds,tau) {
    return value+(target-value)*(-Math.expm1(-seconds/tau));
  }
  function point(t, strand, levels, phase) {
    const share = strand / 12;
    const offset = share * 2 - 1;
    const [bass,mid,treble,loudness] = levels;
    const lobe = Math.sin(t);
    const twist = offset * .27 + .07 * Math.sin(strand * 1.67)
      + (.20 + share * .18) * mid * Math.sin(phase + strand * .21);
    const flutter = .026 * Math.cos(5*t + offset) + (.036 + .046*treble) * Math.sin(3*t + twist);
    const x = (.755 + .18*share + .46*bass + .17*loudness) * lobe * (1 + flutter);
    const y = (.18 + .286*share + .15*loudness) * (Math.sin(2*t + twist) - .74*Math.sin(twist))
      + lobe * (.035*Math.cos(3*t - offset) + .022*Math.sin(5*t + twist));
    const turn = offset * .102 + .092 * mid * Math.sin(phase + offset) + .048 * loudness * Math.sin(phase);
    return [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn)];
  }
  function mount(audio,canvas,context) {
    let source, analyser, wave, spectrum, busy=false, destroyed=false, phase=0;
    const pen=canvas.getContext('2d');
    let width=canvas.clientWidth, height=canvas.clientHeight;
    const levels = [0,0,0,0], target = [0,0,0,0], shape = [0,0,0,0];
    const strandCount = 13, segments = 160;
    const trace = new Float64Array(strandCount * (segments + 1) * 2);
    const state = () => canvas.dataset.analysis = analyser ? 'active' : 'static';
    const draw = () => {
      if (!pen) return;
      const w=width,h=height;
      if (!w || !h) return;
      const scale = Math.min((w-4)/2.14,(h-4)/1.34);
      let xBound=0, yBound=0, index=0;
      for(let strand=0;strand<strandCount;strand++){
        for(let i=0;i<=segments;i++){
          const [x,y]=point(i/segments*Math.PI*2,strand,shape,phase);
          trace[index++]=x;
          trace[index++]=y;
          xBound=Math.max(xBound,Math.abs(x));
          yBound=Math.max(yBound,Math.abs(y));
        }
      }
      const sx=Math.min(scale,(w/2-2)/xBound), sy=Math.min(scale,(h/2-2)/yBound);
      const centerX=w/2, centerY=h/2;
      pen.clearRect(0,0,w,h);
      index=0;
      for(let strand=0;strand<strandCount;strand++){
        pen.beginPath();
        for(let i=0;i<=segments;i++){
          const x=centerX+sx*trace[index++], y=centerY+sy*trace[index++];
          if(i)pen.lineTo(x,y);else pen.moveTo(x,y);
        }
        pen.lineWidth=.52;
        const opacity = .26 + .12*(strand%4)/3 + .22*shape[3] + (strand%3===0 ? .23 : .07)*shape[2];
        pen.strokeStyle='rgba(236,236,236,'+opacity+')';
        pen.stroke();
      }
      if(wave && shape[3]>.012) {
        pen.beginPath();
        for(let i=0;i<98;i++){
          const x=centerX+sx*(i/97-.5)*1.7, y=centerY+sy*wave[Math.floor(i*wave.length/98)]*.12*shape[3];
          if(i)pen.lineTo(x,y);else pen.moveTo(x,y);
        }
        pen.strokeStyle='rgba(218,218,218,'+shape[3]*.17+')';pen.stroke();
      }
    };
    function active() {return portfolioMotion.enabled && !document.hidden && !!analyser && !destroyed;}
    function settle() {
      levels.fill(0);
      shape.fill(0);
      ambient=0;
      canvas.dataset.signal='0';
      canvas.dataset.rms='0';
      canvas.dataset.bands='0 / 0 / 0';
      draw();
      job.set(false);
    }
    function sync() {
      if (!active()) {
        settle();
      } else job.set(!audio.paused || levels.some(level=>level>.003));
    }
    const job=portfolioMotion.register('Resonance',24,elapsed=>{
      target.fill(0);
      let sampleRms = 0;
      if (!audio.paused && !audio.ended && context.state==='running') {
        analyser.getFloatTimeDomainData(wave);
        analyser.getFloatFrequencyData(spectrum);
        for(let i=0;i<3;i++) target[i]=limit(Math.sqrt(bandPower(spectrum,context.sampleRate,analyser.fftSize,bandRanges[i]))*bandGains[i]);
        sampleRms = rms(wave);
        target[3]=limit(sampleRms*3);
      }
      for(let i=0;i<levels.length;i++) {
        levels[i]=ease(levels[i],target[i],elapsed,target[i]>levels[i] ? .052 : .21);
        shape[i]=response(levels[i],knees[i]);
      }
      phase=(phase + (shape[1]*2.1+shape[3]*.85)*elapsed) % (Math.PI*2);
      canvas.dataset.rms=sampleRms.toFixed(4);
      ambient=ease(ambient,target[2]*.017,elapsed,target[2]*.017>ambient ? .09 : .38);
      canvas.dataset.signal=levels[3].toFixed(4);
      canvas.dataset.bands=levels.slice(0,3).map(v=>v.toFixed(3)).join(' / ');
      draw();
      if((audio.paused || audio.ended) && levels.every(level=>level<.003)) settle();
    });
    const sameOrigin = () => audio.src.startsWith(location.origin + '/');
    function watchContext() {
      context.addEventListener('statechange', () => {
        if (context.state==='running') connect();
        sync();
      }, {signal:events.signal});
    }
    function connect() {
      if (destroyed || source || context.state!=='running' || !sameOrigin()) return;
      try {
        const next=context.createAnalyser();
        next.fftSize=2048;
        next.smoothingTimeConstant=0;
        wave=new Float32Array(next.fftSize);
        spectrum=new Float32Array(next.frequencyBinCount);
        next.connect(context.destination);
        source=context.createMediaElementSource(audio);
        try { source.connect(next); analyser=next; }
        catch { source.connect(context.destination); next.disconnect(); }
      } catch { /* Native audio remains in use if no media source was created. */ }
      state(); sync();
    }
    function wake(gesture=false) {
      if (!pen || destroyed || busy || !window.AudioContext || !sameOrigin()) return;
      if (source && context.state==='running') {sync();return;}
      try {
        if (!context) {
          context=new AudioContext();
          watchContext();
        }
        if(context.state==='running'){connect();sync();return;}
        if(!gesture) return;
        busy=true;
        context.resume().then(connect,()=>{}).finally(()=>{busy=false;sync();});
      } catch { state(); }
    }
    const events = new AbortController();
    const options={signal:events.signal};
    if(context)watchContext();
    audio.addEventListener('playing',()=>wake(),options);
    audio.addEventListener('pause',sync,options);
    audio.addEventListener('ended',sync,options);
    document.addEventListener('portfolio:motion',sync,options);
    document.addEventListener('visibilitychange',()=>{
      if(!document.hidden && source && !audio.paused && context.state==='suspended') void context.resume().catch(()=>{});
      sync();
    },options);
    const resize = new ResizeObserver(([{contentRect}]) => {
      if (!pen || !contentRect.width || !contentRect.height) return;
      width=contentRect.width;
      height=contentRect.height;
      const density=Math.min(devicePixelRatio || 1,2);
      canvas.width=Math.round(width*density);
      canvas.height=Math.round(height*density);
      pen.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
      draw();
    });
    resize.observe(canvas);
    state();
    settle();
    if(!audio.paused)wake();
    return {wake,dispose() {
      destroyed=true;events.abort();resize.disconnect();job.set(false);ambient=0;
      if(context && context.state!=='closed')void context.close().catch(()=>{});
    }};
  }
  return {rms,binHz,bandPower,ease,point,mount,get ambient(){return ambient;}};
})();
if(typeof module==='object')module.exports=resonance;
