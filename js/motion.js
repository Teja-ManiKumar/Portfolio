
const portfolioMotion = (() => {
  const jobs = new Set();
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  let enabled = !preference.matches;
  let frameGap = 0;
  let previousFrame = 0;

  function quality() {
    const compact = matchMedia('(max-width: 670px)').matches;
    const constrained = navigator.connection?.saveData || (navigator.hardwareConcurrency || 8) <= 4;
    return {
      compact, constrained,
      density: Math.min(devicePixelRatio || 1, compact || constrained ? 1 : 1.5),
      solarRate: compact || constrained ? 20 : 30,
      skyRate: compact || constrained ? 12 : 21,
    };
  }

  function queue() {
    if (!frame && !document.hidden && [...jobs].some(job => job.active)) {
      frame = requestAnimationFrame(tick);
    }
  }

  function tick(now) {
    frame = 0;
    if (previousFrame) frameGap = now - previousFrame;
    previousFrame = now;
    for (const job of jobs) {
      if (!job.active || (job.last && now - job.last < 1000 / job.fps - .6)) continue;
      const seconds = job.last ? Math.min(.14, (now - job.last) / 1000) : 0;
      job.last = now;
      try { job.draw(seconds, now); }
      catch (error) {
        job.active = false;
        console.error(job.name + ' animation stopped', error);
      }
    }
    queue();
  }

  function register(name, fps, draw) {
    const job = {name, fps, draw, active: false, last: 0};
    jobs.add(job);
    return {
      set(active) {
        if (job.active === active) return;
        job.active = active;
        job.last = 0;
        queue();
      },
      rate(fps) { job.fps = fps; },
    };
  }

  function setVisuals(value) {
    if (value === enabled) return;
    enabled = value;
    document.dispatchEvent(new CustomEvent('portfolio:motion', {detail: value}));
  }

  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(frame);
    frame = 0;
    previousFrame = 0;
    for (const job of jobs) job.last = 0;
    queue();
  });
  preference.addEventListener('change', () => setVisuals(!preference.matches));

  return {
    register, quality, setVisuals,
    get enabled() { return enabled; },
    report() { return {active: [...jobs].filter(job => job.active).map(job => job.name), frameGap}; },
  };
})();
