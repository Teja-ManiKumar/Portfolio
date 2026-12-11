(() => {
  const base = new URL('../', document.currentScript.src);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  let tracks = portfolioConfig.approvedTracks;
  if (!local && !tracks.length) return;

  const preferenceKey = 'portfolio-soundtrack-v4';
  const positionKey = 'portfolio-soundtrack-position:' + base.pathname;
  function get(store, key) {
    try {
      const record = JSON.parse(window[store].getItem(key));
      return record && typeof record === 'object' && !Array.isArray(record) ? record : {};
    } catch { return {}; }
  }
  function put(store, key, value) {
    try { window[store].setItem(key, JSON.stringify(value)); } catch { /* Optional storage. */ }
  }

  async function mount() {
    if (local) {
      const manifest = await fetch(new URL('media/local-audio.json', base), {cache:'no-store'})
        .then(response => response.ok ? response.json() : null).catch(() => null);
      if (manifest?.installed === true) {
        const companion = [
          {title:'Khaleja', url:'media/local-audio/audio%20khaleja.mp3', download:true},
          {title:'Interstellar', url:'media/local-audio/interstellar.mpeg', download:true},
        ];
        tracks = [...companion, ...tracks.filter(track => !companion.some(copy => copy.title === track.title))];
      }
    }
    if (!tracks.length) return;
    const bar = document.createElement('aside');
    bar.id = 'soundtrack';
    bar.className = 'sound-bar';
    bar.setAttribute('aria-label', 'Soundtrack');
    const icon = (path, filled = false) => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="${path}" ${filled ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"'}/></svg>`;
    const playGlyph = icon('M9 6l10 6-10 6z',true);
    const pauseGlyph = icon('M8 6h2.5v12H8zM14 6h2.5v12H14z',true);
    const volume = 'M4 9h4l5-4v14l-5-4H4z';
    bar.innerHTML = `<div class="sound-shell">
      <div class="sound-track-line"><span class="sound-label">Resonance</span>
        <span id="sound-track" aria-live="polite"></span></div>
      <div class="sound-actions">
        <button id="sound-prev" type="button" aria-label="Previous track">${icon('M7 6v12M17 6l-8 6 8 6z')}</button>
        <button id="sound-play" type="button" aria-label="Play">${playGlyph}</button>
        <button id="sound-next" type="button" aria-label="Next track">${icon('M17 6v12M7 6l8 6-8 6z')}</button>
      </div>
      <canvas width="288" height="120" role="img" aria-label="Resonance, an intertwined butterfly-shaped harmonic figure"></canvas>
      <div class="sound-options">
        <button id="sound-mute" type="button" aria-label="Mute soundtrack" aria-pressed="false"></button>
        <a id="sound-download" download hidden aria-label="Download current track">${icon('M12 4v11m-4-4 4 4 4-4M5 16v4h14v-4')}</a>
      </div>
      <div class="resonance-timeline"><input class="resonance-progress" type="range" min="0" max="1" step="any" value="0" disabled aria-label="Soundtrack position"></div>
      </div><span class="sound-status" role="status" id="sound-status"></span>
      <audio id="cosmic-audio" preload="metadata" aria-label="Portfolio soundtrack"></audio>`;
    document.body.append(bar);
    const sizeDock = () => document.body.style.setProperty('--sound-height', bar.getBoundingClientRect().height + 'px');
    sizeDock();
    new ResizeObserver(sizeDock).observe(bar);
    const scroll = window.scrollY;
    document.documentElement.classList.add('has-soundtrack');
    document.body.scrollTop = scroll;
    if (document.activeElement === document.body) {
      document.body.tabIndex = -1;
      document.body.focus({preventScroll:true});
    }
    for (const top of document.querySelectorAll('a[href="#top"]')) top.addEventListener('click', () => document.body.scrollTo(0, 0));
    function alignFragment() {
      if (location.hash === '#top') document.body.scrollTop = 0;
      else document.getElementById(location.hash.slice(1))?.scrollIntoView();
    }
    alignFragment();
    window.addEventListener('popstate', () => requestAnimationFrame(alignFragment));

    const [trackName, play, download, audio, progress, mute] =
      ['#sound-track', '#sound-play', '#sound-download', 'audio', '.resonance-progress', '#sound-mute'].map(selector => bar.querySelector(selector));
    let analysis, earlyContext;
    function wakeAnalysis() {
      if (analysis) return analysis.wake(true);
      if (!window.AudioContext || !audio.src.startsWith(location.origin + '/')) return;
      try { void (earlyContext ??= new AudioContext()).resume().catch(() => {}); } catch {}
    }
    function loadScript(file) {
      return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = new URL('js/' + file + '.js', base);
        script.onload = resolve;
        script.onerror = reject;
        document.head.append(script);
      });
    }
    void (async () => {
      try {
        if (typeof portfolioMotion === 'undefined') await loadScript('motion');
        await loadScript('resonance');
        analysis = resonance.mount(audio, bar.querySelector('canvas'), earlyContext);
        earlyContext = null;
      } catch { void earlyContext?.close().catch(() => {}); }
    })();
    const status = bar.querySelector('[role=status]');
    function message(text) {
      if (status.textContent === text) return;
      status.textContent = text;
      sizeDock();
    }
    let preferences = get('localStorage', preferenceKey);
    let track, trackIndex = 0, pendingPosition = null, playWhenReady = false;
    let completed = false, restartFinished = false, attempt = 0, last = 0;
    audio.volume = .28;
    function syncMute() {
      mute.setAttribute('aria-pressed', String(audio.muted));
      mute.innerHTML = icon(volume + (audio.muted ? 'M17 9l5 6m0-6-5 6' : 'M17 9q3 3 0 6m3-9q5 6 0 12'));
    }
    audio.muted = preferences.muted === true;
    syncMute();
    const clock = seconds => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
    function syncProgress() {
      const valid = Number.isFinite(audio.duration) && audio.duration > 0;
      progress.disabled = !valid;
      progress.max = valid ? audio.duration : 1;
      progress.value = valid ? audio.currentTime : 0;
      progress.parentElement.style.setProperty('--track-progress', (valid ? Math.min(100, 100 * audio.currentTime / audio.duration) : 0) + '%');
      progress.setAttribute('aria-valuetext', valid ? clock(audio.currentTime) + ' of ' + clock(audio.duration) : 'No duration available');
    }
    function remember(delta) {
      preferences = {...preferences, ...delta};
      put('localStorage', preferenceKey, preferences);
    }
    function save(force = false) {
      if (!track || audio.readyState < 1 || pendingPosition !== null || (!force && performance.now() - last < 1200)) return;
      last = performance.now();
      const positions = get('sessionStorage', positionKey);
      positions[track.url] = completed ? {completed:true} : audio.currentTime;
      put('sessionStorage', positionKey, positions);
    }
    function sync() {
      const label = audio.paused ? 'Play' : 'Pause';
      if (play.getAttribute('aria-label') === label) return;
      play.setAttribute('aria-label', label);
      play.innerHTML = audio.paused ? playGlyph : pauseGlyph;
    }
    const mediaError = () => {
      message(({1:'', 2:'The track could not be loaded.', 3:'This track could not be decoded.'})[audio.error?.code] ?? 'This track is unavailable or unsupported.');
      sync();
    };
    async function start(explicit = false) {
      const id = ++attempt;
      if (explicit) {
        playWhenReady = false;
        restartFinished = true;
        if (completed || audio.ended || audio.currentTime >= audio.duration) {
          completed = false;
          pendingPosition = audio.readyState < 1 ? 0 : null;
          audio.currentTime = 0;
          save(true);
        }
        remember({paused:false});
        wakeAnalysis();
      }
      message('');
      try { await audio.play(); } catch (error) {
        if (id !== attempt || error.name === 'AbortError') return;
        if (error.name === 'NotAllowedError') message('Press Play to start the soundtrack.');
        else mediaError();
      } finally { if (id === attempt) sync(); }
    }
    function load(index, shouldPlay, replayFinished = false) {
      ++attempt;
      trackIndex = index;
      track = tracks[trackIndex];
      trackName.textContent = track.title;
      const saved = get('sessionStorage', positionKey)[track.url];
      completed = saved?.completed === true;
      pendingPosition = Number.isFinite(saved) ? Math.max(0, saved) : 0;
      playWhenReady = shouldPlay;
      restartFinished = replayFinished;
      audio.src = new URL(track.url, base);
      download.hidden = !track.download;
      if (track.download) download.href = audio.src;
      else download.removeAttribute('href');
      message('');
      sync();
      syncProgress();
    }
    function restore() {
      load(Math.max(0, tracks.findIndex(item => item.url === preferences.track)), preferences.paused !== true);
    }
    audio.addEventListener('loadedmetadata', () => {
      const shouldPlay = playWhenReady;
      playWhenReady = false;
      const position = pendingPosition ?? 0;
      pendingPosition = null;
      if (Number.isFinite(audio.duration) && completed) {
        if (restartFinished) completed = false;
        else audio.currentTime = audio.duration;
      } else if (position > 0 && Number.isFinite(audio.duration)) {
        audio.currentTime = Math.min(position, audio.duration);
      }
      syncProgress();
      if (shouldPlay) void start();
    });
    audio.addEventListener('play', sync);
    audio.addEventListener('pause', sync);
    audio.addEventListener('error', () => {
      playWhenReady = false;
      mediaError();
    });
    audio.addEventListener('timeupdate', () => { syncProgress(); save(); });
    audio.addEventListener('durationchange', syncProgress);
    progress.addEventListener('input', () => {
      completed = false;
      audio.currentTime = Number(progress.value);
      wakeAnalysis();
      syncProgress();
      save(true);
    });
    mute.addEventListener('click', () => {
      audio.muted = !audio.muted;
      remember({muted:audio.muted});
      syncMute();
      wakeAnalysis();
    });
    play.addEventListener('click', () => {
      if (audio.paused) { void start(true); return; }
      ++attempt;
      playWhenReady = false;
      audio.pause();
      remember({paused:true});
      message('');
      save(true);
    });
    function choose(index) {
      const playing = !audio.paused || playWhenReady;
      save(true);
      load(index, playing, true);
      remember({track:track.url});
      if (playing) wakeAnalysis();
    }
    function adjacent(offset) {
      return (trackIndex + offset + tracks.length) % tracks.length;
    }
    bar.querySelector('#sound-prev').addEventListener('click', () => choose(adjacent(-1)));
    bar.querySelector('#sound-next').addEventListener('click', () => choose(adjacent(1)));
    audio.addEventListener('ended', () => {
      playWhenReady = false;
      completed = true;
      save(true);
      remember({paused:true});
      sync();
    });
    window.addEventListener('pagehide', event => {
      save(true);
      ++attempt;
      playWhenReady = false;
      audio.pause();
      if (!event.persisted) {
        analysis?.dispose();
        void earlyContext?.close().catch(() => {});
      }
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) save(true); });
    window.addEventListener('pageshow', event => {
      if (!event.persisted) return;
      preferences = get('localStorage', preferenceKey);
      audio.pause();
      audio.muted = preferences.muted === true;
      syncMute();
      restore();
    });
    if (tracks.length < 2) {
      bar.querySelector('#sound-prev').disabled = true;
      bar.querySelector('#sound-next').disabled = true;
    }
    restore();
  }
  void mount();
})();
