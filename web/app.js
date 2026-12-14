import { motor, texto, guiaURL, normal } from './motor.mjs'

const $ = id => document.getElementById(id)
const loopback = location.hostname === '127.0.0.1' && location.protocol === 'http:' && !!document.querySelector('meta[name=atallo-local]')
let lang = location.hash === '#gl' ? 'gl' : 'es'
const t = (es, gl) => lang === 'gl' ? gl : es
const format = n => new Intl.NumberFormat('de-DE').format(n)
const small = matchMedia('(max-width: 550px)')
const paths = {
  search:'M18 10.5A7.5 7.5 0 1 1 3 10.5a7.5 7.5 0 1 1 15 0Zm-2.2 5.3L21 21',
  catalog:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  cli:'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM6 9l3 3-3 3m6 0h5',
  house:'M2 11 12 3l10 8M5 9v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9m-10 12v-8h6v8',
  family:'M12 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM2 20v-1a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v1m0-15a3.3 3.3 0 0 1 0 6.5m2 2.7a5 5 0 0 1 5 5V20',
  card:'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm6 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm-5 6q3-4 6 0m3-6h5m-5 4h3',
  fish:'M7 12Q16 1 22 12 16 23 7 12ZM7 12 2 8l1 4-1 4 5-4Zm9-4q-3 4 0 8m2-5h.3',
  info:'M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0Zm-10 5v-6m0-4v.4',
  lock:'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2ZM7 10V7a5 5 0 0 1 10 0v3m-5 4v3',
  close:'m6 6 12 12M6 18 18 6',
  copy:'M9 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2ZM3 16V4a2 2 0 0 1 2-2h10',
  file:'M6 2h8l5 5v15H5V2zm8 0v6h5M9 12h6m-6 5h6',
  list:'M9 6h12M9 12h12M9 18h12M3 6h1m-1 6h1m-1 6h1'
}
function icon(name, size = 18) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg')
  const path = document.createElementNS(svg.namespaceURI,'path')
  for (const [k,v] of Object.entries({width:size,height:size,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.8,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'})) svg.setAttribute(k,v)
  path.setAttribute('d',paths[name])
  svg.append(path)
  return svg
}
function el(tag, cls, ...children) {
  const element = document.createElement(tag)
  if (cls) element.className = cls
  element.append(...children.filter(c => c != null))
  return element
}
function button(label, fn, cls = 'textLink', symbol) {
  const b = el('button',cls,symbol ? icon(symbol) : null,label)
  b.type = 'button'
  b.onclick = fn
  return b
}
function link(label, href, cls = '', symbol) {
  const a = el('a',cls,symbol ? icon(symbol) : null,label)
  if (new URL(href).protocol !== 'https:') throw Error('URL')
  a.href = href
  a.target = '_blank'
  a.rel = 'noopener noreferrer'
  return a
}
const p = (...children) => el('p','',...children)
const title = name => el('h2',name.length>60 ? 'long' : '', name)
const alert = text => { $('alert').textContent = text }
const placeholder = () => {
  $('q').placeholder = small.matches ? t('Pregunta o código','Pregunta ou código') : t('Escribe tu pregunta o el código del trámite','Escribe a túa pregunta ou o código do trámite')
}
small.addEventListener('change',placeholder)

let engine, data, session, view = null, request = 0, pending = Promise.resolve()
const checks = new Map()
const $input = $('q')
const result = $('result')
const sessionBox = el('div')
result.before(sessionBox)
const snapshot = () => data.date.split('-').reverse().join('/')
async function post(name, body = {}) {
  const res = await fetch('/api/'+name, {method:'POST', headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',redirect:'error'})
  if (!res.ok) throw Error(res.status)
  return res.json()
}
function drawSession() {
  sessionBox.replaceChildren()
  if (!session) return
  const {id} = session
  const close = button(t('Desvincular','Desvincular'),async () => {
    close.disabled = true
    try {
      await pending
      await post('cerrar')
      session = null
      drawSession()
      alert(t('Sesión de terminal cerrada.','Sesión de terminal pechada.'))
    } catch { alert(t('No se pudo confirmar el cierre. Cierra el servidor con Ctrl+C.','Non se puido confirmar o peche. Pecha o servidor con Ctrl+C.'));close.disabled=false }
  })
  const note = t('Terminal vinculada · ','Terminal vinculada · ')
  sessionBox.append(el('div','local',button(note+id,()=>search(id),'textLink','cli'), close))
}
function sync(id, flags) {
  if (session?.id !== id) return
  const body = {id,checks:[...flags]}
  pending = pending.then(() => session?.id === id && post('progreso',body)).catch(() => {
    session = null
    drawSession()
    alert(t('Se perdió la conexión con la terminal. Puedes seguir aquí.','Perdeuse a conexión coa terminal. Podes seguir aquí.'))
  })
}
function drawLabels() {
  document.documentElement.lang = lang
  for (const id of ['es','gl']) $(id).setAttribute('aria-pressed',String(lang === id))
  for (const [id,label] of [['catalog','Catálogo'],['cli','Terminal']]) {
    $(id).replaceChildren(icon(id,20),el('span','',label))
    $(id).setAttribute('aria-label',label)
    $(id).title = label
  }
  $('headline').replaceChildren(t('¿Qué necesitas ','Que precisas '),el('em','','tramitar?'))
  const n = format(data.items.length)
  $('subtitle').textContent = t('Busca entre '+n+' trámites de la Xunta de Galicia.','Busca entre '+n+' trámites da Xunta de Galicia.')
  $('magnify').replaceChildren(icon('search',25))
  $input.setAttribute('aria-label','Buscar trámites')
  placeholder()
  $('examples').replaceChildren(...[
    ['house',t('Ayudas al alquiler','Axudas ao alugueiro')],
    ['family','Familia numerosa'],
    ['card','Carné Xove'],
    ['fish',t('Licencia de pesca','Licenza de pesca')]
  ].map(([symbol,q])=>button(q,()=>search(q),'chip',symbol)))
  $('disclosure').replaceChildren(icon('info',16),t('Proyecto independiente · No oficial','Proxecto independente · Non oficial'))
  $('about').textContent = 'Cómo funciona'
  if (lang==='gl') $('about').textContent='Como funciona'
  $('sources').textContent = t('Fuentes','Fontes')
  $('close').setAttribute('aria-label',t('Cerrar','Pechar'))
  $('close').replaceChildren(icon('close',20))
  drawSession()
}
function goHome() {
  request++
  alert('')
  $input.value = ''
  view = null
  result.replaceChildren()
  document.body.classList.add('home')
  window.scrollTo(0,0)
}
async function search(q) {
  const current = ++request
  alert('')
  $input.value = q
  if (q && (!normal(q) || /(?:\b\d{8}[a-z]\b|\b[xyz]\d{7}[a-z]\b|@\w+\.|\b\d{5,}\b)/i.test(q))) {
    alert(t('Utiliza solo palabras clave o un código de trámite. Evita los datos personales.','Usa só palabras clave ou un código de trámite. Evita os datos persoais.'))
    $input.focus()
    return
  }
  let rows
  try { rows = loopback ? await post('buscar',{q,lang}) : engine.buscar(q,lang) }
  catch {
    rows = engine.buscar(q,lang)
    alert(t('Servidor local desconectado. Se usa la copia del navegador.','Servidor local desconectado. Úsase a copia do navegador.'))
  }
  if (current !== request) return
  const best = q && (rows.length === 1 || rows[0]?.best)
  view = {q,rows,id:best ? rows[0].id : null,topic:'',audience:'',page:0,expanded:false}
  document.body.classList.remove('home')
  render()
  $input.blur()
}
function render(focus=true) {
  if (!view) return
  result.replaceChildren()
  if (view.id) renderDetail(engine.ficha(view.id,lang))
  else renderList()
  if (focus) {
    result.focus({preventScroll:true})
    window.scrollTo(0,0)
  }
}
function selectFilter(field, label, values) {
  const select = el('select')
  select.setAttribute('aria-label',label)
  select.add(new Option(label,''))
  for (const v of [...new Set(values)].sort((a,b)=>a.localeCompare(b,lang))) select.add(new Option(v,v))
  select.value = view[field]
  select.onchange = () => {
    view[field] = select.value
    view.page = 0
    render(false)
    result.querySelectorAll('select')[field==='topic'?0:1].focus({preventScroll:true})
  }
  return select
}
const openDetail = id => { view.id=id; render() }
function renderList() {
  const {q,rows,page,topic,audience} = view
  const filtered = rows.filter(r=>(!topic||r.category===topic)&&(!audience||r.audience.includes(audience)))
  result.append(el('div','aux',button(t('Nueva consulta','Nova consulta'),goHome,'textLink','search')))
  const fish = new Set(rows.slice(0,2).map(f=>f.id))
  if (q && !view.expanded && fish.has('MT806A') && fish.has('PE405A')) {
    const choices = el('div','list')
    for (const [id,label] of [['MT806A',t('En río o embalse','No río ou encoro')],['PE405A',t('En el mar','No mar')]]) {
      const row = engine.ficha(id,lang)
      choices.append(button(el('strong','',label),()=>openDetail(id),'row'))
      choices.lastChild.append(el('span','small',row.title+' · '+row.id))
    }
    result.append(el('div','sectiontitle',title(t('¿Dónde quieres pescar?','Onde queres pescar?'))),choices)
    if (rows.length>2) result.append(button(t('Ver todos los resultados','Ver todos os resultados'),()=>{view.expanded=true;render()},'secondary center','list'))
    return
  }
  result.append(el('div','sectiontitle',title(q?'Resultados':t('Catálogo de trámites','Catálogo de trámites')),el('span','small',format(filtered.length)+' '+t('resultados','resultados'))))
  if (rows.length > 10 || !q) result.append(el('div','filters',
    selectFilter('topic',t('Todas las áreas','Todas as áreas'),rows.map(r=>r.category)),
    selectFilter('audience',t('Todos los destinatarios','Todos os destinatarios'),rows.flatMap(r=>r.audience))))
  if (!filtered.length) {
    if (rows.length) {
      result.append(p(t('No hay coincidencias con estos filtros.','Non hai coincidencias con estes filtros.')),button(t('Limpiar filtros','Limpar filtros'),()=>{view.topic=view.audience='';render()},'secondary center'))
    } else result.append(p(t('No encontré ese trámite. Prueba con menos palabras o con su código.','Non atopei ese trámite. Proba con menos palabras ou co seu código.')),el('div','btnline',link(t('Buscar en la guía de la Xunta','Buscar na guía da Xunta'),guiaURL(lang),'primary'),button('Catálogo',()=>search(''),'secondary')))
    return
  }
  const list = el('div','list')
  const perPage = 10
  for (const f of filtered.slice(page*perPage,(page+1)*perPage)) {
    const b = button(el('strong','',f.title),()=>openDetail(f.id),'row')
    b.append(el('span','small',(f.official?f.id:new URL(f.url).hostname)+' · '+f.category))
    list.append(b)
  }
  result.append(list)
  const pages = Math.ceil(filtered.length / perPage)
  if (pages>1) {
    const back = button('Anterior',()=>{view.page--;render()},'secondary')
    const next = button(t('Siguiente','Seguinte'),()=>{view.page++;render()},'secondary')
    back.disabled = page===0
    next.disabled = page+1>=pages
    result.append(el('div','sectiontitle',back,el('span','small',(page+1)+' / '+pages),next))
  }
}
function save(f) {
  const fields = [...result.querySelectorAll('.field input,.field textarea')].map(e=>e.value)
  const file = new Blob([texto(f,checks.get(f.id),fields)],{type:'text/plain;charset=utf-8'})
  const a = el('a')
  a.download = 'Atallo-'+f.id+'.txt'
  a.href = URL.createObjectURL(file)
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function renderDetail(f) {
  const nav = el('div','aux')
  if (view.rows.length>1) nav.append(button(view.q?t('Ver resultados','Ver resultados'):t('Volver al catálogo','Volver ao catálogo'),()=>{view.id=null;render()},'textLink','list'))
  nav.append(button(t('Nueva consulta','Nova consulta'),goHome,'textLink','search'))
  const content = el('article','detail',el('div','tag',f.official?el('span','',f.id):null,f.official?f.category:new URL(f.url).hostname),title(f.title),el('p','summary',f.summary))
  result.append(nav,content)
  if (f.period) content.append(el('p','period',f.period))
  const flags = checks.get(f.id)||f.steps.map(()=>false)
  checks.set(f.id,flags)
  const progress = el('span','small')
  progress.setAttribute('aria-live','polite')
  const refresh = () => { progress.textContent = flags.filter(Boolean).length+' / '+flags.length+' '+t('pasos','pasos') }
  refresh()
  const list = el('div','list')
  for (const [i,step] of f.steps.entries()) {
    const box = el('input')
    box.type = 'checkbox'
    box.checked = flags[i]
    box.onchange = () => { flags[i]=box.checked; refresh(); sync(f.id,flags) }
    list.append(el('label','check',box,el('span','',step)))
  }
  content.append(el('div','sectiontitle',el('h3','',f.guided?t('Cómo prepararlo','Como preparalo'):t('Pasos generales','Pasos xerais')),progress),list)
  if (f.id==='PR004A') {
    const draft = el('details','',el('summary','',t('Redactar un borrador','Redactar un borrador')),el('p','small',t('El texto solo se incluye en tu descarga. Al salir de la ficha se borra. Evita incluir datos personales o claves.','O texto só se inclúe na túa descarga. Ao saír da ficha bórrase. Evita incluír datos persoais ou claves.')))
    const names = ['Órgano destinatario','Asunto',t('Expongo','Expoño'),'Solicito']
    names.forEach((name,i)=>{
      const field=el(i<2?'input':'textarea')
      field.autocomplete='off'
      field.spellcheck=false
      if (i>=2) field.rows=4
      field.value=view.fields?.[i]||''
      draft.append(el('label','field',name,field))
    })
    draft.open=!!view.open
    delete view.fields
    delete view.open
    content.append(draft)
  }
  const actions = el('div','actions')
  if (f.startUrl) actions.append(link(t('Iniciar en la sede','Iniciar na sede'),f.startUrl,'primary','lock'))
  const label = f.official?t('Ficha oficial','Ficha oficial'):t('Ir al servicio oficial','Ir ao servizo oficial')
  actions.append(link(label,f.url,f.startUrl?'secondary':'primary'),button(f.id==='PR004A'?t('Descargar borrador','Descargar borrador'):t('Descargar lista','Descargar lista'),()=>save(f),'textLink','file'))
  content.append(actions,el('p','small',t('Atallo solo te ayuda a preparar el trámite. La identificación, la firma y la presentación se realizan en el servicio oficial.','Atallo só che axuda a preparar o trámite. A identificación, a sinatura e a presentación fanse no servizo oficial.')))
}
function modal(heading,...nodes) {
  const name = title(heading)
  name.id = 'modalHeading'
  $('contents').replaceChildren(name,...nodes)
  $('dialog').showModal()
}
function terminal() {
  const id = view?.id || 'BS423A'
  const cmd = 'node atallo.mjs tramitar '+id+' --abrir'+t('',' --gl')
  const pre = el('pre','',cmd)
  const copy = button(t('Copiar comando','Copiar comando'),async () => {
    try {
      await navigator.clipboard.writeText(cmd)
      copy.textContent = t('Copiado','Copiado')
    } catch {
      const range = document.createRange()
      range.selectNodeContents(pre)
      window.getSelection().removeAllRanges()
      window.getSelection().addRange(range)
      copy.textContent=t('Texto seleccionado','Texto seleccionado')
    }
  },'secondary','copy')
  const actions = el('div','btnline',copy)
  if (!loopback) {
    const a=el('a','primary','Descargar Atallo.zip')
    a.href='./Atallo.zip'
    a.download='Atallo.zip'
    actions.prepend(a)
  }
  modal(t('Atallo en la terminal','Atallo na terminal'),
    p(loopback?t('Ejecuta este comando desde la carpeta de Atallo.','Executa este comando dende o cartafol de Atallo.'):t('Descomprime el archivo y ejecuta el comando dentro de la carpeta de Atallo. Necesitas Node.js 20 o posterior.','Descomprime o ficheiro e executa o comando no cartafol de Atallo. Precisas Node.js 20 ou posterior.')),
    pre,actions,
    p(t('Se abre una web local para preparar el trámite. El enlace funciona una vez durante dos minutos. La sesión dura 20 minutos y comparte con tu terminal únicamente el progreso de esa lista.','Ábrese unha web local para preparar o trámite. A ligazón funciona unha vez durante dous minutos. A sesión dura 20 minutos e comparte coa túa terminal só o progreso desa lista.')),
    el('p','small',t('La sesión de Atallo no da acceso a tu cuenta de la Xunta.','A sesión de Atallo non dá acceso á túa conta da Xunta.')))
}
function sources() {
  modal(t('Fuentes y datos','Fontes e datos'),
    p(link(t('Guía de procedimientos y servicios de la Xunta de Galicia','Guía de procedementos e servizos da Xunta de Galicia'),data.source)),
    p(t('Copia del ','Copia do ')+snapshot()+' · '+format(data.items.length)+' '+t('fichas en castellano y gallego. La Xunta actualiza el catálogo a diario. Confirma los requisitos y plazos de cada convocatoria en la ficha oficial.','fichas en castelán e galego. A Xunta actualiza o catálogo a diario. Confirma os requisitos e prazos de cada convocatoria na ficha oficial.')),
    p(t('Atallo ha adaptado los datos de la Xunta al formato JSON y ha añadido orientaciones propias para algunas consultas.','Atallo adaptou os datos da Xunta ao formato JSON e engadiu orientacións propias para algunhas consultas.')),
    p(t('Datos adaptados bajo licencia ','Datos adaptados baixo licenza '),link('CC BY-SA 4.0',data.license),'.'),
    link(t('Consultar la guía oficial','Consultar a guía oficial'),guiaURL(lang),'secondary'))
}
function about() {
  modal(t('Cómo funciona','Como funciona'),
    p(t('Describe lo que necesitas en castellano o gallego. Atallo busca por palabras, expresiones y códigos y te muestra los trámites que coinciden. Evita escribir datos personales o claves.','Describe o que precisas en castelán ou galego. Atallo busca por palabras, expresións e códigos e amósache os trámites que coinciden. Evita escribir datos persoais ou claves.')),
    p(t('Abre una ficha, marca los pasos que ya has preparado y descarga tu lista. Para una solicitud genérica también puedes redactar un borrador.','Abre unha ficha, marca os pasos que xa preparaches e descarga a túa lista. Para unha solicitude xenérica tamén podes redactar un borrador.')),
    p(t('Atallo es independiente. Para presentar una solicitud, continúa en el servicio oficial, identifícate, revisa el formulario y firma allí. Guarda el justificante.','Atallo é independente. Para presentar unha solicitude, continúa no servizo oficial, identifícate, revisa o formulario e asina alí. Garda o xustificante.')),
    link(t('Cómo presentar una solicitud','Como presentar unha solicitude'),engine.ficha('PRESENTAR',lang).url))
}
function changeLanguage(next) {
  if (lang===next) return
  lang=next
  request++
  alert('')
  drawLabels()
  if (!view) return
  if (view.id==='PR004A') {
    view.fields=[...result.querySelectorAll('.field input,.field textarea')].map(e=>e.value)
    view.open=result.querySelector('details').open
  }
  view.rows=view.rows.map(row=>engine.ficha(row.id,lang))
  view.topic=view.audience=''
  view.page=0
  render(false)
}
async function start() {
  let code = loopback ? new URLSearchParams(location.hash.slice(1)).get('enlace') : null
  if (code) history.replaceState(null,'',location.pathname)
  const get = async name => {
    const response = await fetch('./'+name+'.json')
    if (!response.ok) throw Error(response.status)
    return response.json()
  }
  const [catalog,guides] = await Promise.all([get('catalogo'),get('guias')])
  data=catalog
  engine=motor(data,guides)
  if (loopback) {
    try {
      session = code ? await post('vincular',{code}) : await post('estado')
      lang=session.lang
      checks.set(session.id,session.checks)
    } catch {
      if (code) alert(t('El enlace de la terminal ya se usó o caducó. Inicia otra sesión.','A ligazón da terminal xa se usou ou caducou. Comeza outra sesión.'))
    }
    code=null
  }
  drawLabels()
  $('home').onclick=goHome
  $('form').onsubmit=e=>{
    e.preventDefault()
    const q=$input.value.trim()
    if (q) search(q)
    else $input.focus()
  }
  $('catalog').onclick=()=>search('')
  $('es').onclick=()=>changeLanguage('es')
  $('gl').onclick=()=>changeLanguage('gl')
  $('cli').onclick=terminal
  $('about').onclick=about
  $('sources').onclick=sources
  $('close').onclick=()=>$('dialog').close()
  $('dialog').onclick=e=>{
    if (e.target!==$('dialog')) return
    const box=e.target.getBoundingClientRect()
    if (e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom) e.target.close()
  }
  if (session) await search(session.id)
}
$('form').onsubmit=e=>e.preventDefault()
start().catch(()=>{
  $('alert').replaceChildren(t('No se pudo cargar el catálogo. ','Non se puido cargar o catálogo. '),link(t('Abrir la guía de la Xunta','Abrir a guía da Xunta'),guiaURL(lang)))
})
