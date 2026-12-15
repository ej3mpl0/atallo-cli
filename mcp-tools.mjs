import {existsSync,statSync} from 'node:fs'
import {lerCatalogo,lerInicial,itinerario,preparacion,calendario,evento} from './consultas.mjs'
import {buscarArquivo,fichaArquivo} from './web/arquivo.mjs'
import {sensible} from './web/itinerario.mjs'
import {normal,horaValida} from './web/motor.mjs'

// JSON Schema 2020-12. Inputs are closed objects of strings and integers.
const string={type:'string'},boolean={type:'boolean'},integer={type:'integer'}
const nullable={type:['string','null']}
const list=items=>({type:'array',items})
const object=(properties,required=Object.keys(properties))=>({type:'object',properties,required})
const lang={...string,enum:['gl','es'],default:'gl',description:'Galician (gl) or Spanish (es).'}
const code={...string,pattern:'^(?:[A-Za-z]{2}[0-9]{3}[A-Za-z]|[A-Za-z]{2,24})$',
  description:'Public procedure code such as BS423A or an Atallo shortcut returned by search.'}
const query={...string,minLength:1,maxLength:200,
  pattern:/^[A-Za-z0-9À-ÖØ-öø-ÿ\u0300-\u036f ¿?¡!,'’"()–-]+[.]?$/.source,
  description:'Public keywords, question or code only. Omit personal details, credentials, paths and URLs.'}
const month={...string,pattern:/^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$/.source,description:'Calendar month in YYYY-MM.'}
const limit={...integer,minimum:1,maximum:20,default:5}
const offset={...integer,minimum:0,maximum:100000,default:0}
const filters={query,limit,offset}
const common={lang,sourceDate:string,checkedAt:nullable,timeZone:string,notice:string,bundledFallback:boolean}
const link={id:string,title:string,url:string}
const record={...link,period:string,archived:boolean}
const details={...common,...record}
const route={official:boolean,summary:string,steps:list(string),finishSteps:list(string),
  agency:nullable,paperListed:boolean,start:nullable,startTime:nullable,end:nullable,endTime:nullable,unconfirmed:boolean,
  startUrl:nullable,formUrl:nullable,printUrl:nullable,annexes:list(object({title:string,url:string,format:string}))}
const pageSchema=(item,extra={},optional={})=>object({...common,...extra,total:integer,offset:integer,
  items:{...list(object({...link,...item,...optional},Object.keys({...link,...item}))),maxItems:limit.maximum}})
const tool=(name,description,props,required,outputSchema)=>({
  name,description,inputSchema:{...object({...props,lang},required),additionalProperties:false},outputSchema,
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
})

export const tools=[
  tool('atallo_search','Search the current local catalogue. Omit query to browse official procedures. Resolve ambiguous matches before choosing a code.',
    filters,[],pageSchema({official:boolean,period:string,best:boolean})),
  tool('atallo_procedure','Look up a code, official page, preparation steps and available filing routes. Archived listings are provided for reference only.',
    {code},['code'],object({...details,...route},Object.keys(details))),
  tool('atallo_prepare','Get a blank checklist for a current entry. PR004A includes an empty letter template. No personal fields or submission.',
    {code},['code'],object({...details,...route,text:string})),
  tool('atallo_calendar','List published openings and closings in Madrid time. Omit month for upcoming events. Filter by code or title.',
    {...filters,month},[],pageSchema({date:string,time:nullable,type:{enum:['start','end']}},{},{archived:boolean,unconfirmed:boolean})),
  tool('atallo_changes','List individual additions, removals and revisions detected locally, optionally by code or title. A removal does not confirm closure.',
    filters,[],pageSchema({at:string,type:{enum:['added','removed','updated']}},{since:string},{before:object(link)})),
  tool('atallo_archive','Find the last known closed or removed listing for codes absent from the current catalogue. Filter by code or title.',
    filters,[],pageSchema({period:string,status:string,archived:boolean}))
]

function validate({properties,required},args){
  if(Object.keys(args).some(key=>!Object.hasOwn(properties,key)))return 'Unexpected argument. Use only the listed fields.'
  for(const [key,rule] of Object.entries(properties)){
    const value=args[key]
    if(value===undefined&&!required.includes(key))continue
    if(rule.type==='integer'){
      if(!Number.isInteger(value)||value<rule.minimum||value>rule.maximum)
        return key+' must be an integer from '+rule.minimum+' to '+rule.maximum+'.'
    }else if(typeof value!=='string'||rule.enum&&!rule.enum.includes(value)||
      value.length<(rule.minLength??0)||value.length>(rule.maxLength??Infinity)||rule.pattern&&!new RegExp(rule.pattern,'u').test(value)){
      return 'Invalid '+key+'. '+rule.description
    }
  }
  if(args.query!==undefined&&(!normal(args.query)||sensible(args.query)||/(?:\d[ .-]*){7}/.test(args.query)))
    return 'Use public keywords or a procedure code without personal data.'
}

function page(rows,{limit:n=limit.default,offset:start=offset.default},project){
  return {total:rows.length,offset:start,items:rows.slice(start,start+n).map(project)}
}

function changes(history,args,lang){
  const terms=normal(args.query||'').split(' ')
  const rows=[]
  function add(at,type,r,before){
    const name=normal([r.id,r.gl.title,r.es.title,before?.gl.title,before?.es.title].join(' '))
    if(terms.every(s=>name.includes(s)))rows.push({at,type,r,before})
  }
  for(const {at,added,removed,updated} of history.entries){
    for(const r of added)add(at,'added',r)
    for(const r of removed)add(at,'removed',r)
    for(const {before,after} of updated)add(at,'updated',after,before)
  }
  const edition=r=>({
    id:r.id,title:r[lang].title,url:fichaArquivo(r,lang).url,year:r.year,pub:r.pub,
    start:r.start,startTime:r.startTime,end:r.end,endTime:r.endTime,timeUnconfirmed:r.timeUnconfirmed,
    direct:r.direct,audience:r[lang].audience,topics:r[lang].topics
  })
  return {since:history.since,...page(rows,args,({at,type,r,before})=>({
    at,type,...edition(r),...(before?{before:edition(before)}:{})
  }))}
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
  const {lang='gl',query='',code,month}=args
  const t=(es,gl)=>lang==='es'?es:gl
  const localError=t('No se pudo leer la copia local de Atallo.','Non se puido ler a copia local de Atallo.')
  try{
    const actual=read()
    const {data,engine,anteriores}=actual
    let payload
    switch(tool.name){
      case 'atallo_search':
        payload=page(engine.buscar(query,lang),args,({id,title,period,url,official,best})=>({
          id,title,period,url,official,best:!!best
        }))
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
        const {ficha:details,canle,reg}=itinerario(actual,f)
        const annexes=details.annexes.map(({title,stage,format,url,later})=>({title,stage,format,url,later}))
        payload={...details,archived:false,annexes,year:reg?.year,pub:reg?.pub,
          agency:canle.organo||null,paperListed:canle.oficina,
          start:reg?.start||null,end:reg?.end||null,
          startTime:horaValida(reg?.startTime)?reg.startTime:null,endTime:horaValida(reg?.endTime)?reg.endTime:null,
          unconfirmed:!!(canle.pendiente||reg?.timeUnconfirmed)}
        if(tool.name==='atallo_prepare')payload.text=preparacion(details)
        break
      }
      case 'atallo_calendar':
        payload=page(calendario(actual,month,query),args,e=>evento(e,engine.ficha,lang))
        break
      case 'atallo_changes':
        if(!Array.isArray(actual.publicos.cambios?.entries)||typeof actual.publicos.cambios.since!=='string')
          return failure(t('Historial no disponible.','Historial non dispoñible.'))
        payload=changes(actual.publicos.cambios,args,lang)
        break
      case 'atallo_archive':
        payload=page(buscarArquivo(anteriores(),query),args,r=>fichaArquivo(r,lang))
        break
    }
    const structuredContent={lang,sourceDate:data.date,checkedAt:data.checkedAt??null,
      bundledFallback:actual.inicial,timeZone:'Europe/Madrid',notice:t(
        'Guía local. Confirma los requisitos y plazos en la fuente oficial. No se ha presentado nada.',
        'Guía local. Confirma os requisitos e prazos na fonte oficial. Non se presentou nada.'),...payload}
    const text=JSON.stringify(structuredContent)
    if(Buffer.byteLength(text)>32*1024)return failure(t('Resultado demasiado grande. Acota la consulta.',
      'Resultado demasiado grande. Limita a consulta.'))
    return {isError:false,content:[{type:'text',text}],structuredContent}
  }catch{return failure(localError)}
}
