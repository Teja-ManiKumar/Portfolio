
(() => {
  const scene = document.querySelector('[data-solar]');
  const canvas = scene?.querySelector('.hero-graphic-card canvas');
  const pen = canvas?.getContext('2d');
  if (!pen) return;

  const {turn, goldenAngle, orbitalPosition, seededRandom} = orbitMath;
  const {golden, perceptualGray, clamp, spring} = visualMath;
  const motion = scene.querySelector('[data-solar-motion]');
  const focus = scene.querySelector('[data-solar-focus]');
  const rate = scene.querySelector('[data-solar-rate]');
  const guides = scene.querySelector('[data-solar-guides]');
  const zoomInput = scene.querySelector('[data-solar-zoom]');
  const reset = scene.querySelector('[data-solar-reset]');
  const follow = scene.querySelector('[data-solar-follow]');
  const clear = scene.querySelector('[data-solar-clear]');
  const camera = scene.querySelector('.solar-camera');
  let panX = 0, panY = 0;
  let zoom = {position: 1, velocity: 0};
  let targetZoom = 1, dragging;
  let displayed = [];
  let aimX, aimY, targetX, targetY;
  const detail = scene.querySelector('[data-solar-detail]');
  // Orbital semimajor axes and apparent sizes are compressed. Periods are Earth years.
  const planets = [
    {name: 'Mercury', a: .19, e: .206, size: .008, period: .241, phase: 1.29, spin: 58.65, tone: 133},
    {name: 'Venus', a: .275, e: .007, size: .013, period: .615, phase: 4.42, spin: -243, tone: 217},
    {name: 'Earth', a: .37, e: .017, size: .015, period: 1, phase: 2.92, spin: 1, tone: 181},
    {name: 'Mars', a: .46, e: .093, size: .011, period: 1.88, phase: 5.56, spin: 1.03, tone: 163},
    {name: 'Jupiter', a: .63, e: .049, size: .039, period: 11.86, phase: 2.24, spin: .414, tone: 213},
    {name: 'Saturn', a: .76, e: .056, size: .029, period: 29.46, phase: 3.95, spin: .444, tone: 203},
    {name: 'Uranus', a: .88, e: .046, size: .017, period: 84.01, phase: .48, spin: -.718, tone: 187},
    {name: 'Neptune', a: 1, e: .010, size: .015, period: 164.8, phase: 5.08, spin: .671, tone: 154},
  ];
  const rockRandom = seededRandom(938);
  const rocks = Array.from({length: 87}, (_, index) => ({
    radius: .50 + rockRandom() * .085,
    phase: index * goldenAngle + rockRandom() * .30,
    alpha: .06 + rockRandom() * .29,
  }));
  const angle = -.32, inclination = .64;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const isHero = canvas.id === 'hero-cosmos';
  const sun = makeSun();
  let width = 0, height = 0, cx, cy, scale;
  let visible = false, clock = 0, paths = [];

  function makeSun() {
    const sprite = document.createElement('canvas');
    const size = sprite.width = sprite.height = 256;
    const ctx = sprite.getContext('2d');
    const center = size / 2;
    const radius = 14;
    const glow = ctx.createRadialGradient(center, center, 0, center, center, center);
    glow.addColorStop(0, '#fff');
    glow.addColorStop(.105, '#fff');
    glow.addColorStop(.19, '#edededb8');
    glow.addColorStop(.29, '#dbdbdb42');
    glow.addColorStop(.53, '#b5b5b513');
    glow.addColorStop(.81, '#8a8a8a04');
    glow.addColorStop(1, '#7770');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);

    const surface = ctx.createRadialGradient(center - 3, center - 3, 1, center, center, radius);
    surface.addColorStop(0, '#fff');
    surface.addColorStop(.63, '#f7f7f7');
    surface.addColorStop(1, '#e8e8e8');
    ctx.fillStyle = surface;
    ctx.beginPath();
    ctx.arc(center, center, radius, 0, turn);
    ctx.fill();
    return sprite;
  }

  function place(x, y) {
    return [cx + scale * (x * cos - y * inclination * sin),
      cy + scale * (x * sin + y * inclination * cos)];
  }

  function circle(x, y, radius, color) {
    pen.fillStyle = color;
    pen.beginPath();
    pen.arc(x, y, radius, 0, turn);
    pen.fill();
  }

  function paintPlanet(planet, x, y) {
    const radius = Math.max(1.3, planet.size * scale);
    const normalized = Math.hypot(cx - x, cy - y) || 1;
    const dx = (cx - x) / normalized, dy = (cy - y) / normalized;
    const gradient = pen.createRadialGradient(x + dx * radius * .62, y + dy * radius * .62, 0, x, y, radius);
    const tone = planet.tone;
    const middle = perceptualGray(tone, 20, .46);
    if (planet.name === 'Earth' || planet.name === 'Venus') {
      const haze = pen.createRadialGradient(x, y, radius * .89, x, y, radius * 1.35);
      haze.addColorStop(0, '#bdbdbd26');
      haze.addColorStop(.35, '#bdbdbd1b');
      haze.addColorStop(1, '#bdbdbd00');
      circle(x, y, radius * 1.35, haze);
    }
    gradient.addColorStop(0, 'rgb(' + tone + ' ' + tone + ' ' + tone + ')');
    gradient.addColorStop(.56, 'rgb(' + middle + ' ' + middle + ' ' + middle + ')');
    gradient.addColorStop(1, '#181818');
    const ring = planet.name === 'Saturn';
    function rings(front) {
      pen.strokeStyle = front ? '#c2c2c2b5' : '#94949479';
      pen.lineWidth = Math.max(.68, .11 * radius);
      for (const width of [1.52, 1.79, 2.17]) {
        pen.beginPath();
        pen.ellipse(x, y, radius * width, radius * width * .265, -.35,
          front ? 0 : Math.PI, front ? Math.PI : turn);
        pen.stroke();
      }
    }
    if (ring) rings(false);
    circle(x, y, radius, gradient);
    pen.save();
    pen.clip();
    const spin = clock * .26 / Math.sign(planet.spin) / Math.abs(planet.spin) ** .25;
    if (planet.name === 'Jupiter') {
      for (const [line, breadth, fill] of [[-.56, .11, '#1117'], [-.25, .19, '#eee5'], [.1, .13, '#2229'], [.49, .12, '#eee4']]) {
        pen.fillStyle = fill;
        pen.fillRect(x - radius, y + line * radius, radius * 2, breadth * radius);
      }
      pen.fillStyle = '#2828289e';
      pen.beginPath();
      pen.ellipse(x + Math.sin(spin) * radius * .7, y + radius * .26, radius * .25, radius * .105, -.04, 0, turn);
      pen.fill();
    } else if (planet.name === 'Earth' || planet.name === 'Mars') {
      for (let i = 0; i < 3; i++) {
        const longitude = spin + i * goldenAngle;
        if (Math.cos(longitude) < 0) continue;
        pen.fillStyle = '#d5d5d53d';
        pen.beginPath();
        pen.ellipse(x + radius * Math.sin(longitude) * .84, y + (i - 1) * radius * .35,
          radius * .22, radius * .13, .42 * i, 0, turn);
        pen.fill();
      }
    }
    pen.restore();
    if (ring) rings(true);
    if (planet.name === 'Earth') {
      const theta = clock * .63 + 1.76;
      circle(x + Math.cos(theta) * radius * 2.07, y + Math.sin(theta) * radius * 1.44,
        Math.max(.9, radius * .22), '#adadad');
    }
    if (focus?.value === planet.name) {
      pen.strokeStyle = '#f0f0f0';
      pen.lineWidth = 1;
      pen.beginPath();
      pen.arc(x, y, radius * (ring ? 2.4 : 1.5) + 3, 0, turn);
      pen.stroke();
    }
  }

  function bodiesAtTime() {
    return planets.map(planet => {
      const [x, y] = orbitalPosition(planet.a, planet.e, planet.phase + clock * .146 / planet.period ** .42);
      return {planet, screen: place(x, y), depth: y};
    });
  }

  function viewPoint([x,y]) {
    return [width/2 + panX + (x-aimX.position)*zoom.position,
      height/2 + panY + (y-aimY.position)*zoom.position];
  }

  function setAim(x, y, snap = !portfolioMotion.enabled) {
    targetX = x;
    targetY = y;
    if (snap || !aimX) {
      aimX = {position:x,velocity:0};
      aimY = {position:y,velocity:0};
    }
  }

  function selectedAt(positions) { return positions.find(body => body.planet.name === focus?.value); }

  function draw(positions) {
    if (!width || !height) return;
    positions ??= bodiesAtTime();
    if (!isHero) {
      displayed = positions;
      const selected = selectedAt(positions);
      if (selected) {
        const [x,y] = viewPoint(selected.screen);
        canvas.dataset.selectedX = x/width;
        canvas.dataset.selectedY = y/height;
      } else {
        delete canvas.dataset.selectedX;
        delete canvas.dataset.selectedY;
      }
      canvas.dataset.zoom = zoom.position;
    }
    pen.clearRect(0, 0, width, height);
    pen.save();
    if (!isHero) {
      pen.translate(width / 2 + panX, height / 2 + panY);
      pen.scale(zoom.position, zoom.position);
      pen.translate(-aimX.position, -aimY.position);
    }
    for (const [index, path] of (guides?.checked ? paths : []).entries()) {
      const selected = focus?.value === planets[index].name;
      pen.strokeStyle = selected ? '#e2e2e2a0' : '#d0d0d033';
      pen.lineWidth = selected ? 1.2 : .65;
      pen.stroke(path);
    }
    for (const rock of rocks) {
      const [x, y] = place(rock.radius * Math.cos(rock.phase + clock * .034),
        rock.radius * Math.sin(rock.phase + clock * .034));
      pen.fillStyle = 'rgba(216,216,216,' + rock.alpha + ')';
      pen.fillRect(x, y, .9, .9);
    }
    for (const body of positions) if (body.depth < 0) paintPlanet(body.planet, ...body.screen);
    const glow = scale * .36;
    pen.drawImage(sun, cx - glow, cy - glow, glow * 2, glow * 2);
    for (const body of positions) if (body.depth >= 0) paintPlanet(body.planet, ...body.screen);
    pen.restore();
  }

  function resize([{contentRect}]) {
    if (width === contentRect.width && height === contentRect.height) return;
    width = contentRect.width;
    height = contentRect.height;
    if (!width || !height) return;
    const quality = portfolioMotion.quality();
    const density = quality.density;
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    pen.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    const wideHero = isHero && !quality.compact;
    cx = width * (wideHero ? golden : .51);
    cy = height * (isHero ? .47 : .5);
    canvas.dataset.focusX = cx / width;
    canvas.dataset.focusY = cy / height;
    scale = isHero ? Math.min(width * (wideHero ? .36 : .452), height * .79) : Math.min(width * .46, height * .84);
    if (!isHero) {
      panX = clamp(panX,-width*.42,width*.42);
      panY = clamp(panY,-height*.42,height*.42);
      const selected = selectedAt(bodiesAtTime());
      setAim(...(selected ? selected.screen : [width/2,height/2]), true);
      if (selected && follow.checked) { panX = 0; panY = 0; }
    }
    job.rate(quality.solarRate);
    paths = isHero ? [] : planets.map(planet => {
      const path = new Path2D();
      for (let step = 0; step <= 96; step++) {
        const theta = turn * step / 96;
        const [x, y] = place(planet.a * (Math.cos(theta) - planet.e),
          planet.a * Math.sqrt(1 - planet.e ** 2) * Math.sin(theta));
        if (step === 0) path.moveTo(x, y);
        else path.lineTo(x, y);
      }
      return path;
    });
    draw();
    scene.classList.add('is-rendering');
  }

  const job = portfolioMotion.register('Solar system', portfolioMotion.quality().solarRate, seconds => {
    if (portfolioMotion.enabled) clock += seconds * Number(rate?.value ?? 1);
    if (!width || !height) return;
    const positions = bodiesAtTime();
    if (!isHero) {
      const selected = selectedAt(positions);
      if (selected && follow.checked) setAim(...selected.screen, false);
      aimX = spring(aimX.position,aimX.velocity,targetX,11,seconds);
      aimY = spring(aimY.position,aimY.velocity,targetY,11,seconds);
    }
    if (zoom.position !== targetZoom) {
      zoom = spring(zoom.position, zoom.velocity, targetZoom, 14, seconds);
      if (Math.abs(zoom.position - targetZoom) < .001 && Math.abs(zoom.velocity) < .01) {
        zoom = {position: targetZoom, velocity: 0};
      }
    }
    draw(positions);
  });

  function sync() {
    const moving = portfolioMotion.enabled;
    if (motion) motion.textContent = moving ? 'Pause motion' : 'Resume motion';
    job.set(visible && moving);
  }

  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(canvas);
  document.addEventListener('portfolio:motion', sync);
  if (motion) {
    motion.hidden = false;
    motion.addEventListener('click', () => portfolioMotion.setVisuals(!portfolioMotion.enabled));
  }
  const facts = {
    Mercury:'A small rocky planet with a heavily cratered surface.',
    Venus:'Thick clouds cover a rocky world with a dense atmosphere.',
    Earth:'A rocky planet with a global ocean and one natural moon.',
    Mars:'A rocky planet with polar ice and an iron-rich surface.',
    Jupiter:'The largest planet, with cloud bands and the Great Red Spot.',
    Saturn:'A gas giant with large rings made mostly of ice particles.',
    Uranus:'An ice giant that rotates on its side.',
    Neptune:'The outermost planet, an ice giant with powerful winds.',
  };
  function selectPlanet(name) {
    focus.value = name;
    detail.textContent = name ? name + ' · ' + facts[name] : 'Planet selection cleared. Distances, sizes and rates are compressed.';
    follow.disabled = !name;
    clear.disabled = !name;
    panX = 0; panY = 0;
    if (width) {
      const selected = selectedAt(displayed);
      setAim(...(selected ? selected.screen : [width/2,height/2]));
    }
    draw();
  }
  focus?.addEventListener('change', () => selectPlanet(focus.value));
  clear?.addEventListener('click', () => {
    selectPlanet('');
    focus.focus();
  });
  follow?.addEventListener('change', () => {
    if (follow.checked) selectPlanet(focus.value);
  });
  if (camera && zoomInput) {
    camera.tabIndex = 0;
    camera.setAttribute('role', 'group');
    camera.setAttribute('aria-label', 'Solar system view');
    camera.setAttribute('aria-describedby', 'camera-help');

    function move(x, y) {
      if (follow.checked && focus.value) {
        follow.checked = false;
        setAim(aimX.position, aimY.position, true);
      }
      panX = clamp(x, -width * .42, width * .42);
      panY = clamp(y, -height * .42, height * .42);
      draw();
    }
    camera.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      dragging = {id:event.pointerId, x:event.clientX, y:event.clientY, panX, panY, moved:false};
      camera.setPointerCapture(event.pointerId);
    });
    camera.addEventListener('pointermove', event => {
      if (dragging?.id !== event.pointerId) return;
      const dx = event.clientX - dragging.x, dy = event.clientY - dragging.y;
      dragging.moved ||= Math.hypot(dx,dy) > 4;
      if (dragging.moved) move(dragging.panX + dx, dragging.panY + dy);
    });
    camera.addEventListener('pointerup', event => {
      if (dragging?.id !== event.pointerId || dragging.moved) return;
      const bounds = camera.getBoundingClientRect();
      const x = event.clientX - bounds.left, y = event.clientY - bounds.top;
      const ranked = displayed.map(body => {
        const [sx,sy] = viewPoint(body.screen);
        return {name:body.planet.name,distance:Math.hypot(x-sx,y-sy)};
      }).sort((a,b) => a.distance-b.distance);
      if (ranked[0]?.distance <= 22) selectPlanet(ranked[0].name);
    });
    camera.addEventListener('lostpointercapture', () => { dragging = null; });
    camera.addEventListener('keydown', event => {
      const directions = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]};
      const direction = directions[event.key];
      if (!direction) return;
      event.preventDefault();
      move(panX + 21 * direction[0], panY + 21 * direction[1]);
    });
    function setZoom() {
      targetZoom = Number(zoomInput.value);
      zoomInput.setAttribute('aria-valuetext', targetZoom.toFixed(1) + ' times');
      if (!portfolioMotion.enabled) {
        zoom = {position:targetZoom,velocity:0};
        if (aimX) setAim(targetX,targetY,true);
      }
      draw();
    }
    zoomInput.addEventListener('input', setZoom);
    reset.addEventListener('click', () => {
      zoomInput.value = 1;
      follow.checked = true;
      selectPlanet('');
      setZoom();
    });
    guides.addEventListener('change', () => draw());
    document.addEventListener('portfolio:motion', setZoom);
    setZoom();
  }
  for (const control of scene.querySelectorAll('[data-solar-control]')) control.hidden = false;
  sync();
})();
