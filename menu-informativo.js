(() => {
  const open = document.getElementById('menuOpen');
  const panel = document.getElementById('menuPanel');
  open.addEventListener('click', () => {
    panel.showModal();
    open.setAttribute('aria-expanded', 'true');
  });
  document.getElementById('menuClose').addEventListener('click', () => panel.close());
  panel.addEventListener('click', event => { if (event.target === panel) panel.close(); });
  panel.addEventListener('close', () => open.setAttribute('aria-expanded', 'false'));
})();
