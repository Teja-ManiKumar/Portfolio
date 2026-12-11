
(() => {
  for (const [index, row] of [...document.querySelectorAll('.gallery-row')].entries()) {
    const [left, right] = row.querySelectorAll('img');
    const aspect = image => Number(image.getAttribute('width')) / Number(image.getAttribute('height'));
    const share = visualMath.galleryShare(aspect(left), aspect(right), index % 2 === 0);
    row.style.setProperty('--left', share + 'fr');
    row.style.setProperty('--right', 1 - share + 'fr');
  }

  const compare = document.querySelector('.portrait-compare');
  const slider = document.getElementById('portrait-reveal');
  function updatePortrait() {
    compare.style.setProperty('--reveal', slider.value + '%');
    slider.setAttribute('aria-valuetext', slider.value + '% artwork');
  }
  if (compare && slider) {
    slider.addEventListener('input', updatePortrait);
    const stage = compare.querySelector('.comparison-stage');
    function revealAt(clientX) {
      const bounds = stage.getBoundingClientRect();
      slider.value = Math.round((clientX - bounds.left) / bounds.width * 100);
      updatePortrait();
    }
    stage.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      event.preventDefault();
      stage.setPointerCapture(event.pointerId);
      revealAt(event.clientX);
    });
    stage.addEventListener('pointermove', event => {
      if (stage.hasPointerCapture(event.pointerId)) revealAt(event.clientX);
    });
    updatePortrait();
    compare.hidden = false;
  }

  const dialog = document.getElementById('gallery-dialog');
  if (typeof dialog?.showModal !== 'function') return;

  const full = document.getElementById('gallery-image');
  const caption = document.getElementById('gallery-caption');
  const position = document.getElementById('gallery-position');
  const close = document.getElementById('gallery-close');
  const collections = [...document.querySelectorAll('.gallery-grid, .portrait-pair')];
  let links = [];
  let active = 0;
  let opener;

  function show(index) {
    active = (index + links.length) % links.length;
    const link = links[active];
    const title = link.closest('figure').querySelector('figcaption').textContent;
    full.alt = link.querySelector('img').alt;
    full.src = link.href;
    caption.textContent = title;
    position.textContent = (active + 1) + ' of ' + links.length;
  }

  for (const collection of collections) {
    const items = [...collection.querySelectorAll('.gallery-open')];
    for (const [index, item] of items.entries()) {
      item.addEventListener('click', event => {
        if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        links = items;
        opener = item;
        show(index);
        dialog.showModal();
        close.focus();
      });
    }
  }

  document.getElementById('gallery-prev').addEventListener('click', () => show(active - 1));
  document.getElementById('gallery-next').addEventListener('click', () => show(active + 1));
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('keydown', event => {
    const step = {ArrowLeft: -1, ArrowRight: 1}[event.key];
    if (!step) return;
    event.preventDefault();
    show(active + step);
  });
  let swipe;
  full.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' || !event.isPrimary) return;
    swipe = {id: event.pointerId, x: event.clientX, y: event.clientY};
  });
  full.addEventListener('pointerup', event => {
    if (swipe?.id !== event.pointerId) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.45) show(active + (dx < 0 ? 1 : -1));
    swipe = null;
  });
  full.addEventListener('pointercancel', () => { swipe = null; });
  dialog.addEventListener('close', () => {
    swipe = null;
    full.removeAttribute('src');
    opener?.focus();
  });
})();
