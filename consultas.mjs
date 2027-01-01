// Local snapshot and read-only queries shared by the CLI and the stdio server.
import {existsSync,readFileSync} from 'node:fs'
import {motor,texto,situacion,guiaURL,normal,horaMadrid} from './web/motor.mjs'
import {precisaActualizar} from './actualidade.mjs'
import {resolver,pasos,comoRematar,sensible} from './web/itinerario.mjs'
import {conDocumentos} from './web/documentos.mjs'
import {arquivo,fichaArquivo,datasArquivo,referencia} from './web/arquivo.mjs'
import {destinoConsulta} from './web/orientacion.mjs'
import {filtroTitulo,tituloBuscable} from './web/lingua.mjs'
import {prazos,hoxeMadrid,horaEvento,axendaDatas,proximasFiltradas,eAxuda,filtroCalendario,rutaPrazo} from './web/calendario.mjs'

const datos = new Set(['catalogo','servizos','documentos','cambios'])

// Admitir dúas frases, sen aceptar dominios ou nomes de ficheiro.
export const patronConsulta=/^(?:[A-Za-z0-9À-ÖØ-öø-ÿ\u0300-\u036f ¿?¡!,'’"()–-]|\. )+\.?$/u
export function consultaPublica(q){
  return typeof q==='string'&&q.length<=200&&patronConsulta.test(q)&&!!normal(q)&&!sensible(q)
}

export const patronCodigo=/^[A-Za-z]{2}[0-9]{3}[A-Za-z]$/
export const codigosValidos=codes=>Array.isArray(codes)&&codes.length>=2&&codes.length<=4&&
  codes.every(c=>typeof c==='string'&&patronCodigo.test(c))&&new Set(codes.map(c=>c.toUpperCase())).size===codes.length

export function lerInicial(nome,base=import.meta.url) {
  if(!datos.has(nome)&&!['guias','arquivo'].includes(nome))throw Error('Datos')
  return JSON.parse(readFileSync(new URL('./web/'+nome+'.json',base),'utf8'))
}

export function lerDatos(nome,base=import.meta.url) {
  let file
  if(datos.has(nome)&&existsSync(new URL('./.atallo/catalogo.json',base))){
    const local=new URL('./.atallo/'+nome+'.json',base)
    if(existsSync(new URL('./.actualizar.tmp/pendente',local))){
      // Durante a curta substitución do conxunto, ler só a versión anterior.
      const copia=new URL('./.actualizar.tmp/'+nome+'.json.bak',local)
      if(existsSync(copia))file=copia
    }else if(nome!=='documentos'||existsSync(local))file=local
  }
  return file?JSON.parse(readFileSync(file,'utf8')):lerInicial(nome,base)
}

export function lerCatalogo(read=lerDatos,data=read('catalogo')){
  let documentos={},cambios=null
  try {documentos=read('documentos')}catch{}
  try {cambios=read('cambios')}catch{}
  const servizos=read('servizos')
  if(!Array.isArray(data.items)||!data.items.length||!Number.isFinite(Date.parse(data.date))||
    (data.checkedAt!=null&&!Number.isFinite(Date.parse(data.checkedAt)))||
    data.items.some(r=>servizos[r.id]?.year!==r.year||servizos[r.id]?.pub!==r.pub))throw Error('Catálogo')
  let previas
  const anteriores=()=>{
    if(previas)return previas
    let indice
    try {indice=lerInicial('arquivo')}catch{}
    previas=arquivo(data,cambios,indice)
    return previas
  }
  const engine=motor(data,read('guias'),(id,lang)=>referencia(anteriores(),id,lang))
  return {data,anteriores,inicial:read===lerInicial,engine,registros:new Map(data.items.map(r=>[r.id,r])),
    servizos:conDocumentos(servizos,documentos),publicos:{catalogo:data,servizos,documentos,cambios}}
}

export function calendario({data,anteriores,servizos},mes='',query='',{days,range,type,aidsOnly,filter,reminders=[]}={},agora=new Date()){
  const hoy=hoxeMadrid(agora),hora=horaMadrid(agora)
  const previas=mes&&mes<=hoy.slice(0,7)?datasArquivo(anteriores(),mes,hoy,hora):[]
  const records=[...data.items,...previas]
  const visible=r=>(!filter||filter(r))&&(!aidsOnly||eAxuda(r,servizos))
  const {datas}=prazos(records.filter(visible),hoy,query,hora)
  if(reminders.length){
    const coincide=filtroTitulo(query)
    datas.push(...reminders.filter(e=>e.tipo==='recordatorio'&&visible(e.reg)&&coincide(tituloBuscable(e.reg))))
    datas.sort((a,b)=>a.dia.localeCompare(b.dia)||horaEvento(a).localeCompare(horaEvento(b)))
  }
  const tipo=type==='start'?'apertura':type==='end'?'peche':type==='reminder'?'recordatorio':''
  const agenda=axendaDatas(datas,{mes,tipo},hoy,hora)
  if(mes)return agenda.mes
  return proximasFiltradas(agenda.proximas,hoy,{days,range})
}

export function evento({dia,tipo,reg},ficha,lang){
  if(tipo==='recordatorio')return {date:dia,time:null,type:'reminder',id:reg.id,title:reg[lang].title,personal:true}
  return {date:dia,time:horaEvento({reg,tipo})||null,
    ...(situacion(reg).pendiente?{unconfirmed:true}:{}),
    type:tipo==='apertura'?'start':'end',id:reg.id,title:reg[lang].title,
    url:reg.archived?fichaArquivo(reg,lang).url:ficha(reg.id,lang).url,...(reg.archived?{archived:true}:{})}
}

const traducir=lang=>(es,gl)=>lang==='gl'?gl:es

export function itinerario(actual,f){
  if(f.archived)throw Error(f.lang==='gl'?'Só consulta':'Solo consulta')
  const t=traducir(f.lang)
  const reg=actual.registros.get(f.id)
  const c=resolver(f,reg,actual.servizos[f.id])
  const steps=pasos(f,c,t)
  const finishSteps=f.official?comoRematar(f,c,t).filter(s=>!steps.some(step=>step.includes(s))):[]
  const ficha={...f,steps,finishSteps,startUrl:c.ruta||null,formUrl:c.modelo||null,
    printUrl:c.impreso||null,annexes:c.anexos}
  return {ficha,canle:c,reg}
}

export function contexto(actual,lang){
  const {data}=actual
  return {lang,sourceDate:data.date,checkedAt:data.checkedAt??null,refreshDue:precisaActualizar(data),
    bundledFallback:actual.inicial,timeZone:'Europe/Madrid',notice:traducir(lang)(
      'Guía local. Confirma los requisitos y plazos en la fuente oficial. No se ha presentado nada.',
      'Guía local. Confirma os requisitos e prazos na fonte oficial. Non se presentou nada.')}
}

export function detalle(actual,f){
  const {ficha,canle,reg}=itinerario(actual,f)
  const annexes=ficha.annexes.map(({title,stage,format,url,later})=>({title,stage,format,url,later}))
  return {...ficha,archived:false,annexes,year:reg?.year,pub:reg?.pub,
    agency:canle.organo||null,paperListed:canle.oficina,
    start:reg?.start||null,end:reg?.end||null,
    startTime:reg?.start&&horaEvento({reg,tipo:'apertura'})||null,
    endTime:reg?.end&&horaEvento({reg,tipo:'peche'})||null,
    unconfirmed:canle.pendiente,
    requirementsUrl:f.official?f.url+'#DS005':null,
    audienceUrl:f.official?f.url+'#DS002':null,deadlineUrl:f.official?f.url+'#DS003':null}
}

export const webPublica='https://atallo-cli.vercel.app'
export const urlVista=(vista,lang)=>webPublica+'/?vista='+vista+(lang==='es'?'#es':'')

// Unha única consulta, sen abrir unha sesión, gardar preguntas nin buscar
// na rede. As opcións aínda non elixidas non inclúen ligazóns de presentación.
export function orientar(actual,q,lang){
  const destino=destinoConsulta(q,lang)
  if(destino){
    const vista=destino.type?rutaPrazo(filtroCalendario(destino)):destino.route||destino.view
    const url=urlVista(vista,lang)
    if(['peches','aperturas','calendario'].includes(destino.view)){
      const lista=calendario(actual,'','',destino)
      return {kind:'calendar',...destino,url,total:lista.length,
        events:lista.slice(0,10).map(e=>evento(e,actual.engine.ficha,lang))}
    }
    return {kind:'explore',...destino,url}
  }
  const {items,question}=actual.engine.consultar(q,lang)
  if(question)return {kind:'clarify',question,total:items.length,items:items.slice(0,6)
    .map(({id,title,url,period,official,deadlineStatus,summary,guided,reviewedOn,archived})=>({
      id,title,url,period,official,deadlineStatus,summary:guided?summary:null,reviewedOn,...(archived?{archived}: {})
    }))}
  if(items.length){
    const f=items[0]
    if(f.archived)return {kind:'archived',...fichaArquivo(actual.anteriores().find(r=>r.id===f.id),lang)}
    return {kind:f.official?'procedure':'shortcut',...detalle(actual,f)}
  }
  const codes=[...new Set(normal(q).match(/\b[a-z]{2}\d{3}[a-z]\b/g))]
  if(codes.length===1){
    const old=actual.anteriores().find(r=>r.id===codes[0].toUpperCase())
    if(old)return {kind:'archived',...fichaArquivo(old,lang)}
  }
  return {kind:'not_found',url:guiaURL(lang),summary:traducir(lang)(
    'No hay una coincidencia segura. Prueba con un solo código o con el nombre del trámite.',
    'Non hai unha coincidencia segura. Proba cun só código ou co nome do trámite.')}
}

// Comparar sempre na mesma revisión. Non mesturar baixas, atallos ou
// edicións descoñecidas con convocatorias actuais, nin ofrecer presentación.
export function comparar(actual,codes,lang){
  const t=traducir(lang)
  if(!codigosValidos(codes))return {error:t('Indica de dos a cuatro códigos oficiales distintos.',
    'Indica de dous a catro códigos oficiais distintos.')}
  const items=[]
  for(const code of codes){
    const f=actual.engine.ficha(code,lang)
    if(!f?.official)return {error:t('Algún código no figura en el catálogo actual. Comprueba los códigos o consulta el archivo.',
      'Algún código non figura no catálogo actual. Comproba os códigos ou consulta o arquivo.')}
    const r=detalle(actual,f)
    items.push({id:r.id,title:r.title,officialTitle:r.officialTitle,year:r.year,pub:r.pub,
      url:r.url,audienceUrl:r.audienceUrl,deadlineUrl:r.deadlineUrl,requirementsUrl:r.requirementsUrl,
      audience:r.audience,agency:r.agency,summary:r.guided?r.summary:null,reviewedOn:r.reviewedOn,
      period:r.period,deadlineStatus:r.deadlineStatus,unconfirmed:r.unconfirmed,
      start:r.start,startTime:r.startTime,end:r.end,endTime:r.endTime,
      steps:r.guided?r.steps:[]})
  }
  return {items}
}

export function remate(f,previo=''){
  const t=traducir(f.lang)
  const lines=[]
  if(f.finishSteps.length){
    lines.push(t('Cómo terminar','Como rematar'),...f.finishSteps.map((s,i)=>'  '+(i+1)+'. '+s),'')
  }
  if(f.startUrl&&f.startUrl!==f.url&&!previo.includes(f.startUrl))lines.push(t('Servicio oficial','Servizo oficial')+' · '+f.startUrl)
  if(f.formUrl&&f.formUrl!==f.url&&f.formUrl!==f.startUrl&&!previo.includes(f.formUrl))lines.push(t('Modelo en blanco','Modelo en branco')+' · '+f.formUrl)
  if(f.printUrl)lines.push(t('Formulario para imprimir','Formulario para imprimir')+' · '+f.printUrl)
  for(const a of f.annexes)lines.push([a.stage,a.title,a.url].filter(Boolean).join(' · '))
  if(!previo.includes(f.url))lines.push((f.official?'Ficha oficial':t('Servicio oficial','Servizo oficial'))+' · '+f.url)
  return lines.join('\n').trimEnd()
}

export const periodo=f=>f.steps.some(s=>s.includes(f.period))?'':f.period

export function preparacion(r){
  const base=texto({...r,period:periodo(r)}),extra=remate(r,base)
  return extra?base+'\n'+extra+'\n':base
}
