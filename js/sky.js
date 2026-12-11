
(() => {
  const canvas = document.querySelector('.site-sky');
  const pen = canvas?.getContext('2d');
  if (!pen) return;

  const {turn, goldenAngle, seededRandom} = orbitMath;
  const {spring, golden} = visualMath;
  let width, height, stars, time = 0;
  let depthStart = Infinity;
  const descent = document.querySelector('.depths');
  const scrollPosition = () => document.documentElement.classList.contains('has-soundtrack') ? document.body.scrollTop : window.scrollY;
  let pointerX = 0, pointerY = 0, scrollOffset = scrollPosition();
  let cameraX = {position: 0, velocity: 0}, cameraY = {position: 0, velocity: 0};
  const wrap = value => (value % 1 + 1) % 1;

  function paint() {
    pen.clearRect(0, 0, width, height);
    const entering = Math.min(1, Math.max(0, (scrollOffset + height * .72 - depthStart) / Math.max(height, 1)));
    const reflection = typeof resonance === 'undefined' ? 0 : resonance.ambient;
    for (const star of stars) {
      const x = wrap(star.x - cameraX.position * star.depth) * width;
      const y = wrap(star.y - cameraY.position * star.depth) * height;
      const pulse = .77 * Math.sin(time * star.pace + star.phase) + .23 * Math.sin(time * star.pace * .613 + star.phase * 2.13);
      pen.globalAlpha = Math.min(1, star.brightness * (.76 + .24 * pulse) * (1 - .39 * entering) * (1 + (star.size >= 1.42 ? reflection : 0)));
      pen.fillStyle = '#f0f0f0';
      if (star.size < 1.42) pen.fillRect(x, y, star.size, star.size);
      else {
        pen.beginPath();
        pen.arc(x, y, star.size * .55, 0, turn);
        pen.fill();
        pen.globalAlpha *= .28;
        pen.fillRect(x - 2.5, y, 5, .55);
        pen.fillRect(x, y - 2.5, .55, 5);
      }
    }
    pen.globalAlpha = 1;
  }

  const job = portfolioMotion.register('Sky', portfolioMotion.quality().skyRate, seconds => {
    time += seconds;
    cameraX = spring(cameraX.position, cameraX.velocity, pointerX, 4.5, seconds);
    cameraY = spring(cameraY.position, cameraY.velocity, pointerY + scrollOffset / Math.max(height, 1) * .45, 4.5, seconds);
    paint();
  });

  function size([{contentRect}]) {
    if (width === contentRect.width && height === contentRect.height) return;
    width = contentRect.width;
    height = contentRect.height;
    const profile = portfolioMotion.quality();
    const density = (profile.compact || profile.constrained) ? .88 : Math.min(1.2, profile.density);
    canvas.width = Math.max(1, Math.round(width * density));
    canvas.height = Math.max(1, Math.round(height * density));
    pen.setTransform(density, 0, 0, density, 0, 0);
    const seed = 10927;
    const random = seededRandom(seed);
    const count = Math.max(80, Math.min(profile.constrained ? 270 : 475, Math.round(width * height / 2500)));
    canvas.dataset.seed = seed;
    canvas.dataset.count = count;
    stars = Array.from({length: count}, (_, index) => {
      const depth = random();
      const luminous = depth ** 3.1;
      return {
        x: wrap(index * goldenAngle / turn + random() * .21),
        y: wrap(index / count + random() * .29),
        size: .48 + 1.5 * luminous,
        brightness: .095 + .74 * luminous,
        phase: random() * turn,
        pace: .31 + random() * 1.42,
        depth: .009 + .066 * depth,
      };
    });
    job.rate(profile.skyRate);
    paint();
  }

  document.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    pointerX = (event.clientX / Math.max(width, 1) - golden) * .53;
    pointerY = (event.clientY / Math.max(height, 1) - .5) * .36;
  }, {passive: true});
  window.addEventListener('scroll', () => { scrollOffset = scrollPosition(); }, {passive:true, capture:true});
  document.addEventListener('portfolio:motion', event => job.set(event.detail && Boolean(stars)));
  if (descent) new ResizeObserver(() => {
    depthStart = descent.getBoundingClientRect().top + scrollPosition();
    if (stars) paint();
  }).observe(document.body);
  new ResizeObserver(entries => {
    size(entries);
    job.set(portfolioMotion.enabled && Boolean(stars));
  }).observe(canvas);
})();
