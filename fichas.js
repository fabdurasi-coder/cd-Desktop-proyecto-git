// Carrusel de frases y fichas de producto mediante enlaces locales.
(() => {
  const track = document.getElementById('frasePista');
  const viewport = document.getElementById('fraseVentana');
  const dots = document.getElementById('frasePuntos');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let current = 0, timer;
  const slides = [...track.children];
  const buttons = slides.map((_, index) => {
    const button = document.createElement('button');
    button.type = 'button'; button.setAttribute('aria-label', 'Frase ' + (index + 1));
    button.addEventListener('click', () => { go(index); restart(); });
    dots.append(button); return button;
  });
  function go(index) {
    current = (index + slides.length) % slides.length;
    viewport.scrollTo({left:current * viewport.clientWidth, behavior:reduced.matches ? 'instant' : 'smooth'});
    buttons.forEach((button, i) => button.setAttribute('aria-current', String(i === current)));
  }
  function restart() {
    clearInterval(timer);
    if (!reduced.matches && !document.hidden) timer = setInterval(() => go(current + 1), 4000);
  }
  viewport.addEventListener('scroll', () => {
    if (!viewport.clientWidth) return;
    current = Math.round(viewport.scrollLeft / viewport.clientWidth);
    buttons.forEach((button, i) => button.setAttribute('aria-current', String(i === current)));
  }, {passive:true});
  viewport.addEventListener('touchstart', () => clearInterval(timer), {passive:true});
  viewport.addEventListener('touchend', restart, {passive:true});
  viewport.addEventListener('touchcancel', restart, {passive:true});
  document.addEventListener('visibilitychange', restart);
  reduced.addEventListener('change', restart);
  go(0); restart();

  const page = document.getElementById('fichaProducto');
  const content = document.getElementById('fichaContenido');
  const back = document.getElementById('cerrarFicha');
  const make = (tag, text) => { const el = document.createElement(tag); if (text != null) el.textContent = text; return el; };
  const bag = p => normalizarNombre((p.category || '') + ' ' + p.name).includes('bolso');
  const descripciones = {
    bolsototebeigechampana: 'Cuero con textura, suave al tacto y con cuerpo. Asas champaña que le dan luz, sin perder lo clásico. Compacta, liviana y fácil de llevar en el brazo. Cuero vacuno nacional | Hecho a mano en Cali.',
    bolsonegrohebilla: 'Estructura firme, líneas limpias y diseño definido. Hebilla frontal que le da carácter, sin perder lo clásico. Asa corta + correa larga. Se lleva en la mano o cruzado. Cuero vacuno nacional | Hecho a mano en Cali.',
    bolsobasketbeigechampana: 'Combinación de dos tonos, líneas suaves y forma compacta. Cuero con textura que le da cuerpo y se siente al tacto. Correa larga para llevarlo al hombro o cruzado. Cuero vacuno nacional | Hecho a mano en Cali.',
    bolsototegris: 'Forma alta y alargada, líneas limpias y estructura firme. Asas largas para llevarlo al hombro, cómodo y con presencia. Cuero con textura, suave al tacto y con cuerpo. Cuero vacuno nacional | Hecho a mano en Cali.',
    bolsofloralverdeesmeralda: 'Estampado floral con centro en cuero azul, pieza única y con carácter. Foidrma compacta, asa corta para llevar en la mano o en el brazo. Cuero con textura, suave al tacto y con cuerpo. Cuero vacuno nacional | Hecho a mano en Cali.',
    bolsobasketrayascafe: 'Combinación de cuero liso y rayas, pieza con carácter y textura. Forma tipo balde, amplia y cómoda, con asa para llevar al hombro. Cuero vacuno nacional | Hecho a mano en Cali.'
  };
  let missingProduct = false;
  function show() {
    const match = location.hash.match(/^#producto\/(.+)$/);
    const wasViewing = document.body.classList.contains('viendo-ficha');
    document.body.classList.remove('viendo-ficha'); page.hidden = true;
    if (!match) {
      if (wasViewing) requestAnimationFrame(() => {
        const target = document.getElementById(location.hash.slice(1) || 'inicio');
        if (target) target.scrollIntoView();
      });
      return;
    }
    let id;
    try { id = decodeURIComponent(match[1]); } catch { return; }
    const p = fichasNairos.find(item => item.idFicha === id);
    content.replaceChildren();
    document.body.classList.add('viendo-ficha'); page.hidden = false;
    missingProduct = !p;
    if (!p) { content.append(make('p', 'No encontramos este producto. Vuelve al catálogo.')); return; }
    const photos = [...new Set([p.photo, ...(Array.isArray(p.photos) ? p.photos : [])].filter(Boolean))];
    const gallery = make('div'); gallery.className = 'ficha-fotos';
    const main = make('img'); main.alt = p.name;
    if (photos.length) { main.src = fotoLigera(photos[0]); gallery.append(main); }
    if (photos.length > 1) {
      const thumbs = make('div'); thumbs.className = 'ficha-miniaturas';
      photos.forEach((src, i) => {
        const button = make('button'); button.type = 'button'; button.setAttribute('aria-label', 'Foto ' + (i + 1));
        const img = make('img'); img.src = fotoLigera(src); img.alt = '';
        button.append(img); button.onclick = () => { main.src = fotoLigera(src); }; thumbs.append(button);
      }); gallery.append(thumbs);
    }
    if (!photos.length && p.supabaseld) getImage(p.supabaseld).then(src => { if (src) { main.src = src; gallery.prepend(main); } });
    const info = make('div'); info.className = 'ficha-info';
    info.append(make('h1', p.name));
    const price = p.price != null && Number(p.price) > 0 ? '$' + formatoCop.format(Number(p.price)) : '';
    const priceLabel = make('p', price || 'Precio por confirmar');
    priceLabel.className = 'ficha-precio'; info.append(priceLabel);
    const description = p.description || descripciones[normalizarNombre(p.name)];
    if (description) info.append(make('p', description));
    else if (!bag(p)) info.append(make('p', 'Calzado NAIROS en talla a escoger.'));
    const form = make('form');
    let size;
    if (!bag(p)) {
      const label = make('label', 'Talla de calzado');
      size = make('select'); size.required = true;
      const empty = make('option', 'Escoge tu talla'); empty.value = ''; size.append(empty);
      for (let n = 35; n <= 45; n++) { const option = make('option', String(n)); option.value = String(n); size.append(option); }
      label.append(size); form.append(label);
    }
    const label = make('label', 'A su gusto');
    const preference = make('textarea'); preference.rows = 3; preference.placeholder = 'Escribe el color o detalle que quieres';
    label.append(preference); form.append(label);
    const submit = make('button', 'Hacer mi pedido'); submit.type = 'submit'; submit.className = 'ficha-pedido'; form.append(submit);
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const message = ['Hola NAIROS, quiero pedir ' + p.name, price ? 'Precio: ' + price + ' COP' : 'Precio por confirmar', size ? 'Talla: ' + size.value : '', preference.value.trim() ? 'A su gusto: ' + preference.value.trim() : ''].filter(Boolean).join('\n');
      window.NAIROSFormularioPedido?.(message);
    });
    info.append(form); content.append(gallery, info);
    window.scrollTo(0, 0);
  }
  back.addEventListener('click', () => { location.hash = 'catalogo'; });
  window.addEventListener('hashchange', show);
  window.addEventListener('nairos-products-rendered', () => {
    if (missingProduct && location.hash.startsWith('#producto/')) show();
  });
  show();
})();
