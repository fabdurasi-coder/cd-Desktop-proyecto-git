// Solo muestra las filas recibidas de Supabase para las secciones públicas.
(() => {
  const render = (sectionId, gridId, rows, kind) => {
    const section = document.getElementById(sectionId);
    const grid = document.getElementById(gridId);
    grid.replaceChildren();
    for (const row of rows) {
      const card = document.createElement('article');
      const title = kind === 'lanzamiento' ? row.nombre : row.titulo;
      if (row.foto_url) {
        try {
          const url = new URL(row.foto_url, location.href);
          if (['https:', 'http:'].includes(url.protocol) || (location.protocol === 'file:' && url.protocol === 'file:')) {
            const photo = document.createElement('div'); photo.className = 'public-photo';
            const img = document.createElement('img'); img.src = url.href; img.alt = title || '';
            img.loading = 'lazy'; img.decoding = 'async'; photo.append(img); card.append(photo);
          }
        } catch { /* Una foto inválida no impide mostrar la tarjeta. */ }
      }
      const heading = document.createElement('h3'); heading.textContent = title || ''; card.append(heading);
      if (row.descripcion) {
        const description = document.createElement('p'); description.textContent = row.descripcion; card.append(description);
      }
      grid.append(card);
    }
    section.hidden = rows.length === 0;
  };
  const update = data => {
    render('lanzamientos-publicos','lanzamientosGrid',data.lanzamientos,'lanzamiento');
    render('promociones-publicas','promocionesGrid',data.promociones,'promocion');
  };
  window.addEventListener('nairos-novedades-publicas', event => update(event.detail));
  if (window.NAIROSNovedadesPublicas) update(window.NAIROSNovedadesPublicas);
})();
