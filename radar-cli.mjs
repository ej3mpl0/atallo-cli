// O ficheiro é privado da CLI. Os lectores HTTP e MCP non o importan.
import {mkdirSync,readFileSync,openSync,writeFileSync,renameSync,unlinkSync,closeSync} from 'node:fs'
import {lerRadar,gardarRadar,seguir,estadoRadar,resumenRadar,revisar,actualizarMarca,
  fases,nomeFase,avisos,maximo,datasRadar} from './web/radar.mjs'
import {edicion,inicioValido,nomeMotivo,textosAnexos} from './web/revision.mjs'
import {icalendar,nomeTipo,horaEvento} from './web/calendario.mjs'
import {contexto} from './consultas.mjs'

const ruta=new URL('./.atallo/',import.meta.url)

export function lerPrivado(dir=ruta){
  try{return lerRadar(readFileSync(new URL('radar.json',dir),'utf8'))}
  catch(e){if(e.code==='ENOENT')return new Map();throw e}
}

// Exclusión entre dúas terminais e substitución atómica no mesmo volume.
// Unha lectura danada nunca se interpreta como unha lista baleira.
export function modificarRadar(cambiar,dir=ruta){
  mkdirSync(dir,{recursive:true,mode:0o700})
  const tmp=new URL('radar.tmp',dir),file=new URL('radar.json',dir)
  const fd=openSync(tmp,'wx',0o600)
  let written=false,moved=false
  try{
    const mapa=lerPrivado(dir)
    cambiar(mapa)
    if(mapa.size)writeFileSync(fd,gardarRadar(mapa)+'\n')
    closeSync(fd)
    written=true
    if(mapa.size){renameSync(tmp,file);moved=true}
    else{
      try{unlinkSync(file)}catch(e){if(e.code!=='ENOENT')throw e}
    }
    return mapa
  }finally{
    if(!written)closeSync(fd)
    if(!moved)try{unlinkSync(tmp)}catch(e){if(e.code!=='ENOENT')throw e}
  }
}

function item(s,lang){
  const {id,ficha,base,entry,progress,changes}=s
  if(s.missing)return {id,missing:true,changes}
  const evento=e=>({date:e.dia,time:horaEvento(e)||null,type:e.tipo==='peche'?'end':'start'})
  return {id,title:ficha.title,url:ficha.url,archived:!!base.archived,
    edition:edicion(base)||null,previousEdition:edicion(entry.base)||null,period:ficha.period,
    reviewedAt:entry.at,documentChecked:s.documentChecked??null,guideReviewedOn:ficha.reviewedOn??null,
    partial:s.partial,incomplete:s.incomplete,older:s.older,unconfirmed:s.pending,reset:s.reset,
    changes,channels:s.diff.channels||[],annexChanges:textosAnexos(s.diff,lang),next:s.next,related:s.related,
    ...(changes.includes('deadline')?{schedule:[entry.base,base].map(reg=>({
      start:reg.start,startTime:horaEvento({reg,tipo:'apertura'})||null,
      end:reg.end,endTime:horaEvento({reg,tipo:'peche'})||null}))}:{}),
    days:entry.days,alerts:s.alerts.map(evento),events:s.events.map(evento),due:s.due,
    stage:progress.stage,reminder:progress.reminder||null,steps:s.steps.map((text,i)=>({text,done:progress.flags[i]}))}
}

export function radarCLI(actual,{positional,lang,option,args,json,t,print,output},dir=ruta){
  const [cmd,...rest]=positional
  let action=cmd==='radar'?rest.shift()||'lista':cmd
  if(action==='deixar')action='dejar'
  const ids=[...new Set(rest.map(c=>c.toUpperCase()))]
  const error=()=>{throw Error(t('Usa radar [seguir|dejar|revisar|progreso] CÓDIGO. Consulta --help.',
    'Usa radar [seguir|deixar|revisar|progreso] CÓDIGO. Consulta --help.'))}
  const borrar=action==='borrar'&&args.includes('--confirmar')&&!ids.length
  if(!['lista','seguir','dejar','revisar','progreso'].includes(action)&&!borrar||
    action==='lista'&&ids.length||!['lista','borrar'].includes(action)&&!ids.length||
    ids.length>maximo||action==='progreso'&&ids.length!==1||
    ids.some(id=>!/^(?:[A-Z]{2}\d{3}[A-Z]|[A-Z]{2,30})$/.test(id)))error()
  const permitidos=['--gl','--es','--json']
  if(action==='lista')permitidos.push('--ics','--alarma','--cambios','--avisos')
  if(action==='progreso')permitidos.push('--estado','--paso','--desmarcar','--fecha','--data','--aviso')
  if(action==='seguir')permitidos.push('--aviso')
  if(action==='borrar')permitidos.push('--confirmar')
  const options=args.filter(a=>a.startsWith('--')).map(a=>a.split('=')[0])
  if(options.some(k=>!permitidos.includes(k))||new Set(options).size!==options.length||args.includes('--ics')&&json||
    args.some(a=>a.startsWith('--')&&a.includes('=')!==['--estado','--paso','--fecha','--data','--aviso','--alarma'].includes(a.split('=')[0])))error()
  const alarma=option('alarma')
  if(alarma!==undefined&&(!args.includes('--ics')||!['1','3','7'].includes(alarma)))error()
  const alias={preparando:'preparando',lista:'lista',presentada:'presentada',subsanacion:'emenda',emenda:'emenda',
    resuelta:'resolta',resolta:'resolta',siguiendo:'seguindo',seguindo:'seguindo'}
  const stage=option('estado')===undefined?undefined:alias[option('estado')]
  const reminder=option('fecha')??option('data')
  const days=option('aviso')===undefined?undefined:Number(option('aviso'))
  const step=option('paso')
  if(option('estado')!==undefined&&!fases.includes(stage)||reminder!==undefined&&reminder!==''&&!inicioValido(reminder)||
    option('fecha')!==undefined&&option('data')!==undefined||days!==undefined&&(!avisos.includes(days)||String(days)!==option('aviso'))||
    args.includes('--desmarcar')&&step===undefined)error()
  const agora=new Date()
  function cambiar(mapa){
    if(borrar){mapa.clear();return}
    for(const id of ids){
      if(action==='dejar'){mapa.delete(id);continue}
      const entry=mapa.get(id)||(action==='seguir'&&seguir(actual,id,undefined,agora))
      if(!entry)throw Error(t('Código desconocido o sin seguir. Usa radar seguir CÓDIGO.',
        'Código descoñecido ou sen seguir. Usa radar seguir CÓDIGO.'))
      const s=estadoRadar(actual,entry,lang,agora)
      if(action==='seguir'&&mapa.has(id)&&days===undefined)continue
      if(s.older||s.missing)throw Error(t('Actualiza el catálogo antes de modificar el seguimiento.',
        'Actualiza o catálogo antes de modificar o seguimento.'))
      if(action==='revisar')mapa.set(id,revisar(actual,s))
      else{
        let flags
        if(step!==undefined){
          if(!/^[1-9]\d*$/.test(step)||Number(step)>s.steps.length)error()
          flags=[...s.progress.flags]
          flags[Number(step)-1]=!args.includes('--desmarcar')
        }
        mapa.set(id,actualizarMarca(s,{stage,flags,reminder,days}))
      }
    }
    if(mapa.size>maximo)error()
  }
  let mapa
  try{
    const ver=action==='lista'||action==='progreso'&&[stage,step,reminder,days].every(v=>v===undefined)
    mapa=ver?lerPrivado(dir):modificarRadar(cambiar,dir)
    if(action==='progreso'&&!mapa.has(ids[0]))error()
  }catch(e){
    if(e.code||e instanceof SyntaxError||e.message==='Radar')throw Error(t(
      'No se pudo leer o escribir .atallo/radar.json. Comprueba el archivo, los permisos y si otra terminal lo está actualizando.',
      'Non se puido ler ou escribir .atallo/radar.json. Comproba o ficheiro, os permisos e se outro terminal o está a actualizar.'))
    throw e
  }
  let {rows}=resumenRadar(actual,mapa,lang,agora)
  if(action==='progreso')rows=rows.filter(s=>s.id===ids[0])
  if(args.includes('--cambios'))rows=rows.filter(s=>s.changes.length)
  if(args.includes('--avisos'))rows=rows.filter(s=>s.alerts.length||s.due)
  if(args.includes('--ics'))return process.stdout.write(icalendar(datasRadar(rows),lang,agora,{name:'Atallo Radar',alarm:Number(alarma)}))
  const items=rows.map(s=>item(s,lang))
  const notice=t('Seguimiento manual en .atallo/radar.json. Consulta el estado oficial en la sede.',
    'Seguimento manual en .atallo/radar.json. Consulta o estado oficial na sede.')
  if(json)return print({...contexto(actual,lang),notice,total:items.length,items})
  output('Atallo Radar · '+actual.data.date+' · '+items.length)
  if(contexto(actual,lang).refreshDue)output(t('Actualiza la guía para comprobar los cambios.',
    'Actualiza a guía para comprobar os cambios.')+' · node atallo.mjs actualizar')
  if(!items.length)output(t('Sin resultados. Para empezar, usa «node atallo.mjs radar seguir VI406M».',
    'Sen resultados. Para comezar, usa «node atallo.mjs radar seguir VI406M».'))
  for(const s of items){
    if(s.missing){output(s.id+' · '+t('Referencia no disponible','Referencia non dispoñible'));continue}
    output('\n'+s.id+' · '+s.title+(s.edition?' · '+s.edition:''))
    if(s.archived)output(t('Solo consulta · Referencia anterior','Só consulta · Referencia anterior'))
    if(s.period)output(s.period)
    if(s.older)output(t('Copia anterior a tu revisión. Actualiza la guía.','Copia anterior á túa revisión. Actualiza a guía.'))
    if(s.unconfirmed)output(t('Fechas sin confirmar.','Datas sen confirmar.'))
    if(s.changes.length)output('  '+s.changes.map(k=>nomeMotivo(k,lang)).join(' · '))
    if(s.changes.includes('edition'))output('  '+s.previousEdition+' → '+s.edition)
    if(s.schedule)output('  '+s.schedule.map(r=>Object.values(r).filter(Boolean).join(' ')).join(' → '))
    for(const text of s.annexChanges)output('  '+text)
    if(s.reset)output(t('La lista cambió. Revisa los pasos.','A lista cambiou. Revisa os pasos.'))
    if(s.partial||s.incomplete)output(t('Comparación parcial. Confirma los requisitos en la sede.',
      'Comparación parcial. Confirma os requisitos na sede.'))
    for(const e of s.alerts)output('  '+nomeTipo(e.type==='start'?'apertura':'peche',lang)+' · '+e.date+' '+(e.time?e.time+' (Madrid)':''))
    if(s.reminder)output('  Recordatorio · '+s.reminder+(s.due?t(' · Pendiente',' · Pendente'):''))
    if(!s.archived||s.stage!=='preparando')output('  '+nomeFase(s.stage,lang)+(s.steps.length?' · '+s.steps.filter(a=>a.done).length+'/'+s.steps.length:''))
    if(action==='progreso')s.steps.forEach((v,i)=>output('  '+(i+1)+(v.done?' [x] ':' [ ] ')+v.text))
    for(const similar of s.related)output('  '+t('Mismo título, confirma la relación','Mesmo título, confirma a relación')+' · '+similar.id+' · '+similar.url)
    if(s.next)output('  '+s.next.title+' · '+s.next.url)
    output('  '+s.url)
  }
  output('\n'+notice)
}
