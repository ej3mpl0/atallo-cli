import {existsSync,statSync} from 'node:fs'
import {lerCatalogo,lerInicial,contexto,detalle,orientar,comparar,preparacion,calendario,evento,
  patronConsulta,consultaPublica,patronCodigo,codigosValidos,urlVista,webPublica} from './consultas.mjs'
import {buscarArquivo,fichaArquivo} from './web/arquivo.mjs'
import {filtroTitulo,tituloBuscable} from './web/lingua.mjs'
import {filtrarHistorial,inicioValido,seleccionValida,textosAnexos,edicion} from './web/revision.mjs'
import {plan,preguntasPlan,validarRespostas} from './web/plans.mjs'
import {preguntas,percorridos,rutas} from './web/preguntas.mjs'
import {areasPublicas,doTema,rutaCalendario,rutaNovas} from './web/subscricions.mjs'

// JSON Schema 2020-12. Inputs accept only the fields listed by each tool.
const string={type:'string'},boolean={type:'boolean'},integer={type:'integer'}
const nullable={type:['string','null']}
const list=items=>({type:'array',items})
const object=(properties,required=Object.keys(properties))=>({type:'object',properties,required})
const lang={...string,enum:['gl','es'],default:'gl',description:'Galician (gl) or Spanish (es).'}
const code={...string,pattern:'^(?:[A-Za-z]{2}[0-9]{3}[A-Za-z]|[A-Za-z]{2,24})$',
  description:'Public procedure code such as BS423A or an Atallo shortcut returned by search.'}
const codes={...list({...string,pattern:patronCodigo.source}),minItems:2,maxItems:4,uniqueItems:true,
  description:'Two to four distinct public codes from the current catalogue. No shortcuts or case numbers.'}
const publicCodes={...codes,minItems:1,maxItems:100,description:'One to 100 distinct public procedure codes. Never supply case numbers.'}
const since={...string,pattern:'^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$',description:'First Madrid day of change history, YYYY-MM-DD.'}
const topic={...string,enum:areasPublicas,default:'todo',description:'Public topic. Subscription URLs cover the whole topic, independent of all other filters.'}
const journey={...string,enum:percorridos,description:'Select a route returned by atallo_journey. Omit for a list of routes.'}
const query={...string,minLength:1,maxLength:200,
  pattern:patronConsulta.source,
  description:'Public keywords, question or code only. Omit personal details, credentials, paths and URLs.'}
const month={...string,pattern:/^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$/.source,description:'Calendar month in YYYY-MM.'}
const days={...integer,minimum:1,maximum:366,description:'Upcoming Madrid calendar days including today. Omit month.'}
const type={...string,enum:['start','end'],description:'Only openings (start) or closings (end). Omit for both.'}
const range={...string,enum:['tomorrow','this_month'],description:'Tomorrow or the remainder of this Madrid month. Omit days and month.'}
const aidsOnly={...boolean,description:'Only grants and subsidies in the public catalogue.'}
const limit={...integer,minimum:1,maximum:20,default:5}
const offset={...integer,minimum:0,maximum:100000,default:0}
const filters={query,limit,offset}
const common={lang,sourceDate:string,checkedAt:nullable,timeZone:string,notice:string,bundledFallback:boolean,
  refreshDue:{...boolean,description:'Local snapshot is due for a refresh. Do not claim live availability.'}}
const deadlineStatus={...string,enum:['upcoming','closed','unconfirmed','published','no_end_date','unknown','not_applicable']}
const link={id:string,title:string,url:string}
const record={...link,period:string,archived:boolean}
const details={...common,...record}
const schedule={start:nullable,startTime:nullable,end:nullable,endTime:nullable,unconfirmed:boolean}
const route={official:boolean,officialTitle:string,summary:string,steps:list(string),finishSteps:list(string),
  deadlineStatus,atalloUrl:nullable,requirementsUrl:nullable,deadlineUrl:nullable,audienceUrl:nullable,
  guided:boolean,reviewedOn:nullable,audience:list(string),
  agency:nullable,paperListed:boolean,...schedule,
  startUrl:nullable,formUrl:nullable,printUrl:nullable,annexes:list(object({title:string,url:string,format:string,
    stage:string,later:boolean},['title','url','format']))}
const option={...link,official:boolean,period:string,deadlineStatus,summary:nullable,reviewedOn:nullable}
const guide=object({...details,...route,kind:{...string,enum:['clarify','procedure','shortcut','archived','calendar','explore','not_found']},
  view:string,route:journey,
  days,range,aidsOnly,type,events:{...list(object({...link,date:string,time:nullable,type,unconfirmed:boolean},
    [...Object.keys(link),'date','time','type'])),maxItems:10},
  question:string,total:integer,status:string,year:string,pub:string,
  items:{...list(object({...option,archived:boolean},Object.keys(option))),minItems:1,maxItems:6}},
  [...Object.keys(common),'kind'])
// Keep kind at the root for clients that only inspect the top-level schema.
// Schema-aware clients can also verify each reply, including the hand-off.
const variant=(kind,required,properties={})=>object({kind:{const:kind},...properties},required)
const guideFields=Object.keys({...record,...route})
guide.oneOf=[
  variant('clarify',['question','total','items']),
  variant('procedure',[...guideFields,'year','pub'],{official:{const:true},archived:{const:false}}),
  variant('shortcut',guideFields,{official:{const:false},archived:{const:false}}),
  variant('archived',[...Object.keys(record),'status','year','pub'],{archived:{const:true}}),
  variant('calendar',['title','view','url','total','events']),
  variant('explore',['title','view','url']),
  variant('not_found',['url','summary'])
]
const comparison=object({...common,items:{...list(object({...link,officialTitle:string,year:string,pub:string,
  audienceUrl:string,deadlineUrl:string,requirementsUrl:string,audience:list(string),agency:nullable,
  summary:nullable,reviewedOn:nullable,period:string,deadlineStatus,...schedule,steps:list(string)})),
  minItems:codes.minItems,maxItems:codes.maxItems}})
const pageSchema=(item,extra={},optional={})=>object({...common,...extra,total:integer,offset:integer,
  items:{...list(object({...link,...item,...optional},Object.keys({...link,...item}))),maxItems:limit.maximum}})

// Generate the vocabulary from the same bilingual questionnaire as the web
// and CLI. validarRespostas also checks the active branch and edition at call time.
function answersFor(routes){
  const properties={}
  for(const key of routes)for(const q of preguntas({},'gl',key,{todas:true})){
    const values=q.options.map(o=>o.value)
    properties[q.id]=q.multiple
      ?{...list({...string,enum:values}),minItems:1,maxItems:values.length,uniqueItems:true}
      :{...string,enum:[...values,'?']}
  }
  return {...object(properties,[]),additionalProperties:false,
    description:'Resend selected option values by question id. No free text. Use ? to skip single-choice questions.'}
}
const question=object({id:string,title:string,multiple:boolean,options:list(object({value:string,label:string}))})
const planItem=object({...record,official:boolean,edition:string,status:{...string,enum:[...deadlineStatus.enum,'archived']},
  role:{...string,enum:['aid','management','directory']},phase:string,why:string,verify:string,optional:boolean,
  reference:boolean,reviewedOn:nullable,agency:string,steps:list(string)})
const routeItem=object({key:journey,title:string,summary:string})
const planLimit={...limit,maximum:10}
const planSchema=(routes=false)=>object({...common,kind:{...string,enum:routes?['journeys','journey']:['aids']},
  title:string,url:string,guidance:string,notes:list(string),questions:list(question),total:integer,offset:integer,
  items:{...list(routes?{oneOf:[routeItem,planItem]}:planItem),maxItems:planLimit.maximum}})
const changeType={...string,enum:['added','removed','updated']}
const radarSchema=object({...common,url:string,days,since:nullable,partial:boolean,total:integer,offset:integer,
  items:{...list(object({id:string,title:nullable,url:nullable,edition:nullable,period:nullable,
    status:{...string,enum:[...deadlineStatus.enum,'archived','not_found']},
    events:list(object({date:string,time:nullable,type,unconfirmed:boolean})),changeCount:{type:['integer','null']},
    lastChange:{oneOf:[{type:'null'},object({at:string,type:changeType,reasons:list(string),channels:list(string)})]}})),
    maxItems:limit.maximum}})
const tool=(name,description,props,required,outputSchema,conditions={})=>({
  name,description,inputSchema:{...object({...props,lang},required),additionalProperties:false,...conditions},outputSchema,
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
})

export const tools=[
  tool('atallo_search','Search the current local catalogue. Omit query to browse official procedures. Resolve ambiguous matches before choosing a code.',
    filters,[],pageSchema({official:boolean,period:string,best:boolean,deadlineStatus},{},{archived:boolean})),
  tool('atallo_procedure','Look up a code, official page, preparation steps and available filing routes. Archived listings are provided for reference only.',
    {code},['code'],object({...details,...route},Object.keys(details))),
  tool('atallo_prepare','Get a blank checklist for a current entry. PR004A includes an empty letter template. No personal fields or submission.',
    {code},['code'],object({...details,...route,text:string})),
  tool('atallo_calendar','List published openings and closings in Madrid time. Choose days, a relative period or a full month. Filter by grants, event type, codes, topic or title. topicCalendarUrl is a public ICS for the entire topic.',
    {...filters,month,days,range,type,aidsOnly,codes:publicCodes,topic},[],pageSchema({date:string,time:nullable,type},{topicCalendarUrl:string},{archived:boolean,unconfirmed:boolean}),
    {not:{anyOf:[{required:['month','days']},{required:['range','days']},{required:['range','month']}]}}),
  tool('atallo_changes','List additions, removals and revisions by code, topic or title. A removal does not confirm closure. topicFeedUrl is a public Atom feed for the entire topic.',
    {...filters,codes:publicCodes,since,topic},
    [],pageSchema({at:string,type:changeType},{since:string,partial:boolean,topicFeedUrl:string},
      {before:object(link),reasons:list(string),annexChanges:list(string),channels:list(string)})),
  tool('atallo_archive','Find the last known closed or removed listing for codes absent from the current catalogue. Filter by code or title.',
    filters,[],pageSchema({period:string,status:string,archived:boolean})),
  tool('atallo_guide','Start here for a public question or code. Returns a guide, a shortcut, a clarification, an archived record, calendar events, an app view or no match. For clarify, ask and wait before choosing. Never decides eligibility. Keep personal answers and Radar private.',
    {query},['query'],guide),
  tool('atallo_compare','Compare two to four current procedure codes from the same snapshot. Returns published audience, dates, source links and preparation notes where available. Do not rank eligibility or submit.',
    {codes},['codes'],comparison),
  tool('atallo_aids','Explore possible aid and related steps. Start without answers. Ask one question at a time using questions[0]. Resend previous choices. Never infer eligibility or request private data.',
    {answers:answersFor(['']),limit:planLimit,offset},[],planSchema()),
  tool('atallo_journey','List guided journeys or select a route for public steps and questions. Ask one question at a time, resend choices with the route, and distinguish references from current procedures.',
    {route:journey,answers:answersFor(percorridos),limit:planLimit,offset},[],planSchema(true),{dependentRequired:{answers:['route']}}),
  tool('atallo_radar','Check upcoming dates and the latest public changes for explicit procedure codes. Use atallo_changes for details. Does not read saved Radar entries, check a personal case, save or notify.',
    {codes:publicCodes,since,days:{...days,default:30},limit,offset},['codes'],radarSchema)
]

function validate({properties,required},args){
  if(Object.keys(args).some(key=>!Object.hasOwn(properties,key)))return 'Unexpected argument. Use only the listed fields.'
  for(const [key,rule] of Object.entries(properties)){
    const value=args[key]
    if(value===undefined&&!required.includes(key))continue
    if(rule.type==='array'){
      if(!(rule.minItems===1?seleccionValida(value):codigosValidos(value)))return rule.description
    }else if(rule.type==='object'){
      if(!value||typeof value!=='object'||Array.isArray(value))return rule.description
    }else if(rule.type==='boolean'){
      if(typeof value!=='boolean')return key+' must be true or false.'
    }else if(rule.type==='integer'){
      if(!Number.isInteger(value)||value<rule.minimum||value>rule.maximum)
        return key+' must be an integer from '+rule.minimum+' to '+rule.maximum+'.'
    }else if(typeof value!=='string'||rule.enum&&!rule.enum.includes(value)||
      value.length<(rule.minLength??0)||value.length>(rule.maxLength??Infinity)||rule.pattern&&!new RegExp(rule.pattern,'u').test(value)){
      return 'Invalid '+key+'. '+rule.description
    }
  }
  if(args.query!==undefined&&!consultaPublica(args.query))
    return 'Use public keywords or a procedure code without personal data.'
  if([args.month,args.days,args.range].filter(Boolean).length>1)return 'Choose month, days or range.'
  if(args.since&&!inicioValido(args.since))return 'Invalid date. Use YYYY-MM-DD.'
}

function page(rows,{limit:n=limit.default,offset:start=offset.default},project=r=>r){
  return {total:rows.length,offset:start,items:rows.slice(start,start+n).map(project)}
}

const hasHistory=h=>Array.isArray(h?.entries)&&typeof h.since==='string'
function historyRows(history,args){
  const coincide=filtroTitulo(args.query||'')
  const rows=[]
  const filtered=filtrarHistorial(history,{codes:args.codes,desde:args.since})
  function add(at,type,r,before,changes){
    if(args.topic&&!doTema(r,args.topic)&&!(before&&doTema(before,args.topic)))return
    if(coincide(tituloBuscable(r,before)))rows.push({at,type,r,before,changes})
  }
  for(const {at,added,removed,updated} of filtered.entries){
    for(const r of added)add(at,'added',r)
    for(const r of removed)add(at,'removed',r)
    for(const par of updated)add(at,'updated',par.after,par.before,par)
  }
  return {since:history.since,partial:!!filtered.partial,rows}
}

function changes(history,args,lang){
  const {since,partial,rows}=historyRows(history,args)
  const edition=r=>({
    id:r.id,title:r[lang].title,url:fichaArquivo(r,lang).url,year:r.year,pub:r.pub,
    start:r.start,end:r.end,...(r.timeUnconfirmed?{timeUnconfirmed:true}:{startTime:r.startTime,endTime:r.endTime}),
    direct:r.direct,audience:r[lang].audience,topics:r[lang].topics
  })
  const topicFeedUrl=webPublica+rutaNovas(args.topic||'todo',lang)
  return {since,partial,topicFeedUrl,...page(rows,args,({at,type,r,before,changes})=>({
    at,type,...edition(r),...(before?{before:edition(before),reasons:changes.reasons,
      channels:changes.channels||[],annexChanges:textosAnexos(changes,lang)}:{})
  }))}
}

function dates(actual,args,lang){
  const ids=args.codes&&new Set(args.codes.map(c=>c.toUpperCase()))
  const filter=r=>(!ids||ids.has(r.id))&&(!args.topic||doTema(r,args.topic))
  const rows=calendario(actual,args.month,args.query,{...args,filter})
  const topicCalendarUrl=webPublica+rutaCalendario(args.topic||'todo',lang)
  return {topicCalendarUrl,...page(rows,args,e=>evento(e,actual.engine.ficha,lang))}
}

// Only public data for codes supplied in this call. No access to the CLI's
// Radar store, browser selections, checklists or reminders.
function radar(actual,args,lang){
  const days=args.days??30
  const ids=args.codes.map(c=>c.toUpperCase())
  const selected=new Set(ids)
  const dates=calendario(actual,'','',{days,filter:r=>selected.has(r.id)})
  const history=actual.publicos.cambios
  const {since,partial,rows}=hasHistory(history)?historyRows(history,args):{since:null,partial:true,rows:[]}
  return {url:urlVista('radar',lang),days,since,partial,...page(ids,args,id=>{
    const current=actual.registros.get(id)
    const previous=!current&&actual.anteriores().find(r=>r.id===id)
    const f=current?actual.engine.ficha(id,lang):previous?fichaArquivo(previous,lang):null
    const events=dates.filter(e=>e.reg.id===id).map(e=>{
      const {date,time,type,unconfirmed=false}=evento(e,actual.engine.ficha,lang)
      return {date,time,type,unconfirmed}
    })
    const matches=rows.filter(row=>row.r.id===id)
    const last=matches.reduce((a,b)=>a&&Date.parse(a.at)>=Date.parse(b.at)?a:b,null)
    return {id,title:f?.title??null,url:f?.url??null,edition:edicion(current||previous)||null,period:f?.period??null,
      status:current?f.deadlineStatus:previous?'archived':'not_found',events,changeCount:since?matches.length:null,
      lastChange:last?{at:last.at,type:last.type,reasons:last.changes?.reasons||[],channels:last.changes?.channels||[]}:null}
  })}
}

function guidance(actual,args,lang,journey){
  const {route='',answers={}}=args
  if(journey&&!route){
    if(args.answers!==undefined)return {error:'Choose a route before sending answers.'}
    return {kind:'journeys',title:lang==='es'?'Recorridos guiados':'Percorridos guiados',
      url:urlVista('percorridos',lang),guidance:lang==='es'?'Elige un recorrido.':'Escolle un percorrido.',
      notes:[],questions:[],...page(rutas(lang),args)}
  }
  if(!validarRespostas(answers,route,actual))return {error:lang==='es'?
    'Usa solo las opciones de las preguntas activas. Omite datos personales.':
    'Usa só as opcións das preguntas activas. Omite datos persoais.'}
  const questions=preguntasPlan(actual,answers,lang,route).filter(q=>!Object.hasOwn(answers,q.id))
  const {title,notice,notes,items}=plan(actual,answers,lang,route)
  return {kind:route?'journey':'aids',title,url:urlVista(route||'axudas',lang),
    guidance:notice,notes,questions,...page(items,args)}
}

const failure=text=>({isError:true,content:[{type:'text',text}]})

// actualizar.py replaces catalogo.json last. A long-lived client can pick up
// a completed refresh on its next call without a watcher or network access.
const catalogue=new URL('./.atallo/catalogo.json',import.meta.url)
const pending=new URL('./.actualizar.tmp/pendente',catalogue)
function revision(){
  if(existsSync(pending))return null
  const file=statSync(catalogue,{bigint:true,throwIfNoEntry:false})
  return file?`${file.ino}:${file.mtimeNs}:${file.size}`:'bundled'
}
let snapshot
function read(){
  const key=revision()
  if(snapshot&&(key===null||key===snapshot.key))return snapshot.value
  let value
  try {value=lerCatalogo()}catch{value=lerCatalogo(lerInicial)}
  if(key!==revision())return snapshot?.value??lerCatalogo(lerInicial)
  if(key!==null)snapshot={key,value}
  return value
}

// Only tool invocations consume this budget. No timers keep the process alive.
let started=performance.now(),calls=0
export function callTool(tool,args){
  if(performance.now()-started>=1000){started=performance.now();calls=0}
  if(++calls>120)return failure('Too many requests. Retry in a second.')
  const issue=validate(tool.inputSchema,args)
  if(issue)return failure(issue)
  const {lang='gl',query='',code}=args
  const t=(es,gl)=>lang==='es'?es:gl
  const localError=t('No se pudo leer la copia local de Atallo.','Non se puido ler a copia local de Atallo.')
  try{
    const actual=read()
    const {engine,anteriores}=actual
    let payload
    switch(tool.name){
      case 'atallo_search':
        payload=page(engine.buscar(query,lang),args,({id,title,period,url,official,best,deadlineStatus,archived})=>({
          id,title,period,url,official,deadlineStatus,best:!!best,...(archived?{archived}:{})
        }))
        break
      case 'atallo_guide':
        payload=orientar(actual,query,lang)
        break
      case 'atallo_compare':
        payload=comparar(actual,args.codes,lang)
        if(payload.error)return failure(payload.error)
        break
      case 'atallo_aids':
      case 'atallo_journey':
        payload=guidance(actual,args,lang,tool.name==='atallo_journey')
        if(payload.error)return failure(payload.error)
        break
      case 'atallo_radar':
        payload=radar(actual,args,lang)
        break
      case 'atallo_procedure':
      case 'atallo_prepare': {
        const f=engine.ficha(code,lang)
        if(!f){
          const previous=anteriores().find(r=>r.id===code.toUpperCase())
          if(!previous)return failure(t('Código desconocido. Usa atallo_search.','Código descoñecido. Usa atallo_search.'))
          if(tool.name==='atallo_prepare')return failure(t('Solo consulta. Usa atallo_archive.','Só consulta. Usa atallo_archive.'))
          payload=fichaArquivo(previous,lang)
          break
        }
        payload=detalle(actual,f)
        if(tool.name==='atallo_prepare')payload.text=preparacion(payload)
        break
      }
      case 'atallo_calendar':
        payload=dates(actual,args,lang)
        break
      case 'atallo_changes':
        if(!hasHistory(actual.publicos.cambios))
          return failure(t('Historial no disponible.','Historial non dispoñible.'))
        payload=changes(actual.publicos.cambios,args,lang)
        break
      case 'atallo_archive':
        payload=page(buscarArquivo(anteriores(),query),args,r=>fichaArquivo(r,lang))
        break
    }
    const structuredContent={...contexto(actual,lang),...payload}
    const text=JSON.stringify(structuredContent)
    if(Buffer.byteLength(text)>32*1024)return failure(t('Resultado demasiado grande. Acota la consulta.',
      'Resultado demasiado grande. Limita a consulta.'))
    return {isError:false,content:[{type:'text',text}],structuredContent}
  }catch{return failure(localError)}
}
