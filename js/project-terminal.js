(() => {
  const terminal = document.getElementById('terminal');
  const disclosure = terminal.closest('details');
  const instrument = terminal.querySelector('.instrument');
  const stage = terminal.querySelector('.model-stage');
  const art = terminal.querySelector('.model-art');
  const motionButton = document.getElementById('model-motion');
  const buttons = Array.from(terminal.querySelectorAll('[data-feature]'));
  const result = document.getElementById('command-result');
  const command = document.getElementById('terminal-command');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  // A small offscreen raster gives the lettering hidden surfaces and proper silhouettes.
  const raster = document.createElement('canvas');
  raster.width = 96;
  raster.height = 32;
  const pen = raster.getContext('2d', {willReadFrequently: true});
  if (!pen) return;
  const ramp = ' .:-=+*#%@';
  const cellAspect = .58;

  function face(points, tone, edge = tone, marks = []) { return {points, tone, edge, marks, line: false}; }
  function stroke(points, tone = 210) { return {points, tone, edge: tone, line: true}; }

  function box(x, y, z, width, height, depth, tone, marks = {}) {
    const left = x - width / 2, right = x + width / 2;
    const low = y - height / 2, high = y + height / 2;
    const back = z - depth / 2, front = z + depth / 2;
    const a = [left, low, back], b = [right, low, back], c = [right, high, back], d = [left, high, back];
    const e = [left, low, front], f = [right, low, front], g = [right, high, front], h = [left, high, front];
    return [
      face([a, b, c, d], tone * .45), face([a, e, h, d], tone * .55, tone),
      face([b, f, g, c], tone * .7, tone), face([a, b, f, e], tone * .4),
      face([d, c, g, h], tone, tone + 25, marks.top), face([e, f, g, h], tone * .85, tone + 20, marks.front)
    ];
  }

  function glider() {
    const surfaces = [];
    // Fuselage sections taper from the tail boom to the cockpit and nose.
    const stations = [[-1.7, .04, .04], [-.65, .09, .1], [.39, .21, .22], [1.05, .16, .17], [1.5, .025, .04]];
    const rings = stations.map(([z, width, height]) => Array.from({length: 8}, (_, index) => {
      const a = index * Math.PI / 4;
      return [width * Math.cos(a), height * Math.sin(a), z];
    }));
    for (let row = 1; row < rings.length; row++) {
      for (let i = 0; i < 8; i++) {
        const next = (i + 1) % 8;
        surfaces.push(face([rings[row - 1][i], rings[row][i], rings[row][next], rings[row - 1][next]],
          120 + 65 * Math.sin((i + .5) * Math.PI / 4)));
      }
    }
    for (const side of [-1, 1]) {
      const rootA = [side * .09, .04, .49], rootB = [side * .10, .02, -.36];
      const midA = [side * 1.85, .13, .36], midB = [side * 1.85, .12, -.20];
      const tipA = [side * 3, .32, .10], tipB = [side * 2.94, .31, -.08];
      const tone = side < 0 ? 132 : 172;
      surfaces.push(face([rootA, midA, midB, rootB], tone, 225));
      surfaces.push(face([midA, tipA, tipB, midB], tone + 18, 220));
      surfaces.push(stroke([[side * .85, .11, -.11], [side * 2.5, .26, -.05]], 85));
      surfaces.push(face([[0, .12, -1.08], [side * .99, .16, -1.42], [side * .93, .15, -1.58], [0, .12, -1.55]], tone, 208));
    }
    surfaces.push(face([[0, .08, -.93], [0, .73, -1.5], [0, .76, -1.68], [0, .09, -1.6]], 177, 235));
    surfaces.push(face([[-.16, .14, .42], [0, .35, .57], [0, .22, 1.07], [-.11, .13, .98]], 76, 207));
    surfaces.push(face([[0, .35, .57], [.16, .14, .42], [.11, .13, .98], [0, .22, 1.07]], 132, 215));
    return surfaces;
  }

  function workstation() {
    const screenZ = .35;
    const screen = [
      face([[-.94, .57, screenZ], [.94, .57, screenZ], [.94, 1.58, screenZ], [-.94, 1.58, screenZ]], 13, 78),
      stroke([[-.63, 1.32, .37], [-.4, 1.14, .37], [-.63, .98, .37]], 250),
      stroke([[-.20, .96, .37], [.16, .96, .37]], 248)
    ];
    const keys = [];
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 9; col++) {
        const x = -.95 + col * .22, z = .73 + row * .18;
        keys.push(face([[x, .20, z], [x + .15, .20, z], [x + .15, .20, z + .1], [x, .20, z + .1]], 48));
      }
    }
    return [
      ...box(0, .12, -.15, 1.85, .17, 1.13, 146),
      ...box(0, .35, -.2, .58, .35, .55, 121),
      ...box(0, 1.08, -.18, 2.22, 1.32, 1.03, 171, {front: screen}),
      ...box(0, .11, 1, 2.3, .16, .75, 148, {top: keys})
    ];
  }

  function notebook() {
    const x = .26, y = .35, z = -.16;
    const writing = [face([[x + .66, y, z - 1.42], [x + .66, y + .13, z - .96], [x + 1.12, y, z - .96]], 205, 243)];
    for (let row = 0; row < 3; row++) {
      const lineZ = z - .63 + row * .58;
      writing.push(stroke([[x - .86, y, lineZ - .12], [x - .59, y, lineZ - .12],
        [x - .59, y, lineZ + .15], [x - .86, y, lineZ + .15], [x - .86, y, lineZ - .12]], 23));
      writing.push(stroke([[x - .32, y, lineZ], [x + (row === 2 ? .36 : .78), y, lineZ]], 16));
    }
    return [0, 1, 2].map(layer => {
      const x = layer * .13, y = layer * .17, z = layer * -.08;
      return face([[x - 1.12, y, z - 1.42], [x + .66, y, z - 1.42],
        [x + 1.12, y, z - .96], [x + 1.12, y, z + 1.42], [x - 1.12, y, z + 1.42]],
        62 + layer * 45, 220, layer === 2 ? writing : []);
    });
  }

  const models = {
    aero: {label: 'Glider study', geometry: glider(), pitch: .83, roll: -.23, start: -.52, maxScale: 16},
    meg: {label: 'Terminal workstation', geometry: workstation(), pitch: .34, roll: 0, start: .42, maxScale: 28},
    notes: {label: 'Note stack', geometry: notebook(), pitch: .98, roll: -.12, start: -.29, maxScale: 22}
  };
  let active = 'aero';
  let angle = models.aero.start;
  let playing = true;
  let visible = false;

  function draw() {
    const model = models[active];
    const cy = Math.cos(angle), sy = Math.sin(angle);
    const cp = Math.cos(model.pitch), sp = Math.sin(model.pitch);
    const cr = Math.cos(model.roll), sr = Math.sin(model.roll);
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    function project([x, y, z]) {
      const horizontal = x * cy + z * sy;
      const depth = -x * sy + z * cy;
      const vertical = y * cp - depth * sp;
      const px = horizontal * cr - vertical * sr, py = horizontal * sr + vertical * cr;
      minX = Math.min(minX, px); maxX = Math.max(maxX, px);
      minY = Math.min(minY, py); maxY = Math.max(maxY, py);
      return [px, py, y * sp + depth * cp];
    }
    const surfaces = model.geometry.map(surface => {
      const points = surface.points.map(project);
      const depth = points.reduce((sum, point) => sum + point[2], 0) / points.length;
      // Draw a face and its markings together so the screen or page cannot paint over its own details.
      const parts = [{surface, points}];
      for (const mark of surface.marks || []) parts.push({surface: mark, points: mark.points.map(project)});
      return {parts, depth};
    }).sort((a, b) => a.depth - b.depth);
    const {width, height} = raster;
    const scale = Math.min(model.maxScale, (width - 6) / (maxX - minX), (height - 3) / ((maxY - minY) * cellAspect));
    const cx = (minX + maxX) / 2, cyScreen = (minY + maxY) / 2;
    pen.clearRect(0, 0, width, height);
    pen.fillStyle = 'black';
    pen.fillRect(0, 0, width, height);
    pen.lineWidth = .9;
    pen.lineJoin = 'round';
    for (const {surface, points} of surfaces.flatMap(group => group.parts)) {
      pen.beginPath();
      for (const [i, point] of points.entries()) {
        const x = width / 2 + (point[0] - cx) * scale;
        const y = height / 2 - (point[1] - cyScreen) * scale * cellAspect;
        if (i === 0) pen.moveTo(x, y);
        else pen.lineTo(x, y);
      }
      if (!surface.line) {
        pen.closePath();
        pen.fillStyle = gray(surface.tone);
        pen.fill();
      }
      pen.strokeStyle = gray(surface.edge);
      pen.stroke();
    }
    const pixels = pen.getImageData(0, 0, width, height).data;
    const rows = [];
    for (let y = 0; y < height; y++) {
      let row = '';
      for (let x = 0; x < width; x++) {
        const brightness = pixels[(y * width + x) * 4];
        row += ramp[Math.round(brightness * (ramp.length - 1) / 255)];
      }
      rows.push(row);
    }
    art.textContent = rows.join('\n');
    const degrees = ((Math.round(angle * 180 / Math.PI) % 360) + 360) % 360;
    document.getElementById('model-angle').textContent = String(degrees).padStart(3, '0') + '°';
  }

  function gray(tone) {
    const value = Math.round(tone);
    return 'rgb(' + value + ',' + value + ',' + value + ')';
  }

  const job = portfolioMotion.register('Terminal', 12, elapsed => {
    angle += elapsed * .19;
    draw();
  });

  function syncMotion() {
    const rotating = playing && portfolioMotion.enabled;
    motionButton.textContent = rotating ? 'Pause rotation' : 'Resume rotation';
    job.set(rotating && visible && disclosure.open);
  }

  function selectModel(id) {
    const changed = active !== id;
    active = id;
    angle = models[id].start;
    instrument.dataset.model = id;
    document.getElementById('model-label').textContent = models[id].label;
    const card = document.getElementById('project-' + id);
    const fields = {'feature-kind': '.project-category', 'feature-title': '.project-title', 'feature-stack': '.project-stack'};
    for (const [destination, selector] of Object.entries(fields)) {
      document.getElementById(destination).textContent = card.querySelector(selector).textContent;
    }
    document.getElementById('feature-desc').textContent = card.querySelector('.details-trigger').dataset.summary;
    const source = card.querySelector('.source-link');
    const link = document.getElementById('feature-source');
    link.href = source.href;
    link.textContent = source.hostname === 'play.google.com' ? 'View on Google Play' : 'Open repository';
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.feature === id));
    if (visible) draw();
    if (changed && playing && portfolioMotion.enabled && !reducedMotion.matches) {
      for (const reveal of art.getAnimations()) reveal.cancel();
      art.animate([{clipPath: 'inset(0 100% 0 0)'}, {clipPath: 'inset(0 0 0 0)'}],
        {duration: 320, easing: 'ease-out'});
    }
    syncMotion();
  }

  for (const button of buttons) button.addEventListener('click', () => selectModel(button.dataset.feature));
  motionButton.addEventListener('click', () => {
    playing = !playing || !portfolioMotion.enabled;
    if (playing && !portfolioMotion.enabled) portfolioMotion.setVisuals(true);
    syncMotion();
  });
  document.addEventListener('portfolio:motion', syncMotion);
  disclosure.addEventListener('toggle', syncMotion);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) draw();
    syncMotion();
  }).observe(stage);

  function rotateTo(value) {
    if (playing) { playing = false; syncMotion(); }
    angle = value;
    draw();
  }
  let drag = null;
  stage.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = {id: event.pointerId, x: event.clientX, angle};
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    if (Math.abs(dx) > 2) rotateTo(drag.angle + dx * .013);
  });
  stage.addEventListener('lostpointercapture', () => { drag = null; });
  stage.addEventListener('keydown', event => {
    const step = {ArrowLeft: -.16, ArrowRight: .16}[event.key];
    if (!step) return;
    event.preventDefault();
    rotateTo(angle + step);
  });

  const help = 'ls — list models\nview meg — choose a model (meg, aero, or notes)\nfind offline — search the archive\nsource — focus the selected project link\nclear — clear this output';
  const extendedHelp = 'projects · open meg/aero/notes · about · resume · history · theme · pause';
  const history = [];
  let historyIndex = 0;
  let draft = '';
  command.addEventListener('keydown', event => {
    if (!history.length || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    if (historyIndex === history.length) draft = command.value;
    const delta = event.key === 'ArrowUp' ? -1 : 1;
    historyIndex = Math.max(0, Math.min(history.length, historyIndex + delta));
    command.value = history[historyIndex] ?? draft;
  });
  document.getElementById('command-line').addEventListener('submit', event => {
    event.preventDefault();
    const [verb, ...words] = command.value.trim().toLowerCase().split(/\s+/);
    const argument = words.join(' ');
    if (!verb) return;
    if (history.at(-1) !== command.value.trim()) {
      history.push(command.value.trim());
      if (history.length > 30) history.shift();
    }
    historyIndex = history.length;
    draft = '';
    let reply;
    switch (verb) {
      case 'help':
        reply = help + '\n' + extendedHelp;
        break;
      case 'ls':
        reply = buttons.map(button => button.dataset.feature + '  ·  ' + button.textContent).join('\n');
        break;
      case 'view': {
        const choice = buttons.find(button => button.dataset.feature === argument || button.textContent.toLowerCase() === argument);
        if (choice) {
          selectModel(choice.dataset.feature);
          reply = 'Viewing ' + choice.textContent + '.';
        } else reply = 'Choose a model with view aero, view meg, or view notes.';
        break;
      }
      case 'projects':
        document.getElementById('work').scrollIntoView();
        reply = 'Project showcases and archive.';
        break;
      case 'open': {
        const choice = buttons.find(button => button.dataset.feature === argument);
        if (choice) {
          selectModel(choice.dataset.feature);
          const card = document.getElementById('project-' + choice.dataset.feature);
          const link = card.querySelector('a[href^="projects/"]') || card.querySelector('.source-link');
          location.assign(link.href);
          return;
        }
        reply = 'Try open meg, open aero, or open notes.';
        break;
      }
      case 'about':
      case 'resume': {
        const id = verb === 'about' ? 'highlights' : 'btn-download-resume';
        const target = document.getElementById(id);
        target.scrollIntoView();
        if (verb === 'about') target.tabIndex = -1;
        target.focus({preventScroll:true});
        reply = verb === 'about' ? 'Everything is connected.' : 'Résumé link focused.';
        break;
      }
      case 'history':
        reply = history.join('\n');
        break;
      case 'theme': {
        const softened = document.body.classList.toggle('terminal-soft');
        reply = softened ? 'Soft terminal contrast.' : 'Standard terminal contrast.';
        break;
      }
      case 'pause':
        portfolioMotion.setVisuals(!portfolioMotion.enabled);
        reply = portfolioMotion.enabled ? 'Resumed visual motion.' : 'Paused visual motion.';
        break;
      case 'source':
        document.getElementById('feature-source').focus();
        reply = 'Source link focused for ' + document.getElementById('feature-title').textContent + '.';
        break;
      case 'clear':
        command.value = '';
        result.textContent = '';
        result.hidden = true;
        return;
      case 'find':
        if (argument) {
          document.dispatchEvent(new CustomEvent('portfolio:search', {detail: argument}));
          reply = 'Showing index results for “' + argument + '”.';
        } else reply = 'Enter a search term, for example find offline.';
        break;
      default:
        reply = 'Unknown command. ' + help;
    }
    command.value = '';
    result.hidden = false;
    result.textContent = reply;
  });

  terminal.hidden = false;
  const requested = new URLSearchParams(location.search).get('model');
  selectModel(Object.hasOwn(models, requested) ? requested : active);
  document.documentElement.classList.add('terminal-ready');
})();
