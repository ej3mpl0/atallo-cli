// Lista pechada: o URL público nunca contén a selección persoal nin a busca.
import {normal,webPublica as orixe} from './motor.mjs'
import {prazos,icalendar,hoxeMadrid} from './calendario.mjs'
import {fichaArquivo} from './arquivo.mjs'
import {filtrarHistorial,nomeMotivo,textosAnexos,edicion} from './revision.mjs'

const temas={
  todo:['Todos los plazos','Todos os prazos',()=>true],
  vivenda:['Vivienda','Vivenda',(id,s)=>id.startsWith('VI')||/\b(?:vivienda|vivenda|alquiler|alugueiro)\b/.test(s)],
  emprego:['Empleo y autónomos','Emprego e autónomos',(id,s)=>id.startsWith('TR')||/\b(?:empleo|emprego|autonomos|autonomas)\b/.test(s)],
  familia:['Familia y cuidados','Familia e coidados',(id,s)=>id.startsWith('BS')||/\b(?:familias?|conciliacion|dependencia|discapacidad|discapacidade)\b/.test(s)],
  educacion:['Educación','Educación',(id,s)=>id.startsWith('ED')||/\b(?:educacion|estudantes|estudiantes|alumnado|escolar)\b/.test(s)],
  empresa:['Empresas y comercio','Empresas e comercio',(id,s)=>/^(IG|CO)/.test(id)||/\b(?:empresas|comercio|promocion economica)\b/.test(s)],
  rural:['Medio rural y mar','Medio rural e mar',(id,s)=>/^(MR|PE)/.test(id)||/\b(?:agricultura|ganaderia|gandaria|pesca|acuicultura|marisqueo)\b/.test(s)]
}
export const areasPublicas=Object.keys(temas)
export const idiomasPublicos=['gl','es']
export const temaCalendario=(key,lang)=>temas[key][lang==='es'?0:1]
export function doTema(reg,key){
  if(key==='todo')return true
  const texto=normal(['gl','es'].flatMap(k=>[reg[k].title,...(reg[k].topics||[])]).join(' '))
  return Object.hasOwn(temas,key)&&temas[key][2](reg.id,texto)
}
export function filtroTemas({el,t,lang,estado,actualizar}){
  const control=el('select','calTema')
  control.setAttribute('aria-label',t('Filtrar por tema','Filtrar por tema'))
  for(const key of areasPublicas)control.add(new Option(key==='todo'?t('Todos los temas','Todos os temas'):temaCalendario(key,lang),
    key,false,key===estado.area))
  control.onchange=()=>{estado.area=control.value;actualizar()}
  return {control,acepta:r=>doTema(r,control.value)}
}
export function rutaCalendario(key,lang){
  if(!Object.hasOwn(temas,key)||!idiomasPublicos.includes(lang))throw Error('Calendario')
  return '/axenda/'+key+'-'+lang+'.ics'
}
export const rutasPublicas=new Map(areasPublicas.flatMap(key=>idiomasPublicos.map(lang=>
  [rutaCalendario(key,lang),{key,lang}])))
export function rutaNovas(key,lang){
  if(!Object.hasOwn(temas,key)||!idiomasPublicos.includes(lang))throw Error('Atom')
  return '/novas/'+key+'-'+lang+'.atom'
}
export const rutasNovas=new Map(areasPublicas.flatMap(key=>idiomasPublicos.map(lang=>
  [rutaNovas(key,lang),{key,lang}])))

const xml=s=>String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'')
  .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
// Unha única entrada por detección e código, co mesmo ID nos distintos temas.
// A ligazón apunta á edición concreta e a data é a da detección en Atallo.
export function novasPublicas(catalog,historial,key,lang){
  const path=rutaNovas(key,lang)
  const t=(es,gl)=>lang==='es'?es:gl
  const nome=key==='todo'?t('Todas las novedades','Todas as novidades'):temaCalendario(key,lang)
  const entries=[]
  const tipos={added:'Alta',removed:t('Baja','Baixa'),updated:'Revisión'}
  const cambios=filtrarHistorial(historial).entries.sort((a,b)=>Date.parse(b.at)-Date.parse(a.at))
  for(const {at,added,removed,updated} of cambios){
    function incluir(tipo,r,par){
      if(entries.length>=150||!doTema(r,key)&&!(par&&doTema(par.before,key)))return
      const {id,title,url,period}=fichaArquivo(r,lang)
      const info=[par?.reasons.includes('edition')?edicion(par.before)+' → '+edicion(r):edicion(r)]
      if(par){
        info.push(par.reasons.map(k=>nomeMotivo(k,lang)).join(' · '))
        if(par.reasons.includes('deadline'))info.push('Antes · '+fichaArquivo(par.before,lang).period)
        info.push(...textosAnexos(par,lang))
      }
      if(period)info.push(period)
      if(tipo==='removed')info.push(t('Retirado de la guía. Confirma la vigencia en la sede.',
        'Retirado da guía. Confirma a vixencia na sede.'))
      else info.push(t('Confirma requisitos y plazo en la sede.','Confirma requisitos e prazo na sede.'))
      const fecha=new Date(at).toISOString()
      entries.push({fecha,lines:['<entry>',
        '<id>'+xml(orixe+'/novas/'+lang+'/'+fecha+'/'+tipo+'/'+id)+'</id>',
        '<title>'+xml(tipos[tipo]+' · '+id+' · '+title)+'</title>',
        '<link rel="alternate" href="'+xml(url)+'"/>',
        '<updated>'+fecha+'</updated>',
        '<summary>'+xml(info.filter(Boolean).join('\n'))+'</summary>','</entry>']})
    }
    for(const r of added)incluir('added',r)
    for(const r of removed)incluir('removed',r)
    for(const par of updated)incluir('updated',par.after,par)
    if(entries.length>=150)break
  }
  const at=entries[0]?.fecha||new Date(catalog.checkedAt||catalog.date).toISOString()
  return ['<?xml version="1.0" encoding="UTF-8"?>','<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="'+lang+'">',
    '<id>'+orixe+path+'</id>','<title>Atallo · '+xml(nome)+'</title>',
    '<author><name>Atallo</name></author>','<updated>'+at+'</updated>',
    '<link rel="self" href="'+orixe+path+'"/>',
    '<link rel="alternate" href="'+orixe+'/?vista=cambios'+(lang==='es'?'#es':'')+'"/>',
    '<subtitle>'+t('Cambios detectados en la guía. La fecha es de detección.','Cambios detectados na guía. A data é de detección.')+'</subtitle>',
    ...entries.flatMap(e=>e.lines),'</feed>',''].join('\n')
}

// A identidade do evento depende de código, edición e tipo, nunca do prazo.
// Se desaparece unha data futura, cancelar o aviso da axenda vella. Non
// confundir a retirada da guía cunha confirmación oficial de peche.
export function eventosPublicos(catalog,historial,key){
  if(!Object.hasOwn(temas,key))throw Error('Calendario')
  const hoxe=catalog.date
  const eventos=new Map()
  function engadir(rows,cancelled){
    const records=rows.filter(r=>!r.archived&&doTema(r,key))
    for(const e of prazos(records,hoxe).datas){
      if(e.dia<hoxe)continue
      const {id,year,pub}=e.reg
      const uid=[id,year,pub,e.tipo].join('-')
      if(!eventos.has(uid))eventos.set(uid,cancelled?{...e,cancelled}:e)
    }
  }
  engadir(catalog.items,false)
  for(const entry of historial?.entries||[]){
    engadir([...entry.removed,...entry.updated.map(p=>p.before)],true)
  }
  return [...eventos.values()]
}
export function calendarioPublico(catalog,historial,key,lang){
  const fecha=new Date(catalog.checkedAt||catalog.date+'T00:00:00Z')
  if(hoxeMadrid(fecha)!==catalog.date||!idiomasPublicos.includes(lang))throw Error('Calendario')
  return icalendar(eventosPublicos(catalog,historial,key),lang,fecha,{feed:true,name:'Atallo · '+temaCalendario(key,lang)})
}

export function subscricion({el,t,button,lang,icon,estado,novas=false}){
  const panel=el('details','calPublica')
  panel.open=!!estado.subscricion
  panel.ontoggle=()=>{if(panel.isConnected)estado.subscricion=panel.open}
  const tema=el('select')
  for(const key of areasPublicas)tema.add(new Option(novas&&key==='todo'?
    t('Todas las novedades','Todas as novidades'):temaCalendario(key,lang),key,false,key===estado.tema))
  tema.setAttribute('aria-label',t('Tema de la suscripción','Tema da subscrición'))
  const subscribir=el('a','primary',icon(novas?'history':'calendar'),novas?'Abrir Atom':t('Suscribirme','Subscribirme'))
  subscribir.rel='noreferrer noopener'
  const url=el('input')
  url.readOnly=true
  url.setAttribute('aria-label',novas?t('Dirección de la fuente Atom','Enderezo da fonte Atom'):
    t('Dirección del calendario público','Enderezo do calendario público'))
  url.onfocus=()=>url.select()
  const copiar=button('',async()=>{
    try{
      await navigator.clipboard.writeText(url.value)
      copiar.replaceChildren(icon('tick',16),t('Copiado','Copiado'))
    }catch{
      url.focus()
      url.select()
      copiar.replaceChildren(t('Copia la dirección seleccionada','Copia o enderezo seleccionado'))
    }
  },'textLink')
  function cambiar(){
    estado.tema=tema.value
    const path=novas?rutaNovas(tema.value,lang):rutaCalendario(tema.value,lang)
    url.value=new URL(path,location.origin).href
    subscribir.href=novas?url.value:'webcal://'+location.host+path
    if(novas)subscribir.target='_blank'
    copiar.replaceChildren(icon('copy',16),t('Copiar enlace','Copiar ligazón'))
  }
  tema.onchange=cambiar
  cambiar()
  const local=location.protocol!=='https:'
  panel.append(el('summary','',icon(novas?'history':'calendar'),novas?
    t('Seguir novedades por tema','Seguir novidades por tema'):t('Suscribirme a un calendario público','Subscribirme a un calendario público'),
    el('span','calToggle',icon('plus',16),icon('minus',16))),
    el('p','small',novas?t('Copia la dirección en tu lector de noticias compatible con Atom. Incluye hasta 150 cambios públicos del tema. Es independiente de tu radar y de los filtros de búsqueda.',
      'Copia o enderezo no teu lector de novas compatible con Atom. Inclúe ata 150 cambios públicos do tema. É independente do teu radar e dos filtros da busca.'):
      t('Elige un tema o copia la dirección en «Añadir calendario desde URL». La aplicación de calendario decide cuándo actualizar. Los códigos de tu radar y tus recordatorios quedan fuera.',
      'Escolle un tema ou copia o enderezo en «Engadir calendario desde URL». A aplicación de calendario decide cando actualizar. Os códigos do teu radar e os teus recordatorios quedan fóra.')),
    el('div','calSubscribe',tema,subscribir),el('div','calSubscribe',url,copiar))
  if(local)panel.append(el('p','small',t('La dirección local solo funciona en este equipo con Atallo en marcha en el mismo puerto. Para servicios en la nube usa la dirección de la web pública.',
    'O enderezo local só funciona neste equipo con Atallo en marcha no mesmo porto. Para servizos na nube usa o enderezo da web pública.')))
  return panel
}
