// Un único perfil voluntario en memoria. Cada consumidor recibe una copia.
export function crearPerfil({ el, button, icon, t, modal }) {
  let datos = {}
  let actual = null
  const leer = () => ({ ...datos })
  const completo = () => Object.keys(datos).length > 0

  function borrar() {
    datos = {}
    actual?.finalizar(true)
  }

  function abrir(onSave) {
    if (actual) return
    const dialog = document.getElementById('dialog')
    const form = el('form', 'perfilForm')
    form.method = 'dialog'
    form.autocomplete = 'on'
    form.noValidate = true

    const intro = el('p', 'perfilIntro', icon('lock', 17), el('span', '',
      t('Rellena solo lo que quieras reutilizar. Atallo conserva el perfil en esta pestaña hasta que lo borres, recargues o salgas de la página.',
        'Cubre só os campos que queiras reutilizar. O perfil gárdase nesta lapela do navegador. Bórrase cando recargas a páxina ou saes dela. Tamén o podes borrar ti.')))
    intro.id = 'perfil-info'
    form.setAttribute('aria-describedby', intro.id)
    form.append(intro)

    const campos = []
    function grupo(titulo, lista) {
      const grid = el('div', 'perfilGrid')
      for (const [clave, etiqueta, auto, ancho, limite = 90] of lista) {
        const input = el('input')
        input.id = 'perfil-' + clave
        input.name = clave
        input.type = clave === 'email' ? 'email' : clave === 'telefono' ? 'tel' : 'text'
        input.autocomplete = auto ? 'section-atallo ' + auto : 'off'
        input.spellcheck = false
        input.autocapitalize = input.type === 'text' ? 'words' : 'none'
        if (clave === 'cp') input.inputMode = 'numeric'
        input.maxLength = limite
        input.value = datos[clave] || ''
        const label = el('label', 'perfilCol' + ancho, el('span', '', etiqueta), input)
        label.htmlFor = input.id
        const aviso = el('span', 'perfilError')
        aviso.id = input.id + '-error'
        input.setAttribute('aria-describedby', aviso.id)
        input.oninput = () => {
          input.removeAttribute('aria-invalid')
          if (domicilio.contains(input)) extra.open = true
          aviso.textContent = ''
          estado.textContent = ''
        }
        label.append(aviso)
        campos.push({ clave, input, aviso })
        grid.append(label)
      }
      return el('fieldset', 'perfilGrupo', el('legend', '', titulo), grid)
    }
    const estado = el('div', 'perfilError')
    estado.setAttribute('role', 'alert')
    form.append(grupo(t('Datos personales', 'Datos persoais'), [
      ['nombre', t('Nombre', 'Nome'), 'given-name', 6],
      ['apellido1', t('Primer apellido', 'Primeiro apelido'), 'family-name', 3],
      ['apellido2', t('Segundo apellido', 'Segundo apelido'), '', 3],
      ['email', t('Correo electrónico', 'Correo electrónico'), 'email', 4, 150],
      ['telefono', t('Teléfono', 'Teléfono'), 'tel', 2, 24]
    ]))

    const domicilio = grupo(t('Domicilio', 'Domicilio'), [
      ['tipoVia', t('Tipo de vía', 'Tipo de vía'), '', 2, 28],
      ['via', t('Nombre de la vía', 'Nome da vía'), 'address-line1', 4, 120],
      ['numero', t('Número', 'Número'), '', 2, 14],
      ['cp', t('Código postal', 'Código postal'), 'postal-code', 4, 5],
      ['localidad', t('Localidad', 'Localidade'), 'address-level3', 6],
      ['municipio', t('Municipio', 'Concello'), 'address-level2', 3],
      ['provincia', 'Provincia', 'address-level1', 3]
    ])
    const extra = el('details', 'perfilDireccion', el('summary', '',
      t('Añadir o revisar domicilio', 'Engadir ou revisar o domicilio')), domicilio)
    extra.open = campos.some(({ clave, input }) => datos[clave] && domicilio.contains(input))
    form.append(extra,
      el('p', 'perfilPrivado', t('El perfil no está vinculado a Chave365. No incluyas tu DNI, contraseñas ni códigos.',
        'O perfil non está vinculado a Chave365. Non inclúas o DNI, contrasinais nin códigos.')), estado)

    const guardar = el('button', 'primary', t('Guardar y usar', 'Gardar e usar'))
    guardar.type = 'submit'
    const cancelar = button(t('Cancelar', 'Cancelar'), () => finalizar(false), 'secondary')
    const acciones = el('div', 'perfilAcciones', guardar, cancelar)
    if (completo()) {
      acciones.append(button(t('Borrar perfil', 'Borrar perfil'), borrar, 'textLink perfilBorrar'))
      form.append(el('p', 'perfilPrivado', t('Borrar el perfil conserva los borradores y las descargas anteriores.',
        'Se borras o perfil, conservarás os borradores e os ficheiros que xa descargaches.')))
    }
    form.append(acciones)

    function mensaje(clave, valor, input) {
      if (!valor) return ''
      if (/\b(?:[0-9]{8}|[XYZ][0-9]{7})[A-Z]\b/i.test(valor.replace(/[ -]/g, '')))
        return t('Deja el documento de identidad fuera del perfil.', 'Non escribas o número do documento de identidade no perfil.')
      if (['nombre', 'apellido1', 'apellido2'].includes(clave) && !/^[\p{L}][\p{L}\p{M} .’'·-]*$/u.test(valor))
        return t('Usa letras, espacios, puntos, apóstrofos o guiones.', 'Usa letras, espazos, puntos, apóstrofos ou guións.')
      if (clave === 'email' && (input.validity.typeMismatch || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor)))
        return t('Revisa la dirección de correo.', 'Revisa o enderezo de correo electrónico.')
      if (clave === 'telefono' && !/^\+?\d{7,15}$/.test(valor.replace(/[ ().-]/g, '')))
        return t('Usa entre 7 y 15 dígitos.', 'Usa entre 7 e 15 díxitos.')
      if (clave === 'cp' && !/^\d{5}$/.test(valor))
        return t('Escribe los 5 dígitos.', 'Escribe os 5 díxitos.')
      return ''
    }

    form.onsubmit = e => {
      e.preventDefault()
      const propuesta = {}
      let primero
      for (const { clave, input, aviso } of campos) {
        const valor = input.value.trim().replace(/\s+/g, ' ')
        const error = mensaje(clave, valor, input)
        aviso.textContent = error
        if (error) {
          input.setAttribute('aria-invalid', 'true')
          if (domicilio.contains(input)) extra.open = true
          primero ??= input
        } else if (valor) propuesta[clave] = valor
      }
      if (primero) {
        primero.focus()
        return
      }
      if (!extra.open && campos.some(({ clave, input }) => propuesta[clave] && domicilio.contains(input))) {
        extra.open = true
        estado.textContent = t('Revisa el domicilio antes de guardar.', 'Revisa o domicilio antes de gardar.')
        extra.querySelector('input').focus()
        return
      }
      if (!Object.keys(propuesta).length) {
        estado.textContent = t('Rellena al menos un campo para usar el perfil.', 'Cubre polo menos un campo para usar o perfil.')
        campos[0].input.focus()
        return
      }
      datos = propuesta
      finalizar(true)
    }

    function cancelarEdicion() { finalizar(false) }
    function finalizar(notificar) {
      if (actual?.form !== form) return
      actual = null
      dialog.removeEventListener('close', cancelarEdicion)
      for (const { input } of campos) input.value = ''
      if (form.isConnected && dialog.open) dialog.close()
      form.remove()
      if (notificar && typeof onSave === 'function') onSave(leer())
    }
    modal(t('Mi perfil', 'O meu perfil'), form)
    actual = { form, finalizar }
    dialog.addEventListener('close', cancelarEdicion)
    dialog.scrollTop = 0
  }

  // También al salir mediante el historial cuando el navegador conserva la página.
  globalThis.addEventListener?.('pagehide', () => {
    datos = {}
    actual?.finalizar(false)
  })
  return { abrir, leer, completo, borrar }
}
