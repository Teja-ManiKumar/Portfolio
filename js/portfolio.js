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
    if (event.target.closest('a')) setMenu(false);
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
  matchMedia('(max-width: 600px)').addEventListener('change', () => setMenu(false));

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
    dialog.showModal();
  });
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

  // Relative RMS levels from 72 equal sections of the original recording.
  const levels = [72,90,82,96,81,70,75,72,100,82,67,67,88,92,84,63,72,89,65,74,66,68,87,78,
    66,73,93,80,73,64,68,66,61,54,54,79,75,54,62,59,59,48,47,63,86,89,71,64,
    57,63,62,58,43,64,80,57,58,54,46,54,61,60,60,88,80,69,60,64,51,58,63,64];
  const audio = byId('cosmic-audio');
  const wave = byId('track-wave');
  const pen = wave.getContext('2d');
  if (pen) {
    function drawTrack() {
      const fraction = audio.duration ? audio.currentTime / audio.duration : 0;
      pen.clearRect(0, 0, wave.width, wave.height);
      const step = wave.width / levels.length;
      levels.forEach((level, i) => {
        const height = wave.height * level / 100;
        pen.fillStyle = i < levels.length * fraction ? '#cfc0ff' : '#766a9b';
        pen.fillRect(Math.round(i * step), (wave.height - height) / 2, Math.max(1, Math.round(step * .4)), height);
      });
    }
    const resizeWave = new ResizeObserver(() => {
      const density = Math.min(window.devicePixelRatio || 1, 2);
      wave.width = Math.round(wave.clientWidth * density);
      wave.height = Math.round(wave.clientHeight * density);
      drawTrack();
    });
    resizeWave.observe(wave);
    audio.addEventListener('timeupdate', drawTrack);
  }
})();
