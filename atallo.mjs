#!/usr/bin/env node
import {createInterface} from 'node:readline/promises'
import {spawn,spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {motor,texto,guiaURL,situacion} from './web/motor.mjs'
import {resolver,pasos,comoRematar} from './web/itinerario.mjs'
import {conDocumentos} from './web/documentos.mjs'
import {arquivo,buscarArquivo,fichaArquivo,datasArquivo} from './web/arquivo.mjs'
import {prazos,hoxeMadrid,icalendar,horaEvento,axendaDatas} from './web/calendario.mjs'
import {crearSincronizacion,lerDatos,lerInicial} from './sincronizacion.mjs'
import {crearAccesoModelos,crearAccesoRequisitos} from './modelos.mjs'
import {servir} from './servidor.mjs'
const args=process.argv.slice(2)
const option=n=>args.find(a=>a.startsWith('--'+n+'='))?.split('=')[1]
const positional=args.filter(a=>!a.startsWith('--'))
const command=positional[0]||'ayuda', q=positional.slice(1).join(' ').trim()
const lang=args.includes('--es')?'es':'gl', gl=lang==='gl', json=args.includes('--json')
const limit=Number(option('limite')||10)
const output=console.log
const print=o=>output(JSON.stringify(o,null,2))
function lerCatalogo(read=lerDatos,data=read('catalogo')){
  let documentos={},cambios=null
  try {documentos=read('documentos')}catch{}
  try {cambios=read('cambios')}catch{}
  const servizos=read('servizos')
  if(!Array.isArray(data.items)||!data.items.length||!Number.isFinite(Date.parse(data.date))||
    (data.checkedAt!=null&&!Number.isFinite(Date.parse(data.checkedAt)))||
    data.items.some(r=>servizos[r.id]?.year!==r.year||servizos[r.id]?.pub!==r.pub))throw Error('Catálogo')
  return {data,inicial:read===lerInicial,engine:motor(data,read('guias')),registros:new Map(data.items.map(r=>[r.id,r])),
    servizos:conDocumentos(servizos,documentos),publicos:{catalogo:data,servizos,documentos,cambios}}
}
const t=(es,galego)=>gl?galego:es
const showHelp=()=>output(gl?`Atallo · Guía independente de trámites de Galicia

node atallo.mjs buscar "Como renovo o título de familia numerosa?"
node atallo.mjs ficha BS423A                Información e ligazóns oficiais
node atallo.mjs preparar PR004A             Lista e borrador pola saída estándar
node atallo.mjs tramitar BS423A             Indica os pasos e vincula a web co terminal
node atallo.mjs tramitar "Licenza de pesca" Permite escoller entre o río e o mar
node atallo.mjs abrir BS423A                Abre a ficha oficial no navegador
node atallo.mjs web                         Serve a web e a API en 127.0.0.1
node atallo.mjs catalogo                    Amosa os códigos da Xunta
node atallo.mjs calendario [AAAA-MM]        Aperturas e peches. --ics para exportar
node atallo.mjs cambios                     Altas, baixas e revisións detectadas
node atallo.mjs arquivo [texto ou código]   Consulta convocatorias anteriores
node atallo.mjs actualizar [--completo]     Actualiza a guía e revisa as aperturas

--gl   galego (predeterminado)    --es   castelán    --json   saída estruturada
--limite=20   resultados       --puerto=8080   porto local
--abrir   abre a web local con web ou tramitar

Non escribas datos persoais nin contrasinais. Se cómpre asinar, faino no servizo oficial.
As consultas son locais. Atallo non envía solicitudes.`:`Atallo · Guía independiente de trámites de Galicia

node atallo.mjs buscar "¿Cómo renuevo el título de familia numerosa?"
node atallo.mjs ficha BS423A                Información y enlaces oficiales
node atallo.mjs preparar PR004A             Lista y plantilla de escrito por stdout
node atallo.mjs tramitar BS423A             Muestra cómo terminar y vincula la web local
node atallo.mjs tramitar "Licencia de pesca"   Ofrece elegir entre río y mar
node atallo.mjs abrir BS423A                Abre la ficha oficial en el navegador
node atallo.mjs web                         Sirve la web y API en 127.0.0.1
node atallo.mjs catalogo                    Lista los códigos de la Xunta
node atallo.mjs calendario [AAAA-MM]        Aperturas y cierres. --ics para exportar
node atallo.mjs cambios                     Altas, bajas y revisiones detectadas
node atallo.mjs archivo [texto o código]    Consulta convocatorias anteriores
node atallo.mjs actualizar [--completo]     Actualiza la guía y revisa las aperturas

--gl   gallego (por defecto)    --es   castellano    --json   salida estructurada
--limite=20   resultados
--abrir   abre la web local en web/tramitar       --puerto=8080   puerto local

Evita datos personales y claves. Si necesitas firmar, hazlo en el servicio oficial.
Las consultas son locales. Atallo no envía solicitudes.`)
function openURL(address) {
  const u=new URL(address)
  if(u.protocol!=='https:'&&!(u.protocol==='http:'&&u.hostname==='127.0.0.1'))throw Error(t('Destino inválido','Destino non válido'))
  const [bin,...arg]=process.platform==='win32'?['rundll32.exe','url.dll,FileProtocolHandler',u.href]:[process.platform==='darwin'?'open':'xdg-open',u.href]
  const child=spawn(bin,arg,{stdio:'ignore',detached:true,shell:false})
  child.on('error',()=>console.error(t('No se pudo abrir el navegador. Usa el enlace mostrado.','Non se puido abrir o navegador. Usa a ligazón indicada.')))
  child.unref()
}
async function main(){
  if(args.includes('--es')&&args.includes('--gl'))throw Error(t('Elige un único idioma.','Escolle un único idioma.'))
  if(args.some(a=>a==='--help'||a==='-h')||command==='ayuda'||command==='axuda')return showHelp()
  if(command==='actualizar'){
    if(process.env.ATALLO_OFFLINE==='1')throw Error(t('Desactiva ATALLO_OFFLINE para actualizar.','Desactiva ATALLO_OFFLINE para actualizar.'))
    const py=process.platform==='win32'?'python':'python3'
    const opciones=[fileURLToPath(new URL('./actualizar.py',import.meta.url)),'--local']
    if(args.includes('--completo'))opciones.push('--completo')
    const result=spawnSync(py,opciones,{stdio:'inherit',env:{...process.env,ATALLO_LANG:lang},windowsHide:true})
    if(result.status!==0)throw Error(t('Actualización fallida. Comprueba Python 3.9+ y la conexión.','Fallou a actualización. Comproba a versión de Python (3.9 ou posterior) e a conexión.'))
    return
  }
  if(!Number.isInteger(limit)||limit<1||limit>5000)throw Error(t('Límite fuera de rango (1–5000)','Límite fóra do intervalo (1–5000)'))
  if(!['web','calendario','cambios','catalogo','buscar','ficha','preparar','tramitar','abrir','archivo','arquivo'].includes(command))
    throw Error(t('Comando desconocido. Usa --help.','Orde descoñecida. Usa --help.'))
  let actual
  try {actual=lerCatalogo()}catch{
    // Non mesturar unha caché local incompleta coa copia distribuída.
    // Deixar intacto o historial local para poder revisalo.
    try {actual=lerCatalogo(lerInicial)}catch{}
    if(actual)console.error(t('No se pudo leer la copia local. Se usa el catálogo incluido con Atallo.',
      'Non se puido ler a copia local. Úsase o catálogo incluído con Atallo.'))
  }
  const sincronizacion=crearSincronizacion({segundoPlano:command!=='web'&&!!actual,leerCatalogo:()=>{
    const data=lerDatos('catalogo')
    if(!actual||actual.inicial||actual.data.checkedAt!==data.checkedAt)actual=lerCatalogo(lerDatos,data)
    return data
  }})
  if(command!=='web'||!actual){
    const intento=sincronizacion.comprobar()
    // Se xa hai unha copia válida, unha consulta non debe quedar bloqueada
    // agardando polo RDF. A seguinte consulta atopará os cambios publicados.
    let timer
    const estado=actual?await Promise.race([intento,new Promise(resolve=>{
      timer=setTimeout(()=>resolve(sincronizacion.estado()),1200)
    })]):await intento
    clearTimeout(timer)
    if(estado.status==='checking')console.error(t('Actualizando en segundo plano. Se usa la copia local.','Actualizando en segundo plano. Úsase a copia local.'))
    if(estado.status==='error')console.error(t('Sin actualizar. Se usa la copia local.','Sen actualizar. Úsase a copia local.'))
  }
  actual??=lerCatalogo()
  const {data,engine:{buscar,ficha}}=actual
  const anteriores=()=>{
    let indice
    try {indice=lerInicial('arquivo')}catch{}
    return arquivo(data,actual.publicos.cambios,indice)
  }
  if(command==='archivo'||command==='arquivo'){
    const rows=buscarArquivo(anteriores(),q)
    const items=rows.slice(0,limit).map(r=>fichaArquivo(r,lang))
    if(json)return print({total:rows.length,items})
    for(const f of items)output(f.id+'  '+f.title+'\n  '+[f.status,f.period].filter(Boolean).join(' · ')+'\n  '+f.url)
    if(!items.length)output(t('Sin convocatorias anteriores.','Sen convocatorias anteriores.'))
    if(items.length<rows.length)output('…  --limite='+rows.length)
    return
  }
  if(command==='calendario'){
    if(q&&!/^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(q))throw Error(t('Usa AAAA-MM para indicar el mes.','Usa AAAA-MM para indicar o mes.'))
    const hoy=hoxeMadrid()
    const previas=q&&q<=hoy.slice(0,7)?datasArquivo(anteriores(),q,hoy):[]
    const {datas}=prazos([...data.items,...previas],hoy)
    const agenda=axendaDatas(datas,{mes:q},hoy)
    const eventos=q?agenda.mes:agenda.proximas
    if(args.includes('--ics'))return process.stdout.write(icalendar(eventos,lang))
    const items=eventos.slice(0,limit).map(({dia,tipo,reg})=>({date:dia,time:horaEvento({reg,tipo})||null,
      ...(situacion(reg).pendiente||reg.timeUnconfirmed?{unconfirmed:true}:{}),
      type:tipo==='apertura'?'start':'end',id:reg.id,title:reg[lang].title,
      url:reg.archived?fichaArquivo(reg,lang).url:ficha(reg.id,lang).url,...(reg.archived?{archived:true}:{})}))
    if(json)return print({date:data.date,timeZone:'Europe/Madrid',total:eventos.length,items})
    for(const i of items)output(i.date+(i.time?' '+i.time+' (Madrid)':'')+'  '+(i.type==='start'?'Apertura':t('Cierre','Peche'))+' · '+i.id+'  '+i.title+(i.unconfirmed?t(' · Confirmar en la sede',' · Confirmar na sede'):''))
    if(!items.length)output(t('No hay fechas publicadas para este período.','Non hai datas publicadas para este período.'))
    if(eventos.length>items.length)output('…  --limite='+eventos.length)
    return
  }
  if(command==='cambios'){
    if(!actual.publicos.cambios)throw Error(t('Historial no disponible','Historial non dispoñible'))
    const {since,entries}=actual.publicos.cambios
    if(json)return print({since,total:entries.length,entries:entries.slice(0,limit)})
    output(t('Historial desde ','Historial desde ')+since)
    for(const {at,added,removed,updated} of entries.slice(0,limit)){
      output(new Intl.DateTimeFormat('es-ES',{timeZone:'Europe/Madrid',dateStyle:'short',timeStyle:'short'}).format(new Date(at)))
      for(const row of added)output('+ '+row.id+'  '+row[lang].title)
      for(const row of removed)output('- '+row.id+'  '+row[lang].title)
      for(const {before,after} of updated)output('~ '+after.id+'  '+after[lang].title+'  '+[before,after].map(r=>[r.year+'/'+r.pub,r.start,r.startTime,r.end,r.endTime].filter(Boolean).join(' · ')).join(' → '))
    }
    if(!entries.length)output(t('Sin cambios detectados.','Sen cambios detectados.'))
    return
  }
  const itinerario=f=>{
    const reg=data.items.find(r=>r.id===f.id)
    const c=resolver(f,reg,actual.servizos[f.id])
    const steps=pasos(f,c,t)
    const finishSteps=f.official?comoRematar(f,c,t).filter(s=>!steps.some(step=>step.includes(s))):[]
    return {...f,steps,finishSteps,startUrl:c.ruta||null,formUrl:c.modelo||null,
      printUrl:c.impreso||null,annexes:c.anexos}
  }
  const remate=(f,previo='')=>{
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
  const periodo=f=>f.steps.some(s=>s.includes(f.period))?'':f.period
  const describe=f=>{
    output(f.id+'  '+f.title)
    if(f.guided||!f.official)output(f.summary)
    if(periodo(f))output(f.period)
    f.steps.forEach((s,i)=>output('  '+(i+1)+'. '+s))
    output('\n'+remate(f))
    output(gl?'Comproba as condicións na fonte oficial. Non se presentou nada.':'Confirma las condiciones en la fuente oficial. Sin presentar.')
  }
  async function server(caso){
    if(json)throw Error(t('Usa ficha --json para consultar el trámite sin iniciar la web.','Usa ficha --json para consultar o trámite sen iniciar a web.'))
    const acceso={catalogo:()=>actual,offline:process.env.ATALLO_OFFLINE==='1'}
    const {url}=await servir({buscar:(...args)=>actual.engine.buscar(...args),caso,lang,port:Number(option('puerto')||0),
      sincronizacion,modelo:crearAccesoModelos(acceso),requisitos:crearAccesoRequisitos(acceso),publicos:()=>actual.publicos})
    const link=url
    output(caso?t('Enlace local privado de un solo uso. Ábrelo en 2 min. El progreso caduca a los 20 min.','Ligazón local privada dun só uso. Tes dous minutos para abrila. A sesión caduca aos vinte minutos.'):'Atallo · servidor local')
    output(link)
    output(t('Pulsa Ctrl+C para cerrar. No se envían solicitudes a la Xunta.','Preme Ctrl+C para pechar. Non se envían solicitudes á Xunta.'))
    if(args.includes('--abrir'))openURL(link)
  }
  if(command==='web')return server(null)
  if(command==='catalogo'||command==='buscar'){
    if(!q&&command==='buscar')throw Error(t('Indica una pregunta o código.','Escribe unha pregunta ou un código.'))
    const list=buscar(q,lang), result=list.slice(0,limit)
    if(json)print({date:data.date,total:list.length,items:result})
    else if(!list.length){
      const previas=buscarArquivo(anteriores(),q)
      if(previas.length){
        output(t('Hay convocatorias anteriores. Usa «node atallo.mjs archivo» para consultarlas.', 'Hai convocatorias anteriores. Usa «node atallo.mjs arquivo» para consultalas.'))
        for(const r of previas.slice(0,limit))output(r.id+'  '+r[lang].title+'\n  '+fichaArquivo(r,lang).url)
      }else output((gl?'Sen resultados. Consulta ':'Sin resultados. Consulta ')+guiaURL(lang))
    }
    else if(command==='buscar'&&(result[0].best||list.length===1))describe(itinerario(result[0]))
    else{
      output(list.length+' · '+data.date)
      for(const r of result)output(r.id.padEnd(13)+r.title)
      if(result.length<list.length)output('…  --limite='+list.length)
    }
    return
  }
  let r=ficha(q,lang)
  if(command==='tramitar'&&!r&&q){
    const hits=buscar(q,lang)
    if(hits.length===1||hits[0]?.best)r=hits[0]
    else if(hits.length>1){
      const ids=hits.slice(0,2).map(h=>h.id)
      const fish=ids.includes('PE405A')&&ids.includes('MT806A')
      const options=fish?['MT806A','PE405A'].map(id=>ficha(id,lang)):hits.slice(0,6)
      const question=fish?(gl?'Onde queres pescar?':'¿Dónde quieres pescar?'):(gl?'Que trámite precisas?':'¿Qué trámite necesitas?')
      if(json){print({question,items:options});return}
      output(question)
      options.forEach((f,i)=>output('  '+(i+1)+'. '+f.title+' · '+f.id))
      if(!process.stdin.isTTY){output('node atallo.mjs tramitar <código>');return}
      const io=createInterface({input:process.stdin,output:process.stdout})
      try{
        const answer=(await io.question(gl?'Número ou código (preme Intro para cancelar) › ':'Número o código (Enter para cancelar) › ')).trim()
        if(!answer)return
        r=options.find((f,i)=>f.id===answer.toUpperCase()||String(i+1)===answer)
        if(!r)throw Error('Selección incorrecta.')
      }finally{io.close()}
    }
  }
  if(!r&&q){
    const previa=anteriores().find(item=>item.id===q.toUpperCase())
    if(previa){
      const f=fichaArquivo(previa,lang)
      if(command==='abrir'&&!json){output(f.url);return openURL(f.url)}
      if(command==='abrir'||command==='ficha')return json?print(f):output(f.id+'  '+f.title+'\n  '+[f.status,f.period].filter(Boolean).join(' · ')+'\n  '+f.url)
      throw Error(t('Solo consulta. Usa «node atallo.mjs archivo ','Só consulta. Usa «node atallo.mjs arquivo ')+f.id+'».')
    }
  }
  if(!r)throw Error(t('Código no encontrado. Usa buscar y elige un resultado.','Non se atopou o código. Usa buscar e escolle un resultado.'))
  if(command==='abrir'&&!json){output(r.url);return openURL(r.url)}
  r=itinerario(r)
  if(command==='tramitar'){if(json)return print(r);describe(r);return server(r)}
  if(command==='preparar'){
    const base=texto({...r,period:periodo(r)}),extra=remate(r,base),text=extra?base+'\n'+extra+'\n':base
    return json?print({...r,text}):process.stdout.write(text)
  }
  return json?print(r):describe(r)
}
main().catch(e=>{console.error(json?JSON.stringify({error:e.message}):e.message);process.exitCode=1})
