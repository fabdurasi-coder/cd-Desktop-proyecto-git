(() => {
  const panel = document.getElementById('admPanel');
  document.querySelectorAll('[data-open-adm]').forEach(button => {
    button.addEventListener('click', () => panel.showModal());
  });
  panel?.querySelector('[data-close-adm]')?.addEventListener('click', () => panel.close());
  panel?.addEventListener('click', event => { if (event.target === panel) panel.close(); });
  if (panel && location.hash === '#adm') {
    panel.showModal();
    history.replaceState(null, '', location.pathname + location.search);
  }
  panel?.querySelectorAll('[data-adm-section]').forEach(button => {
    button.type = 'button';
    button.addEventListener('click', () => {
      const detail = document.getElementById('admDetalle');
      if (button.dataset.admSection === 'Oficina' && window.NAIROSRutas) {
        window.NAIROSRutas.abrir('oficina'); return;
      }
      const section = {Promociones:'promociones', Clientes:'clientes'}[button.dataset.admSection];
      if (section && window.NAIROSRutas) {
        if (!officeEnabled) {
          window.NAIROSRutas.abrir(section);
          return;
        }
        panel.close();
        const view = document.getElementById(section);
        view.hidden = false; view.scrollIntoView({behavior:'smooth'});
        return;
      }
      detail.textContent = button.dataset.admSection + ' · Estructura preparada. Contenido pendiente de aprobación.';
      detail.hidden = false;
    });
  });
  const form = document.getElementById('buzonForm');
  form?.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const message = ['Hola NAIROS, tengo ' + (data.get('tipo') === 'Reclamo' ? 'un reclamo' : 'una sugerencia'),
      'Nombre: ' + String(data.get('nombre')).trim(),
      'WhatsApp: ' + String(data.get('telefono')).trim(),
      'Mensaje: ' + String(data.get('mensaje')).trim()].join('\n');
    window.open('https://wa.me/573117932817?text=' + encodeURIComponent(message), '_blank', 'noopener');
  });
})();
