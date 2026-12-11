(() => {
  const relocated = new Map([
    ['#wing-demo', 'demos/playground.html#wing'],
    ['#circuit-demo', 'demos/playground.html#rc'],
    ['#code-meg', 'projects/meg.html#code-meg'],
    ['#code-aero', 'projects/aerodynamics-lab.html#code-aero'],
    ['#code-electro', 'projects/electrophysics-lab.html#code-electro'],
  ]);
  function redirectLegacyFragment() {
    const destination = relocated.get(location.hash);
    if (destination) location.replace(new URL(destination, location.href));
  }
  redirectLegacyFragment();
  window.addEventListener('hashchange',redirectLegacyFragment);
})();
(() => {
  const byId = id => document.getElementById(id);
  document.documentElement.classList.add('js-enabled');

  const menu = byId('mobile-nav-toggle');
  const navigation = byId('main-navigation');
  menu.hidden = false;

  function setMenu(open) {
    navigation.classList.toggle('mobile-open', open);
    menu.setAttribute('aria-expanded', String(open));
  }

  menu.addEventListener('click', () => setMenu(!navigation.classList.contains('mobile-open')));
  navigation.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || !navigation.classList.contains('mobile-open')) return;
    setMenu(false);
    if (!link.getAttribute('href').startsWith('#')) return;
    const section = byId(link.hash.slice(1));
    if (!section) return;
    section.tabIndex = -1;
    section.focus({preventScroll: true});
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('.nav-bar')) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && navigation.classList.contains('mobile-open')) {
      setMenu(false);
      menu.focus();
    }
  });
  matchMedia('(max-width: 670px)').addEventListener('change', () => setMenu(false));

  const search = byId('project-search');
  const filters = Array.from(document.querySelectorAll('.filter-btn'));
  const cards = Array.from(document.querySelectorAll('.project-card'));
  const projects = cards.map(card => ({
    card,
    words: [
      card.dataset.keywords,
      card.querySelector('.project-title').textContent,
      card.querySelector('.project-desc').textContent,
      card.querySelector('.project-category').textContent,
      card.querySelector('.project-stack').textContent,
      card.querySelector('.details-trigger').dataset.summary
    ].join(' ').toLowerCase()
  }));
  let category = 'all';

  function updateProjects() {
    const terms = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    let count = 0;
    for (const {card, words} of projects) {
      const inCategory = category === 'all' || card.dataset.category === category;
      card.hidden = !(inCategory && terms.every(term => words.includes(term)));
      if (!card.hidden) count++;
    }
    byId('project-count').textContent = count + (count === 1 ? ' project' : ' projects');
    byId('empty-results').hidden = count > 0;
  }

  function setCategory(value) {
    category = value;
    for (const button of filters) {
      const selected = button.dataset.filter === value;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', String(selected));
    }
    updateProjects();
  }

  function searchIndex(query) {
    search.value = query;
    setCategory('all');
    search.focus({preventScroll: true});
    byId('projects').scrollIntoView({block: 'start'});
  }

  for (const button of filters) {
    button.addEventListener('click', () => setCategory(button.dataset.filter));
  }
  document.querySelector('.index-tools').hidden = false;
  search.addEventListener('input', updateProjects);
  byId('reset-search').addEventListener('click', () => searchIndex(''));
  document.addEventListener('portfolio:search', event => searchIndex(event.detail));

  const dialog = byId('project-dialog');
  const dialogLink = byId('dialog-link');
  const preview = byId('dialog-preview');
  const previewImage = byId('dialog-image');
  document.querySelector('.projects-grid').addEventListener('click', event => {
    const trigger = event.target.closest('.details-trigger');
    if (!trigger) return;
    const card = trigger.closest('.project-card');
    const source = card.querySelector('.source-link');
    byId('dialog-title').textContent = card.querySelector('.project-title').textContent;
    byId('dialog-status').textContent = trigger.dataset.status;
    byId('dialog-summary').textContent = trigger.dataset.summary;
    byId('dialog-stack').textContent = card.querySelector('.project-stack').textContent;
    dialogLink.href = source.href;
    dialogLink.textContent = source.hostname === 'play.google.com' ? 'View on Google Play' : 'Open repository';
    preview.hidden = !card.dataset.screenshot;
    if (!preview.hidden) {
      previewImage.alt = card.dataset.screenshotAlt;
      previewImage.src = card.dataset.screenshot;
    }
    dialog.showModal();
  });
  dialog.addEventListener('close', () => previewImage.removeAttribute('src'));
  byId('dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) {
      dialog.close();
    }
  });

  const start = byId('tap-start');
  const target = byId('tap-target');
  const duration = 10000;
  let startedAt = 0;
  let taps = 0;
  let timer;
  document.querySelector('.tap-game').hidden = false;
  const tap = document.getElementById('interactive');
  function openTapLink() { if (location.hash === '#interactive') { tap.hidden = false; tap.open = true; tap.scrollIntoView(); } }
  window.addEventListener('hashchange', openTapLink);
  openTapLink();

  function updateRound() {
    const elapsed = Math.min(performance.now() - startedAt, duration);
    byId('tap-time').textContent = ((duration - elapsed) / 1000).toFixed(1);
    byId('tap-count').textContent = String(taps);
    byId('tap-rate').textContent = elapsed > 0 ? (taps * 1000 / elapsed).toFixed(1) : '0.0';
    if (elapsed < duration) return;
    clearInterval(timer);
    const wasTapping = document.activeElement === target;
    target.disabled = true;
    start.disabled = false;
    start.textContent = 'Play again';
    byId('tap-feedback').textContent = taps + (taps === 1 ? ' tap' : ' taps') + ' in 10 seconds.';
    if (wasTapping) start.focus({preventScroll: true});
  }

  start.addEventListener('click', () => {
    startedAt = performance.now();
    taps = 0;
    byId('tap-feedback').textContent = '';
    start.disabled = true;
    target.disabled = false;
    target.focus({preventScroll: true});
    updateRound();
    timer = setInterval(updateRound, 75);
  });
  target.addEventListener('click', () => {
    if (performance.now() - startedAt < duration) taps++;
    updateRound();
  });

})();
