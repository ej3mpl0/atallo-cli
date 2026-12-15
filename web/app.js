import { conversacion } from './chat.mjs'
import { esPesca } from './pesca.mjs'
import { crearPerfil } from './perfil.mjs'
import { conversaTramite, sensible, resolver, pasos, comoRematar } from './itinerario.mjs'
import { ejemplo } from './pesca.mjs'
import { rellenar as cubrirGL } from './gl-pesca-pdf.mjs'
import { rellenar as cubrirES } from './pesca-pdf.mjs'
import { motor, texto, guiaURL, normal } from './motor.mjs'

const $ = id => document.getElementById(id)
const loopback = location.hostname === '127.0.0.1' && location.protocol === 'http:' && !!document.querySelector('meta[name=atallo-local]')
let lang = location.hash === '#es' ? 'es' : 'gl'
const t = (es, gl) => lang === 'gl' ? gl : es
const format = n => new Intl.NumberFormat('de-DE').format(n)
const small = matchMedia('(max-width: 550px)')
const paths = {
  chevron:'M6 9l6 6 6-6',
  tick:'M5 12.5l4.5 4.5L19 7',
  user:'M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9ZM4 21a7 6 0 0 1 7-6h2a7 6 0 0 1 7 6',
  calendar:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 3v4m10-4v4M3 10h18',
  back:'M20 12H4m7-7-7 7 7 7',
  chat:'M20 4H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h3v3l5-3h8a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2ZM7 10h10M7 14h6',
  up:'M12 20V4m-7 7 7-7 7 7',
  next:'M4 12h16m-7-7 7 7-7 7',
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
  $('q').placeholder = small.matches ? t('Quiero pescar…','Quero pescar…') : t('Por ejemplo, quiero sacar la licencia de pesca','Por exemplo, quero sacar a licenza de pesca')
}
small.addEventListener('change',placeholder)

let engine, data, servizos, rexistros, session, view = null, request = 0, pending = Promise.resolve()
const checks = new Map()
const perfil=crearPerfil({el,button,icon,t,modal})
function avisoPDF(){
  return el('aside','avisoPDF',icon('info',20),el('div','',
    el('strong','',t('Revisa que el PDF esté bien.','Revisa que o PDF estea ben.')),
    p(t('Ábrelo y comprueba todas las páginas, los datos, las casillas y los anexos. Completa lo que falte antes de firmar.','Ábreo e comproba todas as páxinas, os datos, as casas marcadas e os anexos. Completa o que falte antes de asinar.'))))
}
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
      alert(t('Sesión de terminal cerrada.','Pechouse a sesión do terminal.'))
    } catch { alert(t('No se pudo confirmar el cierre. Cierra el servidor con Ctrl+C.','Non se puido confirmar o peche. Pecha o servidor con Ctrl+C.'));close.disabled=false }
  })
  const note = t('Terminal vinculada · ','Terminal vinculado · ')
  sessionBox.append(el('div','local',button(note+id,()=>search(id),'textLink','cli'), close))
}
function sync(id, flags) {
  if (session?.id !== id) return
  const body = {id,checks:[...flags]}
  pending = pending.then(() => session?.id === id && post('progreso',body)).catch(() => {
    session = null
    drawSession()
    alert(t('Se perdió la conexión con la terminal. Puedes seguir aquí.','Perdeuse a conexión co terminal. Podes seguir aquí.'))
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
  const perfLabel=t('Mi perfil','O meu perfil')
  $('perfil').replaceChildren(icon('user',20),el('span','',perfLabel))
  $('perfil').setAttribute('aria-label',perfLabel)
  $('perfil').title=perfLabel
  $('headline').replaceChildren(t('¿Qué necesitas ','Que precisas '),el('em','','tramitar?'))
  const n = format(data.items.length)
  $('subtitle').textContent = t('Cuéntame qué necesitas y te guío paso a paso.','Cóntame que precisas e guíote paso a paso.')
  $('submit').textContent=t('Empezar','Comezar')
  $('catalog').title='Catálogo · '+n+' '+t('trámites','trámites')
  $('magnify').replaceChildren(icon('chat',25))
  $input.setAttribute('aria-label','Buscar trámites')
  placeholder()
  $('examples').replaceChildren(...[
    ['fish',t('Licencia de pesca','Licenza de pesca')],
    ['house',t('Ayudas al alquiler','Axudas ao alugueiro')],
    ['family','Familia numerosa'],
    ['card','Carné Xove']
  ].map(([symbol,q])=>button(q,()=>search(q),'chip',symbol)))
  $('disclosure').replaceChildren(icon('info',16),t('Proyecto independiente · No oficial','Proxecto independente · Non oficial'))
  $('about').textContent = 'Cómo funciona'
  if (lang==='gl') $('about').textContent='Como funciona'
  $('sources').textContent = t('Fuentes','Fontes')
  $('close').setAttribute('aria-label',t('Cerrar','Pechar'))
  $('close').replaceChildren(icon('close',20))
  drawSession()
  if ($input.value) suxerir()
}
const esDemo = () => new URL(location.href).searchParams.get('simular')==='PE405A'
let pdfURL = null
let plantilla = null, idiomaModelo=''
function descartarPDF(){
  if(pdfURL)URL.revokeObjectURL(pdfURL)
  pdfURL = null
}
function rutaSimulacion(activa){
  if(activa === esDemo())return
  const u=new URL(location.href)
  if(activa)u.searchParams.set('simular','PE405A')
  else u.searchParams.delete('simular')
  history.replaceState(null,'',u)
}
function renderSimulacion(){
  const opciones=view.demo
  const article=el('article','sim')
  const salir=button(t('Volver a la ficha','Volver á ficha'),()=>{
    view.demo=null
    render()
  },'textLink','list')
  const nav=el('div','aux',salir,button(t('Nueva consulta','Nova consulta'),goHome,'textLink','search'))
  const tag=el('div','tag',el('span','','PE405A'),t('Simulación · Sin validez oficial','Simulación · Sen validez oficial'))
  article.append(tag,title(t('Pesca marítima en superficie','Pesca marítima en superficie')),
    el('p','summary',t('Elige las opciones de la licencia. El PDF se crea aquí con datos ficticios.','Escolle as opcións da licenza. O PDF créase aquí con datos ficticios.')))
  const labels=[
    ['renovacion',t('Tipo de solicitud','Tipo de solicitude'),t('Primera solicitud','Primeira solicitude'),'Renovación'],
    ['mensual',t('Duración de la licencia','Duración da licenza'),'Anual','Mensual'],
    ['postal',t('Notificación preferente','Notificación preferente'),t('Electrónica','Electrónica'),'Postal']
  ]
  const controls=el('div','sim-choices')
  const state=el('div','sim-result')
  state.setAttribute('aria-live','polite')
  const notice=el('div','sim-note',icon('lock',17),
    t('Sin identificación, pago ni firma. No se envía nada a la Xunta.','Sen identificación, pagamento nin sinatura. Non se envía nada á Xunta.'))
  const caption=t('Generar PDF de prueba','Xerar PDF de proba')
  const generar=button(caption,async()=>{
    generar.disabled=true
    generar.textContent=t('Generando PDF…','Xerando PDF…')
    state.replaceChildren()
    const seq=++version
    try {
      const idioma=lang
      if(!plantilla||idiomaModelo!==idioma){
        const res=await fetch(idioma==='gl'?'./gl-pesca-base.bin':'./pesca-base.bin',{credentials:'same-origin',mode:'same-origin'})
        if(!res.ok)throw Error('Descarga')
        plantilla=new Uint8Array(await res.arrayBuffer())
        idiomaModelo=idioma
      }
      const bytes=await (idioma==='gl'?cubrirGL:cubrirES)(plantilla,{...ejemplo,...opciones,demo:true})
      if(!article.isConnected||seq!==version)return
      descartarPDF()
      pdfURL=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}))
      const ver=el('a','secondary',t('Ver PDF','Ver PDF'))
      const bajar=el('a','primary',icon('file'),t('Descargar PDF','Descargar PDF'))
      ver.href=bajar.href=pdfURL
      ver.target='_blank'
      ver.rel='noopener noreferrer'
      bajar.download='Atallo-PE405A-'+(opciones.renovacion?'renovacion':'alta')+'-'+(opciones.mensual?'mensual':'anual')+'-'+(opciones.postal?'postal':'electronica')+'-simulacion.pdf'
      const resumen=labels.map(([key,,a,b])=>opciones[key]?b:a).join(' · ')
      generar.hidden=true
      state.append(el('div','sim-ready',
        el('h3','',t('PDF de prueba listo','PDF de proba listo')),
        el('p','small',resumen),avisoPDF(),el('div','sim-links',ver,bajar)))
      ver.focus({preventScroll:true})
      state.scrollIntoView({block:'nearest'})
    } catch {
      if(!article.isConnected||seq!==version)return
      plantilla=null
      state.append(el('p','sim-error',t('No se pudo verificar la plantilla. Recarga Atallo e inténtalo de nuevo.','Non se puido verificar o modelo. Recarga Atallo e téntao de novo.')))
    } finally {
      if(seq===version)resetButton()
    }
  },'primary sim-generate','file')
  function resetButton(){
    generar.disabled=false
    generar.replaceChildren(icon('file'),caption)
  }
  let version=0
  for(const [key,question,first,second] of labels){
    const row=el('fieldset','sim-field',el('legend','',question))
    const group=el('div','sim-options')
    for(const [value,name] of [[false,first],[true,second]]){
      const choice=el('input')
      choice.type='radio'
      choice.name=key
      choice.checked=opciones[key]===value
      choice.onchange=()=>{
        opciones[key]=value
        version++
        descartarPDF()
        state.replaceChildren()
        generar.hidden=false
        resetButton()
      }
      group.append(el('label','',choice,el('span','',name)))
    }
    row.append(group)
    controls.append(row)
  }
  article.append(controls,notice,avisoPDF(),generar,state)
  result.append(nav,article)
}

let reloxo=0, seleccion=-1
function limparSuxestions(){
  clearTimeout(reloxo)
  seleccion=-1
  $('suxestions').replaceChildren()
  $('suxestions').hidden=true
  document.body.classList.remove('escribindo')
  $input.removeAttribute('aria-activedescendant')
  $('submit').replaceChildren(t('Empezar','Comezar'))
  $('submit').removeAttribute('aria-label')
}
function teclasInicio(event){
  const btns=[...$('suxestions').querySelectorAll('button')]
  if(event.key==='Escape'){
    $input.value=''
    limparSuxestions()
    alert('')
    return
  }
  if(!btns.length)return
  if(event.key==='Enter'&&seleccion>=0){
    event.preventDefault()
    btns[seleccion].click()
    return
  }
  if(!['ArrowDown','ArrowUp'].includes(event.key))return
  event.preventDefault()
  seleccion=event.key==='ArrowDown'?(seleccion+1)%btns.length:seleccion<=0?btns.length-1:seleccion-1
  btns.forEach((b,i)=>b.classList.toggle('activo',seleccion===i))
  $input.setAttribute('aria-activedescendant',btns[seleccion].id)
}
function suxerir(){
  const q=$input.value.trim()
  if(!document.body.classList.contains('home')||!engine)return
  alert('')
  if(!q)return limparSuxestions()
  document.body.classList.add('escribindo')
  $('submit').replaceChildren(icon('up',24))
  $('submit').setAttribute('aria-label',t('Enviar consulta','Enviar consulta'))
  seleccion=-1
  $input.removeAttribute('aria-activedescendant')
  clearTimeout(reloxo)
  const box=$('suxestions')
  const indicar=s=>{
    const marca=el('img')
    marca.alt='';marca.src='marca.svg'
    box.replaceChildren(el('div','respondendo',marca,el('span','',s)))
    box.hidden=false
  }
  if(sensible(q))return indicar(t('Para buscar, evita escribir datos personales o claves.','Evita escribir datos persoais ou contrasinais na busca.'))
  const v=normal(q)
  if(v.length<3)return indicar(t('Cuéntame qué trámite necesitas.','Cóntame que trámite precisas.'))
  if(box.hidden)indicar(t('Te leo…','Estou a lerte…'))
  reloxo=setTimeout(()=>{
    if($input.value.trim()!==q||!document.body.classList.contains('home'))return
    const pesca=esPesca(q)
    let rows=pesca?[]:engine.buscar(q,lang).slice(0,3)
    if(!rows.length&&!pesca){
      const ultimo=v.split(' ').at(-1)
      if(ultimo.length>2)rows=data.items.filter(r=>r.id.toLowerCase().startsWith(ultimo)||(' '+normal(r[lang].title)).includes(' '+ultimo)).slice(0,3).map(r=>ficha(r.id))
    }
    const label=pesca?t('Te ayudo a preparar la licencia.','Axúdoche a preparar a licenza.'):rows.length?t('¿Te refieres a esto?','Refíreste a isto?'):t('Prueba con el nombre del trámite o su código.','Proba co nome do trámite ou co seu código.')
    indicar(label)
    const opcion=(titulo,det,fn)=>{
      const b=button(el('span','',el('strong','',titulo),el('small','',det)),fn,'suxestion')
      b.append(icon('next',20))
      b.id='resultado-'+box.childElementCount
      box.append(b)
    }
    if(pesca)opcion(t('Licencia de pesca','Licenza de pesca'),t('Mar o río · Abrir el chat','Mar ou río · Abrir a conversa'),()=>search(q))
    for(const f of rows)opcion(f.title,f.official?f.id+' · '+nomeFiltro(f.category):nomeFiltro(f.category),()=>{
      view={q,rows,id:f.id,topic:'',audience:'',page:0,expanded:false}
      abrirTramite(f.id,q,rows.length>1)
    })
  },100)
}

let chat=null
const ficha=id=>engine.ficha(id,lang)
function abrirTramite(id,q='',desdeLista=false){
  if(['PE405A','MT806A'].includes(id)){
    return abrirChat(id==='PE405A'?t('Quiero pescar en el mar','Quero pescar no mar'):t('Quiero pescar en río','Quero pescar no río'))
  }
  const recogida=view
  const salir=(lista=false)=>{
    cerrarChat()
    if(!recogida)return goHome()
    view=recogida
    view.rows=view.rows.map(r=>ficha(r.id))
    view.id=lista?null:id
    $input.value=view.q
    render()
  }
  prepararChat(id)
  chat=conversaTramite({id,ficha,reg:rexistros.get(id),extra:servizos[id],el,button,link,t,icon,result,query:q,home:goHome,perfil,avisoPDF,
    back:desdeLista?()=>salir(true):null,detail:()=>salir(),buscar:search,sync,
    check:(code,n)=>{if(!checks.has(code))checks.set(code,Array(n).fill(false));return checks.get(code)}
  })
  chat.dibujar()
}
function cerrarChat(){
  chat?.cerrar()
  chat=null
  document.body.classList.remove('chat')
  const url=new URL(location.href)
  if(url.searchParams.has('chat')){
    url.searchParams.delete('chat')
    history.replaceState(null,'',url)
  }
}
function prepararChat(ruta){
  limparSuxestions()
  request++
  descartarPDF()
  rutaSimulacion(false)
  cerrarChat()
  view=null
  $input.value=''
  $input.blur()
  document.body.classList.remove('home')
  document.body.classList.add('chat')
  const url=new URL(location.href)
  url.searchParams.set('chat',ruta)
  history.replaceState(null,'',url)
}
function abrirChat(query=''){
  prepararChat('pesca')
  chat=conversacion({el,button,link,t,icon,result,query,home:goHome,perfil,avisoPDF,
    ficha:id=>engine.ficha(id,lang),detail:id=>search(id,false,true)})
  chat.dibujar()
}
window.addEventListener('pagehide',()=>{
  if(chat){chat.cerrar();chat=null}
  descartarPDF()
})
window.addEventListener('pageshow',e=>{if(e.persisted)goHome()})
function goHome() {
  limparSuxestions()
  cerrarChat()
  descartarPDF()
  rutaSimulacion(false)
  request++
  alert('')
  $input.value = ''
  view = null
  result.replaceChildren()
  document.body.classList.add('home')
  window.scrollTo(0,0)
}
async function search(q, demo=false, soloFicha=false) {
  limparSuxestions()
  const current = ++request
  alert('')
  $input.value = q
  if (q && (!normal(q) || sensible(q))) {
    alert(t('Utiliza solo palabras clave o un código de trámite. Evita los datos personales.','Usa só palabras clave ou un código de trámite. Evita os datos persoais.'))
    $input.focus()
    return
  }
  if (!demo&&!soloFicha&&esPesca(q))return abrirChat(q)
  cerrarChat()
  let rows
  try { rows = loopback ? await post('buscar',{q,lang}) : engine.buscar(q,lang) }
  catch {
    rows = engine.buscar(q,lang)
    alert(t('Servidor local desconectado. Se usa la copia del navegador.','Servidor local desconectado. Úsase a copia do navegador.'))
  }
  if (current !== request) return
  const best = q && (rows.length === 1 || rows[0]?.best)
  view = {q,rows,id:best ? rows[0].id : null,topic:'',audience:'',page:0,expanded:false}
  if(view.id&&!demo&&!soloFicha)return abrirTramite(view.id,q)
  if(demo && view.id==='PE405A')view.demo={renovacion:false,mensual:false,postal:false}
  document.body.classList.remove('home')
  render()
  $input.blur()
}
function render(focus=true) {
  if (!view) return
  result.replaceChildren()
  descartarPDF()
  rutaSimulacion(!!view.demo)
  if(view.demo)renderSimulacion()
  else if (view.id) renderDetail(engine.ficha(view.id,lang))
  else renderList()
  if (focus) {
    result.focus({preventScroll:true})
    window.scrollTo(0,0)
  }
}
// Mantemos os valores do catálogo para filtrar, aínda que cambie a etiqueta visible.
const nomesGL=new Map([
  ['Conservación natureza','Conservación da natureza'],
  ['Recursos mariños:pesca marisqueo acuicultura','Recursos mariños (pesca, marisqueo e acuicultura)'],
  ['Vivenda e Solo','Vivenda e solo'],
  ['Asociacións e ONGs','Asociacións e ONG']
])
const nomeFiltro=value=>lang==='gl'?(nomesGL.get(value)||value):value.replace(/:(?=\S)/g,': ')

function selectFilter(field, label, values) {
  const id='filter-'+field
  const items=[...new Set(values)].sort((a,b)=>a.localeCompare(b,lang))
  items.unshift('')
  const selected=Math.max(0,items.indexOf(view[field]))
  const names=items.map(value=>nomeFiltro(value||label))
  const trigger=button(el('span','',names[selected]),toggle,'filterTrigger',field==='topic'?'catalog':'family')
  const menu=el('div','filterMenu')
  const wrap=el('div','catalogFilter',trigger,menu)
  trigger.append(icon('chevron'))
  trigger.id=id
  trigger.setAttribute('role','combobox')
  trigger.setAttribute('aria-label',label)
  trigger.setAttribute('aria-expanded','false')
  trigger.setAttribute('aria-haspopup','listbox')
  trigger.setAttribute('aria-controls',id+'-menu')
  menu.id=id+'-menu'
  menu.hidden=true
  menu.setAttribute('role','listbox')
  menu.setAttribute('aria-label',label)
  let active=selected, listeners, prefix='', typedAt=0
  const options=names.map((name,i)=>{
    const option=el('div','filterOption',el('span','',name),i===selected?icon('tick',19):null)
    option.id=id+'-'+i
    option.setAttribute('role','option')
    option.setAttribute('aria-selected',String(i===selected))
    option.onclick=()=>choose(i)
    option.onpointermove=event=>{
      if(event.pointerType==='mouse'&&active!==i) highlight(i,false)
    }
    menu.append(option)
    return option
  })

  function choose(i) {
    close()
    if(i!==selected){
      view[field]=items[i]
      view.page=0
      render(false)
    }
    $(id).focus({preventScroll:true})
  }
  function highlight(i,scroll=true) {
    options[active].classList.remove('current')
    active=Math.max(0,Math.min(i,items.length-1))
    const row=options[active]
    row.classList.add('current')
    trigger.setAttribute('aria-activedescendant',row.id)
    if(!scroll)return
    const top=row.offsetTop, end=top+row.offsetHeight
    if(top<menu.scrollTop+6)menu.scrollTop=top-6
    else if(end>menu.scrollTop+menu.clientHeight-6)menu.scrollTop=end-menu.clientHeight+6
  }
  function position() {
    const rect=trigger.getBoundingClientRect()
    const above=rect.top-20, below=window.innerHeight-rect.bottom-20
    const flip=below<270&&above>below
    wrap.classList.toggle('above',flip)
    menu.style.setProperty('--room',Math.floor(Math.max(100,flip?above:below))+'px')
  }
  function close() {
    if(menu.hidden)return
    listeners.abort()
    menu.hidden=true
    prefix=''
    trigger.setAttribute('aria-expanded','false')
    trigger.removeAttribute('aria-activedescendant')
  }
  function open() {
    if(!menu.hidden)return
    trigger.focus({preventScroll:true})
    trigger.setAttribute('aria-expanded','true')
    position()
    menu.hidden=false
    highlight(selected)
    listeners=new AbortController()
    const outside=event=>{if(!wrap.contains(event.target))close()}
    const {signal}=listeners
    document.addEventListener('pointerdown',outside,{signal,capture:true})
    document.addEventListener('focusin',outside,{signal})
    window.addEventListener('resize',position,{signal})
    window.addEventListener('blur',close,{signal})
  }
  function toggle() {
    if(menu.hidden)open()
    else close()
  }
  // O foco permanece no control mentres se percorren as opcións.
  menu.onmousedown=e=>e.preventDefault()
  trigger.onkeydown=e=>{
    const key=e.key
    if(e.ctrlKey||e.metaKey||e.isComposing)return
    if(key==='Tab'){close();return}
    if(key==='Escape'&&!menu.hidden){e.preventDefault();close();return}
    if(key==='Enter'||key===' '){
      e.preventDefault()
      if(e.repeat)return
      if(menu.hidden)open()
      else choose(active)
      return
    }
    if(['ArrowDown','ArrowUp','Home','End','PageDown','PageUp'].includes(key)){
      e.preventDefault()
      if(e.altKey&&key==='ArrowUp'){close();return}
      const wasClosed=menu.hidden
      open()
      if(e.altKey&&wasClosed)return
      const targets={ArrowDown:active+1,ArrowUp:active-1,Home:0,End:items.length-1,PageDown:active+6,PageUp:active-6}
      highlight(targets[key])
      return
    }
    if(key.length!==1||e.altKey||!normal(key))return
    e.preventDefault()
    open()
    const letter=normal(key)
    prefix=e.timeStamp-typedAt<800?prefix+letter:letter
    typedAt=e.timeStamp
    const find=part=>names.findIndex(name=>normal(name).startsWith(part))
    let i=find(prefix)
    if(i<0){prefix=letter;i=find(letter)}
    if(i>=0)highlight(i)
  }
  return wrap
}
const openDetail = id => abrirTramite(id,view.q,true)
function renderList() {
  const {q,rows,page,topic,audience} = view
  const filtered = rows.filter(r=>(!topic||r.category===topic)&&(!audience||r.audience.includes(audience)))
  result.append(el('div','aux',button(t('Nueva consulta','Nova consulta'),goHome,'textLink','search')))
  const fish = new Set(rows.slice(0,2).map(f=>f.id))
  if (q && !view.expanded && fish.has('MT806A') && fish.has('PE405A')) {
    const choices = el('div','list')
    for (const [id,label] of [['MT806A',t('En río o embalse','No río ou nun encoro')],['PE405A',t('En el mar','No mar')]]) {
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
      result.append(p(t('No hay coincidencias con estos filtros.','Non hai resultados con estes filtros.')),button(t('Limpiar filtros','Limpar filtros'),()=>{view.topic=view.audience='';render()},'secondary center'))
    } else result.append(p(t('No encontré ese trámite. Prueba con menos palabras o con su código.','Non atopei ese trámite. Proba con menos palabras ou co seu código.')),el('div','btnline',link(t('Buscar en la guía de la Xunta','Buscar na guía da Xunta'),guiaURL(lang),'primary'),button('Catálogo',()=>search(''),'secondary')))
    return
  }
  const list = el('div','list')
  const perPage = 10
  for (const f of filtered.slice(page*perPage,(page+1)*perPage)) {
    const b = button(el('strong','',f.title),()=>openDetail(f.id),'row')
    b.append(el('span','small',(f.official?f.id:new URL(f.url).hostname)+' · '+nomeFiltro(f.category)))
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
  const c=resolver(f,rexistros.get(f.id),servizos[f.id])
  f={...f,steps:pasos(f,c,t),startUrl:c.ruta||null}
  const nav = el('div','aux')
  if (view.rows.length>1) nav.append(button(view.q?t('Ver resultados','Ver resultados'):t('Volver al catálogo','Volver ao catálogo'),()=>{view.id=null;render()},'textLink','list'))
  nav.append(button(t('Nueva consulta','Nova consulta'),goHome,'textLink','search'))
  const content = el('article','detail',el('div','tag',f.official?el('span','',f.id):null,f.official?nomeFiltro(f.category):new URL(f.url).hostname),title(f.title),el('p','summary',f.summary))
  result.append(nav,content)
  if (f.period) content.append(el('p','period',f.period))
  if(!['PE405A','MT806A'].includes(f.id)){
    content.append(el('div','btnline',button(t('Preparar en el chat','Preparar na conversa'),()=>abrirTramite(f.id,view.q,view.rows.length>1),'primary','chat')))
  }
  if(['PE405A','MT806A'].includes(f.id)){
    content.append(el('div','sim-invite',
      el('div','',el('h3','',t('Prepara tu PDF conmigo','Prepara o teu PDF comigo')),
      el('p','small',f.id==='PE405A'?t('Rellena el borrador de superficie desde el chat.','Cubre na conversa o borrador da solicitude de pesca en superficie.'):t('Reúne tus datos en una ficha para pesca con caña.','Reúne nunha ficha os datos para a licenza de pesca fluvial con cana.'))),
      button(t('Abrir el chat','Abrir a conversa'),()=>abrirChat(f.id==='PE405A'?t('Quiero pescar en el mar','Quero pescar no mar'):t('Quiero pescar en río','Quero pescar no río')),'primary','fish')))
  }
  if(f.id==='PE405A'){
    const action=button(t('Simular solicitud','Simular solicitude'),()=>{
      view.demo={renovacion:false,mensual:false,postal:false}
      render()
    },'primary','file')
    action.className='textLink'
    content.append(el('div','btnline',action))
  }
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
    const draft = el('details','',el('summary','',t('Redactar un borrador','Redactar un borrador')),el('p','small',t('El texto solo se incluye en tu descarga. Al salir de la ficha se borra. Evita incluir datos personales o claves.','O texto só se inclúe no ficheiro que descargues. Ao saíres da ficha, bórrase. Evita incluír datos persoais ou contrasinais.')))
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
  const fin=comoRematar(f,c,t).filter(s=>!f.steps.some(step=>step.includes(s)))
  if(fin.length)content.append(el('details','paper',el('summary','',t('Cómo terminar el trámite','Como rematar o trámite')),
    el('ol','nextSteps',...fin.map(s=>el('li','',s)))))
  const actions = el('div','actions')
  if(c.ruta)actions.append(link(c.sede?t('Continuar en la sede','Continuar na sede'):t('Ir al servicio oficial','Ir ao servizo oficial'),c.ruta,'primary','lock'))
  if(c.modelo)actions.append(link(t('Modelo en blanco','Modelo en branco'),c.modelo,c.ruta?'textLink':'primary','file'))
  const label = f.official?t('Ficha oficial','Ficha oficial'):t('Ir al servicio oficial','Ir ao servizo oficial')
  actions.append(link(label,f.url,c.ruta||c.modelo?'secondary':'primary'),button(f.id==='PR004A'?t('Descargar borrador','Descargar borrador'):t('Descargar lista','Descargar lista'),()=>save(f),'textLink','file'))
  content.append(actions,el('p','small',t('Atallo te ayuda a preparar el trámite. Tú decides si continúas en el servicio oficial.','Atallo axúdache a preparar o trámite. Ti decides se continúas no servizo oficial.')))
}
function modal(heading,...nodes) {
  const name = title(heading)
  name.id = 'modalHeading'
  $('contents').replaceChildren(name,...nodes)
  $('dialog').showModal()
}
function terminal() {
  const id = (typeof chat?.id==='function'?chat.id():chat?.id) || view?.id || 'BS423A'
  const cmd = 'node atallo.mjs tramitar '+id+' --abrir'+t(' --es',' --gl')
  const pre = el('pre','',cmd)
  const copy = button(t('Copiar comando','Copiar a orde'),async () => {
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
  modal(t('Atallo en la terminal','Atallo no terminal'),
    p(loopback?t('Ejecuta este comando desde la carpeta de Atallo.','Executa esta orde desde o cartafol de Atallo.'):t('Descomprime el archivo y ejecuta el comando dentro de la carpeta de Atallo. Necesitas Node.js 20 o posterior.','Descomprime o ficheiro e executa a orde no cartafol de Atallo. Precisas a versión 20 de Node.js ou unha posterior.')),
    pre,actions,
    p(t('Se abre una web local para preparar el trámite. El enlace funciona una vez durante dos minutos. La sesión dura 20 minutos y comparte con tu terminal únicamente el progreso de esa lista.','Abrirase unha páxina local para preparar o trámite. Tes dous minutos para usar a ligazón unha soa vez. A sesión dura 20 minutos. O terminal só recibe información sobre os pasos que marcas na lista.')),
    el('p','small',t('La sesión de Atallo no da acceso a tu cuenta de la Xunta.','A sesión de Atallo non dá acceso á túa conta da Xunta.')))
}
function sources() {
  modal(t('Fuentes y datos','Fontes e datos'),
    p(link(t('Guía de procedimientos y servicios de la Xunta de Galicia','Guía de procedementos e servizos da Xunta de Galicia'),data.source)),
    p(t('Copia del ','Copia do ')+snapshot()+' · '+format(data.items.length)+' '+t('fichas en castellano y gallego. La Xunta actualiza el catálogo a diario. Confirma los requisitos y plazos de cada convocatoria en la ficha oficial.','fichas en castelán e galego. A Xunta actualiza o catálogo a diario. Confirma os requisitos e prazos de cada convocatoria na ficha oficial.')),
    p(t('Atallo ha adaptado los datos de la Xunta al formato JSON y ha añadido orientaciones propias para algunas consultas.','Atallo adaptou os datos da Xunta ao formato JSON e engadiu orientacións propias para algunhas consultas.')),
    p(link(t('Directorio oficial de la Xunta','Directorio oficial da Xunta'),'https://dirof.xunta.gal/diroficial/v2/')),
    p(t('Datos adaptados bajo licencia ','Datos adaptados baixo licenza '),link('CC BY-SA 4.0',data.license),'.'),
    link(t('Consultar la guía oficial','Consultar a guía oficial'),guiaURL(lang),'secondary'))
}
function about() {
  modal(t('Cómo funciona','Como funciona'),
    p(t('Describe lo que necesitas en castellano o gallego. Atallo busca por palabras, expresiones y códigos y te muestra los trámites que coinciden. Evita introducir datos personales o claves en el buscador.','Conta o que precisas en galego ou en castelán. Atallo busca por palabras, expresións e códigos e amósache os trámites que coinciden coa túa busca. Non escribas datos persoais nin contrasinais no buscador.')),
    p(t('Puedes preparar todos los trámites del catálogo con preguntas y respuestas locales. La hoja de preparación te sirve de guía. Algunos trámites permiten además rellenar un modelo PDF compatible. Tu perfil opcional solo dura en esta pestaña hasta que lo borres o recargues.','Podes preparar calquera trámite do catálogo neste navegador. A folla de preparación sérveche de guía. Nalgúns trámites tamén podes cubrir un formulario en PDF. Se creas un perfil, só se garda nesta lapela. Bórrase cando recargas a páxina ou saes dela. Tamén o podes borrar ti.')),
    p(t('Escribe «quiero pescar» para iniciar el chat guiado. Atallo usa tus respuestas en esta pestaña para crear un borrador de superficie o una ficha fluvial. Puedes probar con datos ficticios. Al salir del chat, los datos se descartan. Si descargas el PDF, conserva esa copia en un lugar seguro.','Escribe «quero pescar» para comezar a conversa. Coas túas respostas, Atallo prepara un borrador para a pesca marítima en superficie ou unha ficha para a pesca fluvial. Podes probar con datos ficticios. Ao saíres da conversa, bórranse as respostas. Se descargas o PDF, gárdao nun lugar seguro.')),
    p(t('Abre una ficha, marca los pasos que ya has preparado y descarga tu lista. Para una solicitud genérica también puedes redactar un borrador.','Abre unha ficha, marca os pasos que xa preparaches e descarga a túa lista. Para unha solicitude xenérica tamén podes redactar un borrador.')),
    p(t('Pregunta «¿Cómo lo presento?» para ver cómo terminar. Puedes copiar tus datos uno a uno al formulario. La identificación, el pago y la firma, cuando hagan falta, se completan en el servicio oficial.','Pregunta «Como o presento?» para ver como rematar. Podes copiar os datos un a un e pegalos no formulario. Se tes que identificarte, pagar ou asinar, faino no servizo oficial.')),
    link(t('Cómo presentar una solicitud','Como presentar unha solicitude'),engine.ficha('PRESENTAR',lang).url))
}
function changeLanguage(next) {
  if (lang===next) return
  lang=next
  request++
  alert('')
  drawLabels()
  if (chat)return chat.dibujar(false)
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
  const [catalog,guides,extras] = await Promise.all([get('catalogo'),get('guias'),get('servizos').catch(()=>({}))])
  servizos=extras
  rexistros=new Map(catalog.items.map(r=>[r.id,r]))
  data=catalog
  engine=motor(data,guides)
  if (loopback) {
    try {
      session = code ? await post('vincular',{code}) : await post('estado')
      lang=session.lang
      checks.set(session.id,session.checks)
    } catch {
      if (code) alert(t('El enlace de la terminal ya se usó o caducó. Inicia otra sesión.','A ligazón do terminal xa se usou ou caducou. Comeza outra sesión.'))
    }
    code=null
  }
  drawLabels()
  $('home').onclick=goHome
  $('perfil').onclick=()=>perfil.abrir(d=>chat?.perfilActualizado?.(d))
  $input.addEventListener('input',suxerir)
  $input.addEventListener('keydown',teclasInicio)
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
  if (esDemo()) await search('PE405A',true)
  else if (new URL(location.href).searchParams.get('chat')==='pesca')abrirChat()
  else if (session) await search(session.id,false,true)
  else {
    const id=new URL(location.href).searchParams.get('chat')
    if(id&&ficha(id))await search(ficha(id).id)
  }
}
$('form').onsubmit=e=>e.preventDefault()
start().catch(()=>{
  $('alert').replaceChildren(t('No se pudo cargar el catálogo. ','Non se puido cargar o catálogo. '),link(t('Abrir la guía de la Xunta','Abrir a guía da Xunta'),guiaURL(lang)))
})
