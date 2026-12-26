// Rutas de operación del mismo NAIROS. Historial local de registros anexados.
(() => {
  const key = 'nairos-rutas-v1';
  const panel = document.getElementById('rutasPanel');
  const area = document.getElementById('rutasContenido');
  const adm = document.getElementById('admPanel');
  let requested = '';
  const materials = {
    Cuero:'dcm', Hilo:'gramos', Pegante:'volumen', Hiladilla:'metros',
    'Cola de rata':'metros', Cierres:'metros', Reata:'metros', Vivo:'metros',
    Herrajes:'unidades', Suelas:'pares'
  };
  const stages = ['Modelaje','Corte','Desbaste','Guarnición','Montaje','Acabado','Calidad y empaque'];
  const read = () => {
    const value = readJson(key, []);
    return Array.isArray(value) ? value : [];
  };
  const append = entry => {
    const log = read();
    const row = {...entry, id:makeId('ruta'), fecha:new Date().toISOString()};
    log.push(row); writeJson(key, log); return row;
  };
  const make = (tag, text, cls) => {
    const el = document.createElement(tag);
    if (text != null) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };
  const button = (label, action) => {
    const el = make('button', label); el.type = 'button'; el.onclick = action; return el;
  };
  const heading = title => { area.replaceChildren(make('h2', title)); };
  const notice = text => { const el = make('p', text, 'rutas-nota'); el.setAttribute('role','status'); area.append(el); return el; };
  const table = (headers, rows) => {
    const wrap = make('div', null, 'rutas-tabla'), t = make('table'), head = make('thead'), tr = make('tr'), body = make('tbody');
    headers.forEach(h => tr.append(make('th', h))); head.append(tr);
    rows.forEach(row => {
      const line = make('tr');
      row.forEach(value => { const cell = make('td'); if (value instanceof Node) cell.append(value); else cell.textContent = value ?? ''; line.append(cell); });
      body.append(line);
    });
    t.append(head, body); wrap.append(t); area.append(wrap);
  };
  const field = (form, label, name, options = {}) => {
    const wrap = make('label', label);
    let input;
    if (options.choices) {
      input = make('select'); const empty = make('option','Seleccionar'); empty.value = ''; input.append(empty);
      options.choices.forEach(value => { const opt = make('option', value); opt.value = value; input.append(opt); });
    } else { input = make('input'); input.type = options.type || 'text'; }
    input.name = name; input.required = Boolean(options.required);
    if (options.min != null) input.min = options.min;
    if (options.step) input.step = options.step;
    wrap.append(input); form.append(wrap); return input;
  };
  const formFor = (label, submit) => {
    const form = make('form', null, 'rutas-form');
    form.finish = () => { const b = make('button', label); b.type = 'submit'; form.append(b); area.append(form); };
    form.onsubmit = async e => {
      e.preventDefault(); if (!form.reportValidity()) return;
      const submitButton = form.querySelector('[type=submit]');
      if (submitButton) submitButton.disabled = true;
      try { await submit(Object.fromEntries(new FormData(form)), form); }
      catch (error) { notice(error.message); }
      finally { if (submitButton) submitButton.disabled = false; }
    };
    return form;
  };
  const all = type => read().filter(r => r.tipo === type);
  const date = value => new Date(value).toLocaleString('es-CO');
  const actions = (...items) => { const el = make('div', null, 'rutas-acciones'); el.append(...items); return el; };
  const note = (code, refresh) => {
    const form = formFor('Agregar nota', data => {
      append({tipo:'nota', codigo:code, quien:data.quien.trim(), nota:data.nota.trim()}); refresh();
    });
    field(form,'Quién','quien',{required:true}); field(form,'Nota nueva','nota',{required:true}); form.finish();
    notice('La nota se agrega al historial sin modificar los registros anteriores.');
  };
  function materialsPage() {
    heading('Bodega de materiales');
    const form = formFor('Agregar material', data => {
      if (!data.material || !data.proveedor.trim() || !(Number(data.cantidad) > 0)) throw new Error('Completa material, cantidad positiva y proveedor.');
      append({tipo:'material', ...data, cantidad:Number(data.cantidad), unidad:materials[data.material]}); materialsPage();
    });
    const material = field(form,'Material','material',{required:true,choices:Object.keys(materials)});
    field(form,'Nombre o referencia','referencia');
    field(form,'Color','color'); field(form,'Calibre','calibre'); field(form,'Medida o talla','medida');
    const finish = field(form,'Acabado (solo herrajes)','acabado'); finish.disabled = true;
    const presentation = field(form,'Presentación de compra','presentacion');
    const quantity = field(form,'Cantidad','cantidad',{type:'number',min:'0.000001',step:'any',required:true});
    field(form,'Proveedor','proveedor',{required:true}); field(form,'Mínimo','minimo',{type:'number',min:0,step:'any'});
    const unit = make('p','Unidad de control: —'); form.append(unit);
    material.onchange = () => {
      finish.disabled = material.value !== 'Herrajes';
      if (finish.disabled) finish.value = '';
      unit.textContent = 'Unidad de control: ' + (materials[material.value] || '—');
    };
    form.finish();
    table(['Material','Nombre o referencia','Color','Calibre','Medida o talla','Acabado','Presentación de compra','Cantidad','Unidad de control','Proveedor','Mínimo'],
      all('material').map(r => [r.material,r.referencia,r.color,r.calibre,r.medida,r.acabado,r.presentacion,r.cantidad,r.unidad,r.proveedor,r.minimo]));
  }
  function orders() { return all('orden'); }
  function deliveries(code) { return all('entrega').filter(r => r.codigo === code); }
  function productionPage(selected) {
    heading('Producción');
    if (!selected) {
      const form = formFor('Crear orden', data => {
        const prefix = data.tipoProducto, year = new Date().getFullYear();
        const prefixYear = prefix + '-' + year + '-';
        const usedCodes = [...orders().map(r => r.codigo), ...products.map(p => String(p.code || ''))];
        const sequence = Math.max(0,...usedCodes.filter(code => code.startsWith(prefixYear)).map(code => Number(code.slice(prefixYear.length)) || 0)) + 1;
        const code = prefixYear + String(sequence).padStart(3,'0');
        append({tipo:'orden',codigo:code}); productionPage(code);
      });
      field(form,'Tipo de producto','tipoProducto',{required:true,choices:['BOL','CAL']}); form.finish();
      table(['Código','Ficha de rutas'], orders().map(r => [r.codigo,button('Abrir ficha',() => productionPage(r.codigo))]));
      return;
    }
    area.append(make('h3', selected));
    const sent = deliveries(selected);
    const materialMoves = all('salida').filter(r => r.codigo === selected);
    table(['Sección','Recibió / entregó','Cuándo','Piezas'], stages.map((stage,i) => {
      const record = sent.find(r => r.etapa === i);
      return [stage,record?.quien,record ? date(record.fecha) : '',record?.piezas];
    }));
    const next = stages.findIndex((_,i) => !sent.some(r => r.etapa === i));
    if (next >= 0) {
      area.append(make('h3','Entrega de ' + stages[next]));
      const form = formFor('Registrar entrega', data => {
        const current = deliveries(selected);
        if (current.some(r => r.etapa === next) || (next > 0 && !current.some(r => r.etapa === next-1))) throw new Error('La sección anterior debe entregar primero.');
        if (!data.quien.trim() || !Number.isInteger(Number(data.piezas)) || Number(data.piezas) < 1) throw new Error('Indica responsable y piezas.');
        if (next > 0 && Number(data.piezas) > current.find(r => r.etapa === next-1).piezas) throw new Error('No puedes entregar más piezas de las recibidas.');
        append({tipo:'entrega',codigo:selected,etapa:next,quien:data.quien.trim(),piezas:Number(data.piezas)});
        productionPage(selected);
      });
      field(form,'Quién','quien',{required:true}); field(form,'Piezas','piezas',{required:true,type:'number',min:1,step:'1'}); form.finish();
    }
    area.append(make('h3','Materiales que salieron'));
    const available = all('material');
    const form = formFor('Registrar salida', data => {
      const material = available.find(r => r.id === data.material);
      const used = all('salida').filter(r => r.material === data.material).reduce((sum,r) => sum + r.cantidad,0);
      if (!material || !(Number(data.cantidad)>0) || Number(data.cantidad)>material.cantidad-used) throw new Error('La cantidad supera el material disponible.');
      append({tipo:'salida',codigo:selected,material:material.id,referencia:material.referencia||material.material,proveedor:material.proveedor,unidad:material.unidad,cantidad:Number(data.cantidad),quien:data.quien.trim()});
      productionPage(selected);
    });
    const choice = field(form,'Material registrado','material',{required:true,choices:available.map(r => r.id)});
    [...choice.options].slice(1).forEach((opt,i) => { const r=available[i]; opt.textContent=[r.material,r.referencia,r.color,r.proveedor].filter(Boolean).join(' · '); });
    field(form,'Cantidad','cantidad',{required:true,type:'number',min:'0.000001',step:'any'}); field(form,'Quién','quien',{required:true}); form.finish();
    table(['Material','Proveedor','Cantidad','Unidad','Quién','Cuándo'],materialMoves.map(r => [r.referencia,r.proveedor,r.cantidad,r.unidad,r.quien,date(r.fecha)]));
    area.append(actions(button('Historial',() => historyPage(selected)),button('Todas las órdenes',() => productionPage())));
  }
  function finishedPage() {
    heading('Bodega de producto terminado');
    const ready = orders().filter(r => deliveries(r.codigo).some(d => d.etapa === stages.length-1));
    table(['Código','Piezas de calidad','Publicación','Acciones'],ready.map(r => {
      const quality = deliveries(r.codigo).find(d => d.etapa === stages.length-1);
      const published = all('publicacion').some(p => p.codigo === r.codigo);
      return [r.codigo,quality.piezas,published?'Publicada':'',actions(...(published?[]:[button('Publicar',() => publishForm(r.codigo,quality.piezas))]),button('Trazabilidad',() => historyPage(r.codigo)))];
    }));
  }
  function publishForm(code, units) {
    heading('Publicar en Catálogo · ' + code);
    const form = formFor('Publicar', async data => {
      const info = area.querySelector('[role=status]') || notice('');
      if (all('publicacion').some(r => r.codigo === code)) { info.textContent='Ya está publicado.'; return; }
      const file = form.elements.foto.files[0];
      if (!file || !data.nombre.trim() || !data.categoria.trim() || !(Number(data.precio)>0)) { info.textContent='Completa nombre, categoría, precio y foto.'; return; }
      const product = {id:makeId('product'),name:data.nombre.trim(),code,category:data.categoria.trim(),price:Number(data.precio),units};
      try {
        await guardarProductoCatalogo(product,file);
        append({tipo:'publicacion',codigo:code,producto:product.id,precio:product.price,piezas:units});
        finishedPage();
        try { await window.NAIROSPublicarRemoto?.(product); }
        catch { notice('Publicado en este dispositivo. No se pudo sincronizar con Supabase.'); }
      } catch (error) { info.textContent=error.message; }
    });
    field(form,'Nombre','nombre',{required:true}); field(form,'Categoría','categoria',{required:true});
    field(form,'Precio (COP)','precio',{required:true,type:'number',min:1,step:'1'});
    const wrap = make('label','Foto del producto'); const file = make('input'); file.type='file'; file.name='foto'; file.accept='image/*'; file.required=true; wrap.append(file); form.append(wrap);
    form.finish(); notice('');
  }
  function historyPage(code) {
    heading('Trazabilidad · ' + code);
    const log = read().filter(r => r.codigo === code);
    table(['Evento','Sección / material','Proveedor','Quién','Cuándo','Cantidad','Valor','Nota'], log.map(r =>
      [r.tipo,r.etapa != null ? stages[r.etapa] : r.referencia || '',r.proveedor,r.quien,date(r.fecha),r.piezas ?? r.cantidad ?? '',r.valor ?? '',r.nota || '']));
    note(code,() => historyPage(code));
    area.append(actions(button('Volver a producción',() => productionPage(code))));
  }
  function officePage() {
    heading('Oficina');
    area.append(actions(button('Abrir Oficina existente',() => {
      panel.close(); document.getElementById('officeDialog').showModal();
    })));
    area.append(make('h3','Ventas confirmadas'));
    const published = all('publicacion');
    const form = formFor('Registrar venta confirmada', data => {
      const publication = published.find(p => p.codigo === data.codigo);
      const sold = all('venta').filter(r => r.codigo === data.codigo).reduce((s,r) => s+r.piezas,0);
      if (!publication || !Number.isInteger(Number(data.piezas)) || Number(data.piezas)<1 || Number(data.piezas)>publication.piezas-sold) throw new Error('Revisa el código y las piezas disponibles.');
      const product = products.find(p => p.id === publication.producto);
      if (!product || Number(product.units) < Number(data.piezas)) throw new Error('No hay suficientes unidades en el catálogo.');
      if (!data.quien.trim()) throw new Error('Indica quién confirma.');
      product.units = Number(product.units) - Number(data.piezas);
      saveProducts(); renderInventory(); renderCatalog();
      append({tipo:'venta',codigo:data.codigo,piezas:Number(data.piezas),quien:data.quien.trim(),valor:Number(data.valor)});
      officePage();
    });
    field(form,'Código publicado','codigo',{required:true,choices:published.map(p => p.codigo)});
    field(form,'Piezas','piezas',{required:true,type:'number',min:1,step:'1'});
    field(form,'Valor confirmado (COP)','valor',{required:true,type:'number',min:1,step:'1'});
    field(form,'Quién confirma','quien',{required:true}); form.finish();
    table(['Código','Piezas','Valor','Quién','Cuándo','Trazabilidad'],all('venta').map(r => [r.codigo,r.piezas,r.valor,r.quien,date(r.fecha),button('Ver',() => historyPage(r.codigo))]));
  }
  function open(route) {
    if (!officeEnabled) {
      requested = route;
      if (adm.open) adm.close();
      const login = document.getElementById('officeDialog');
      if (!login.open) login.showModal();
      return;
    }
    if (adm.open) adm.close();
    const login = document.getElementById('officeDialog');
    if (login.open) login.close();
    if (!panel.open) panel.showModal();
    if (route === 'materiales') materialsPage();
    else if (route === 'produccion') productionPage();
    else if (route === 'terminados') finishedPage();
    else if (route === 'oficina') officePage();
    else if (route === 'promociones' || route === 'clientes') {
      panel.close();
      const view = document.getElementById(route);
      view.hidden = false; view.scrollIntoView({behavior:'smooth'});
    }
  }
  document.addEventListener('nairos-session', event => {
    if (event.detail.enabled && requested) {
      const route = requested; requested = '';
      queueMicrotask(() => open(route));
    } else if (!event.detail.enabled && panel.open) {
      panel.close();
    }
  });
  document.querySelectorAll('[data-ruta]').forEach(b => b.onclick = () => open(b.dataset.ruta));
  panel.querySelector('[data-close-rutas]').onclick = () => panel.close();
  panel.querySelector('[data-volver-adm]').onclick = () => { panel.close(); adm.showModal(); };
  window.NAIROSRutas = {abrir:open};
})();
