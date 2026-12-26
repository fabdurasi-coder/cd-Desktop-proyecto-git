// Vitrina pública. Los datos ausentes se muestran como pendientes.
const formatoCop = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });
const whatsappVitrina = 'https://wa.me/573117932817';
const fotoLigera = src => window.NAIROS_FOTOS_WEBP?.[src] || src;
let categoriaVitrina = '';
let fichasNairos = [];
const entradaTarjetas = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('tarjeta-visible');
    entradaTarjetas.unobserve(entry.target);
  });
}, { threshold: 0.08 }) : null;
const normalizarNombre = value => String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');

function renderPublicProducts() {
  const grid = document.getElementById('publicProductGrid');
  if (!grid) return;
  const showcase = document.getElementById('showcaseGrid');
  const status = document.getElementById('catalogStatus');
  const base = [...document.querySelectorAll('#catalogoEstatico article, #publicCatalog .featured-card')].map(card => ({
    name: card.querySelector('h3')?.textContent.trim(),
    photo: card.querySelector('img')?.getAttribute('src') || '',
    price: Number((card.querySelector('p')?.textContent || '').replace(/\D/g, '')) || null
  })).filter(p => p.name);
  const remaining = [...products];
  const entries = base.map(item => {
    const index = remaining.findIndex(p => normalizarNombre(p.name) === normalizarNombre(item.name));
    if (index < 0) return item;
    const p = remaining.splice(index, 1)[0];
    return { ...item, ...p, photo: p.remotePhoto || item.photo };
  });
  remaining.forEach(p => entries.push({ ...p, photo: p.remotePhoto || '' }));
  const visible = entries.filter(p => {
    const category = normalizarNombre(p.category || (normalizarNombre(p.name).includes('bolso') ? 'bolsos' : 'calzado'));
    return !categoriaVitrina || category.includes(categoriaVitrina) || (categoriaVitrina === 'bolsos' && normalizarNombre(p.name).includes('bolso'));
  });
  fichasNairos = entries.map(p => ({...p, idFicha: normalizarNombre(p.code || p.name)}));
  const card = p => {
    const article = document.createElement('article');
    const idFicha = normalizarNombre(p.code || p.name);
    article.classList.add('producto-enlace');
    article.addEventListener('click', event => {
      if (event.target.closest('a,button,input,select')) return;
      location.hash = 'producto/' + encodeURIComponent(idFicha);
    });
    const photoBox = document.createElement('div');
    photoBox.className = 'public-photo';
    const addPhoto = src => {
      const img = document.createElement('img');
      img.src = fotoLigera(src); img.alt = p.name; img.loading = 'lazy'; img.decoding = 'async';
      photoBox.replaceChildren(img);
      if (!photoBox.isConnected && !photoBox.parentNode) article.prepend(photoBox);
    };
    if (p.photo) {
      addPhoto(p.photo);
    } else if (p.id) {
      getImage(p.id).then(src => {
        if (!src) return;
        addPhoto(src);
      });
    }
    const title = document.createElement('h3');
    const detailLink = document.createElement('a');
    detailLink.href = '#producto/' + encodeURIComponent(idFicha); detailLink.textContent = p.name;
    title.append(detailLink); article.append(title);
    const price = document.createElement('p'); price.className = 'public-price';
    if (p.price != null && Number(p.price) > 0) {
      price.textContent = '$' + formatoCop.format(Number(p.price)); article.append(price);
    }
    const details = document.createElement('div'); details.className = 'product-details';
    const category = normalizarNombre(p.category || (p.name.includes('Bolso') ? 'bolsos' : 'calzado'));
    const isBag = category.includes('bolso');
    const display = value => Array.isArray(value) ? value.join(', ') : String(value || '').trim();
    const fields = [
      'Referencia: ' + (p.code || 'Pendiente'),
      'Colores: ' + (display(p.colors || p.color) || 'Pendiente'),
      ...(isBag ? ['Tamaño: ' + (display(p.size || p.tamano) || 'Pendiente')] : ['Tallas: ' + (display(p.sizes || p.tallas) || 'Pendiente')]),
      'Estado: ' + (p.units == null || p.units === '' ? 'Pendiente' : Number(p.units) > 0 ? 'Disponible' : 'Agotado')
    ];
    fields.filter(field => !/pendiente/i.test(field)).forEach(field => { const line = document.createElement('span'); line.textContent = field; details.append(line); });
    if (details.childElementCount) article.append(details);
    const link = document.createElement('a'); link.className = 'ver-producto';
    link.textContent = 'Ver producto';
    link.href = '#producto/' + encodeURIComponent(idFicha); article.append(link);
    return article;
  };
  const fill = (container, list) => {
    const cards = list.map(card);
    container.replaceChildren(...cards);
    cards.forEach((element, index) => {
      element.style.setProperty('--orden-tarjeta', index % 3);
      if (entradaTarjetas) {
        element.classList.add('tarjeta-entrada');
        entradaTarjetas.observe(element);
      }
    });
  };
  fill(grid, visible);
  fill(showcase, entries.slice(0, 3));
  status.textContent = visible.length ? '' : 'No hay productos para mostrar en esta categoría.';
  window.dispatchEvent(new Event('nairos-products-rendered'));
}

document.querySelectorAll('[data-category]').forEach(link => link.addEventListener('click', () => {
  categoriaVitrina = link.dataset.category;
  renderPublicProducts();
}));

const media = [
  ...(window.NAIROS_FOTOS_GALERIA || []).map(src => ({src, type:'image'})),
  ...['7.18.18','7.18.52','7.20.33','7.22.09'].map(time => ({src:'imagenes/WhatsApp Video 2026-12-25 at ' + time + ' PM.mp4', type:'video'}))
];
const viewer = document.getElementById('mediaViewer');
const stage = document.getElementById('mediaStage');
let mediaIndex = 0;
function showMedia(index) {
  mediaIndex = (index + media.length) % media.length;
  const item = media[mediaIndex];
  const element = document.createElement(item.type === 'video' ? 'video' : 'img');
  element.src = item.type === 'video' ? item.src : fotoLigera(item.src);
  if (item.type === 'video') { element.controls = true; element.autoplay = true; element.playsInline = true; }
  else element.alt = 'Foto NAIROS ' + (mediaIndex + 1);
  stage.replaceChildren(element);
  if (!viewer.open) viewer.showModal();
}
media.forEach((item, index) => {
  const button = document.createElement('button'); button.type = 'button'; button.className = 'media-tile';
  button.setAttribute('aria-label', (item.type === 'video' ? 'Abrir reel ' : 'Abrir foto ') + (index + 1));
  if (item.type === 'video') {
    const cover = document.createElement('img'); cover.src = window.NAIROS_PORTADAS_REELS?.[item.src] || ''; cover.alt = ''; cover.loading = 'lazy'; cover.decoding = 'async'; button.append(cover);
    const badge = document.createElement('span'); badge.textContent = '▶ Reel'; button.append(badge);
  } else { const img = document.createElement('img'); img.src = fotoLigera(item.src); img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; button.append(img); }
  button.addEventListener('click', () => showMedia(index));
  document.getElementById('mediaGrid').append(button);
});
document.getElementById('mediaClose').onclick = () => viewer.close();
document.getElementById('mediaPrev').onclick = () => showMedia(mediaIndex - 1);
document.getElementById('mediaNext').onclick = () => showMedia(mediaIndex + 1);
viewer.addEventListener('close', () => stage.replaceChildren());
viewer.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft') showMedia(mediaIndex - 1);
  if (event.key === 'ArrowRight') showMedia(mediaIndex + 1);
});
let touchStart = 0;
stage.addEventListener('touchstart', event => { touchStart = event.changedTouches[0].screenX; }, {passive:true});
stage.addEventListener('touchend', event => {
  const delta = event.changedTouches[0].screenX - touchStart;
  if (Math.abs(delta) > 60) showMedia(mediaIndex + (delta < 0 ? 1 : -1));
}, {passive:true});

document.querySelectorAll('[data-policy]').forEach(button => button.onclick = event => {
  event.preventDefault();
  document.getElementById('policyTitle').textContent = button.dataset.policy;
  document.getElementById('policyDialog').showModal();
});
document.querySelectorAll('[data-close-dialog]').forEach(button => button.onclick = () => button.closest('dialog').close());
const officeDialog = document.getElementById('officeDialog');
const officeAccess = document.getElementById('adminAccess');
document.getElementById('officeLoginSlot').append(officeAccess);
let officeEnabled = false;
let pendingOffice = '';
document.addEventListener('nairos-session', event => {
  officeEnabled = event.detail.enabled;
  document.getElementById('officeSections').hidden = !officeEnabled;
  if (officeEnabled && officeDialog.open) {
    officeDialog.close();
    const section = document.getElementById(pendingOffice);
    if (section) { section.hidden = false; section.scrollIntoView({behavior:'smooth'}); }
    pendingOffice = '';
  }
});
document.querySelectorAll('[data-office]').forEach(link => link.addEventListener('click', event => {
  event.preventDefault();
  document.getElementById('menuPanel').close();
  const target = link.dataset.office;
  pendingOffice = target === 'oficina' ? '' : target;
  if (!officeEnabled || target === 'oficina') { officeDialog.showModal(); return; }
  const section = document.getElementById(target);
  if (section) { section.hidden = false; section.scrollIntoView({behavior:'smooth'}); }
}));
document.querySelectorAll('[data-section]').forEach(button => button.onclick = () => {
  if (!officeEnabled) return;
  officeDialog.close();
  const section = document.getElementById(button.dataset.section);
  if (section) { section.hidden = false; section.scrollIntoView({behavior:'smooth'}); }
});
