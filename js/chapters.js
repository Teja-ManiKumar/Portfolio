(() => {
  const {golden, horizonOffset, atmosphere} = visualMath;
  const {seededRandom, goldenAngle} = orbitMath;
  const {oceanSample} = waveMath;
  const random = seededRandom(5449);
  const flecks = Array.from({length: 92}, (_, index) => ({
    x: (index * goldenAngle / (Math.PI * 2) + random() * .14) % 1,
    y: random(),
    size: .5 + random(),
  }));

  const suspended = flecks.map(mote => ({...mote, depth:mote.y, y:random()}));
  let previousTime = 0;
  const wrap = value => (value % 1 + 1) % 1;

  function stroke(pen, steps, position) {
    pen.beginPath();
    for (let index = 0; index <= steps; index++) {
      const [x, y] = position(index / steps);
      if (!index) pen.moveTo(x, y);
      else pen.lineTo(x, y);
    }
    pen.stroke();
  }

  const painters = {
    possibility(pen, w, h, time) {
      const wash = pen.createLinearGradient(0, 0, w, 0);
      wash.addColorStop(0, '#d3d3d300');
      wash.addColorStop(.30, '#d3d3d341');
      wash.addColorStop(golden, '#c2c2c21c');
      wash.addColorStop(1, '#d3d3d300');
      pen.strokeStyle = wash;
      for (let row = 0; row < 13; row++) {
        stroke(pen, 68, u => {
          const y = h * (.68 + row * .021) + h * .075 * oceanSample(u * 3, row * .085, time * .38).height;
          return [u * w, y];
        });
      }
    },
    descent(pen, w, h, time) {
      const veil = pen.createLinearGradient(0, 0, 0, h);
      veil.addColorStop(0, '#05050500');
      veil.addColorStop(.24, '#3c3c3c24');
      veil.addColorStop(.72, '#32323211');
      veil.addColorStop(1, '#05050500');
      pen.fillStyle = veil;
      pen.fillRect(0, 0, w, h);
      for (let row = 0; row < 14; row++) {
        const depth = row / 15;
        pen.strokeStyle = '#bcbcbc36';
        pen.globalAlpha = .55 * atmosphere(depth, .49);
        stroke(pen, 64, u => [u * w, h * (.13 + depth * .51 +
          oceanSample(u * 3.15, depth * 2, time * .22, .48, depth * .21).height * .056)]);
      }
      pen.globalAlpha = 1;
    },
    connections(pen, w, h, time) {
      const cx = w / 2, cy = h * .53;
      const radius = Math.min(w * .47, h * .91);
      const wash = pen.createRadialGradient(cx, cy, radius * .08, cx, cy, radius);
      wash.addColorStop(0, '#d3d3d363');
      wash.addColorStop(.63, '#bcbcbc38');
      wash.addColorStop(1, '#bcbcbc00');
      pen.strokeStyle = wash;
      for (let index = 0; index < 21; index++) {
        const phase = (index * goldenAngle + time * .025) % (Math.PI * 2);
        const spread = .61 + index * .017;
        stroke(pen, 180, u => {
          const t = u * 2 * Math.PI;
          const x = cx + radius * spread * (.67 * Math.sin(2*t + phase) + .30 * Math.sin(3*t - phase));
          const y = cy + radius * (.30 * Math.sin(3*t + phase * .68) + .18 * Math.cos(2*t - phase)) * spread;
          return [x,y];
        });
      }
    },
    freedom(pen, w, h, time) {
      const pool = pen.createRadialGradient(w * .69, 0, 0, w * .57, h * .17, h * .72);
      pool.addColorStop(0, '#cdcdcd35');
      pool.addColorStop(.33, '#81818110');
      pool.addColorStop(1, '#18181800');
      pen.fillStyle = pool;
      pen.fillRect(0, 0, w, h);
      const shade = pen.createLinearGradient(0, 0, w, 0);
      shade.addColorStop(0, '#96969605');
      shade.addColorStop(.45, '#b4b4b43c');
      shade.addColorStop(.83, '#d2d2d258');
      shade.addColorStop(1, '#d2d2d207');
      for (let row = 0; row < 15; row++) {
        const depth = row / 17;
        pen.globalAlpha = atmosphere(depth, .38);
        pen.strokeStyle = shade;
        stroke(pen, 66, u => [w * u, h * (.11 + depth * .39 + oceanSample(u * 3.8, depth * 2, time * .24, .76, depth * .32).height * .043)]);
      }

      const elapsed = Math.min(.14, Math.max(0, time - previousTime));
      previousTime = time;
      for (const mote of suspended) {
        const depth = mote.depth;
        const wave = oceanSample(mote.x * 3.8, mote.y * 3.1, time * .30, .75, depth * .48);
        mote.x = wrap(mote.x + elapsed * (.017 * wave.ux + .006 * atmosphere(depth, .57)));
        mote.y = wrap(mote.y + elapsed * (.017 * wave.uy + .0025));
        const caustic = Math.max(0, Math.min(1, .51 + .15 * wave.dx - .11 * wave.dy));
        pen.globalAlpha = (.21 + .45 * caustic) * atmosphere(depth, .45) * (.4 + mote.x * .6);
        pen.fillStyle = '#e5e5e5';
        pen.fillRect(mote.x * w, (mote.y * .90 + .035) * h, mote.size, mote.size);
      }
      pen.globalAlpha = 1;
    },
    signature(pen, w, h, time) {
      const start = h * golden;
      for (const [index, sample] of flecks.slice(0, 42).entries()) {
        const shimmer = .72 + .21 * Math.sin(index + time * .27) + .07 * Math.sin(index * .61 + time * .41);
        pen.globalAlpha = shimmer * .29 * atmosphere(sample.y, .6);
        pen.fillStyle = '#d4d4d4';
        pen.fillRect(sample.x * w, sample.y * start, sample.size, sample.size);
      }
      pen.globalAlpha = 1;
      const rim = pen.createLinearGradient(0, 0, w, 0);
      rim.addColorStop(0, '#bbb0');
      rim.addColorStop(.34, '#bbbbbb22');
      rim.addColorStop(.72, '#d9d9d984');
      rim.addColorStop(1, '#bbb0');
      pen.strokeStyle = rim;
      for (const altitude of [-5, -2, 0, 3, 7]) {
        pen.globalAlpha = atmosphere(Math.abs(altitude), 3.3);
        stroke(pen, 96, t => [t * w, start + horizonOffset((t - golden) / .94, h * .85) + altitude]);
      }
      const glow = pen.createRadialGradient(w * .72, start, 0, w * .72, start, Math.max(w * .36, 1));
      glow.addColorStop(0, '#73737325');
      glow.addColorStop(1, '#05050500');
      pen.globalAlpha = 1;
      pen.fillStyle = glow;
      pen.fillRect(0, 0, w, h);
    },
  };

  const observed = new Map();
  const visibility = new IntersectionObserver(entries => {
    for (const entry of entries) observed.get(entry.target)(entry.isIntersecting);
  });
  for (const canvas of document.querySelectorAll('[data-chapter-art]')) {
    const name = canvas.dataset.chapterArt;
    if (name === 'signature') canvas.dataset.apexY = golden;
    const animated = true;
    let pen, width = 0, height = 0, time = 0, visible = false;
    const draw = () => {
      if (!visible || !width || !height || !pen) return;
      pen.clearRect(0, 0, width, height);
      pen.lineWidth = .9;
      painters[name](pen, width, height, time, canvas);
    };
    const resize = new ResizeObserver(([{contentRect}]) => {
      width = contentRect.width; height = contentRect.height;
      if (!width || !height) return;
      const density = Math.min(1.15, portfolioMotion.quality().density);
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
      pen.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
      draw();
    });
    const names = {connections:'Tangled artwork', freedom:'Ocean depth', descent:'Descent', possibility:'Wave transition', signature:'Closing sky'};
    const job = animated ? portfolioMotion.register(names[name], name === 'signature' ? 10 : 16, seconds => {
      time += seconds;
      draw();
    }) : null;
    const sync = () => job?.set(visible && !!pen && portfolioMotion.enabled);
    observed.set(canvas, intersecting => {
      visible = intersecting;
      if (visible && !pen) {
        pen = canvas.getContext('2d');
        if (pen) {
          resize.observe(canvas);
          if (!animated) document.fonts.ready.then(draw);
        }
      }
      draw();
      sync();
    });
    visibility.observe(canvas);
    if (animated) document.addEventListener('portfolio:motion', sync);
  }
})();
