import { conversacion } from './chat.mjs'
import { esPesca } from './pesca.mjs'
import { crearPerfil } from './perfil.mjs'
import { conversaTramite, sensible, resolver, pasos, comoRematar } from './itinerario.mjs'
import { ejemplo } from './pesca.mjs'
import { rellenar as cubrirGL } from './gl-pesca-pdf.mjs'
import { rellenar as cubrirES } from './pesca-pdf.mjs'
import { motor, texto, guiaURL, normal, horaMadrid, situacion, procedencia } from './motor.mjs'
import { destinoConsulta } from './orientacion.mjs'
import { calendario, hoxeMadrid, botonPrazos, filtroCalendario, rutaPrazo, lerPrazo, intervalos } from './calendario.mjs'
import { subscricion,filtroTemas } from './subscricions.mjs'
import { cambios } from './cambios.mjs'
import { crearRadar,vistaRadar } from './radar-vista.mjs'
import { vistaAxudas,vistaPercorridos } from './plans-vista.mjs'
import { nomePlan,percorridos } from './preguntas.mjs'
import { fichaRadar } from './radar.mjs'
import { captura,compararCopias,motivos } from './revision.mjs'
import { arquivo, buscarArquivo, fichaArquivo, referencia } from './arquivo.mjs'
import { conDocumentos, idModelo } from './documentos.mjs'
import { crearImpresos } from './impresos.mjs'
import { pescaVixente } from './impreso-campos.mjs'
import { cargarCatalogo } from './publicacion.mjs'

const $ = id => document.getElementById(id)
const loopback = location.hostname === '127.0.0.1' && location.protocol === 'http:' && !!document.querySelector('meta[name=atallo-local]')
let lang = location.hash === '#es' ? 'es' : 'gl'
const t = (es, gl) => lang === 'gl' ? gl : es
const format = n => new Intl.NumberFormat('de-DE').format(n)
const version='1.2.0'
const repo='https://github.com/ej3mpl0/atallo-cli'
const download='https://atallo-cli.vercel.app/descargas/v'+version+'/'
const small = matchMedia('(max-width: 550px)')
const paths = {
  route:'M7 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm10 14a2 2 0 1 0 4 0 2 2 0 0 0-4 0ZM7 5h10a3.5 3.5 0 0 1 0 7H7a3.5 3.5 0 0 0 0 7h10',
  compass:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM16.5 7.5l-3 6-6 3 3-6 6-3Z',
  briefcase:'M4 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Zm4 0V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M2 12q10 3 20 0m-10 0v3',
  book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  care:'M12 21 4 13C-2 6 6 0 12 7c6-7 14-1 8 6Z',
  history:'M3 11a9 9 0 1 1 2.5 7.3M3 5v6h6m3-4v5l3 2',
  refresh:'M3 10a9 9 0 0 1 15-5l3 3m0-5v5h-5M21 14a9 9 0 0 1-15 5l-3-3m0 5v-5h5',
  chevron:'M6 9l6 6 6-6',
  tick:'M5 12.5l4.5 4.5L19 7',
  user:'M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9ZM4 21a7 6 0 0 1 7-6h2a7 6 0 0 1 7 6',
  calendar:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 3v4m10-4v4M3 10h18',
  back:'M20 12H4m7-7-7 7 7 7',
  chat:'M20 4H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h3v3l5-3h8a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2ZM7 10h10M7 14h6',
  up:'M12 20V4m-7 7 7-7 7 7',
  plus:'M5 12h14M12 5v14',
  radar:'M21 12a9 9 0 1 1-9-9m4.5 9a4.5 4.5 0 1 1-4.5-4.5M12 12l8-8M12 12h.01',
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
  if(newData&&revisarTramite())protexerEnlace(a)
  return a
}
function copiarGuia(f){
  if(!f.atalloUrl)return null
  const b=button(t('Copiar enlace a la guía','Copiar ligazón á guía'),async()=>{
    try{
      await navigator.clipboard.writeText(f.atalloUrl)
      b.replaceChildren(icon('tick'),t('Enlace copiado','Ligazón copiada'))
    }catch{
      const campo=el('input')
      campo.readOnly=true
      campo.value=f.atalloUrl
      campo.setAttribute('aria-label',t('Enlace público','Ligazón pública'))
      modal(t('Copia el enlace a la guía','Copia a ligazón á guía'),el('label','field',b.title,campo))
      campo.select()
    }
  },'textLink','copy')
  b.title=t('Solo incluye el código público y el idioma.','Só inclúe o código público e o idioma.')
  b.setAttribute('aria-live','polite')
  return b
}
const p = (...children) => el('p','',...children)
const title = name => el('h2',name.length>60 ? 'long' : '', name)
const alert = text => { $('alert').textContent = text }
const placeholder = () => {
  if(view&&!view.section){
    $('q').placeholder=small.matches?t('Título o código','Título ou código'):t('Buscar por título o código','Buscar por título ou código')
    return
  }
  $('q').placeholder = small.matches ? t('Quiero pescar…','Quero pescar…') : t('Por ejemplo, quiero sacar la licencia de pesca','Por exemplo, quero sacar a licenza de pesca')
}
small.addEventListener('change',placeholder)

let engine, data, servizos, rexistros, session, view = null, pending = Promise.resolve()
let historial, anteriores=[], syncState, updating=false, syncTimer, franxa, newData, copia
let seguinteConsulta=0
const sections={calendar:calendario,history:cambios,radar:vistaRadar,aids:vistaAxudas,journeys:vistaPercorridos}
const areas={calendar:'calendario',history:'cambios',radar:'radar',aids:'axudas',journeys:'percorridos'}
const estadoArea={calendar:{},history:{},radar:{},aids:{},journeys:{}}
const checks = new Map()
const contextoActual=()=>({data,engine,registros:rexistros,servizos,anteriores:()=>anteriores,publicos:{cambios:historial}})
const check=(id,n)=>{
  if(checks.get(id)?.length!==n)checks.set(id,Array(n).fill(false))
  return checks.get(id)
}
const radar=crearRadar({actual:contextoActual,idioma:()=>lang,el,button,t,icon,checks,modal,ligada:id=>session?.id===id,
  cambio:externo=>{
    pintarRadar()
    if(externo&&view?.section&&!view.id)render(false)
  }})
const perfil=crearPerfil({el,button,icon,t,modal})
const impresos=crearImpresos({el,button,link,t,icon,local:()=>loopback&&syncState?.status!=='idle',
  registro:id=>rexistros.get(id)})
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
function prazosActuais(catalog){
  const hoxe=hoxeMadrid(),hora=horaMadrid()
  const cambios=catalog.items.filter(r=>r.start===hoxe||r.end===hoxe).map(r=>{
    const situ=situacion(r,hoxe,hora)
    return r.id+(situ.futuro?'-':situ.pasado?'+':'=')
  })
  return [hoxe,...cambios].join(' ')
}
function instalar(datos){
  const {catalog,guides,extras,docs,log,indice}=datos
  const anterioresPasos=new Map([...checks.keys()].filter(id=>id!==session?.id).map(id=>[id,fichaRadar(contextoActual(),id)]))
  const siguiente=motor(catalog,guides,(id,idioma)=>referencia(anteriores,id,idioma))
  copia=datos
  data=catalog
  engine=siguiente
  servizos=conDocumentos(extras,docs)
  historial=log
  anteriores=arquivo(catalog,log,indice)
  rexistros=new Map(catalog.items.map(r=>[r.id,r]))
  for(const [id,prev] of anterioresPasos){
    const now=fichaRadar(contextoActual(),id)
    if(!prev||!now||now.list!==prev.list||now.base.year!==prev.base.year||now.base.pub!==prev.base.pub)checks.delete(id)
  }
  radar.restaurar()
  franxa=prazosActuais(catalog)
}
const tramiteActual=()=>(typeof chat?.id==='function'?chat.id():chat?.id)||view?.id
function revisarTramite(){
  const id=tramiteActual()
  const anterior=rexistros.get(id)
  if(!newData||!anterior)return ''
  const actual=newData.catalog.items.find(r=>r.id===id)
  if(!actual)return t('Esta ficha ya no figura en la guía actual. Conserva tus datos y consulta la sede antes de continuar.','Esta ficha xa non figura na guía actual. Conserva os datos e consulta a sede antes de continuar.')
  if(situacion(actual).pendiente)return t('No se pudo confirmar el plazo. Guarda tu trabajo y consulta la ficha oficial.','Non se puido confirmar o prazo. Garda o teu traballo e consulta a ficha oficial.')
  if(actual.year!==anterior.year||actual.pub!==anterior.pub)
    return t('Hay una nueva convocatoria. Guarda tu trabajo y revisa el modelo vigente antes de continuar.','Hai unha nova convocatoria. Garda o teu traballo e revisa o modelo vixente antes de continuar.')
  if(situacion(actual).pasado)return t('El plazo indicado ha terminado. Puedes guardar tu trabajo y consultar la ficha oficial.','O prazo indicado rematou. Podes gardar o traballo e consultar a ficha oficial.')
  const previo=servizos[id]?.[lang],novo=newData.extras[id]?.[lang]
  if(['start','end','startTime','endTime','direct'].some(k=>actual[k]!==anterior[k])
    ||previo?.formUrl!==novo?.formUrl||previo?.serviceUrl!==novo?.serviceUrl)
    return t('Han cambiado el plazo o la vía de presentación. Guarda tu trabajo y consulta la ficha actual.','Cambiou o prazo ou a vía de presentación. Garda o traballo e consulta a ficha actual.')
  const par=compararCopias(captura(anterior,servizos[id]),captura(actual,{...newData.extras[id],documentos:newData.docs[id]}))
  if(motivos(par).some(k=>['model','annexes','channel'].includes(k)))
    return t('Se ha actualizado el formulario, el canal o el índice de anexos. Guarda tu trabajo y revisa la ficha oficial.',
      'Actualizouse o formulario, a canle ou o índice de anexos. Garda o traballo e revisa a ficha oficial.')
  return ''
}
function protexerEnlace(a){
  const id=tramiteActual(),url=servizos[id]?.[lang]?.serviceUrl
  if(!id||(!a.href.startsWith('https://sede.xunta.gal/presenta/')&&(!url||a.href!==new URL(url).href)))return
  a.href='https://sede.xunta.gal/'+lang+'/detalle-procedemento?codtram='+id
  a.replaceChildren(icon('next'),t('Consultar en la sede','Consultar na sede'))
}
function protexerTramite(mensaje){
  // Conservar o traballo da persoa e substituír só os accesos de inicio.
  for(const a of document.querySelectorAll('#result a[href],.impreso a[href]'))protexerEnlace(a)
  const nota=document.querySelector('.impreso .pdfRevision')
  if(nota)nota.textContent=mensaje
}
function avisoSync(){
  const estado=syncState?.status
  const aviso=$('refresh')
  const recargar=!!newData
  aviso.hidden=!recargar&&(estado!=='error'||!!view?.section)
  const cambio=revisarTramite()
  if(cambio)protexerTramite(cambio)
  aviso.textContent=aviso.hidden?'':cambio?cambio
    :recargar?t('Catálogo actualizado. Al salir del trámite verás la nueva versión.','Actualizouse o catálogo. Ao saíres do trámite verás a nova versión.')
    :t('No se pudo actualizar. Usamos la copia del ','Non se puido actualizar. Usamos a copia do ')+snapshot()+'.'
  const host=$('syncInfo')
  if(!host)return
  const stamp=data.checkedAt?new Intl.DateTimeFormat('es-ES',{timeZone:'Europe/Madrid',dateStyle:'short',timeStyle:'short'}).format(new Date(data.checkedAt)):snapshot()
  const fecha=t('Última comprobación · ','Última comprobación · ')+stamp
  const parcial=data.aperturas?.pending?.length||data.aperturas?.checked&&data.aperturas.checked!==data.date
  const atrasada=!loopback&&Date.now()-Date.parse(data.checkedAt)>8*3600000
  const msg=estado==='checking'?(loopback?t('Comprobando la guía de la Xunta…','Comprobando a guía da Xunta…'):t('Buscando cambios publicados…','Buscando cambios publicados…'))
    :estado==='error'?t('No se pudo actualizar. ','Non se puido actualizar. ')+fecha
    :atrasada?t('Comprueba los plazos en la sede. ','Comproba os prazos na sede. ')+fecha
    :estado==='idle'?'Copia local · '+stamp
    :parcial?t('Aperturas pendientes de revisión. ','Aperturas pendentes de revisión. ')+fecha:fecha
  host.dataset.status=atrasada?'error':estado||''
  host.querySelector('span').textContent=msg
  const btn=host.querySelector('button')
  const espera=syncState?.manualAt>Date.now()&&estado!=='checking'
  btn.disabled=estado==='checking'||updating||espera
  btn.title=espera?t('Espera unos segundos antes de volver a comprobar.','Agarda uns segundos antes de volver comprobar.')
    :loopback?t('Buscar cambios en la guía de la Xunta','Buscar cambios na guía da Xunta')
    :t('Comprobar la última versión publicada por Atallo','Comprobar a última versión publicada por Atallo')
  btn.hidden=loopback&&estado==='idle'
}
function indicador(){
  const mensaje=el('span')
  mensaje.setAttribute('role','status')
  const label=loopback?t('Actualizar ahora','Actualizar agora'):'Buscar cambios'
  const n=el('div','syncInfo',mensaje,button(label,()=>comprobar(true),'textLink','refresh'))
  n.id='syncInfo'
  return n
}
function aplicarPendiente(){
  if(!newData||chat||view?.id)return
  instalar(newData)
  newData=null
  if(view){
    const consulta=view.section?{items:[]}:engine.consultar(view.q,lang)
    view.rows=consulta.items
    view.question=consulta.question
    view.page=0
    render(false)
  }
  drawLabels()
}
async function comprobar(manual=false,visible=false){
  if(updating)return
  clearTimeout(syncTimer)
  updating=true
  if(manual){syncState={status:'checking'};avisoSync()}
  const actual=newData||copia
  const cambioPrazo=franxa!==prazosActuais(actual.catalog)
  try{
    if(loopback){
      syncState=await post(manual?'actualizar':'sincronizacion')
      if(syncState.checkedAt&&syncState.checkedAt!==actual.catalog.checkedAt)
        newData=await cargarCatalogo({local:true})
    }else if(!document.hidden&&(manual||visible||cambioPrazo||Date.now()>=seguinteConsulta)){
      const nova=await cargarCatalogo({anterior:actual})
      if(nova)newData=nova
      seguinteConsulta=Date.now()+5*60000
      syncState={status:'ok'}
    }
  }catch{
    syncState={status:'error'}
    seguinteConsulta=Date.now()+60000
  }
  finally{
    updating=false
    // O calendario segue avanzando mesmo se falla a conexión.
    if(cambioPrazo&&!newData)newData=actual
    if(newData){
      franxa=prazosActuais(newData.catalog)
      aplicarPendiente()
    }
    avisoSync()
    const espera=syncState.manualAt-Date.now()
    syncTimer=setTimeout(()=>comprobar(),syncState.status==='checking'?1500:espera>0?Math.min(espera+100,60000):60000)
  }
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
  if(radar.mapa.has(id)&&session?.id!==id)radar.modificar(id,{flags})
  if (session?.id !== id) return
  const body = {id,checks:[...flags]}
  pending = pending.then(() => session?.id === id && post('progreso',body)).catch(() => {
    session = null
    drawSession()
    alert(t('Se perdió la conexión con la terminal. Puedes seguir aquí.','Perdeuse a conexión co terminal. Podes seguir aquí.'))
  })
}
function pintarRadar(){
  const {count,rows}=radar.resumen()
  const label=t('Mi radar','O meu radar')
  const b=$('radar')
  const total=count||rows.length
  b.replaceChildren(icon('radar',20),el('span','','Radar'))
  if(total)b.append(' ',el('b',count?'radarBadge hasAlert':'radarBadge',String(total)))
  b.setAttribute('aria-label',total?'Radar '+total+(count?t(' con novedades',' con novidades'):t(' en seguimiento',' en seguimento')):label)
  b.title=label
  const volver=$('radarReturn')
  volver.replaceChildren()
  if(count)volver.append(button(t('Hay novedades en tu radar','Hai novidades no teu radar')+' · '+count,
    ()=>verSeccion('radar'),'chip radarAlert','radar'))
  $('radarStatus').textContent=label+' · '+rows.length+t(' en seguimiento',' en seguimento')
  radar.actualizar()
}
function drawLabels() {
  document.documentElement.lang = lang
  for (const id of ['es','gl']) $(id).setAttribute('aria-pressed',String(lang === id))
  $('tools').setAttribute('aria-label',t('Herramientas e idioma','Ferramentas e idioma'))
  pintarRadar()
  for (const [id,label] of [['catalog','Catálogo'],['calendar','Calendario'],['history','Cambios'],['cli','Terminal']]) {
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
  $('subtitle').textContent = t('Busca entre '+n+' trámites, prepara tu solicitud y continúa en la Xunta.','Busca entre '+n+' trámites, prepara a solicitude e continúa na Xunta.')
  $('submit').textContent=view?'Buscar':t('Empezar','Comezar')
  $('catalog').title='Catálogo · '+n+' '+t('trámites','trámites')
  $('magnify').replaceChildren(icon('chat',25))
  $input.setAttribute('aria-label','Buscar trámites')
  placeholder()
  $('examples').replaceChildren(...[
    ['fish',t('Licencia de pesca','Licenza de pesca')],
    ['house',t('Ayudas al alquiler','Axudas ao alugueiro')],
    ['family','Familia numerosa']
  ].map(([symbol,q])=>button(q,()=>search(q),'chip',symbol)),
  button(t('Cierres en 7 días','Peches en 7 días'),verPeches,'chip','calendar'))
  $('aids').replaceChildren(icon('compass',22),t('¿Qué ayudas puedo solicitar?','Que axudas podo solicitar?'),icon('next',16))
  $('journeys').replaceChildren(icon('route',22),t('Recorridos guiados','Percorridos guiados'),icon('next',16))
  $('disclosure').replaceChildren(icon('info',16),t('Proyecto independiente · No oficial','Proxecto independente · Non oficial'))
  $('credit').textContent = t('Hecho por','Feito por')
  $('about').textContent = t('Cómo funciona','Como funciona')
  $('sources').textContent = t('Fuentes','Fontes')
  $('agents').textContent = t('MCP y Skill','MCP e Skill')
  $('close').setAttribute('aria-label',t('Cerrar','Pechar'))
  $('close').replaceChildren(icon('close',20))
  drawSession()
  avisoSync()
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
  $('submit').replaceChildren(document.body.classList.contains('home')?t('Empezar','Comezar'):'Buscar')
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
function consultaWeb(q){
  const destino=destinoConsulta(q,lang)
  if(destino&&(['peches','aperturas'].includes(destino.view)||Object.values(areas).includes(destino.view)))
    return {destino,items:[]}
  const consulta=engine.consultar(q,lang)
  // O asistente de pesca non debe interceptar outros códigos ou títulos.
  const pesca=esPesca(q)&&pescaDisponible()&&consulta.items.length>0&&
    consulta.items.every(f=>['PE405A','MT806A'].includes(f.id))
  return {...consulta,pesca}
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
    const {items,question,pesca,destino}=consultaWeb(q)
    let rows=pesca?[]:items.slice(0,3)
    if(!rows.length&&!pesca&&!v.includes(' ')){
      const ultimo=v.split(' ').at(-1)
      if(ultimo.length>2)rows=data.items.filter(r=>r.id.toLowerCase().startsWith(ultimo)||(' '+normal(r[lang].title)).includes(' '+ultimo)).slice(0,3).map(r=>ficha(r.id))
    }
    const previas=!rows.length&&!pesca?buscarArquivo(anteriores,q).slice(0,3):[]
    const label=question||(pesca?t('Te ayudo a preparar la licencia.','Axúdoche a preparar a licenza.'):rows.length?t('¿Te refieres a esto?','Refíreste a isto?'):previas.length?'Convocatorias anteriores':t('Prueba con el nombre del trámite o su código.','Proba co nome do trámite ou co seu código.'))
    indicar(label)
    const opcion=(titulo,det,fn)=>{
      const b=button(el('span','',el('strong','',titulo),el('small','',det)),fn,'suxestion')
      b.append(icon('next',20))
      b.id='resultado-'+box.childElementCount
      box.append(b)
    }
    if(destino){
      indicar(t('Ir a la sección','Ir á sección'))
      opcion(destino.title,destino.days?t('Incluye hoy · Hora de Madrid','Inclúe hoxe · Hora de Madrid'):'Atallo',()=>search(q))
      return
    }
    if(pesca)opcion(t('Licencia de pesca','Licenza de pesca'),t('Mar o río · Abrir el chat','Mar ou río · Abrir a conversa'),()=>search(q))
    for(const r of previas)opcion(r[lang].title,r.id+' · '+t('Solo consulta','Só consulta'),()=>search(r.id,false,false,true))
    for(const f of rows)opcion(f.title,f.official?f.id+' · '+nomeFiltro(f.category):nomeFiltro(f.category),()=>{
      if(f.archived)return search(f.id,false,false,true)
      view={q,rows:items.length?items:rows,question,id:f.id,topic:'',audience:'',page:0,expanded:false}
      abrirTramite(f.id,q,view.rows.length>1)
    })
    if(!pesca&&items.length>rows.length)opcion(t('Ver todas las opciones','Ver todas as opcións'),String(items.length),()=>search(q))
  },100)
}

let chat=null
const ficha=id=>engine.ficha(id,lang)
const refrescarFila=({id})=>ficha(id)||referencia(anteriores,id,lang)
const canal=(id,hoy)=>resolver(ficha(id),rexistros.get(id),servizos[id],hoy)
function pescaDisponible(){
  const reg=rexistros.get('MT806A')
  if(reg?.year!=='2021'||reg.pub!=='1'||!rexistros.has('PE405A'))return false
  const mar=canal('PE405A'),rio=canal('MT806A')
  return pescaVixente(rexistros.get('PE405A'),idModelo(mar.modelo))&&!!mar.ruta&&!!rio.ruta
}
function marcarSeccion(id,ruta=areas[id]){
  for(const b of $('sections').querySelectorAll('button')){
    if(b.id===id)b.setAttribute('aria-current','page')
    else b.removeAttribute('aria-current')
  }
  document.body.classList.toggle('indice',!!sections[id])
  const u=new URL(location.href)
  if(id==='calendar')ruta=rutaPrazo(estadoArea.calendar)
  if(id==='journeys'&&estadoArea.journeys.ruta)ruta=estadoArea.journeys.ruta
  if(ruta)u.searchParams.set('vista',ruta)
  else u.searchParams.delete('vista')
  if(u.href!==location.href)history.replaceState(null,'',u)
}
function verPeches(apertura=false){
  estadoArea.calendar={vista:'semana',tipo:apertura===true?'apertura':'peche'}
  verSeccion('calendar')
}
function verSeccion(section){
  goHome()
  document.body.classList.remove('home')
  view={section,q:'',rows:[],id:null,page:0}
  render()
}
function verPercorrido(ruta){
  if(estadoArea.journeys.ruta!==ruta)estadoArea.journeys={ruta}
  verSeccion('journeys')
}
function renderSeccion(){
  const {section}=view
  const main=sections[section]({catalog:data,historial,anteriores,lang,el,button,link,t,icon,estado:estadoArea[section],
    actual:contextoActual(),radar,check,sync,seguir:radar.boton,subscricion,filtroTemas,verRadar:()=>verSeccion('radar'),
    verCalendario:()=>{estadoArea.calendar={radar:true};verSeccion('calendar')},
    verHistorial:id=>{estadoArea.history={q:id};verSeccion('history')},
    aoCambiar:()=>marcarSeccion(section),
    abrir:id=>abrirTramite(id,'',true)})
  result.append(el('div','aux',button(t('Nueva consulta','Nova consulta'),goHome,'textLink','search'),indicador()),main)
  avisoSync()
}
function abrirTramite(id,q='',desdeLista=false){
  if(['PE405A','MT806A'].includes(id)&&pescaDisponible()){
    return abrirChat(id==='PE405A'?t('Quiero pescar en el mar','Quero pescar no mar'):t('Quiero pescar en río','Quero pescar no río'))
  }
  const recogida=view
  const salir=(lista=false)=>{
    cerrarChat()
    if(!recogida)return goHome()
    view=recogida
    view.rows=view.rows.map(refrescarFila).filter(Boolean)
    view.id=lista?null:id
    $input.value=view.q
    if(lista&&newData)aplicarPendiente()
    else render()
  }
  prepararChat(id)
  chat=conversaTramite({id,ficha,reg:rexistros.get(id),extra:servizos[id],el,button,link,t,icon,result,query:q,home:goHome,perfil,avisoPDF,impresos,copiarGuia,
    back:desdeLista?()=>salir(true):null,detail:()=>salir(),buscar:search,sync,
    check,seguir:radar.botonLista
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
  descartarPDF()
  rutaSimulacion(false)
  cerrarChat()
  marcarSeccion()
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
  if(!pescaDisponible())return search(query||t('Licencia de pesca','Licenza de pesca'),false,true)
  const previo=view?.section||view?.rows.length>1?view:null
  prepararChat('pesca')
  chat=conversacion({el,button,link,t,icon,result,query,home:goHome,perfil,avisoPDF,canal,impresos,copiarGuia,
    volverLista:previo?()=>{cerrarChat();view=previo;view.id=null;view.rows=view.rows.map(refrescarFila).filter(Boolean);$input.value=view.q;if(newData)aplicarPendiente();else render()}:null,
    ficha:id=>engine.ficha(id,lang),detail:id=>search(id,false,true),seguir:radar.boton})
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
  alert('')
  $input.value = ''
  view = null
  marcarSeccion()
  result.replaceChildren()
  document.body.classList.add('home')
  placeholder()
  $('submit').textContent=t('Empezar','Comezar')
  aplicarPendiente()
  avisoSync()
  window.scrollTo(0,0)
}
async function search(q, demo=false, soloFicha=false, historico=false) {
  limparSuxestions()
  alert('')
  $input.value = q
  if (q && (!normal(q) || sensible(q))) {
    alert(t('Utiliza solo palabras clave o un código de trámite. Evita los datos personales.','Usa só palabras clave ou un código de trámite. Evita os datos persoais.'))
    $input.focus()
    return
  }
  cerrarChat()
  view=null
  aplicarPendiente()
  const {items:rows,question,pesca,comparando,destino}=consultaWeb(q)
  if(destino&&!historico){
    if(destino.type){
      estadoArea.calendar=filtroCalendario(destino)
      return verSeccion('calendar')
    }
    if(destino.route)return verPercorrido(destino.route)
    if(destino.view==='calendario')estadoArea.calendar={}
    return verSeccion(Object.keys(areas).find(k=>areas[k]===destino.view))
  }
  if(!historico&&!demo&&!soloFicha&&pesca)return abrirChat(q)
  if(!historico&&!question&&rows[0]?.archived)return search(rows[0].id,false,false,true)
  const verArquivo=historico||(!rows.length&&buscarArquivo(anteriores,q).length>0)
  const best = q && !verArquivo && rows.length && !question
  view = {q,rows,question,comparando,id:best ? rows[0].id : null,topic:'',audience:'',page:0,expanded:false,verArquivo}
  if(view.id&&!demo&&!soloFicha)return abrirTramite(view.id,q)
  if(demo && view.id==='PE405A')view.demo={renovacion:false,mensual:false,postal:false}
  document.body.classList.remove('home')
  render()
  $input.blur()
}
function render(focus=true) {
  if (!view) return
  placeholder()
  $('submit').textContent='Buscar'
  result.replaceChildren()
  descartarPDF()
  rutaSimulacion(!!view.demo)
  const alugueiro=!view.id&&!view.verArquivo&&view.question&&['axudas ao alugueiro','ayudas al alquiler'].includes(normal(view.q))
  marcarSeccion(view.id?null:view.section||(!view.q?'catalog':null),alugueiro?'alugueiro':undefined)
  if(view.demo)renderSimulacion()
  else if (view.id) renderDetail(engine.ficha(view.id,lang))
  else if(view.section)renderSeccion()
  else renderList()
  avisoSync()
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
  const trigger=button(el('span','',names[selected]),toggle,'filterTrigger',field==='topic'?'catalog':field==='via'?'file':'family')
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
const openDetail = id => ficha(id)?abrirTramite(id,view.q,true):search(id,false,false,true)
function vias(c){
  if(c.pendiente)return t(['Pendiente de verificación'],['Pendente de verificación'])
  if(c.futuro)return ['Próxima apertura',c.copia?t('Copia de la solicitud en PDF','Copia da solicitude en PDF'):null,
    c.anexos.length?t('Con anexos','Con anexos'):null].filter(Boolean)
  if(c.pasado)return [t('Plazo cerrado','Prazo pechado')]
  return [
    c.modelo?t('Modelo en PDF','Modelo en PDF'):null,
    c.copia?t('Copia de la solicitud en PDF','Copia da solicitude en PDF'):null,
    c.impreso?t('Formulario para imprimir','Formulario para imprimir'):null,
    c.sede?t('Sede electrónica','Sede electrónica'):c.ruta?t('Otro portal oficial','Outro portal oficial'):null,
    c.anexos.length?t('Con anexos','Con anexos'):null
  ].filter(Boolean)
}
function renderList() {
  const {q,rows,page,topic,audience,via,verArquivo=false} = view
  const previas=buscarArquivo(anteriores,q)
  const hoxe=hoxeMadrid()
  const canais=new Map(verArquivo?[]:rows.map(r=>[r.id,r.archived?[r.category]:vias(resolver(r,rexistros.get(r.id),servizos[r.id],hoxe))]))
  const filtered = verArquivo?previas:rows.filter(r=>(!topic||r.category===topic)&&(!audience||r.audience.includes(audience))&&(!via||canais.get(r.id).includes(via)))
  result.append(el('div','aux',button(t('Nueva consulta','Nova consulta'),goHome,'textLink','search'),q?null:indicador()))
  if(!verArquivo&&view.question&&rows.length<=6&&!view.expanded){
    const choices=el('div','list escolla')
    const question=engine.consultar(q,lang).question||view.question
    const datas=rows.some(f=>f.period&&f.deadlineStatus!=='no_end_date')
    const diferenzas=[]
    for(const f of rows){
      const name=f.id==='ALQUILER'?t('Ver otros programas en el IGVS','Ver outros programas no IGVS'):f.title
      const b=button(el('strong','',name),()=>openDetail(f.id),'row')
      const codigo=f.official?f.id:new URL(f.url).hostname
      b.append(el('span','small',[codigo,f.deadlineStatus!=='no_end_date'&&f.period].filter(Boolean).join(' · ')),icon('next'))
      if(f.guided){
        const info=el('span','diferenza',f.summary)
        info.hidden=true
        b.append(info)
        diferenzas.push(info)
      }
      choices.append(el('div','rowFollow',b,radar.boton(f.id)))
    }
    result.append(title(question))
    if(datas)result.append(el('p','small',t('Hora de Madrid. Abre cada opción para comprobar los requisitos en la ficha oficial.',
      'Hora de Madrid. Abre cada opción para comprobar os requisitos na ficha oficial.')))
    if(diferenzas.length>=2){
      const mostrar=()=>{
        for(const info of diferenzas)info.hidden=!view.comparando
        comparar.setAttribute('aria-expanded',String(!!view.comparando))
        comparar.replaceChildren(icon('list'),view.comparando?t('Ocultar diferencias','Agochar diferenzas'):t('Comparar opciones','Comparar opcións'))
      }
      const comparar=button('',()=>{view.comparando=!view.comparando;mostrar()},'textLink comparar')
      mostrar()
      result.append(comparar)
    }
    result.append(choices)
    const percorrido=rows.some(f=>['BS403B','CERTNACEMENTO','COIDADOMENOR'].includes(f.id))?'nacemento':
      rows.some(f=>['ALQUILER','VI482E','VI436A','VI436B','VI406M','VI428C'].includes(f.id))?'vivenda':
      rows.some(f=>['CITAEMPREGO','RENOVARDEMANDA','SEPE'].includes(f.id))?'desemprego':
      rows.some(f=>['BS210A','BS611B','BS605A'].includes(f.id))?'dependencia':''
    if(percorrido)result.append(button(t('Recorrido guiado','Percorrido guiado')+' · '+nomePlan(percorrido,lang),
      ()=>verPercorrido(percorrido),'textLink center','route'))
    if(previas.length)result.append(button(t('Ver también convocatorias anteriores','Ver tamén convocatorias anteriores'),()=>{
      view.expanded=true;render()
    },'textLink center','history'))
    return
  }
  result.append(el('div','sectiontitle',title(q?'Resultados':'Catálogo de trámites'),el('span','small',format(filtered.length)+(filtered.length===1?' resultado':' resultados'))))
  if(previas.length||verArquivo){
    const grupo=el('div','reqTabs catalogTabs')
    grupo.setAttribute('role','group')
    grupo.setAttribute('aria-label','Convocatorias')
    for(const [antes,label] of [[false,'Guía actual'],[true,'Anteriores · '+format(previas.length)]]){
      const b=button(label,()=>{
        if(antes===verArquivo)return
        view.verArquivo=antes
        view.page=0
        view.expanded=true
        render(false)
        result.querySelector('.catalogTabs [aria-pressed=true]')?.focus()
      },'reqOpt')
      b.setAttribute('aria-pressed',String(antes===verArquivo))
      grupo.append(b)
    }
    result.append(grupo)
  }
  if(verArquivo)result.append(el('p','small arquivoNota',t('Solo consulta. Abre la ficha de la sede para ver la convocatoria anterior.','Só consulta. Abre a ficha da sede para ver a convocatoria anterior.')))
  else if (rows.length > 10 || !q) result.append(el('div','filters',
    selectFilter('topic',t('Todas las áreas','Todas as áreas'),rows.map(r=>r.category)),
    selectFilter('audience',t('Todos los destinatarios','Todos os destinatarios'),rows.flatMap(r=>r.audience)),
    selectFilter('via',t('Todas las vías','Todas as vías'),[...canais.values()].flat())))
  if (!filtered.length) {
    if(verArquivo){
      result.append(p(t('No hay convocatorias anteriores para esta búsqueda.','Non hai convocatorias anteriores para esta busca.')),
        button(rows.length?t('Ver la guía actual','Ver a guía actual'):t('Ver todas las anteriores','Ver todas as anteriores'),()=>rows.length?search(q):search('',false,false,true),'secondary center'))
    } else if (rows.length) {
      result.append(p(t('No hay coincidencias con estos filtros.','Non hai resultados con estes filtros.')),button(t('Limpiar filtros','Limpar filtros'),()=>{view.topic=view.audience=view.via='';render()},'secondary center'))
    } else {
      result.append(p(t('No encontré ese trámite. Prueba con menos palabras o con su código.',
        'Non atopei ese trámite. Proba con menos palabras ou co seu código.')),
        el('div','btnline',link(t('Buscar en la guía de la Xunta','Buscar na guía da Xunta'),guiaURL(lang),'primary'),
          button('Catálogo',()=>search(''),'secondary')))
      // Nunca incluír a consulta na ligazón nin abrir GitHub por defecto.
      if(q)result.append(el('p','small',t(
        'Puedes proponer una mejora con un ejemplo inventado. GitHub es público. Omite cualquier dato personal.',
        'Podes propoñer unha mellora cun exemplo inventado. GitHub é público. Omite calquera dato persoal.')),
        link(t('Proponer una búsqueda en GitHub','Propoñer unha busca en GitHub'),
          'https://github.com/ej3mpl0/atallo-cli/issues/new?template=busqueda.yml','textLink'))
    }
    return
  }
  const list = el('div','list')
  const perPage = 10
  for (const f of filtered.slice(page*perPage,(page+1)*perPage)) {
    if(verArquivo){
      const r=fichaArquivo(f,lang)
      const a=link(el('strong','',r.title),r.url,'row arquivoFila')
      a.append(el('span','small',[r.id,r.status,r.period||r.year].join(' · ')),
        el('span','canleBreve',t('Ver ficha histórica en la sede','Ver ficha histórica na sede'),icon('next',16)))
      list.append(el('div','rowFollow',a,radar.boton(f.id)))
      continue
    }
    const b = button(el('strong','',f.title),()=>openDetail(f.id),'row')
    b.append(el('span','small',(f.official?f.id:new URL(f.url).hostname)+' · '+nomeFiltro(f.category)))
    const dispo=canais.get(f.id)
    if(dispo.length)b.append(el('span','canleBreve',icon(dispo.includes('Próxima apertura')?'calendar':'file',15),dispo.join(' · ')))
    list.append(el('div','rowFollow',b,radar.boton(f.id)))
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
  if (view.rows.length>1||view.section) nav.append(button(view.section?t('Volver','Volver'):view.q?t('Ver resultados','Ver resultados'):t('Volver al catálogo','Volver ao catálogo'),()=>{view.id=null;if(newData)aplicarPendiente();else render()},'textLink','list'))
  nav.append(button(t('Nueva consulta','Nova consulta'),goHome,'textLink','search'))
  const seguir=radar.botonLista(f.id,()=>{
    list.querySelectorAll('input').forEach((box,i)=>{box.checked=flags[i]})
    refresh()
  })
  const content = el('article','detail',el('div','tag',f.official?el('span','',f.id):null,f.official?nomeFiltro(f.category):new URL(f.url).hostname,seguir),title(f.title),el('p','summary',f.summary))
  result.append(nav,content)
  if(f.official)content.append(el('p','small',procedencia(f)))
  if (f.period) content.append(el('p','period',f.period))
  const gardar=botonPrazos(rexistros.get(f.id),f.lang,button,t)
  if(gardar)content.append(gardar)
  if(f.atalloUrl)nav.append(copiarGuia(f))
  const pesca=['PE405A','MT806A'].includes(f.id)&&pescaDisponible()
  if(!pesca){
    content.append(el('div','btnline',button(t('Preparar en el chat','Preparar na conversa'),()=>abrirTramite(f.id,view.q,view.rows.length>1),'primary','chat')))
  }
  if(pesca){
    content.append(el('div','sim-invite',
      el('div','',el('h3','',t('Prepara tu PDF conmigo','Prepara o teu PDF comigo')),
      el('p','small',f.id==='PE405A'?t('Responde a las preguntas de pesca en superficie y revisa tus datos en la solicitud.','Responde as preguntas sobre pesca en superficie e revisa os datos na solicitude.'):t('Reúne tus datos en una ficha para pesca con caña.','Reúne nunha ficha os datos para a licenza de pesca fluvial con cana.'))),
      button(t('Abrir el chat','Abrir a conversa'),()=>abrirChat(f.id==='PE405A'?t('Quiero pescar en el mar','Quero pescar no mar'):t('Quiero pescar en río','Quero pescar no río')),'primary','fish')))
  }
  if(f.id==='PE405A'&&pesca){
    const action=button(t('Simular solicitud','Simular solicitude'),()=>{
      view.demo={renovacion:false,mensual:false,postal:false}
      render()
    },'primary','file')
    action.className='textLink'
    content.append(el('div','btnline',action))
  }
  const flags=check(f.id,f.steps.length)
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
  const requisitos=impresos.requisitos(f)
  if(requisitos)content.append(requisitos)
  const anexos=impresos.anexos(f,c)
  if(anexos)content.append(anexos)
  const actions = el('div','actions')
  const principal=impresos.principal(f,c,{datos:()=>perfil.leer()})
  if(principal)actions.append(principal)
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
function agentes(){
  const paquete=(nome,axuda,etiqueta,ficheiro)=>el('div','agentDownload',
    el('div','',el('strong','',nome),el('p','small',axuda)),
    link(etiqueta,download+ficheiro,'secondary','file'))
  modal(t('Atallo con tu asistente','Atallo co teu asistente'),
    p(t('Explora ayudas paso a paso, sigue un recorrido o revisa plazos y cambios de códigos públicos en Radar.',
      'Explora axudas paso a paso, segue un percorrido ou revisa prazos e cambios de códigos públicos en Radar.')),
    paquete('Skill · Codex',t('Extrae la carpeta atallo en .agents/skills/ de tu proyecto. Funciona también sin MCP.',
      'Extrae o cartafol atallo en .agents/skills/ do teu proxecto. Funciona tamén sen MCP.'),'Skill (.zip)','atallo-skill.zip'),
    paquete('Extensión MCP',t('Importa el paquete en un cliente compatible con MCPB. Incluye once herramientas de solo lectura. Sin firma.',
      'Importa o paquete nun cliente compatible con MCPB. Inclúe once ferramentas de só lectura. Sen sinatura.'),'MCP (.mcpb)','atallo.mcpb'),
    el('p','small','Atallo '+version+' · Node.js 22 '+t('o','ou')+' 24. '+t(
      'Incluyen una copia fija. Tu Radar personal queda en tu dispositivo. Confirma los plazos en la sede oficial.',
      'Inclúen unha copia fixa. O teu Radar persoal queda no dispositivo. Confirma os prazos na sede oficial.')),
    el('div','agentLinks',
      link('Descargar demo (.html)',download+'atallo-demo.html'),
      link('Guía de instalación',repo+'/blob/v'+version+'/.agents/skills/atallo/references/uso.md'),
      link('Sumas SHA-256',download+'SHA256SUMS.txt')))
}
function terminal() {
  const id = (typeof chat?.id==='function'?chat.id():chat?.id) || view?.id || 'BS423A'
  // A orde para copiar non contén respostas do cuestionario, texto de busca,
  // códigos seguidos nin recordatorios persoais.
  const section=!view?.id&&!chat&&view?.section
  const {ruta}=estadoArea.journeys
  const cal=estadoArea.calendar
  const {days,range}=intervalos[cal.vista]||{}
  const tempo=days?' --dias='+days:range?' --periodo='+(range==='tomorrow'?t('manana','mana'):'este-mes'):''
  const tipo=cal.tipo==='peche'?t('cierre','peche'):cal.tipo==='apertura'?'apertura':''
  const ordes={
    aids:t('ayudas','axudas')+' --interactivo',
    journeys:percorridos.includes(ruta)?t('recorrido ','percorrido ')+ruta+' --interactivo':t('recorridos','percorridos'),
    radar:'radar',history:'cambios',
    calendar:'calendario'+tempo+(tipo?' --tipo='+tipo:'')+(cal.radar?' --radar':'')+(cal.axudas?t(' --ayudas',' --axudas'):'')
  }
  const cmd='node atallo.mjs '+(ordes[section]||'tramitar '+id+' --abrir')+t(' --es',' --gl')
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
  if (!loopback) actions.prepend(section?link('Código de Atallo',repo,'primary'):
    link('Descargar Atallo (.zip)',repo+'/archive/refs/tags/v'+version+'.zip','primary'))
  modal(t('Atallo en la terminal','Atallo no terminal'),
    p(loopback||section?t('Ejecuta este comando desde la carpeta de Atallo con Node.js 22 o 24.','Executa esta orde desde o cartafol de Atallo con Node.js 22 ou 24.'):t('Descomprime el archivo y ejecuta el comando dentro de la carpeta de Atallo con Node.js 22 o 24. Para actualizar la guía y consultar requisitos instala Python 3.9 o posterior.','Descomprime o ficheiro e executa a orde no cartafol de Atallo con Node.js 22 ou 24. Para actualizar a guía e consultar requisitos instala Python 3.9 ou posterior.')),
    pre,actions,
    section?p(t('La terminal tiene su propio radar en .atallo/radar.json. Para seguir un código, usa «node atallo.mjs radar seguir VI406M --es». Las respuestas y la selección del navegador se quedan aquí.',
      'O terminal ten o seu propio radar en .atallo/radar.json. Para seguir un código, usa «node atallo.mjs radar seguir VI406M». As respostas e a selección do navegador quedan aquí.')):
      p(t('Se abre una web local para preparar el trámite. El enlace funciona una vez durante dos minutos. La sesión dura 20 minutos y comparte con tu terminal únicamente el progreso de esa lista.','Abrirase unha páxina local para preparar o trámite. Tes dous minutos para usar a ligazón unha soa vez. A sesión dura 20 minutos. O terminal só recibe información sobre os pasos que marcas na lista.')),
    el('p','small',t('La sesión de Atallo no da acceso a tu cuenta de la Xunta.','A sesión de Atallo non dá acceso á túa conta da Xunta.')),
    p(link(t('Descargar la Skill y el servidor MCP','Descargar a Skill e o servidor MCP'),
      'https://atallo-cli.vercel.app/?vista=agentes'+(lang==='es'?'#es':''))))
}
function sources() {
  modal(t('Fuentes y datos','Fontes e datos'),
    p(link(t('Guía de procedimientos y servicios de la Xunta de Galicia','Guía de procedementos e servizos da Xunta de Galicia'),data.source)),
    p(t('Copia del ','Copia do ')+snapshot()+' · '+format(data.items.length)+' '+t('fichas en castellano y gallego. La Xunta actualiza el catálogo a diario. Confirma los requisitos y plazos de cada convocatoria en la ficha oficial.','fichas en castelán e galego. A Xunta actualiza o catálogo a diario. Confirma os requisitos e prazos de cada convocatoria na ficha oficial.')),
    p(loopback?t('Atallo completa la descarga diaria con convocatorias anunciadas en la sede. El catálogo también incluye un archivo de convocatorias anteriores y bajas detectadas.','Atallo completa a descarga diaria con convocatorias anunciadas na sede. O catálogo tamén inclúe un arquivo de convocatorias anteriores e baixas detectadas.')
      :t('Atallo revisa la guía de la Xunta automáticamente. Esta página busca cambios cada cinco minutos y al volver a la pestaña. Si estás preparando una solicitud, conserva tus respuestas y aplica los cambios al salir del trámite.','Atallo revisa a guía da Xunta automaticamente. Esta páxina busca cambios cada cinco minutos e ao volver á lapela. Se estás a preparar unha solicitude, conserva as túas respostas e aplica os cambios ao saír do trámite.')),
    p(t('Atallo ha adaptado los datos de la Xunta al formato JSON y ha añadido orientaciones propias para algunas consultas.','Atallo adaptou os datos da Xunta ao formato JSON e engadiu orientacións propias para algunhas consultas.')),
    p(link(t('Directorio oficial de la Xunta','Directorio oficial da Xunta'),'https://dirof.xunta.gal/diroficial/v2/')),
    p(t('Datos adaptados bajo licencia ','Datos adaptados baixo licenza '),link('CC BY-SA 4.0',data.license),'.'),
    link(t('Consultar la guía oficial','Consultar a guía oficial'),guiaURL(lang),'secondary'))
}
function about() {
  modal(t('Cómo funciona','Como funciona'),
    p(t('Describe lo que necesitas en castellano o gallego. Atallo busca por palabras, expresiones y códigos y te muestra los trámites que coinciden. Evita introducir datos personales o claves en el buscador.','Conta o que precisas en galego ou en castelán. Atallo busca por palabras, expresións e códigos e amósache os trámites que coinciden coa túa busca. Non escribas datos persoais nin contrasinais no buscador.')),
    p(t('En «¿Qué ayudas puedo solicitar?» puedes explorar posibles ayudas. En Recorridos puedes preparar varios trámites para una misma situación. Comprueba los requisitos en la fuente oficial. Las respuestas no se guardan al recargar la página.','En «Que axudas podo solicitar?» podes explorar posibles axudas. En Percorridos podes preparar varios trámites para unha mesma situación. Comproba os requisitos na fonte oficial. As respostas non se gardan ao recargar a páxina.')),
    p(t('Pulsa «Seguir» para añadir un trámite al Radar. Solo si activas el guardado se conservarán en este navegador las fichas que sigues, tus marcas y recordatorios. Puedes borrarlos en Radar. El estado lo indicas tú. Atallo no entra en tu expediente ni te envía avisos fuera de la web.','Preme «Seguir» para engadir un trámite ao Radar. Só se activas o gardado se conservarán neste navegador as fichas que segues, as túas marcas e recordatorios. Podes borralos en Radar. O estado indícalo ti. Atallo non entra no teu expediente nin che envía avisos fóra da web.')),
    p(t('En Calendario puedes guardar fechas y alarmas o suscribirte a un tema público. Los recordatorios personales solo se incluyen en tus descargas. En Cambios verás altas, bajas y revisiones detectadas por Atallo.','En Calendario podes gardar datas e alarmas ou subscribirte a un tema público. Os recordatorios persoais só se inclúen nas túas descargas. En Cambios verás altas, baixas e revisións detectadas por Atallo.')),
    p(t('Abre la ficha para consultar los requisitos y descargar tu lista de pasos. Cuando haya un PDF compatible, podrás rellenarlo y guardar una copia. Las respuestas se quedan en esta pestaña. El perfil opcional se borra al recargarla o cerrarla.','Abre a ficha para consultar os requisitos e descargar a lista de pasos. Se hai un PDF compatible, poderás cubrilo e gardar unha copia. As respostas quedan nesta lapela. O perfil opcional bórrase cando a recargas ou a pechas.')),
    p(t('Prueba con «quiero pescar». Para pesca en superficie puedes pasar tus respuestas a la solicitud en PDF. Para pesca fluvial puedes preparar tus datos y abrir el formulario de la Xunta. Al salir del chat se descartan las respuestas.','Proba con «quero pescar». Para pesca en superficie podes pasar as respostas á solicitude en PDF. Para pesca fluvial podes preparar os datos e abrir o formulario da Xunta. Ao saíres da conversa, bórranse as respostas.')),
    p(t('Pregunta «¿Cómo lo presento?» para ver los últimos pasos. En línea, completa el formulario del servicio oficial y adjunta solo lo que te pida. Tras firmar y enviar, guarda el justificante.','Pregunta «Como o presento?» para ver os últimos pasos. En liña, cobre o formulario do servizo oficial e achega só o que che pida. Tras asinar e enviar, garda o xustificante.')),
    link(t('Cómo presentar una solicitud','Como presentar unha solicitude'),engine.ficha('PRESENTAR',lang).url))
}
function changeLanguage(next) {
  if (lang===next) return
  lang=next
  const url=new URL(location.href)
  url.hash=lang==='es'?'es':''
  history.replaceState(null,'',url)
  alert('')
  drawLabels()
  if (chat)return chat.dibujar(false)
  if (!view) return
  if (view.id==='PR004A') {
    view.fields=[...result.querySelectorAll('.field input,.field textarea')].map(e=>e.value)
    view.open=result.querySelector('details').open
  }
  view.rows=view.rows.map(refrescarFila).filter(Boolean)
  view.topic=view.audience=view.via=''
  view.page=0
  render(false)
}
async function start() {
  let code = loopback ? new URLSearchParams(location.hash.slice(1)).get('enlace') : null
  if (code) history.replaceState(null,'',location.pathname)
  instalar(await cargarCatalogo({local:loopback}))
  if(!loopback){
    seguinteConsulta=Date.now()+5*60000
    syncState={status:'ok'}
  }
  if (loopback&&(code||document.querySelector('meta[name=atallo-sesion]'))) {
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
  $input.addEventListener('input',()=>{
    if(!$input.value&&view?.q&&!view.id&&!view.section){
      search('',false,false,!!view.verArquivo)
      $input.focus({preventScroll:true})
    }else suxerir()
  })
  $input.addEventListener('keydown',teclasInicio)
  $('form').onsubmit=e=>{
    e.preventDefault()
    const q=$input.value.trim()
    if (q||view&&!view.section) search(q,false,false,!!view?.verArquivo)
    else $input.focus()
  }
  $('catalog').onclick=()=>search('')
  for(const id of Object.keys(sections))$(id).onclick=()=>verSeccion(id)
  $('es').onclick=()=>changeLanguage('es')
  $('gl').onclick=()=>changeLanguage('gl')
  $('cli').onclick=terminal
  $('agents').onclick=agentes
  $('about').onclick=about
  $('sources').onclick=sources
  $('close').onclick=()=>$('dialog').close()
  $('dialog').onclick=e=>{
    if (e.target!==$('dialog')) return
    const box=e.target.getBoundingClientRect()
    if (e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom) e.target.close()
  }
  const raw=new URL(location.href).searchParams.get('vista')
  const vista=new Map([['ayudas','axudas'],['recorridos','percorridos'],['vivienda','vivenda'],
    ['nacimiento','nacemento'],['desempleo','desemprego']]).get(raw)||raw
  const section=Object.keys(areas).find(k=>areas[k]===vista)
  if (section)verSeccion(section)
  else if (percorridos.includes(vista))verPercorrido(vista)
  else if (lerPrazo(vista)){
    estadoArea.calendar=lerPrazo(vista)
    verSeccion('calendar')
  }
  else if (vista==='alugueiro')await search(t('Ayudas al alquiler','Axudas ao alugueiro'))
  else if (vista==='agentes'){
    agentes()
    $('dialog').addEventListener('close',()=>{
      const url=new URL(location.href)
      if(url.searchParams.get('vista')==='agentes'){
        url.searchParams.delete('vista')
        history.replaceState(null,'',url)
        $('agents').focus({preventScroll:true})
      }
    },{once:true})
  }
  else if (esDemo()) await search('PE405A',true)
  else if (new URL(location.href).searchParams.get('chat')==='pesca')abrirChat()
  else if (session) await search(session.id,false,true)
  else {
    const id=new URL(location.href).searchParams.get('chat')
    if(id&&(ficha(id)||anteriores.some(r=>r.id===id)))await search(id)
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)comprobar(false,true)})
  if(!loopback)window.addEventListener('online',()=>comprobar(false,true))
  void comprobar()
}
$('form').onsubmit=e=>e.preventDefault()
start().catch(()=>{
  $('alert').replaceChildren(t('No se pudo cargar el catálogo. ','Non se puido cargar o catálogo. '),link(t('Abrir la guía de la Xunta','Abrir a guía da Xunta'),guiaURL(lang)))
})
