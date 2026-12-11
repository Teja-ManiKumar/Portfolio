
(() => {
  if (new URLSearchParams(location.search).get('inspect') !== '1') return;
  const box = document.createElement('aside');
  box.className = 'render-inspection';
  box.setAttribute('aria-label', 'Rendering inspection');
  const output = document.createElement('pre');
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = 'Close inspection';
  box.append(close, output);
  document.body.append(box);
  document.body.classList.add('inspecting');

  const rect = element => element.getBoundingClientRect();
  const number = value => Number(value).toFixed(3);
  const percent = value => (100 * value).toFixed(1) + '%';
  const fontSize = element => parseFloat(getComputedStyle(element).fontSize);
  const delta = value => ((value - visualMath.golden) * 100).toFixed(1) + ' pp from 61.8%';
  function columns(parent, a, b) {
    if (!parent || !a || !b) return 'unavailable';
    const first = rect(a), second = rect(b);
    if (Math.abs(first.left - second.left) < 1) return 'stacked for reading';
    const own = getComputedStyle(parent);
    const gap = parseFloat(own.columnGap) || 0;
    const total = parent.clientWidth - parseFloat(own.paddingLeft) - parseFloat(own.paddingRight) - gap;
    const tracks = own.gridTemplateColumns.split(' ').map(parseFloat);
    if (tracks.length === 1) return 'stacked for reading';
    const share = Math.max(...tracks) / total;
    const optical = Math.abs((first.left < second.left ? first.width : second.width) - tracks[0]) > 2 ||
      Math.abs((first.left < second.left ? second.width : first.width) - tracks[1]) > 2
      ? ' · child boxes ' + Math.round(first.width) + '/' + Math.round(second.width) + ' px' : '';
    return tracks.map(track => Math.round(track)).join(' + ') + ' / ' + Math.round(total) +
      ' px · ' + percent(share) + ' (' + delta(share) + ')' + optical;
  }
  const one = selector => document.querySelector(selector);
  const panels = [
    ['Hero columns', '.hero-layout', '.hero-text', '.hero-solar'],
    ...['meg', 'aero', 'electro'].map(name => {
      const parent = name === 'meg' ? '.exhibit:first-child' : '.exhibit-' + name;
      return [name, parent, parent + ' .exhibit-copy', parent + ' .exhibit-media'];
    }),
    ['Portrait & text', '.about-grid', '.about-copy', '.about-portrait'],
    ['Contact columns', '.contact', '.contact-intro', '.contact-details'],
  ];
  function position(element, axis) {
    return element?.dataset[axis] ? percent(element.dataset[axis]) : 'awaiting canvas';
  }
  function update() {
    const {active, frameGap} = portfolioMotion.report();
    const {density, solarRate, skyRate} = portfolioMotion.quality();
    const experiment = one('.experiment:not([hidden])');
    const observatory = one('#cosmos');
    if (experiment || observatory) {
      const surface = experiment?.querySelector('canvas') || observatory;
      const bounds = rect(surface);
      output.textContent = [
        'Viewport ' + innerWidth + ' × ' + innerHeight,
        experiment ? 'Scene tracks  ' + columns(experiment,experiment.querySelector('figure'),experiment.querySelector('.experiment-copy')) :
          'Unpanned Sun · x ' + position(surface,'focusX') + ' · y ' + position(surface,'focusY'),
        'Canvas · ' + Math.round(bounds.width) + ' × ' + Math.round(bounds.height) + ' CSS px',
        'Backing buffer · ' + surface.width + ' × ' + surface.height + ' px',
        'Canvas density cap ' + density + '×',
        'Resonance · ' + (one('#soundtrack canvas')?.dataset.analysis || 'unloaded'),
        'Scheduler gap ' + frameGap.toFixed(1) + ' ms · ' + (active.join(', ') || 'idle'),
      ].join('\n');
      return;
    }
    const solar = one('#hero-cosmos');
    const horizon = one('.planet-horizon canvas');
    const freedom = one('.freedom');
    const signature = one('.signature');
    const sectionSpacing = one('#playground').getBoundingClientRect().top - one('#possibility').getBoundingClientRect().bottom;
    const identity = one('#numerical-identity');
    const sound = one('#soundtrack canvas');
    output.textContent = [
      'Viewport ' + innerWidth + ' × ' + innerHeight,
      'Measured columns · left + right / available after gaps and padding',
      ...panels.map(([label, ...selectors]) => label + '  ' + columns(...selectors.map(one))),
      ...[...document.querySelectorAll('.gallery-row')].map((row, index) => 'Photo pair ' + (index + 1) + '  ' + columns(row, ...row.querySelectorAll('figure'))),
      'Sun in its canvas · x ' + position(solar, 'focusX') + ' · y ' + position(solar, 'focusY'),
      'Horizon apex in its canvas · x ' + position(horizon, 'apexX') + ' · y ' + position(horizon, 'apexY'),
      'Golden ratio ' + number(visualMath.phi) + ' · Golden angle ' + number(visualMath.goldenAngle * 180 / Math.PI) + '°',
      'Development columns  ' + columns(one('.development-layout'),one('.development-layout > :first-child'),one('.development-layout > :last-child')),
      'Numerical groups · ' + (typeof identityMath === 'undefined' ? 'awaiting chapter' : identityMath.groups.map((_,i) => identityMath.evaluate(i).sum).join(' ')),
      'Duality V/E/F · ' + (identity?.dataset.duals || 'awaiting geometry'),
      'Resonance · ' + (sound?.dataset.analysis || 'unloaded') + (sound ? ' · RMS display ' + (sound.dataset.signal || '0') : ''),
      'Star seed ' + one('.site-sky').dataset.seed + ' · count ' + one('.site-sky').dataset.count,
      'Hero name / role type · ' + number(fontSize(one('#hero-name')) / fontSize(one('.hero-role'))),
      'About heading / lead principle type · ' + number(fontSize(one('#about-title')) / fontSize(one('.disciplines li'))),
      'Section space / base line height · ' + number(parseFloat(getComputedStyle(one('#work')).paddingTop) / parseFloat(getComputedStyle(document.body).lineHeight)),
      'Ambition → Playground gap · ' + sectionSpacing.toFixed(1) + ' px',
      'Freedom copy span · ' + percent(rect(freedom.querySelector('.freedom-copy')).width / (freedom.clientWidth - 2 * parseFloat(getComputedStyle(freedom).paddingLeft))),
      'Final line / preceding signature type · ' + number(fontSize(signature.querySelector('p:last-child')) / fontSize(signature.querySelector('p:nth-last-child(2)'))),
      'Signature horizon apex · ' + position(signature.querySelector('canvas'), 'apexY'),
      'Canvas density cap ' + density + '× · Solar / sky cap ' + solarRate + ' / ' + skyRate + ' fps',
      'Scheduler gap ' + frameGap.toFixed(1) + ' ms · ' + (active.join(', ') || 'idle'),
      'Homepage guides off',
    ].join('\n');
  }

  const job = portfolioMotion.register('Inspection', 3, update);
  update();
  job.set(true);
  close.addEventListener('click', () => {
    job.set(false);
    document.body.classList.remove('inspecting');
    box.remove();
  });
})();
