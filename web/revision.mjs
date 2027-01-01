// Só datos publicados. O mesmo formato de diferenzas úsase no historial de
// actualizar.py e na comparación local entre dúas visitas ao radar.
const linguas=['gl','es']
const limpar=s=>String(s??'').normalize('NFC').replace(/\s+/g,' ').replace(/^[. ]+|[. ]+$/g,'')
const lista=xs=>[...new Set((xs||[]).map(limpar))].sort()
const igual=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const coincide=(a,b)=>a?.year===b.year&&a?.pub===b.pub&&linguas.every(k=>a?.[k]&&typeof a[k]==='object')
export const edicion=r=>r?.year?r.year+'/'+r.pub:''

function indiceAnexos(doc){
  const res={}
  for(const lang of linguas){
    const ficha=doc[lang],anexos=ficha.annexes??[]
    if(!Array.isArray(anexos))return null
    const entries={}
    for(const a of anexos){
      if(typeof a?.id!=='string'||!/^\d{1,14}$/.test(a.id)||Object.hasOwn(entries,a.id)||
        !['title','stage','format'].every(k=>typeof a[k]==='string'&&a[k].trim()))return null
      entries[a.id]={title:limpar(a.title),stage:limpar(a.stage),format:a.format,later:!!a.later}
    }
    const model=ficha.model
    const hash=/^[a-f0-9]{64}$/.test(model?.sha256)?model.sha256:''
    res[lang]={entries,print:!!ficha.print,hash}
  }
  return res
}

export function captura(r,extra){
  const {id,year,pub,start='',end='',startTime='',endTime=''}=r
  const base={id,year,pub,start,end,startTime,endTime,direct:!!r.direct,
    timeUnconfirmed:!!r.timeUnconfirmed,archived:!!r.archived}
  for(const k of linguas){
    const {title,topics,audience}=r[k]
    base[k]={title:limpar(title),topics:lista(topics),audience:lista(audience)}
  }
  if(!r.archived&&coincide(extra,r)){
    base.service={paper:!!extra.paper}
    for(const k of linguas){
      const {formUrl='',serviceUrl=''}=extra[k]
      base.service[k]={model:formUrl,portal:serviceUrl}
    }
    if(coincide(extra.documentos,r))base.documents=indiceAnexos(extra.documentos)
  }
  return base
}

// Non inferir un anexo retirado se faltou unha lingua ou cambiou a edición.
export function compararCopias(before,after){
  const par={before,after}
  if(!before||!after||before.id!==after.id||before.archived||after.archived||edicion(before)!==edicion(after))return par
  const channels=new Set()
  const a=before.service,b=after.service
  if(a&&b){
    if(a.paper!==b.paper)channels.add('paper')
    for(const k of linguas)for(const campo of ['model','portal']){
      if(a[k][campo]!==b[k][campo])channels.add(campo)
    }
  }
  if(before.documents&&after.documents)for(const k of linguas){
    const u=before.documents[k],v=after.documents[k]
    if(u.print!==v.print)channels.add('print')
    if(u.hash&&v.hash&&u.hash!==v.hash)channels.add('document')
    const ids=[...new Set([...Object.keys(u.entries),...Object.keys(v.entries)])].sort()
    const delta=ids.filter(id=>!igual(u.entries[id],v.entries[id])).map(id=>({
      id,before:u.entries[id]??null,after:v.entries[id]??null
    }))
    if(delta.length)(par.annexes??={})[k]=delta
  }
  if(channels.size)par.channels=[...channels].sort()
  return par
}

export function motivos({before:a,after:b,channels=[],annexes}){
  if(!a||!b)return []
  if(!a.archived&&b.archived)return ['removed']
  const reasons=[]
  if(a.archived&&!b.archived)reasons.push('returned')
  if(edicion(a)!==edicion(b))reasons.push('edition')
  if(['start','end','startTime','endTime'].some(k=>(a[k]||'')!==(b[k]||'')))reasons.push('deadline')
  if(!!a.timeUnconfirmed!==!!b.timeUnconfirmed)reasons.push('verification')
  if(!a.archived&&!b.archived){
    if(!!a.direct!==!!b.direct||['portal','paper','print'].some(k=>channels.includes(k)))reasons.push('channel')
    if(channels.includes('model')||channels.includes('document'))reasons.push('model')
    if(linguas.some(k=>annexes?.[k]?.length))reasons.push('annexes')
    for(const campo of ['title','audience','topics']){
      const valor=(r,k)=>campo==='title'?limpar(r[k].title):lista(r[k][campo])
      if(linguas.some(k=>!igual(valor(a,k),valor(b,k))))reasons.push(campo)
    }
  }
  return reasons
}

export function nomeMotivo(key,lang){
  const t=(es,gl)=>lang==='es'?es:gl
  return ({
    removed:t('Baja en la guía','Baixa na guía'),returned:t('Vuelve a figurar en la guía','Volve figurar na guía'),
    edition:t('Nueva convocatoria','Nova convocatoria'),deadline:t('Cambio de plazo','Cambio de prazo'),
    verification:t('Verificación del horario','Verificación do horario'),
    channel:'Vía de presentación',model:'Modelo',annexes:'Anexos',
    title:'Título',audience:'Destinatarios',topics:'Temas',guide:'Guía revisada',
    list:t('Cambio en la lista de pasos','Cambio na lista de pasos'),
    paper:'Atención presencial',print:t('Formulario imprimible','Formulario para imprimir'),
    document:t('Contenido del modelo','Contido do modelo'),portal:'Portal',
    direct:t('Enlace directo','Ligazón directa')
  })[key]||key
}

export function textosAnexos(par,lang){
  const t=(es,gl)=>lang==='es'?es:gl
  const outra=lang==='es'?'gl':'es'
  const filas=k=>Array.isArray(par.annexes?.[k])?par.annexes[k]:[]
  const describir=a=>[a.title,a.stage,a.format?.toUpperCase(),a.later&&t('Fase posterior','Fase posterior')].filter(Boolean).join(' · ')
  const cambios=filas(lang).filter(a=>a&&(a.before||a.after))
  const vistos=new Set(cambios.map(a=>a.id))
  const extra=filas(outra).filter(a=>a&&!vistos.has(a.id)&&(a.before||a.after))
  return [...cambios,...extra].map(({id,before,after})=>{
    const idioma=vistos.has(id)?'':outra.toUpperCase()+' · '
    const tipo=!before?t('Añadido','Engadido'):!after?'Retirado':'Modificado'
    return idioma+tipo+' · '+id+' · '+[before,after].filter(Boolean).map(describir).join(' → ')
  })
}

export const inicioValido=s=>/^[1-9]\d{3}-\d\d-\d\d$/.test(s)&&
  Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s)
export const seleccionValida=ids=>Array.isArray(ids)&&ids.length>0&&ids.length<=100&&
  ids.every(id=>typeof id==='string'&&/^[a-z]{2}\d{3}[a-z]$/i.test(id))&&
  new Set(ids.map(id=>id.toUpperCase())).size===ids.length

export function filtrarHistorial(historial,{codes,desde}={}){
  const ids=codes&&new Set(codes.map(id=>id.toUpperCase()))
  const dentro=r=>!ids||ids.has(r.id)
  const entries=[]
  const madrid=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'})
  for(const e of historial.entries){
    if(desde&&madrid.format(new Date(e.at))<desde)continue
    const added=e.added.filter(dentro),removed=e.removed.filter(dentro)
    const updated=e.updated.filter(u=>dentro(u.after)).map(u=>({...u,reasons:motivos(u)}))
    if(added.length||removed.length||updated.length)entries.push({at:e.at,added,removed,updated})
  }
  return {since:historial.since,entries,...(desde?{partial:desde<historial.since}:{})}
}
