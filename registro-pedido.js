(() => {
  const dialog = document.createElement('dialog'); dialog.className = 'registro-pedido';
  dialog.innerHTML = `<button type="button" class="dialog-close" aria-label="Cerrar">×</button>
    <h2>Registro para tu pedido</h2><form>
    <label>¿Factura electrónica o recibo?<select name="tipo" required><option value="">Selecciona</option><option value="factura_electronica">Factura electrónica</option><option value="recibo">Recibo</option></select></label>
    <fieldset disabled hidden><label>Nombre completo<input name="nombre" required autocomplete="name"></label>
    <label>WhatsApp<input name="telefono" type="tel" required autocomplete="tel"></label>
    <label>Ciudad<input name="ciudad" required autocomplete="address-level2"></label>
    <label>Cédula (opcional)<input name="cedula" aria-describedby="ayudaCedula"></label>
    <small id="ayudaCedula">Déjala si quieres participar en promociones y descuentos exclusivos</small>
    <div class="factura-campos" hidden><label>Correo<input name="correo" type="email" autocomplete="email"></label>
    <label>Dirección<input name="direccion" autocomplete="street-address"></label></div>
    <label class="registro-check"><input name="promos" type="checkbox">Autorizo que me envíen promociones por WhatsApp</label>
    <label class="registro-check"><input name="politica" type="checkbox" required>Acepto la política de datos</label>
    </fieldset><button type="submit" class="ficha-pedido" disabled>Registrar y abrir WhatsApp</button>
    <p role="status"></p></form>`;
  document.body.append(dialog);
  const form = dialog.querySelector('form'), status = dialog.querySelector('[role=status]');
  const tipo = form.elements.tipo, fields = form.querySelector('fieldset'), factura = form.querySelector('.factura-campos');
  const update = () => {
    const electronic = tipo.value === 'factura_electronica';
    fields.hidden = fields.disabled = !tipo.value;
    factura.hidden = !electronic;
    for (const name of ['correo','direccion']) {
      form.elements[name].required = electronic; form.elements[name].disabled = !electronic;
    }
    form.elements.cedula.required = electronic;
    form.elements.cedula.previousSibling.textContent = electronic ? 'Cédula' : 'Cédula (opcional)';
    dialog.querySelector('#ayudaCedula').hidden = electronic;
    form.querySelector('[type=submit]').disabled = !tipo.value;
  };
  tipo.addEventListener('change', update);
  let pedido = '';
  window.NAIROSFormularioPedido = message => {
    pedido = message; form.reset(); update(); status.textContent = ''; dialog.showModal();
  };
  dialog.querySelector('.dialog-close').onclick = () => dialog.close();
  form.onsubmit = async event => {
    event.preventDefault(); if (!form.reportValidity()) return;
    const f = new FormData(form), button = form.querySelector('[type=submit]');
    const nombre = String(f.get('nombre')).trim(), telefono = String(f.get('telefono')).trim(), ciudad = String(f.get('ciudad')).trim();
    if (!nombre || !telefono || !ciudad) { status.textContent = 'Completa nombre, WhatsApp y ciudad.'; return; }
    button.disabled = true; status.textContent = 'Registrando…';
    try {
      if (!window.NAIROSRegistrarPedido) throw new Error('Conexión no disponible.');
      await window.NAIROSRegistrarPedido({nombre,telefono,ciudad,cedula:String(f.get('cedula') || '').trim() || null,
        correo:String(f.get('correo') || '').trim() || null,direccion:String(f.get('direccion') || '').trim() || null,tipo_documento:tipo.value,
        compras_mes:0,ultima_compra:0,gustos:'',autoriza_promos:f.has('promos'),acepto_politica:true,fecha_aceptacion:new Date().toISOString()});
      dialog.close();
      const documentType = tipo.value === 'recibo' ? 'Recibo' : 'Factura electrónica';
      location.href = whatsappVitrina + '?text=' + encodeURIComponent(pedido + '\nDocumento: ' + documentType);
    } catch {
      status.textContent = 'No se pudo registrar. Intenta de nuevo cuando la conexión esté disponible.';
    } finally { button.disabled = false; }
  };
})();
