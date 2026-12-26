// Movimiento de la presentación, respetando la preferencia de movimiento reducido.
(() => {
  const hero = document.querySelector('.hero');
  if (!hero) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const touch = matchMedia('(hover: none), (pointer: coarse)');
  const words = [];
  hero.querySelectorAll('.hero-content .eyebrow, .hero-content .hero-copy').forEach(line => {
    [...line.childNodes].forEach(node => {
      if (node.nodeType !== Node.TEXT_NODE) return;
      const fragment = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach(part => {
        if (!part.trim()) { fragment.append(document.createTextNode(part)); return; }
        const word = document.createElement('span');
        word.className = 'fish-word'; word.textContent = part;
        const slot = document.createElement('span');
        slot.className = 'fish-slot'; slot.append(word);
        fragment.append(slot); words.push(word);
      });
      node.replaceWith(fragment);
    });
  });
  const active = new Map();
  function swim(word, direction, delay = 0) {
    if (reduced.matches || active.has(word)) return;
    const distance = direction * Math.min(6, word.getBoundingClientRect().height * .24);
    const animation = word.animate([
      { transform:'translate(0,0)' },
      { transform:`translate(${distance}px,-2px)`, offset:.25 },
      { transform:`translate(${distance * .7}px,2px)`, offset:.55 },
      { transform:`translate(${distance * .3}px,-1px)`, offset:.78 },
      { transform:'translate(0,0)' }
    ], { duration:950, delay, easing:'ease-in-out' });
    active.set(word, animation);
    animation.onfinish = animation.oncancel = () => active.delete(word);
  }
  hero.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || reduced.matches) return;
    words.forEach(word => {
      const rect = word.getBoundingClientRect();
      const dx = rect.left + rect.width / 2 - event.clientX;
      const dy = rect.top + rect.height / 2 - event.clientY;
      if (Math.hypot(dx, dy) < 62) swim(word, dx < 0 ? -1 : 1);
    });
  }, { passive:true });
  function school() {
    if (!touch.matches || reduced.matches || document.hidden) return;
    const bounds = hero.getBoundingClientRect();
    if (bounds.bottom < 0 || bounds.top > innerHeight) return;
    words.forEach((word, index) => swim(word, index % 2 ? 1 : -1, index * 25));
  }
  let timer;
  function configure() {
    clearInterval(timer);
    if (reduced.matches) active.forEach(animation => animation.cancel());
    else if (touch.matches) timer = setInterval(school, 5500);
  }
  reduced.addEventListener('change', configure);
  touch.addEventListener('change', configure);
  configure();
})();
