window.NAIROS_DEFAULT_IMAGE = "imagenes/00-portada-principal.jpg";

// NAIROS: se conservan las claves existentes para mantener clientes, promociones y lanzamientos.
const STORAGE_KEY = 'gestion-datos-comercio-clientes-v1';
const NETWORK_KEY = 'gestion-datos-comercio-red-v1';
const PRODUCTS_KEY = 'nairos-products-v1';
const ASSETS_DB = 'nairos-images-v1';
const WHATSAPP_URL = 'https://wa.me/573175941877';
const WHATSAPP_TEXT = 'Hola NAIROS, quiero información';
const SOCIAL = {
  instagram: 'https://instagram.com/rinconduque',
  facebook: 'https://facebook.com/jhonnairo.rinconduque',
  whatsapp: WHATSAPP_URL,
  telegram: 'https://t.me/NAIROS',
  tiktok: 'https://www.tiktok.com/@rinconduque'
};
const STOCK_PHOTO = window.NAIROS_DEFAULT_IMAGE;
const heroPhoto = document.querySelector('.hero-photo');

const money = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });
const safe = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const $ = (selector) => document.querySelector(selector);

function readJson(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; }
  catch { return fallback; }
}
function writeJson(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
function makeId(prefix) { return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; }
function getAppLink(section) {
  const link = new URL(window.location.href);
  link.hash = section || 'inicio';
  return link.href;
}
function formatDate(value, options = { day: 'numeric', month: 'long', year: 'numeric' }) {
  if (!value) return '';
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('es-CO', options);
}
function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('visible'), 2300);
}

let clients = (Array.isArray(readJson(STORAGE_KEY, [])) ? readJson(STORAGE_KEY, []) : []).map((client) => ({
  ...client,
  frequency: Number(client.frequency ?? 0),
  lastPurchase: Number(client.lastPurchase ?? 0),
  interests: client.interests || '',
  sharing: client.sharing === true || client.sharing === 'yes' || client.sharing === 'sí'
}));
const savedNetwork = readJson(NETWORK_KEY, {});
let settings = { earlyAccessThreshold: Number(savedNetwork.earlyAccessThreshold ?? 150000) };
let promotions = Array.isArray(savedNetwork.promotions) ? savedNetwork.promotions : [];
let launches = Array.isArray(savedNetwork.launches) ? savedNetwork.launches : [];
let products = Array.isArray(readJson(PRODUCTS_KEY, [])) ? readJson(PRODUCTS_KEY, []) : [];
let lastSearchedClient = null;
let activePromoIndex = 0;
let promoTimer = null;
const imageUrlCache = new Map();

function saveClients() { writeJson(STORAGE_KEY, clients); }
function saveNetwork() { writeJson(NETWORK_KEY, { ...settings, promotions, launches }); }
function saveProducts() { writeJson(PRODUCTS_KEY, products); }

// Entrada compartida por inventario y la publicación desde Calidad.
async function guardarProductoCatalogo(product, file) {
  if (products.some(item => String(item.code).toLowerCase() === product.code.toLowerCase())) {
    throw new Error('El código ya existe en el catálogo.');
  }
  if (file?.size) await saveImage(product.id, file);
  products.push(product);
  saveProducts();
  renderInventory();
  await renderCatalog();
  await renderPromotions();
}

let dbPromise;
function openAssetsDb() {
  if (!('indexedDB' in window)) return Promise.reject(new Error('No se puede guardar la foto en este navegador.'));
  if (!dbPromise) dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(ASSETS_DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('images', { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}
async function saveImage(id, file) {
  if (!file) return;
  const db = await openAssetsDb();
  await new Promise((resolve, reject) => {
    const transaction = db.transaction('images', 'readwrite');
    transaction.objectStore('images').put({ id, blob: file });
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
  });
  if (imageUrlCache.has(id)) URL.revokeObjectURL(imageUrlCache.get(id));
  imageUrlCache.delete(id);
}
async function getImage(id) {
  if (!id) return '';
  if (imageUrlCache.has(id)) return imageUrlCache.get(id);
  try {
    const db = await openAssetsDb();
    const record = await new Promise((resolve, reject) => {
      const request = db.transaction('images', 'readonly').objectStore('images').get(id);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    if (!record?.blob) return '';
    const url = URL.createObjectURL(record.blob);
    imageUrlCache.set(id, url);
    return url;
  } catch { return ''; }
}

function clientTier(client) {
  const frequent = Number(client.frequency || 0) >= 3;
  return frequent && Number(client.lastPurchase || 0) > settings.earlyAccessThreshold ? 'VIP' : frequent ? 'Frecuente' : 'Nuevo';
}
function nthWeekday(year, month, weekday, occurrence) {
  const first = new Date(year, month, 1);
  return new Date(year, month, 1 + ((weekday - first.getDay() + 7) % 7) + (occurrence - 1) * 7);
}
function commercialDates() {
  const today = new Date();
  const dates = [];
  for (const year of [today.getFullYear(), today.getFullYear() + 1]) {
    dates.push({ name: 'Día de la Madre', date: nthWeekday(year, 4, 0, 2), idea: 'prepara una selección de regalos y accesorios en cuero' });
    dates.push({ name: 'Día del Padre', date: nthWeekday(year, 5, 0, 3), idea: 'destaca billeteras, cinturones y accesorios para regalar' });
    dates.push({ name: 'Amor y Amistad', date: nthWeekday(year, 8, 6, 3), idea: 'ofrece opciones de regalo y detalles en cuero' });
    const thanksgiving = nthWeekday(year, 10, 4, 4);
    dates.push({ name: 'Black Friday', date: new Date(year, 10, thanksgiving.getDate() + 1), idea: 'presenta una selección especial con unidades limitadas' });
    dates.push({ name: 'Temporada de Navidad', date: new Date(year, 11, 1), idea: 'inspira regalos y compras de fin de año' });
  }
  return dates.filter(({ date }) => date >= new Date(today.getFullYear(), today.getMonth(), today.getDate())).sort((a, b) => a.date - b.date);
}

function renderClients() {
  $('#totalClients').textContent = clients.length;
  $('#sharingClients').textContent = clients.filter((client) => client.sharing).length;
  const average = clients.length ? clients.reduce((sum, client) => sum + Number(client.frequency || 0), 0) / clients.length : null;
  $('#averageFrequency').textContent = average === null ? '—' : average.toFixed(1).replace('.', ',');
  $('#listCount').textContent = clients.length;
  const rows = $('#clientRows');
  if (!clients.length) { rows.innerHTML = '<tr class="empty-row"><td colspan="4">Aún no hay clientes.</td></tr>'; return; }
  rows.innerHTML = [...clients].reverse().map((client) => `<tr><td class="client-name">${safe(client.name)}</td><td>${safe(client.id)}</td><td class="gold-text">${Number(client.frequency || 0)}</td><td><span class="share-pill ${client.sharing ? 'yes' : 'no'}">${client.sharing ? '✓ Sí' : '— No'}</span></td></tr>`).join('');
}

let publicCollection = '';
function productMatches(product, search) {
  const query = search.trim().toLocaleLowerCase('es');
  return !query || [product.name, product.code, product.category, product.color, product.description].some((part) => String(part || '').toLocaleLowerCase('es').includes(query));
}
const fechasProductoRemotas = new Map();
function avisoFotoProducto(product, ahora = Date.now()) {
  const data = fechasProductoRemotas.get(String(product.code).toLowerCase()) || product;
  const fecha = data.foto_actualizada_en || data.fecha_actualizacion_foto || data.foto_updated_at ||
    data.updated_at || data.actualizado_en || data.fecha_actualizacion || data.creado_en;
  const tiempo = fecha ? Date.parse(fecha) : NaN;
  if (!Number.isFinite(tiempo) || tiempo > ahora) return '';
  const dias = (ahora - tiempo) / 86400000;
  if (dias >= 60) return '<span class="foto-aviso foto-vieja">Foto vieja</span>';
  if (dias >= 30) return '<span class="foto-aviso foto-renovar">Foto por renovar</span>';
  return '';
}
function renderInventory() {
  const search = $('#inventorySearch').value;
  const visible = [...products].filter((product) => productMatches(product, search));
  const rows = $('#productRows');
  if (!visible.length) rows.innerHTML = `<tr class="empty-row"><td colspan="7">${products.length ? 'No hay productos que coincidan con la búsqueda.' : 'Aún no hay productos. Agrega el primero arriba.'}</td></tr>`;
  else rows.innerHTML = visible.map((product) => `<tr class="${Number(product.units) <= 3 ? 'low-stock-row' : ''}"><td class="client-name">${safe(product.name)} ${avisoFotoProducto(product)}</td><td>${safe(product.code)}</td><td>${safe(product.category)}</td><td>$${money.format(Number(product.price))}</td><td>${Number(product.units)}</td><td>${Number(product.units) <= 3 ? '<span class="stock-pill low">Pocas unidades</span>' : '<span class="stock-pill ok">Disponible</span>'}</td><td><span class="quantity-controls"><button type="button" data-stock="-1" data-id="${safe(product.id)}" aria-label="Restar unidad">−</button><button type="button" data-stock="1" data-id="${safe(product.id)}" aria-label="Sumar unidad">＋</button></span></td></tr>`).join('');
  const lowCount = products.filter((product) => Number(product.units) <= 3).length;
  const alert = $('#stockAlert');
  alert.classList.toggle('has-alert', lowCount > 0);
  alert.textContent = lowCount ? `⚠ ${lowCount} producto${lowCount === 1 ? '' : 's'} con 3 unidades o menos` : '✓ Todo en orden';
}

function shareLinks(type, id, message, section) {
  const appLink = getAppLink(section);
  const completeText = `${message}\n${appLink}`;
  const wa = `${SOCIAL.whatsapp}?text=${encodeURIComponent(completeText)}`;
  const fb = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(appLink)}&quote=${encodeURIComponent(message)}`;
  const tg = `https://t.me/share/url?url=${encodeURIComponent(appLink)}&text=${encodeURIComponent(message)}`;
  return `<div class="card-share" aria-label="Compartir ${type}">
    <a href="${wa}" target="_blank" rel="noopener" class="share-action wa-share">WhatsApp</a>
    <a href="${fb}" target="_blank" rel="noopener" class="share-action">Facebook</a>
    <a href="${tg}" target="_blank" rel="noopener" class="share-action">Telegram</a>
    <button type="button" class="share-action" data-copy-link="${safe(section)}">Copiar enlace</button>
    <a href="${SOCIAL.facebook}" target="_blank" rel="noopener" class="share-action profile-share">Perfil Facebook ↗</a>
    <a href="${SOCIAL.instagram}" target="_blank" rel="noopener" class="share-action profile-share">Instagram ↗</a>
    <a href="${SOCIAL.tiktok}" target="_blank" rel="noopener" class="share-action profile-share">TikTok ↗</a>
  </div>`;
}

const sizeOptions = Array.from({ length: 11 }, (_, index) => index + 35);
document.querySelectorAll('#publicCatalog .featured-card').forEach((card) => {
  const title = card.querySelector('h3');
  if (title.textContent.trim() === 'NAIROS ULTRALITE') title.textContent = 'Tenis ultraliviano';
  const name = title.textContent.trim();
  const link = card.querySelector('a');
  const label = document.createElement('label');
  label.className = 'size-choice';
  label.innerHTML = `<span>Talla</span><select aria-label="Talla de ${safe(name)}"><option value="">Escoge tu talla</option>${sizeOptions.map((size) => `<option value="${size}">${size}</option>`).join('')}</select><small>Se fabrica en tu talla</small>`;
  link.before(label);
  const select = label.querySelector('select');
  link.addEventListener('click', (event) => {
    event.preventDefault();
    if (!select.value) {
      select.setCustomValidity('Escoge primero tu talla.');
      select.reportValidity();
      select.focus();
      return;
    }
    const message = `Hola NAIROS, quiero el ${name} en talla ${select.value}`;
    window.open('https://wa.me/573117932817?text=' + encodeURIComponent(message), '_blank', 'noopener');
  });
  select.addEventListener('change', () => select.setCustomValidity(''));
});

function calculateSize(length, circumference) {
  const lengths = [22, 22.7, 23.3, 24, 24.7, 25.3, 26, 26.7, 27.3, 28, 28.7];
  const nearest = lengths.reduce((best, value, index) =>
    Math.abs(value - length) < Math.abs(lengths[best] - length) ? index : best, 0);
  const volume = circumference < 23.5 ? 'angosto' : circumference <= 25.5 ? 'normal' : 'ancho';
  return { size: 35 + nearest + (volume === 'ancho' ? 0.5 : 0), volume };
}
$('#sizeCalculator').addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const length = Number(data.get('largo'));
  const circumference = Number(data.get('contorno'));
  const result = $('#sizeResult');
  result.hidden = false;
  if (length < 22 || length > 28.7) {
    result.textContent = 'El largo está fuera de la tabla disponible. Consulta tu talla por WhatsApp.';
    const link = document.createElement('a');
    link.className = 'button whatsapp-contact';
    link.href = 'https://wa.me/573117932817?text=' + encodeURIComponent('Hola NAIROS, necesito ayuda con mi talla.');
    link.textContent = 'Consultar por WhatsApp';
    link.target = '_blank';
    link.rel = 'noopener';
    result.append(link);
    return;
  }
  const { size, volume } = calculateSize(length, circumference);
  const displaySize = String(size).replace('.', ',');
  const message = `Hola NAIROS, mi talla calculada es ${displaySize}, volumen ${volume}. Largo ${length} cm, contorno ${circumference} cm, empeine ${data.get('empeine')} cm, boca ${data.get('boca')} cm.`;
  result.innerHTML = `<strong>Tu talla NAIROS: ${displaySize}, volumen ${volume}</strong><a class="button whatsapp-contact" href="https://wa.me/573117932817?text=${encodeURIComponent(message)}" target="_blank" rel="noopener">Consultar por WhatsApp</a>`;
});

async function renderCatalog() {
  if (document.documentElement.classList.contains('web-publica')) {
    queueMicrotask(renderPublicProducts);
    const query = ($('#publicSearch')?.value || '').trim().toLocaleLowerCase('es');
    const cards = [...document.querySelectorAll('#publicCatalog .featured-card')];
    let matches = 0;
    cards.forEach((card) => {
      const visible = !query || card.querySelector('h3').textContent.toLocaleLowerCase('es').includes(query);
      card.hidden = !visible;
      if (visible) matches++;
    });
    const count = $('#resultCount');
    count.hidden = !query;
    count.textContent = `${matches} ${matches === 1 ? 'pieza encontrada' : 'piezas encontradas'}`;
    let empty = $('#publicEmpty');
    if (!empty) {
      empty = document.createElement('div');
      empty.id = 'publicEmpty';
      empty.className = 'empty-card';
      $('#publicCatalog').after(empty);
    }
    empty.hidden = !query || matches > 0;
    if (!empty.hidden) {
      empty.innerHTML = `<p>No encontramos esa pieza, pregúntanos por WhatsApp</p><a class="button whatsapp-contact" href="https://wa.me/573117932817?text=${encodeURIComponent('Hola NAIROS, consulto por ' + query)}" target="_blank" rel="noopener">Preguntar por WhatsApp</a>`;
    }
    return;
  }
  const grid = $('#catalogGrid');
  const query = $('#publicSearch')?.value || '';
  const visibleProducts = products.filter((product) => productMatches(product, query) && (!publicCollection || publicCollection === 'esencial' || String(product.category || '').toLocaleLowerCase('es').includes(publicCollection === 'bolsos' ? 'bolso' : 'calzado')));
  const count = $('#resultCount');
  count.hidden = !query.trim();
  count.textContent = `${visibleProducts.length} ${visibleProducts.length === 1 ? 'pieza encontrada' : 'piezas encontradas'}`;
  if (!visibleProducts.length) {
    grid.innerHTML = query.trim()
      ? `<div class="empty-card"><p>No encontramos esa pieza, pregúntanos por WhatsApp</p><a class="button gold-button" href="https://wa.me/573175941877?text=${encodeURIComponent('Hola NAIROS, pregunto por esta pieza: ' + query.trim())}" target="_blank" rel="noopener">Preguntar por WhatsApp</a></div>`
      : '<div class="empty-card">Por ahora no hay piezas disponibles para mostrar.</div>';
    return;
  }
  const cards = await Promise.all(visibleProducts.map(async (product) => {
    const image = await getImage(product.id);
    const displayImage = image || product.remotePhoto || STOCK_PHOTO;
    const message = `Conoce ${product.name}, de nuestra categoría ${product.category}, por $${money.format(Number(product.price))} COP. Disponible en NAIROS.`;
    return `<article class="product-card"><button class="product-image image-zoom" type="button" data-zoom="${safe(displayImage)}" aria-label="Ampliar foto de ${safe(product.name)}"><img src="${safe(displayImage)}" alt="${safe(product.name)}" loading="lazy"><span class="image-label">VER DETALLE ↗</span></button><div class="product-card-info"><p class="product-category">${safe(product.category)} · NAIROS</p><h3>${safe(product.name)}</h3><p class="product-code">REF. ${safe(product.code)}</p><div class="product-card-bottom"><strong>$${money.format(Number(product.price))}</strong><span class="catalog-stock">${Number(product.units) > 0 ? 'Disponible' : 'Agotado'}</span></div>${shareLinks('producto', product.id, message, 'catalogo')}</div></article>`;
  }));
  grid.innerHTML = cards.join('');
}

function promoMessage(promotion) {
  return `${promotion.title}. ${promotion.description} Vigente hasta ${formatDate(promotion.validUntil)}.`;
}
async function promotionImage(promotion) {
  return await getImage(promotion.id) || promotion.remotePhoto || (products.length ? (await getImage(products[0].id) || products[0].remotePhoto) : '') || STOCK_PHOTO;
}
async function renderPromotions() {
  const carousel = $('#promotionCarousel');
  const dots = $('#carouselDots');
  const visiblePromotions = promotions.filter((item) => {
    const title = String(item.title || '').toLocaleLowerCase('es');
    const today = new Date();
    const localDate = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, '0'), String(today.getDate()).padStart(2, '0')].join('-');
    return !title.includes('semana del despeluque') && (!item.validUntil || item.validUntil >= localDate);
  }).map((item) => ({ ...item, title: String(item.title || '').replace(/sueco de corcho/gi, 'Zueco de corcho') }));
  $('#promociones').classList.toggle('no-public-promotions', !visiblePromotions.length);
  if (!visiblePromotions.length) {
    carousel.classList.add('is-empty');
    carousel.querySelectorAll('.carousel-arrow').forEach((arrow) => { arrow.hidden = true; });
    dots.innerHTML = '';
    carousel.querySelector('.carousel-empty').hidden = false;
    $('#promotionList').innerHTML = '<p class="empty-card">Las promociones publicadas aparecerán aquí.</p>';
    return;
  }
  carousel.classList.remove('is-empty');
  carousel.querySelectorAll('.carousel-arrow').forEach((arrow) => { arrow.hidden = visiblePromotions.length < 2; });
  activePromoIndex = ((activePromoIndex % visiblePromotions.length) + visiblePromotions.length) % visiblePromotions.length;
  const promo = visiblePromotions[activePromoIndex];
  const image = await promotionImage(promo);
  carousel.querySelector('.carousel-empty').hidden = true;
  let slide = carousel.querySelector('.promotion-slide');
  if (slide) slide.remove();
  const article = document.createElement('article');
  article.className = 'promotion-slide';
  article.innerHTML = `<button class="promo-photo image-zoom" type="button" data-zoom="${safe(image)}" aria-label="Ampliar imagen de la promoción"><img src="${safe(image)}" alt="${safe(promo.title)}" loading="lazy"></button><div class="promo-overlay"><span class="promo-tag">NAIROS · ESPECIAL</span><div><p class="promo-expiry">VÁLIDA HASTA ${safe(formatDate(promo.validUntil, { day: 'numeric', month: 'long' }).toUpperCase())}</p><h3>${safe(promo.title)}</h3><p>${safe(promo.description)}</p><button class="button promo-cta" type="button" data-copy-link="promociones">Conocer promoción <span>↗</span></button></div></div>`;
  carousel.insertBefore(article, carousel.querySelector('.carousel-arrow'));
  dots.innerHTML = visiblePromotions.map((_, index) => `<button type="button" class="carousel-dot ${index === activePromoIndex ? 'active' : ''}" data-promo-index="${index}" aria-label="Ver promoción ${index + 1}"></button>`).join('');
  $('#promotionList').innerHTML = [...visiblePromotions].reverse().map((item) => `<article class="promo-list-card"><div><strong>${safe(item.title)}</strong><small>${item.validUntil ? 'Vigente hasta ' + safe(formatDate(item.validUntil)) : ''}</small><p>${safe(item.description)}</p>${shareLinks('promoción', item.id, promoMessage(item), 'promociones')}</div></article>`).join('');
}

function renderCalendar() {
  $('#calendarList').innerHTML = commercialDates().slice(0, 5).map((event) => `<article class="calendar-item"><time>${safe(event.date.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }))}</time><div><strong>${safe(event.name)}</strong><p>${safe(event.idea)}.</p></div></article>`).join('');
}
function renderLaunches() {
  const target = $('#launchList');
  if (!launches.length) { target.innerHTML = '<p class="empty-card">Aún no hay lanzamientos programados.</p>'; return; }
  target.innerHTML = [...launches].reverse().map((launch) => `<article class="launch-card"><span class="launch-mark">N</span><div><p class="product-category">PRÓXIMAMENTE</p><h4>${safe(launch.name)}</h4><p>${safe(launch.description)}</p><small>Disponible desde ${safe(formatDate(launch.availableDate))}${launch.preorder ? ` · Reservas anticipadas desde $${money.format(Number(launch.threshold ?? settings.earlyAccessThreshold))}` : ''}</small></div></article>`).join('');
}

function customerMessage(client) {
  const tier = clientTier(client);
  const active = [...promotions].reverse().find((item) => item.validUntil >= new Date().toISOString().slice(0, 10));
  const offer = active ? `${active.title}: ${active.description}. Vigente hasta ${formatDate(active.validUntil)}.` : tier === 'VIP' ? 'Tienes 10% de descuento en tu próxima compra y acceso anticipado a nuevos productos.' : tier === 'Frecuente' ? 'Tienes 10% de descuento en tu próxima compra.' : 'Descubre nuestras novedades de cuero.';
  return `Hola ${client.name}, ${offer}${client.interests ? ` Creemos que te puede interesar: ${client.interests}.` : ''} ${getAppLink('catalogo')}`;
}
function leatherRecommendation(interests) {
  const source = String(interests || '').trim();
  if (!source) return '✨ Comparte nuestras novedades de bolsos, calzado y accesorios de cuero.';
  const lower = source.toLocaleLowerCase('es');
  const ideas = [];
  if (/bolso|cartera|morral|mochila/.test(lower)) ideas.push('bolsos y morrales de cuero');
  if (/zapato|calzado|bota/.test(lower)) ideas.push('calzado de cuero');
  if (/billetera/.test(lower)) ideas.push('billeteras de cuero');
  if (/cintur|correa/.test(lower)) ideas.push('cinturones de cuero');
  if (!ideas.length) ideas.push(`productos de cuero relacionados con “${source}”`);
  return `✨ Recomendaciones personalizadas: ${safe(ideas.join(', '))}.`;
}
function showClient(client) {
  lastSearchedClient = client;
  const tier = clientTier(client);
  const base = `<div class="result-header"><h3>${safe(client.name)}</h3><span class="tier-badge ${tier.toLowerCase()}">${tier}</span></div><div class="result-meta">${safe(client.id)} · ${safe(client.city)}<br>Frecuencia: ${Number(client.frequency || 0)} compras/mes · Última compra: $${money.format(Number(client.lastPurchase || 0))}<br>Intereses: ${safe(client.interests || 'No indicados')}<br>Autoriza promociones: <strong>${client.sharing ? 'Sí' : 'No'}</strong></div>`;
  if (!client.sharing) { $('#searchResult').innerHTML = `${base}<div class="offer protected">🔒 Privacidad activada — no enviamos promociones sin su autorización</div>`; return; }
  const offers = [];
  if (tier === 'Frecuente' || tier === 'VIP') offers.push('<div class="offer">🎁 Descuento del 10% en su próxima compra.</div>');
  if (tier === 'VIP') offers.push(`<div class="offer">📦 Acceso anticipado a nuevos productos y lotes especiales: compra superior a $${money.format(settings.earlyAccessThreshold)}.</div>`);
  offers.push(`<div class="offer interest-offer">${leatherRecommendation(client.interests)}</div>`);
  const next = commercialDates()[0];
  if (next) offers.push(`<div class="offer timing">🗓️ Próxima fecha estratégica: ${safe(formatDate(next.date.toISOString().slice(0, 10), { day: 'numeric', month: 'long' }))} (${safe(next.name)}). ${safe(next.idea)}.</div>`);
  offers.push(`<div class="result-share"><p class="form-kicker">MENSAJE PERSONALIZADO</p><a class="share-action wa-share" href="${WHATSAPP_URL}?text=${encodeURIComponent(customerMessage(client))}" target="_blank" rel="noopener">📲 Abrir WhatsApp</a></div>`);
  $('#searchResult').innerHTML = `${base}<div class="result-offers">${offers.join('')}</div>`;
}

async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(text);
    else {
      const temporary = document.createElement('textarea'); temporary.value = text;
      temporary.style.position = 'fixed'; temporary.style.opacity = '0'; document.body.appendChild(temporary); temporary.select();
      const copied = document.execCommand('copy'); temporary.remove(); if (!copied) throw new Error('copy unavailable');
    }
    return true;
  } catch { return false; }
}

$('#productForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const values = new FormData(form);
  const code = String(values.get('code')).trim();
  if (products.some((item) => item.code.toLocaleLowerCase() === code.toLocaleLowerCase())) { $('#productMessage').textContent = 'Ese código ya está registrado.'; return; }
  const id = makeId('product');
  const product = { id, name: String(values.get('name')).trim(), code, category: String(values.get('category')).trim(), price: Number(values.get('price')), units: Number(values.get('units')) };
  const file = values.get('photo');
  try { await guardarProductoCatalogo(product, file instanceof File ? file : null); }
  catch (error) { $('#productMessage').textContent = error.message; return; }
  form.reset(); $('#productMessage').textContent = 'Producto guardado en el inventario.';
});

$('#inventorySearch').addEventListener('input', renderInventory);
$('#productRows').addEventListener('click', (event) => {
  const button = event.target.closest('[data-stock]');
  if (!button) return;
  const product = products.find((item) => item.id === button.dataset.id);
  if (!product) return;
  product.units = Math.max(0, Number(product.units) + Number(button.dataset.stock));
  saveProducts(); renderInventory(); renderCatalog();
});

$('#clientForm').addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const values = new FormData(form);
  const id = String(values.get('id')).trim();
  if (clients.some((client) => String(client.id).toLocaleLowerCase() === id.toLocaleLowerCase())) { $('#formMessage').textContent = 'Ya existe un cliente con esa identificación.'; $('#formMessage').classList.add('error'); return; }
  clients.push({ name: String(values.get('name')).trim(), id, city: String(values.get('city')).trim(), frequency: Number(values.get('frequency')), lastPurchase: Number(values.get('lastPurchase')), interests: String(values.get('interests') || '').trim(), sharing: values.get('sharing') === 'yes', policyAccepted: true, policyAcceptedAt: new Date().toISOString() });
  saveClients(); renderClients(); form.reset(); $('#formMessage').classList.remove('error'); $('#formMessage').textContent = 'Cliente guardado correctamente.';
});
$('#searchForm').addEventListener('submit', (event) => {
  event.preventDefault();
  const id = $('#searchId').value.trim();
  const client = clients.find((item) => String(item.id).toLocaleLowerCase() === id.toLocaleLowerCase());
  if (!id) $('#searchResult').textContent = 'Escribe una identificación para buscar.';
  else if (!client) { $('#searchResult').textContent = 'No encontramos ese cliente.'; lastSearchedClient = null; }
  else showClient(client);
});

$('#thresholdInput').value = settings.earlyAccessThreshold;
$('#thresholdForm').addEventListener('submit', (event) => {
  event.preventDefault(); settings.earlyAccessThreshold = Math.max(0, Number($('#thresholdInput').value) || 0); saveNetwork();
  $('#thresholdMessage').textContent = `Monto guardado: $${money.format(settings.earlyAccessThreshold)}.`;
  if (lastSearchedClient) showClient(lastSearchedClient);
});
$('#promotionForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget; const values = new FormData(form); const id = makeId('promo');
  promotions.push({ id, title: String(values.get('title')).trim(), description: String(values.get('description')).trim(), validUntil: String(values.get('validUntil')) });
  saveNetwork();
  const file = values.get('photo');
  if (file instanceof File && file.size) { try { await saveImage(id, file); } catch { showToast('Promoción guardada; no se pudo guardar la foto.'); } }
  form.reset(); activePromoIndex = promotions.length - 1; await renderPromotions(); startPromoCarousel(); showToast('Promoción publicada.');
});
$('#launchForm').addEventListener('submit', (event) => {
  event.preventDefault(); const form = event.currentTarget; const values = new FormData(form); const optionalThreshold = String(values.get('threshold') || '').trim();
  launches.push({ id: makeId('launch'), name: String(values.get('name')).trim(), description: String(values.get('description')).trim(), availableDate: String(values.get('availableDate')), threshold: optionalThreshold ? Number(optionalThreshold) : null, preorder: values.get('preorder') === 'on' });
  saveNetwork(); renderLaunches(); form.reset(); showToast('Lanzamiento guardado.');
});

function startPromoCarousel() {
  clearInterval(promoTimer);
  if (promotions.length > 1) promoTimer = setInterval(() => { activePromoIndex = (activePromoIndex + 1) % promotions.length; renderPromotions(); }, 4000);
}
$('#promoPrev').addEventListener('click', () => { activePromoIndex--; renderPromotions(); startPromoCarousel(); });
$('#promoNext').addEventListener('click', () => { activePromoIndex++; renderPromotions(); startPromoCarousel(); });
$('#carouselDots').addEventListener('click', (event) => {
  const dot = event.target.closest('[data-promo-index]');
  if (!dot) return;
  activePromoIndex = Number(dot.dataset.promoIndex); renderPromotions(); startPromoCarousel();
});

document.addEventListener('click', async (event) => {
  const copyButton = event.target.closest('[data-copy-link]');
  if (copyButton) {
    const copied = await copyText(getAppLink(copyButton.dataset.copyLink));
    copyButton.classList.add('was-clicked');
    copyButton.textContent = copied ? 'Enlace copiado ✓' : 'No se pudo copiar';
    showToast(copied ? 'Enlace de NAIROS copiado.' : 'No se pudo copiar el enlace.');
    setTimeout(() => { copyButton.textContent = 'Copiar enlace'; copyButton.classList.remove('was-clicked'); }, 1800);
    return;
  }
  const zoom = event.target.closest('[data-zoom]');
  if (zoom) { $('#dialogImage').src = zoom.dataset.zoom; $('#imageDialog').showModal(); return; }
  if (event.target.closest('.dialog-close')) $('#imageDialog').close();
});
$('#imageDialog').addEventListener('click', (event) => { if (event.target === $('#imageDialog')) $('#imageDialog').close(); });

// El subrayado de navegación sigue a la sección visible y las animaciones respetan la preferencia del dispositivo.
$('#publicSearch')?.addEventListener('input', () => {
  publicCollection = '';
  renderCatalog();
  if ($('#publicSearch').value.trim()) {
    $('#catalogo').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }
});
$('#publicSearch')?.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') { event.preventDefault(); location.hash = 'catalogo'; }
});
const menuPanel = $('#menuPanel');
document.querySelectorAll('.hero-title span').forEach((letter) => {
  letter.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch') return;
    letter.classList.remove('letter-touch');
    void letter.offsetWidth;
    letter.classList.add('letter-touch');
  });
  letter.addEventListener('animationend', () => letter.classList.remove('letter-touch'));
});
$('#menuOpen').addEventListener('click', () => {
  menuPanel.showModal();
  $('#menuOpen').setAttribute('aria-expanded', 'true');
});
$('#menuClose').addEventListener('click', () => menuPanel.close());
menuPanel.addEventListener('click', (event) => { if (event.target === menuPanel) menuPanel.close(); });
menuPanel.addEventListener('close', () => $('#menuOpen').setAttribute('aria-expanded', 'false'));
document.querySelectorAll('[data-collection]').forEach((link) => link.addEventListener('click', () => {
  publicCollection = link.dataset.collection;
  if ($('#publicSearch')) $('#publicSearch').value = '';
  menuPanel.close();
  $('#catalogo').scrollIntoView({ behavior: 'smooth' });
  renderCatalog();
}));
document.querySelectorAll('.menu-panel a').forEach((link) => link.addEventListener('click', () => {
  menuPanel.close();
}));
const navLinks = [...document.querySelectorAll('.top-nav a, .bottom-nav a')];
const navObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) navLinks.forEach((link) => link.classList.toggle('active', link.hash === `#${entry.target.id}`));
  });
}, { rootMargin: '-35% 0px -55% 0px' });
['inicio', 'catalogo', 'promociones', 'oficio'].forEach((id) => { const element = document.getElementById(id); if (element) navObserver.observe(element); });

renderClients(); renderInventory(); renderCalendar(); renderLaunches();
renderCatalog(); renderPromotions().then(startPromoCarousel);

  

(() => {
  const PROJECT_URL = 'https://avyxdnpcvhegfjnsqrpo.supabase.co';
  const PUBLISHABLE_KEY = 'sb_publishable_HyDcM0G5Cy4CXCyteFI8kg_RoSWWeN7';
  const status = document.getElementById('connectionStatus');
  const authMessage = document.getElementById('authMessage');
  const loginForm = document.getElementById('adminLogin');
  const savedPrivateClients = Array.isArray(readJson(STORAGE_KEY, [])) ? readJson(STORAGE_KEY, []) : [];
  if (!window.supabase?.createClient) { status.textContent = 'No se pudo cargar el servicio de conexión. Revisa que haya internet.'; return; }
  const db = window.supabase.createClient(PROJECT_URL, PUBLISHABLE_KEY);
  window.NAIROSRegistrarPedido = async row => {
    const {error} = await db.from('clientes').insert(row);
    if (error) throw error;
  };
  window.NAIROSPublicarRemoto = async x => {
    if (!signedIn) return false;
    const {error} = await db.from('productos').upsert({nombre:x.name,codigo:x.code,categoria:x.category,precio:x.price,cantidad:x.units,descripcion:x.description||'',foto_url:x.remotePhoto||null},{onConflict:'codigo'});
    if (error) throw error;
    return true;
  };
  let signedIn = false;
  clients = [];
  renderClients();
  const setAdmin = (enabled, email = '') => {
    signedIn = enabled;
    document.querySelectorAll('.office-view').forEach((el) => { el.hidden = true; });
    document.dispatchEvent(new CustomEvent('nairos-session', { detail: { enabled } }));
    document.querySelectorAll('.admin-only,.admin-private').forEach((el) => el.classList.toggle('is-visible', enabled));
    document.getElementById('adminLogout').hidden = !enabled;
    document.getElementById('importLocalData').hidden = !enabled;
    loginForm.querySelector('button[type="submit"]').hidden = enabled;
    loginForm.querySelectorAll('label').forEach((label) => label.hidden = enabled);
    status.textContent = enabled ? `Sesión iniciada como ${email}.` : 'Conexión lista. Inicia sesión para administrar y ver clientes.';
  };
  const notifyError = (error) => { authMessage.textContent = error?.message || 'No se pudo completar la operación.'; authMessage.classList.add('error'); };
  const showOk = (text) => { authMessage.textContent = text; authMessage.classList.remove('error'); };
  const pull = async () => {
    const results = await Promise.allSettled([db.from('productos').select('*'), db.from('promociones').select('*'), db.from('lanzamientos').select('*')]);
    const [pr, po, la] = results.map((result) => result.status === 'fulfilled' ? result.value : { data: null, error: result.reason });
    if (Array.isArray(pr.data)) {
      fechasProductoRemotas.clear();
      pr.data.forEach(row => fechasProductoRemotas.set(String(row.codigo).toLowerCase(), row));
    }
    window.NAIROSNovedadesPublicas = {
      promociones: Array.isArray(po.data) ? po.data : [],
      lanzamientos: Array.isArray(la.data) ? la.data : []
    };
    window.dispatchEvent(new CustomEvent('nairos-novedades-publicas', { detail: window.NAIROSNovedadesPublicas }));
    // Cada sección pública puede mostrarse aunque otra no esté disponible.
    if (pr.data?.length) { const remote=pr.data.map(x => {const old=products.find(y=>String(y.code).toLowerCase()===String(x.codigo).toLowerCase());return {id:old?.id||x.id,supabaseId:x.id,name:x.nombre,code:x.codigo,category:x.categoria||'',price:x.precio==null?null:Number(x.precio),units:x.cantidad==null?null:Number(x.cantidad),color:x.color||x.colores||old?.color||'',sizes:x.tallas||old?.sizes||'',description:x.descripcion||'',remotePhoto:x.foto_url||''};}); const byCode=new Map(remote.map(x=>[String(x.code).toLowerCase(),x])); products=[...products.filter(x=>!byCode.has(String(x.code).toLowerCase())),...remote]; saveProducts(); renderInventory(); await renderCatalog(); }
    if (po.data?.length) { const remote=po.data.map(x => {const old=promotions.find(y=>y.title===x.titulo&&y.validUntil===x.fecha);return {id:old?.id||x.id,title:x.titulo,description:x.descripcion||'',validUntil:x.fecha,remotePhoto:x.foto_url||''};}); const keys=new Set(remote.map(x=>x.title+'|'+x.validUntil)); promotions=[...promotions.filter(x=>!keys.has(x.title+'|'+x.validUntil)),...remote]; saveNetwork(); await renderPromotions(); startPromoCarousel(); }
    if (la.data?.length) { const remote=la.data.map(x => ({id:x.id,name:x.nombre,description:x.descripcion||'',availableDate:x.fecha,threshold:x.umbral_reserva,preorder:Boolean(x.reservas_anticipadas)})); const keys=new Set(remote.map(x=>x.name+'|'+x.availableDate)); launches=[...launches.filter(x=>!keys.has(x.name+'|'+x.availableDate)),...remote]; saveNetwork(); renderLaunches(); }
    if (signedIn) {
      const {data, error} = await db.from('clientes').select('*'); if (error) throw error;
      const remote=(data||[]).map(x => ({id:x.cedula,name:x.nombre,city:x.ciudad||'',frequency:Number(x.compras_mes||0),lastPurchase:Number(x.ultima_compra||0),interests:x.gustos||'',sharing:Boolean(x.autoriza_promos),policyAccepted:Boolean(x.acepto_politica),policyAcceptedAt:x.fecha_aceptacion})); const byId=new Set(remote.map(x=>String(x.id).toLowerCase())); clients=[...clients.filter(x=>!byId.has(String(x.id).toLowerCase())),...remote]; saveClients(); renderClients();
    }
  };
  const exportLocal = async () => {
    for (const x of products) { const {error}=await db.from('productos').upsert({nombre:x.name,codigo:x.code,categoria:x.category,precio:x.price,cantidad:x.units,descripcion:x.description||'',foto_url:x.remotePhoto||null},{onConflict:'codigo'}); if(error) throw error; }
    for (const x of promotions) { const {data,error}=await db.from('promociones').select('id').eq('titulo',x.title).eq('fecha',x.validUntil).limit(1); if(error) throw error; if(!data.length){const r=await db.from('promociones').insert({titulo:x.title,fecha:x.validUntil,descripcion:x.description,foto_url:x.remotePhoto||null});if(r.error)throw r.error;} }
    for (const x of launches) { const {data,error}=await db.from('lanzamientos').select('id').eq('nombre',x.name).eq('fecha',x.availableDate).limit(1); if(error) throw error; if(!data.length){const r=await db.from('lanzamientos').insert({nombre:x.name,fecha:x.availableDate,descripcion:x.description,reservas_anticipadas:Boolean(x.preorder),umbral_reserva:x.threshold});if(r.error)throw r.error;} }
    for (const x of clients) { const {data,error}=await db.from('clientes').select('id').eq('cedula',String(x.id)).limit(1); if(error) throw error; const row={nombre:x.name,cedula:String(x.id),ciudad:x.city,compras_mes:x.frequency,ultima_compra:x.lastPurchase,gustos:x.interests,autoriza_promos:x.sharing,acepto_politica:Boolean(x.policyAccepted),fecha_aceptacion:x.policyAcceptedAt||new Date().toISOString()}; const r=data.length?await db.from('clientes').update(row).eq('id',data[0].id):await db.from('clientes').insert(row); if(r.error)throw r.error; }
    await pull(); showOk('Datos locales copiados a Supabase. La copia de este dispositivo se conserva.');
  };
  const saveClientRemote = async (c) => { const row={nombre:c.name,cedula:String(c.id),ciudad:c.city,compras_mes:c.frequency,ultima_compra:c.lastPurchase,gustos:c.interests,autoriza_promos:c.sharing,acepto_politica:Boolean(c.policyAccepted),fecha_aceptacion:c.policyAcceptedAt||new Date().toISOString()}; const {data,error}=await db.from('clientes').select('id').eq('cedula',String(c.id)).limit(1); if(error)throw error; const r=data.length?await db.from('clientes').update(row).eq('id',data[0].id):await db.from('clientes').insert(row); if(r.error)throw r.error; };
  loginForm.addEventListener('submit', async (e) => { e.preventDefault(); const f=new FormData(loginForm); const {data,error}=await db.auth.signInWithPassword({email:String(f.get('email')).trim(),password:String(f.get('password'))}); if(error){notifyError(error);return;} clients=savedPrivateClients.map(x=>({...x,frequency:Number(x.frequency||0),lastPurchase:Number(x.lastPurchase||0),sharing:x.sharing===true||x.sharing==='yes'||x.sharing==='sí'})); renderClients(); setAdmin(true,data.user.email); loginForm.reset(); try { await pull(); showOk('Conectado. Si tus datos anteriores están solo en este dispositivo, pulsa “Copiar datos…” una vez.'); } catch(err){notifyError(err);} });
  document.getElementById('adminLogout').addEventListener('click',async()=>{await db.auth.signOut();setAdmin(false);clients=[];renderClients();});
  document.getElementById('importLocalData').addEventListener('click',async()=>{try{showOk('Copiando y verificando datos…');await exportLocal();}catch(err){notifyError(err);}});
  const loadPublicCatalog = async () => {
    try { await pull(); }
    catch (err) { status.textContent='No se pudo leer la base. Verifica tablas, permisos y conexión.'; notifyError(err); }
  };
  loadPublicCatalog();
  db.auth.getSession().then(async({data,error})=>{if(error){notifyError(error);return;}const user=data.session?.user;if(user){clients=savedPrivateClients.map(x=>({...x,frequency:Number(x.frequency||0),lastPurchase:Number(x.lastPurchase||0),sharing:x.sharing===true||x.sharing==='yes'||x.sharing==='sí'}));renderClients();}setAdmin(Boolean(user),user?.email||'');if(user)await loadPublicCatalog();});
  db.auth.onAuthStateChange((_event,session)=>{if(!session){setAdmin(false);clients=[];renderClients();}});
  document.getElementById('clientForm').addEventListener('submit',()=>setTimeout(async()=>{if(!signedIn)return;try{await saveClientRemote(clients.at(-1));showOk('Cliente guardado en Supabase y en este dispositivo.');}catch(err){notifyError(err);}},50));
  document.getElementById('productForm').addEventListener('submit',()=>setTimeout(async()=>{if(!signedIn)return;try{const x=products.at(-1);const {error}=await db.from('productos').upsert({nombre:x.name,codigo:x.code,categoria:x.category,precio:x.price,cantidad:x.units,descripcion:x.description||'',foto_url:x.remotePhoto||null},{onConflict:'codigo'});if(error)throw error;showOk('Producto guardado en Supabase.');}catch(err){notifyError(err);}},100));
  document.getElementById('productRows').addEventListener('click',async(e)=>{const b=e.target.closest('[data-stock]');if(!b||!signedIn)return;setTimeout(async()=>{try{const x=products.find(p=>p.id===b.dataset.id);if(!x)return;const {error}=await db.from('productos').update({cantidad:x.units}).eq('codigo',x.code);if(error)throw error;}catch(err){notifyError(err);}},50);});
  document.getElementById('promotionForm').addEventListener('submit',()=>setTimeout(async()=>{if(!signedIn)return;try{const x=promotions.at(-1);const {error}=await db.from('promociones').insert({titulo:x.title,fecha:x.validUntil,descripcion:x.description});if(error)throw error;showOk('Promoción guardada en Supabase.');}catch(err){notifyError(err);}},100));
  document.getElementById('launchForm').addEventListener('submit',()=>setTimeout(async()=>{if(!signedIn)return;try{const x=launches.at(-1);const {error}=await db.from('lanzamientos').insert({nombre:x.name,fecha:x.availableDate,descripcion:x.description,reservas_anticipadas:x.preorder,umbral_reserva:x.threshold});if(error)throw error;showOk('Lanzamiento guardado en Supabase.');}catch(err){notifyError(err);}},100));
})();

// Carrusel fijo de cuero real, compatible con gestos táctiles y teclado.
(() => {
  const slides = document.getElementById('cueroSlides');
  if (!slides) return;
  const count = document.getElementById('cueroCount');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const position = () => Math.max(0, Math.min(3, Math.round(slides.scrollLeft / (slides.clientWidth + 16))));
  const update = () => { count.textContent = `${position() + 1} / 4`; };
  const go = (index) => slides.scrollTo({ left: Math.max(0, Math.min(3, index)) * (slides.clientWidth + 16), behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  document.getElementById('cueroPrev').addEventListener('click', () => go(position() - 1));
  document.getElementById('cueroNext').addEventListener('click', () => go(position() + 1));
  slides.addEventListener('scroll', update, { passive: true });
  slides.addEventListener('keydown', (event) => {
    if (event.target !== slides || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    go(position() + (event.key === 'ArrowRight' ? 1 : -1));
  });
})();
