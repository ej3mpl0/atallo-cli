import {dataConHora} from './motor.mjs'
import {filtroTitulo,tituloBuscable} from './lingua.mjs'
import {nomeMotivo,textosAnexos} from './revision.mjs'

const lote = 20
const zona = 'Europe/Madrid'
const data = iso => iso.split('-').reverse().join('/')
const version = r => r.year+' · n.º '+r.pub
const idiomas = ['gl','es']
// Algúns navegadores substitúen «gl» polo idioma do sistema en Intl.
const meses = {
  gl:'xaneiro febreiro marzo abril maio xuño xullo agosto setembro outubro novembro decembro'.split(' '),
  es:'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ')
}
const madrid = new Intl.DateTimeFormat('sv-SE',{
  timeZone:zona,year:'numeric',month:'2-digit',day:'2-digit'
})
const hora = new Intl.DateTimeFormat('es-ES',{
  timeZone:zona,hour:'2-digit',minute:'2-digit',hourCycle:'h23'
})

function diaMadrid(instante,idioma) {
  const [ano,mes,dia] = madrid.format(instante).split('-')
  return Number(dia)+' de '+meses[idioma][mes-1]+' de '+ano
}

function diaValido(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s) || s.startsWith('0000')) return false
  const d = new Date(s)
  return Number.isFinite(d.getTime()) && d.toISOString().startsWith(s)
}

function rexistro(r) {
  return typeof r?.id === 'string' && /^[A-Z]{2}\d{3}[A-Z]$/.test(r.id)
    && [r.year,r.pub].every(n => typeof n === 'string' || Number.isInteger(n))
    && /^[1-9]\d{3}$/.test(r.year) && /^[1-9]\d*$/.test(r.pub)
    && [r.start,r.end].every(d => d === '' || diaValido(d)) && (!r.end || r.start <= r.end)
    && typeof r.direct === 'boolean'
    && idiomas.every(k => {
      const info = r[k]
      return typeof info?.title === 'string' && info.title.trim() &&
        [info.topics,info.audience].every(a => Array.isArray(a) && a.every(s => typeof s === 'string'))
    })
}

// Conservamos cada detección e as dúas versións, mesmo se o código volveu aparecer.
function ler(historial) {
  const filas = []
  let erro = false
  for (const entrada of historial.entries) {
    const {at,added,removed,updated} = entrada || {}
    if (typeof at !== 'string' || !/T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d+)?)?(Z|\+00:00)$/.test(at)
        || !diaValido(at.split('T')[0]) || !Number.isFinite(Date.parse(at))
        || ![added,removed,updated].every(Array.isArray)) {
      erro = true
      continue
    }
    const instante = new Date(at)
    function engadir(tipo, r, antes, par) {
      if (!rexistro(r) || (tipo === 'updated' && (!rexistro(antes) || antes.id !== r.id))) {
        erro = true
        return
      }
      filas.push({tipo,r,antes,par,instante,busca:tituloBuscable(r,antes)})
    }
    for (const r of added) engadir('added',r)
    for (const r of removed) engadir('removed',r)
    for (const par of updated) engadir('updated',par?.after,par?.before,par)
  }
  return {filas,erro}
}

export function cambios({catalog,historial,lang,el,button,icon,link,t,abrir,estado,seguir,radar,subscricion}) {
  const idioma = lang === 'es' ? 'es' : 'gl'
  const titulo = el('div','sectiontitle',el('h2','','Historial de cambios'))
  const raiz = el('section','cambios',titulo)
  function aviso(texto, fallo = false) {
    const p = el('p','notice',texto)
    p.setAttribute('role',fallo ? 'alert' : 'status')
    raiz.append(p)
    return raiz
  }
  if (historial == null) return aviso(t(
    'El historial no está disponible. Puedes consultar las fichas del catálogo actual.',
    'O historial non está dispoñible. Podes consultar as fichas do catálogo actual.'),true)
  if (historial.version !== 1 || !diaValido(historial.since) || !Array.isArray(historial.entries)) {
    return aviso(t('No se pudo leer el historial. Consulta el catálogo actual.',
      'Non se puido ler o historial. Consulta o catálogo actual.'),true)
  }
  titulo.append(el('span','small',t('Desde el ','Desde o ')+data(historial.since)))
  if(subscricion)raiz.append(subscricion({el,t,button,lang:idioma,icon,estado,novas:true}))
  const {filas,erro} = ler(historial)
  if (erro) aviso(t('Hay datos que no se han podido leer. El historial puede estar incompleto.',
    'Hai datos que non se puideron ler. O historial pode estar incompleto.'),true)
  if (!filas.length) return erro ? raiz : aviso(t(
    'Aún no se han detectado cambios. La primera sincronización sirve de referencia para comparar las siguientes.',
    'Aínda non se detectaron cambios. A primeira sincronización serve de referencia para comparar as seguintes.'))

  const actuais = new Map(catalog.items.map(r => [r.id,r]))
  const tipos = {added:'Alta',removed:t('Baja','Baixa'),updated:'Revisión'}
  const filtros = {all:'Todo',added:'Altas',removed:t('Bajas','Baixas'),updated:'Cambios'}
  const busca = el('input')
  busca.type = 'search'
  busca.autocomplete = 'off'
  busca.maxLength = 300
  busca.placeholder = t('Buscar por código o título','Buscar por código ou título')
  busca.setAttribute('aria-label',t('Buscar en el historial por código o título','Buscar no historial por código ou título'))
  busca.value = estado.q || ''
  const desde=el('input')
  desde.type='date'
  desde.value=estado.desde||''
  desde.min='1000-01-01'
  desde.max='9999-12-31'
  desde.onchange=()=>{if(!desde.value||diaValido(desde.value))filtrar()}
  const meus=el('input')
  meus.type='checkbox'
  meus.checked=!!radar&&!!estado.radar
  meus.onchange=()=>filtrar()
  const parcial=el('p','small',t('El historial guardado empieza el ','O historial gardado comeza o ')+data(historial.since)+'.')
  parcial.setAttribute('aria-live','polite')
  if (!Object.hasOwn(filtros,estado.tipo)) estado.tipo = 'all'
  const grupo = el('div','cambiosTipos')
  grupo.setAttribute('role','group')
  grupo.setAttribute('aria-label','Tipo de cambio')
  const botons = Object.entries(filtros).map(([tipo,nome]) => {
    const numero = el('span')
    const b = button(nome,() => {
      estado.tipo = tipo
      filtrar()
    },'cambiosTipo')
    b.append(' ',numero)
    grupo.append(b)
    return {tipo,b,numero}
  })
  const total = el('p','small')
  total.setAttribute('role','status')
  const limpar = button(t('Limpiar filtros','Limpar filtros'),() => {
    busca.value = ''
    desde.value = ''
    meus.checked=false
    estado.tipo = 'all'
    filtrar()
    busca.focus()
  },'textLink','close')
  const lista = el('div','cambiosLista')
  const mais = button(t('Ver más cambios','Ver máis cambios'),() => amosar(lote),'secondary center')
  raiz.append(el('p','cambiosInfo',t(
    'Atallo muestra cuándo detectó cada cambio (hora de Madrid). La fecha puede diferir de la oficial. Una baja del catálogo no confirma que haya terminado el plazo.',
    'Atallo amosa cando detectou cada cambio (hora de Madrid). A data pode diferir da oficial. Unha baixa no catálogo non confirma que rematase o prazo.')),
    el('div','cambiosFiltros',el('label','cambiosBusca',icon('search'),busca),grupo),
    el('div','cambiosData',el('label','','Desde',desde),
      radar?el('label','radarRemember',meus,t('Solo mi radar','Só o meu radar')):null),parcial,
    el('div','cambiosResumo',total,limpar),lista,mais)

  function prazo(r) {
    if(r.timeUnconfirmed)return t('Horario sin confirmar','Horario sen confirmar')+' · '+[r.start,r.end].filter(Boolean).map(data).join(' – ')
    if (r.start && r.end) return dataConHora(r.start,r.startTime)+' – '+dataConHora(r.end,r.endTime)
    if (r.start) return t('Desde el ','Desde o ')+dataConHora(r.start,r.startTime)+t(' · Fin no indicado',' · Fin non indicada')
    if (r.end) return t('Inicio no indicado · Hasta el ','Inicio non indicado · Ata o ')+data(r.end)
    return t('Fechas no indicadas','Datas non indicadas')
  }

  function ficha({tipo,r,antes,instante,par}) {
    const cando = el('time','small',hora.format(instante))
    cando.dateTime = instante.toISOString()
    const detalle = el('dl','cambiosDatos')
    function campo(nome, valor, anterior) {
      const dd = el('dd','',valor)
      if (anterior != null && anterior !== valor) {
        dd.append(el('span','cambiosAntes',el('strong','','Antes'), ' ',anterior))
      }
      detalle.append(el('div','',el('dt','',nome),dd))
    }
    campo(t('Plazo','Prazo'),prazo(r),antes && prazo(antes))
    campo('Versión',version(r),antes && version(antes))
    if (antes) {
      const directo = f => f.direct ? t('Sí','Si') : t('No','Non')
      if (r.direct !== antes.direct) campo(t('Enlace directo','Ligazón directa'),directo(r),directo(antes))
      if(Array.isArray(par.channels)&&par.channels.length)
        campo(t('Vías revisadas','Vías revisadas'),par.channels.map(k=>nomeMotivo(k,idioma)).join(', '))
      for(const texto of textosAnexos(par,idioma))campo('Anexos',texto)
      if(par.annexes)campo('Índice',t('Comprueba en la sede si ha cambiado algún requisito.',
        'Comproba na sede se cambiou algún requisito.'))
      const etiquetas = {title:'Título',topics:'Temas',audience:'Destinatarios'}
      for (const [clave,nome] of Object.entries(etiquetas)) {
        const valor = (f,k) => clave === 'title' ? f[k].title : f[k][clave].join(', ') || t('Sin datos','Sen datos')
        // Se só mudou a tradución, identifica a lingua que se revisou.
        const mudou = k => valor(r,k) !== valor(antes,k)
        const k = mudou(idioma) ? idioma : idiomas.find(mudou)
        if (!k) continue
        if (clave === 'title' && k === idioma) campo('Título anterior',antes[k].title)
        else campo(nome+(k === idioma ? '' : ' ('+k.toUpperCase()+')'),valor(r,k),valor(antes,k))
      }
    }
    const accions = el('div','cambiosAccions')
    if(seguir)accions.append(seguir(r.id,()=>{if(meus.checked)filtrar()}))
    const actual = actuais.get(r.id)
    if (actual) {
      const nome = 'Abrir ficha actual'
      const b = button(nome,() => abrir(r.id),'textLink','file')
      b.setAttribute('aria-label',nome+' · '+r.id)
      accions.append(b)
    }
    if (!actual || tipo === 'removed' || version(actual) !== version(r)) {
      const url = 'https://sede.xunta.gal/'+idioma+'/detalle-procedemento?codtram='+r.id+'&ano='+r.year+'&numPubAno='+r.pub
      const nome = t('Ficha histórica en la sede','Ficha histórica na sede')
      const a = link(nome,url,'textLink')
      a.setAttribute('aria-label',nome+' · '+r.id+' · '+version(r)+t(' (nueva pestaña)',' (nova lapela)'))
      accions.append(a)
    }
    return el('article','cambiosFila',
      el('div','cambiosMarca '+tipo,el('strong','',tipos[tipo]),cando),
      el('div','cambiosFicha',el('h4','',el('span','cambiosCodigo',r.id),' ',r[idioma].title),detalle,accions))
  }

  let resultados, visibles, ultimoDia, seccion
  function amosar(n) {
    const inicio = visibles
    let primeira
    for (const fila of resultados.slice(inicio,inicio+n)) {
      const dia = diaMadrid(fila.instante,idioma)
      if (dia !== ultimoDia) {
        ultimoDia = dia
        seccion = el('section','cambiosDia',el('h3','',icon('calendar',19),dia))
        lista.append(seccion)
      }
      const artigo = ficha(fila)
      seccion.append(artigo)
      primeira ??= artigo
      visibles++
    }
    estado.limite = Math.max(lote,visibles)
    mais.hidden = visibles >= resultados.length
    const nTotal = resultados.length
    total.textContent = nTotal === 0 ? t('No hay coincidencias con estos filtros.','Non hai resultados con estes filtros.')
      : (mais.hidden ? '' : visibles+' de ')+nTotal+(nTotal === 1 ? ' resultado' : ' resultados')
    if (inicio && primeira) {
      primeira.tabIndex = -1
      primeira.focus()
    }
  }

  function filtrar(limite = lote) {
    estado.q = busca.value
    estado.desde=desde.value
    estado.radar=meus.checked
    parcial.hidden=!estado.desde||estado.desde>=historial.since
    const coincide = filtroTitulo(estado.q)
    const contas = {all:0,added:0,removed:0,updated:0}
    resultados = filas.filter(f => {
      if (!coincide(f.busca)||estado.desde&&madrid.format(f.instante)<estado.desde||
        estado.radar&&!radar.mapa.has(f.r.id)) return false
      contas.all++
      contas[f.tipo]++
      return estado.tipo === 'all' || estado.tipo === f.tipo
    })
    for (const {tipo,b,numero} of botons) {
      b.setAttribute('aria-pressed',String(tipo === estado.tipo))
      numero.textContent = String(contas[tipo])
    }
    limpar.hidden = !estado.q && estado.tipo === 'all'&&!estado.desde&&!estado.radar
    lista.replaceChildren()
    visibles = 0
    ultimoDia = null
    amosar(limite)
  }
  busca.oninput = () => filtrar()
  filtrar(estado.limite || lote)
  return raiz
}
