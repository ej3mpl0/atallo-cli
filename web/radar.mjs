// O radar só coñece códigos da guía e marcas voluntarias. Non recibe campos
// de formularios, preguntas, números de expediente nin o perfil da persoa.
import {hoxeMadrid,horaMadrid,situacion,normal} from './motor.mjs'
import {fichaArquivo} from './arquivo.mjs'
import {resolver,pasos} from './itinerario.mjs'
import {prazos,axendaDatas,proximosDias,horaEvento} from './calendario.mjs'
import {captura,compararCopias,motivos,edicion,inicioValido} from './revision.mjs'

export const fases=['preparando','lista','presentada','emenda','resolta','seguindo']
export const avisos=[0,1,3,7,14,30]
export const claveRadar='atallo.radar.v1'
export const maximo=100
export const nomeFase=(fase,lang)=>(lang==='es'?
  ['Preparando','Lista para presentar','Ya la presenté','Subsanación pendiente','Resuelta','En seguimiento']:
  ['Preparando','Lista para presentar','Xa a presentei','Emenda pendente','Resolta','En seguimento'])[fases.indexOf(fase)]

const oficial=/^[A-Z]{2}\d{3}[A-Z]$/
const atallo=/^[A-Z]{2,30}$/
const dataCopia=actual=>actual.data.checkedAt||actual.data.date+'T00:00:00Z'
const maxChars=5_000_000
const cadea=s=>typeof s==='string'
const data=s=>s===''||cadea(s)&&inicioValido(s)
const marcas=flags=>Array.isArray(flags)&&flags.length<=100&&flags.every(v=>typeof v==='boolean')
const obxecto=o=>o&&typeof o==='object'&&!Array.isArray(o)
const estrito=(o,keys)=>obxecto(o)&&Object.keys(o).every(k=>keys.includes(k))
const linguas=['gl','es']
const bilingue=(o,proba)=>obxecto(o)&&linguas.every(k=>proba(o[k]))
const fichaValida=f=>estrito(f,['title','audience','topics'])&&cadea(f.title)&&f.title&&
  [f.audience,f.topics].every(a=>Array.isArray(a)&&a.every(cadea))
const docsValidos=f=>estrito(f,['entries','print','hash'])&&typeof f.print==='boolean'&&cadea(f.hash)&&
  obxecto(f.entries)&&Object.entries(f.entries).every(([id,a])=>/^\d{1,14}$/.test(id)&&
    estrito(a,['title','stage','format','later'])&&[a.title,a.stage,a.format].every(cadea)&&typeof a.later==='boolean')

function baseValida(r){
  if(!obxecto(r)||!cadea(r.id))return false
  if(atallo.test(r.id))return estrito(r,['id','shortcut'])&&r.shortcut===true
  return oficial.test(r.id)&&estrito(r,['id','year','pub','start','end','startTime','endTime','direct','timeUnconfirmed',
    'archived','es','gl','service','documents'])&&/^\d{4}$/.test(r.year)&&/^[1-9]\d*$/.test(r.pub)&&
    data(r.start)&&data(r.end)&&[r.startTime,r.endTime].every(s=>s===''||/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s))&&
    [r.direct,r.timeUnconfirmed,r.archived].every(v=>typeof v==='boolean')&&bilingue(r,fichaValida)&&
    (r.service==null||estrito(r.service,['paper','es','gl'])&&typeof r.service.paper==='boolean'&&
      bilingue(r.service,s=>estrito(s,['model','portal'])&&cadea(s.model)&&cadea(s.portal)))&&
    (r.documents==null||estrito(r.documents,linguas)&&bilingue(r.documents,docsValidos))
}

function valida(e){
  return estrito(e,['id','at','base','days','progress','reviewedList'])&&baseValida(e.base)&&e.id===e.base.id&&
    (e.reviewedList===undefined||cadea(e.reviewedList)&&/^(?:[0-9a-f]{8})?$/.test(e.reviewedList))&&
    cadea(e.at)&&Number.isFinite(Date.parse(e.at))&&avisos.includes(e.days)&&
    estrito(e.progress,['edition','stage','flags','list','reminder'])&&
    /^(?:\d{4}\/[1-9]\d*)?$/.test(e.progress.edition)&&fases.includes(e.progress.stage)&&
    marcas(e.progress.flags)&&/^(?:[0-9a-f]{8})?$/.test(e.progress.list)&&data(e.progress.reminder)
}

export function lerRadar(raw){
  if(typeof raw!=='string'||raw.length>maxChars)throw Error('Radar')
  const obj=JSON.parse(raw)
  if(!estrito(obj,['version','entries'])||obj.version!==1||!Array.isArray(obj.entries)||obj.entries.length>maximo||
    !obj.entries.every(valida)||new Set(obj.entries.map(e=>e.id)).size!==obj.entries.length)throw Error('Radar')
  return new Map(obj.entries.map(e=>[e.id,e]))
}

export function gardarRadar(mapa){
  const entries=[...mapa.values()]
  if(entries.length>maximo||!entries.every(valida)||entries.some(e=>mapa.get(e.id)!==e))throw Error('Radar')
  const raw=JSON.stringify({version:1,entries})
  if(raw.length>maxChars)throw Error('Radar')
  return raw
}

// Sinal curto da lista pública nos dous idiomas, só para detectar cambios de texto
// ou de orde, mesmo cando se cambia de idioma ou remata o prazo.
function marca(steps){
  if(!steps.length)return ''
  let n=2166136261
  for(const s of steps.join('\n'))n=Math.imul(n^s.codePointAt(0),16777619)
  return (n>>>0).toString(16).padStart(8,'0')
}

export function fichaRadar(actual,id,lang='gl',agora=new Date(),previa){
  const reg=actual.registros.get(id)
  const hoxe=hoxeMadrid(agora),hora=horaMadrid(agora)
  const f=actual.engine.ficha(id,lang,hoxe,hora)
  if(!f){
    // Un código retirado pode ter varias edicións no arquivo. Unha edición
    // anterior non debe substituír a última que seguiu a persoa.
    const old=previa||actual.anteriores().find(r=>r.id===id)
    if(!old||old.shortcut)return null
    const base=captura({...old,archived:true})
    return {base,ficha:fichaArquivo(base,lang),steps:[],list:''}
  }
  const extra=actual.servizos[id]
  const base=reg?captura(reg,extra):{id,shortcut:true}
  const lista=ficha=>pasos(ficha,resolver(ficha,reg,extra,hoxe,hora),(es,gl)=>ficha.lang==='gl'?gl:es)
  const steps=lista(f)
  const idiomas=linguas.map(k=>k===lang?steps:lista(actual.engine.ficha(id,k,hoxe,hora)))
  const list=marca(idiomas.flat())
  const checked=reg&&base.documents&&extra?.documentos?.checked
  return {reg,base,ficha:f,steps,list,documentChecked:checked||null}
}

function inicio(ctx,flags){
  return {edition:edicion(ctx.base),stage:ctx.base.archived?'seguindo':'preparando',list:ctx.list,reminder:'',
    flags:marcas(flags)&&flags.length===ctx.steps.length?[...flags]:ctx.steps.map(()=>false)}
}

export function seguir(actual,id,flags,agora=new Date()){
  const ctx=fichaRadar(actual,id,'gl',agora)
  if(!ctx)return null
  return {id,at:dataCopia(actual),base:ctx.base,days:7,reviewedList:ctx.list,progress:inicio(ctx,flags)}
}

// Un título pode repetirse entre varios procedementos. Amósanse só posibles
// coincidencias. Nunca se cambia o código seguido nin se copian as marcas.
const titulosPorCopia=new WeakMap()
function relacionadas(actual,base,lang,hoxe,hora){
  if(!base.archived)return []
  const {registros}=actual
  if(!titulosPorCopia.has(registros)){
    const indice=new Map()
    for(const reg of registros.values())for(const k of linguas){
      const titulo=normal(reg[k].title)
      if(titulo.length<20)continue
      const clave=k+':'+titulo
      if(!indice.has(clave))indice.set(clave,[])
      indice.get(clave).push(reg.id)
    }
    titulosPorCopia.set(registros,indice)
  }
  const indice=titulosPorCopia.get(registros)
  const ids=new Set(linguas.flatMap(k=>indice.get(k+':'+normal(base[k].title))||[]))
  const coinciden=[]
  for(const id of ids){
    if(id===base.id)continue
    const f=actual.engine.ficha(id,lang,hoxe,hora)
    if(f)coinciden.push({id,title:f.officialTitle,url:f.url})
    if(coinciden.length===3)break
  }
  return coinciden
}

export function seguintePaso(actual,base,stage,lang){
  if(base.shortcut||!['presentada','emenda','resolta'].includes(stage))return null
  const id=stage==='emenda'?'EMENDA':'EXPEDIENTES'
  const f=actual.engine.ficha(id,lang)
  return f?{id,title:f.title,url:f.url}:null
}

export function estadoRadar(actual,entry,lang='gl',agora=new Date()){
  const {id,days,progress:old}=entry
  const older=Date.parse(dataCopia(actual))<Date.parse(entry.at)
  const ctx=fichaRadar(actual,id,lang,agora,entry.base)
  if(!ctx)return {entry,id,missing:true,changes:[],progress:old,events:[],alerts:[]}
  const {base,list,steps,reg}=ctx
  const changed=old.edition!==edicion(base)
  const invalidList=!base.archived&&(old.list!==list||old.flags.length!==steps.length)
  const progress=older?old:changed?inicio(ctx):invalidList?{...old,list,flags:steps.map(()=>false)}:old
  const diff=compararCopias(entry.base,base)
  const changes=older||base.shortcut?[]:motivos(diff)
  if(!older&&!base.archived&&!entry.base.archived&&!changes.includes('edition')&&
    entry.reviewedList!==undefined&&entry.reviewedList!==list)changes.push('list')
  const history=actual.publicos?.cambios
  if(!older&&!base.archived&&!base.shortcut&&!changes.includes('returned')&&
    history?.entries?.some(e=>Date.parse(e.at)>Date.parse(entry.at)&&e.removed?.some(r=>r.id===id)))changes.unshift('returned')
  const partial=!base.shortcut&&(!history?.since||hoxeMadrid(new Date(entry.at))<history.since)
  const hoxe=hoxeMadrid(agora),hora=horaMadrid(agora)
  const pending=!!reg&&situacion(reg,hoxe,hora).pendiente
  const {datas}=prazos(reg&&!older?[reg]:[],hoxe,'',hora)
  const events=axendaDatas(datas,{},hoxe,hora).proximas
  const alerts=days&&progress.stage!=='resolta'?proximosDias(events,hoxe,days):[]
  const due=!!progress.reminder&&progress.stage!=='resolta'&&progress.reminder<=hoxe
  return {entry,id,...ctx,older,pending,partial,progress,diff,changes,events,alerts,due,
    next:seguintePaso(actual,base,progress.stage,lang),
    related:older?[]:relacionadas(actual,base,lang,hoxe,hora),
    reset:!older&&(changed||invalidList),incomplete:!!reg&&(!base.documents||!base.service)}
}

export function revisar(actual,estado){
  if(estado.older||estado.missing)return estado.entry
  const {entry,progress,base}=estado
  // Conservar o último índice comparable durante unha lectura incompleta.
  const snapshot={...base}
  if(!base.shortcut&&!base.archived&&edicion(entry.base)===edicion(base)){
    if(!snapshot.documents&&entry.base.documents)snapshot.documents=entry.base.documents
    if(!snapshot.service&&entry.base.service)snapshot.service=entry.base.service
  }
  return {...entry,at:dataCopia(actual),base:snapshot,progress,reviewedList:estado.list}
}

export function actualizarMarca(estado,{stage,flags,reminder,days}){
  if(estado.older||estado.missing)throw Error('Radar')
  const progress={...estado.progress}
  if(stage!==undefined)progress.stage=stage
  if(flags!==undefined){
    if(!marcas(flags)||flags.length!==estado.steps.length)throw Error('Radar')
    progress.flags=[...flags]
  }
  if(reminder!==undefined)progress.reminder=reminder
  const entry={...estado.entry,progress,days:days??estado.entry.days}
  if(!valida(entry))throw Error('Radar')
  return entry
}

export function resumenRadar(actual,mapa,lang,agora=new Date()){
  const rows=Array.from(mapa.values(),e=>estadoRadar(actual,e,lang,agora))
  const changes=rows.filter(s=>s.changes.length)
  const alerts=rows.filter(s=>s.alerts.length||s.due)
  const count=rows.filter(s=>s.changes.length||s.alerts.length||s.due).length
  return {rows,changes,alerts,count}
}

// As datas persoais son de día completo e nunca chegan á subscrición pública.
export function datasRadar(rows,hoxe=hoxeMadrid()){
  const eventos=[]
  for(const s of rows){
    if(s.missing)continue
    eventos.push(...s.events)
    const {reminder,stage}=s.progress
    if(reminder>=hoxe&&stage!=='resolta'){
      const {id,year='',pub=''}=s.base
      const info={title:s.ficha.title}
      eventos.push({dia:reminder,tipo:'recordatorio',reg:{id,year,pub,gl:s.base.gl||info,es:s.base.es||info}})
    }
  }
  const clave=e=>e.dia+horaEvento(e)+e.reg.id+e.tipo
  return eventos.sort((a,b)=>clave(a).localeCompare(clave(b)))
}

// A presenza dunha copia válida é o consentimento. Ao desactivar o gardado,
// a selección segue na lapela e non se volve escribir ao cambiar unha marca.
export function memoriaRadar(almacen=()=>window.localStorage){
  const mapa=new Map()
  let recordar=false,erro='',ultima=null
  function ler(){
    try{
      const raw=almacen().getItem(claveRadar)
      const entries=raw===null?new Map():lerRadar(raw)
      mapa.clear()
      for(const [id,e] of entries)mapa.set(id,e)
      recordar=raw!==null
      ultima=raw
      erro=''
      return true
    }catch{
      recordar=false
      erro='read'
      return false
    }
  }
  function gardar(){
    if(!recordar)return true
    try{
      const storage=almacen()
      if(storage.getItem(claveRadar)!==ultima){
        // Outra lapela puido borrar o radar. Nunca resucitalo.
        erro='conflict'
        recordar=false
        return false
      }
      const raw=gardarRadar(mapa)
      storage.setItem(claveRadar,raw)
      ultima=raw
      erro=''
      return true
    }catch{
      erro='write'
      recordar=false
      return false
    }
  }
  function permitir(on){
    if(on){recordar=true;return gardar()}
    recordar=false
    try{
      almacen().removeItem(claveRadar)
      ultima=null
      erro=''
      return true
    }catch{
      erro='erase'
      return false
    }
  }
  ler()
  return {mapa,ler,gardar,permitir,get recordar(){return recordar},get erro(){return erro}}
}
