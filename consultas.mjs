// Local snapshot and read-only queries shared by the CLI and the stdio server.
import {existsSync,readFileSync} from 'node:fs'
import {motor,texto,situacion} from './web/motor.mjs'
import {resolver,pasos,comoRematar} from './web/itinerario.mjs'
import {conDocumentos} from './web/documentos.mjs'
import {arquivo,fichaArquivo,datasArquivo} from './web/arquivo.mjs'
import {prazos,hoxeMadrid,horaEvento,axendaDatas} from './web/calendario.mjs'

const datos = new Set(['catalogo','servizos','documentos','cambios'])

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
  return {data,anteriores,inicial:read===lerInicial,engine:motor(data,read('guias')),registros:new Map(data.items.map(r=>[r.id,r])),
    servizos:conDocumentos(servizos,documentos),publicos:{catalogo:data,servizos,documentos,cambios}}
}

export function calendario({data,anteriores},mes='',query=''){
  const hoy=hoxeMadrid()
  const previas=mes&&mes<=hoy.slice(0,7)?datasArquivo(anteriores(),mes,hoy):[]
  const {datas}=prazos([...data.items,...previas],hoy,query)
  const agenda=axendaDatas(datas,{mes},hoy)
  return mes?agenda.mes:agenda.proximas
}

export function evento({dia,tipo,reg},ficha,lang){
  return {date:dia,time:horaEvento({reg,tipo})||null,
    ...(situacion(reg).pendiente||reg.timeUnconfirmed?{unconfirmed:true}:{}),
    type:tipo==='apertura'?'start':'end',id:reg.id,title:reg[lang].title,
    url:reg.archived?fichaArquivo(reg,lang).url:ficha(reg.id,lang).url,...(reg.archived?{archived:true}:{})}
}

const traducir=lang=>(es,gl)=>lang==='gl'?gl:es

export function itinerario(actual,f){
  const t=traducir(f.lang)
  const reg=actual.registros.get(f.id)
  const c=resolver(f,reg,actual.servizos[f.id])
  const steps=pasos(f,c,t)
  const finishSteps=f.official?comoRematar(f,c,t).filter(s=>!steps.some(step=>step.includes(s))):[]
  const ficha={...f,steps,finishSteps,startUrl:c.ruta||null,formUrl:c.modelo||null,
    printUrl:c.impreso||null,annexes:c.anexos}
  return {ficha,canle:c,reg}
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
