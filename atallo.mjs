#!/usr/bin/env node
import {createInterface} from 'node:readline/promises'
import {spawn,spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {guiaURL,opcionesPublicas,procedencia} from './web/motor.mjs'
import {buscarArquivo,fichaArquivo} from './web/arquivo.mjs'
import {icalendar,nomeTipo} from './web/calendario.mjs'
import {areasPublicas,doTema} from './web/subscricions.mjs'
import {destinoConsulta} from './web/orientacion.mjs'
import {filtrarHistorial,nomeMotivo,textosAnexos,inicioValido,seleccionValida} from './web/revision.mjs'
import {crearSincronizacion} from './sincronizacion.mjs'
import {lerCatalogo,lerDatos,lerInicial,calendario,evento,itinerario,remate,periodo,preparacion,
  orientar,comparar,contexto,consultaPublica} from './consultas.mjs'
import {crearAccesoModelos,crearAccesoRequisitos} from './modelos.mjs'
import {servir} from './servidor.mjs'
const args=process.argv.slice(2)
const option=n=>args.find(a=>a.startsWith('--'+n+'='))?.slice(n.length+3)
const positional=args.filter(a=>!a.startsWith('--'))
const command=positional[0]||'ayuda', q=positional.slice(1).join(' ').trim()
const lang=args.includes('--es')?'es':'gl', gl=lang==='gl', json=args.includes('--json')
const limit=Number(option('limite')||10)
const output=console.log
const print=o=>output(JSON.stringify(o,null,2))
const t=(es,galego)=>gl?galego:es
const showHelp=()=>output(gl?`Atallo · Guía independente de trámites de Galicia

node atallo.mjs orientar "Axudas ao alugueiro"    Guía ou pregunta, sen conexión
node atallo.mjs comparar VI482H VI482E      Compara de 2 a 4 códigos actuais
node atallo.mjs buscar "Como renovo o título de familia numerosa?"
node atallo.mjs axudas                      Cuestionario local. --json lista as opcións
node atallo.mjs axudas vivenda --obxectivo=alugueiro --contrato=cuarto --idade=18-35
node atallo.mjs percorridos                 Situacións e xestións complementarias
node atallo.mjs percorrido nacemento --momento=antes --txt   Lista de pasos. --ics para datas
node atallo.mjs ficha BS423A                Información e ligazóns oficiais
node atallo.mjs preparar PR004A             Lista e borrador pola saída estándar
node atallo.mjs tramitar BS423A             Indica os pasos e vincula a web co terminal
node atallo.mjs tramitar "Licenza de pesca" Permite escoller entre o río e o mar
node atallo.mjs abrir BS423A                Abre a ficha oficial no navegador
node atallo.mjs web                         Serve a web e a API en 127.0.0.1
node atallo.mjs catalogo                    Amosa os códigos da Xunta
node atallo.mjs calendario [AAAA-MM]        Aperturas e peches. --ics para exportar
node atallo.mjs calendario --dias=7 --tipo=peche --buscar=vivenda
node atallo.mjs calendario --periodo=mana --axudas   Mañá ou --periodo=este-mes
node atallo.mjs calendario --tema=vivenda --ics --alarma=3
node atallo.mjs calendario --radar          Prazos e recordatorios que gardaches
node atallo.mjs cambios                     Altas, baixas e revisións detectadas
node atallo.mjs cambios --codigos=VI406M,BS427A --desde=2026-12-27
node atallo.mjs radar seguir VI406M ED330B  Garda o seguimento en .atallo/radar.json
node atallo.mjs radar                       Cambios e avisos. --ics para exportar
node atallo.mjs radar progreso VI406M --paso=1 --estado=preparando --aviso=7
node atallo.mjs radar revisar VI406M        Marca os cambios como revisados
node atallo.mjs radar deixar ED330B         Quita un código e as súas marcas
node atallo.mjs arquivo [texto ou código]   Consulta convocatorias anteriores
node atallo.mjs actualizar [--completo]     Actualiza a guía e revisa as aperturas

--gl   galego (predeterminado)    --es   castelán    --json   saída estruturada
--limite=20   resultados       --puerto=8080   porto local
--abrir   abre a web local con web ou tramitar

Non escribas datos persoais nin contrasinais. Se cómpre asinar, faino no servizo oficial.
As consultas son locais. Atallo non envía solicitudes.`:`Atallo · Guía independiente de trámites de Galicia

node atallo.mjs orientar "Ayudas al alquiler" --es   Guía o pregunta, sin conexión
node atallo.mjs comparar VI482H VI482E --es  Compara de 2 a 4 códigos actuales
node atallo.mjs buscar "¿Cómo renuevo el título de familia numerosa?"
node atallo.mjs ayudas --es                 Cuestionario local. --json lista las opciones
node atallo.mjs ayudas vivienda --objetivo=alquiler --contrato=habitacion --edad=18-35 --es
node atallo.mjs recorridos --es             Situaciones y gestiones complementarias
node atallo.mjs recorrido nacimiento --momento=antes --txt --es  Lista de pasos. --ics para fechas
node atallo.mjs ficha BS423A                Información y enlaces oficiales
node atallo.mjs preparar PR004A             Lista y plantilla de escrito por stdout
node atallo.mjs tramitar BS423A             Muestra cómo terminar y vincula la web local
node atallo.mjs tramitar "Licencia de pesca"   Ofrece elegir entre río y mar
node atallo.mjs abrir BS423A                Abre la ficha oficial en el navegador
node atallo.mjs web                         Sirve la web y API en 127.0.0.1
node atallo.mjs catalogo                    Lista los códigos de la Xunta
node atallo.mjs calendario [AAAA-MM]        Aperturas y cierres. --ics para exportar
node atallo.mjs calendario --dias=7 --tipo=cierre --buscar=vivienda
node atallo.mjs calendario --periodo=manana --ayudas --es   Mañana o --periodo=este-mes
node atallo.mjs calendario --tema=vivienda --ics --alarma=3 --es
node atallo.mjs calendario --radar --es     Plazos y recordatorios guardados
node atallo.mjs cambios                     Altas, bajas y revisiones detectadas
node atallo.mjs cambios --codigos=VI406M,BS427A --desde=2026-12-27
node atallo.mjs radar seguir VI406M ED330B  Guarda el seguimiento en .atallo/radar.json
node atallo.mjs radar                       Cambios y avisos. --ics para exportar
node atallo.mjs radar progreso VI406M --paso=1 --estado=preparando --aviso=7
node atallo.mjs radar revisar VI406M        Marca los cambios como revisados
node atallo.mjs radar dejar ED330B          Quita un código y sus marcas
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
  const radar=['radar','seguir','dejar','deixar','progreso'].includes(command)
  const plans=['ayudas','axudas','recorrido','recorridos','percorrido','percorridos'].includes(command)
  if(!radar&&!plans&&!['web','calendario','cambios','catalogo','buscar','orientar','comparar','ficha','preparar','tramitar','abrir','archivo','arquivo'].includes(command))
    throw Error(t('Comando desconocido. Usa --help.','Orde descoñecida. Usa --help.'))
  let actual
  try {actual=lerCatalogo()}catch{
    // Non mesturar unha caché local incompleta coa copia distribuída.
    // Deixar intacto o historial local para poder revisalo.
    try {actual=lerCatalogo(lerInicial)}catch{}
    if(actual)console.error(t('No se pudo leer la copia local. Se usa el catálogo incluido con Atallo.',
      'Non se puido ler a copia local. Úsase o catálogo incluído con Atallo.'))
  }
  if(plans){
    if(!actual)throw Error(t('No se pudo leer la guía local.','Non se puido ler a guía local.'))
    const {plansCLI}=await import('./plans-cli.mjs')
    return plansCLI(actual,{positional,lang,option,args,json,t,print,output})
  }
  if(radar){
    if(!actual)throw Error(t('No se pudo leer la guía local.','Non se puido ler a guía local.'))
    const {radarCLI}=await import('./radar-cli.mjs')
    return radarCLI(actual,{positional,lang,option,args,json,t,print,output})
  }
  if(command==='orientar'||command==='comparar'||command==='buscar'&&destinoConsulta(q,lang)){
    if(command==='orientar'&&!consultaPublica(q))throw Error(t('Usa un código o una pregunta sin datos personales.','Usa un código ou unha pregunta sen datos persoais.'))
    if(!actual)throw Error(t('No se pudo leer la guía local.','Non se puido ler a guía local.'))
    const consulta=command==='comparar'?comparar(actual,positional.slice(1),lang):orientar(actual,q,lang)
    if(consulta.error)throw Error(consulta.error)
    const r={...contexto(actual,lang),...consulta}
    if(json)return print(r)
    if(command==='comparar'){
      for(const f of r.items){
        output(f.id+' · '+f.title)
        if(f.summary)output(f.summary)
        else if(f.audience.length)output(f.audience.join(', '))
        output(f.period)
        if(f.steps.length)output('  '+f.steps[0])
        output(f.url+'\n')
      }
    }else if(r.kind==='explore'||r.kind==='calendar'){
      output(r.title+' · '+r.url)
      const orden={axudas:t('ayudas','axudas'),percorridos:t('recorridos','percorridos'),radar:'radar',cambios:'cambios'}
      if(orden[r.view])output('node atallo.mjs '+orden[r.view]+(r.route?' '+r.route:'')+(gl?'':' --es'))
      if(r.kind==='calendar'){
        for(const i of r.events)output(i.date+(i.time?' '+i.time:'')+' · '+(i.type==='start'?'Apertura':t('Cierre','Peche'))+' · '+i.id+' · '+i.title+(i.unconfirmed?t(' · Confirmar en la sede',' · Confirmar na sede'):''))
        if(!r.total)output(t('No hay fechas publicadas para este período.','Non hai datas publicadas para este período.'))
        const tempo=r.days?' --dias='+r.days:r.range?' --periodo='+(r.range==='tomorrow'?t('manana','mana'):'este-mes'):''
        output('node atallo.mjs calendario'+tempo+(r.type?' --tipo='+(r.type==='end'?t('cierre','peche'):'apertura'):'')+
          (r.aidsOnly?t(' --ayudas',' --axudas'):'')+(gl?'':' --es'))
      }
    }else if(r.kind==='clarify'){
      output(r.question)
      for(const f of r.items){
        output('  '+(f.official?f.id:new URL(f.url).hostname)+' · '+f.title)
        if(f.summary)output('    '+f.summary)
        if(f.period)output('    '+f.period)
      }
      if(r.total>r.items.length)output(t('Más opciones con «buscar».','Máis opcións con «buscar».'))
      const codes=r.items.filter(f=>f.official&&!f.archived).map(f=>f.id).slice(0,4)
      if(codes.length>=2)output('node atallo.mjs comparar '+codes.join(' ')+(gl?'':' --es'))
      else output(t('Ejemplo de consulta','Exemplo de consulta')+' · node atallo.mjs orientar '+r.items[0].id+(gl?'':' --es'))
    }else if(r.kind==='archived'){
      output(r.id+' · '+r.title+'\n'+t('Solo consulta','Só consulta')+' · '+[r.status,r.period].filter(Boolean).join(' · ')+'\n'+r.url)
    }else if(r.kind==='not_found')output(r.summary+'\n'+r.url)
    else{
      output((r.official?r.id:t('Orientación','Orientación'))+' · '+r.title)
      if(r.official)output(procedencia(r))
      if(r.guided)output(r.summary)
      if(periodo(r))output(r.period)
      r.steps.forEach((s,i)=>output('  '+(i+1)+'. '+s))
      output(remate(r))
      if(r.atalloUrl)output('Atallo · '+r.atalloUrl)
    }
    output(t('Guía del ','Guía do ')+r.sourceDate+' · '+r.timeZone)
    if(r.refreshDue)output(t('Copia pendiente de actualizar.','Copia pendente de actualizar.')+' · node atallo.mjs actualizar')
    output(r.notice)
    return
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
  const {data,anteriores,engine:{ficha}}=actual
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
    const dias=option('dias'),tipo=option('tipo'),filtro=option('buscar')
    const rango=option('periodo'),aidsOnly=args.includes('--axudas')||args.includes('--ayudas')
    if(args.includes('--periodo')||rango!==undefined&&(q||dias!==undefined||!['manana','mana','mañana','mañá','este-mes'].includes(rango)))
      throw Error(t('Elige mes, --dias, --periodo=manana o --periodo=este-mes.','Escolle mes, --dias, --periodo=mana ou --periodo=este-mes.'))
    const range=rango==='este-mes'?'this_month':rango?'tomorrow':undefined
    const persoal=args.includes('--radar'),ics=args.includes('--ics'),alarma=option('alarma')
    const tema=new Map([['vivienda','vivenda'],['empleo','emprego']]).get(option('tema'))??option('tema')??'todo'
    if(args.includes('--tema')||!areasPublicas.includes(tema))
      throw Error(t('Temas disponibles','Temas dispoñibles')+' · '+areasPublicas.join(', '))
    if(args.includes('--alarma')||alarma!==undefined&&(!ics||!['1','3','7'].includes(alarma)))
      throw Error(t('Usa --ics con --alarma=1, 3 o 7.','Usa --ics con --alarma=1, 3 ou 7.'))
    if(ics&&json)throw Error(t('Elige --ics o --json.','Escolle --ics ou --json.'))
    if(dias!==undefined&&(q||!/^[1-9]\d{0,2}$/.test(dias)||Number(dias)>366)||args.includes('--dias'))
      throw Error(t('Usa un mes o --dias=1…366, contando hoy.','Usa un mes ou --dias=1…366, contando hoxe.'))
    if(tipo!==undefined&&!['apertura','cierre','peche',...(persoal?['recordatorio']:[])].includes(tipo)||args.includes('--tipo'))
      throw Error(t('Usa --tipo=apertura, --tipo=cierre o --radar --tipo=recordatorio.',
        'Usa --tipo=apertura, --tipo=peche ou --radar --tipo=recordatorio.'))
    if(filtro!==undefined&&!consultaPublica(filtro)||args.includes('--buscar'))
      throw Error(t('Usa --buscar con un código o título público.','Usa --buscar cun código ou título público.'))
    const agora=new Date()
    let mapa,reminders
    if(persoal){
      const {lerPrivado}=await import('./radar-cli.mjs')
      const {resumenRadar,datasRadar}=await import('./web/radar.mjs')
      try{mapa=lerPrivado()}catch{
        throw Error(t('No se pudo leer .atallo/radar.json.','Non se puido ler .atallo/radar.json.'))
      }
      reminders=datasRadar(resumenRadar(actual,mapa,lang,agora).rows)
    }
    const type=tipo&&(tipo==='apertura'?'start':tipo==='recordatorio'?'reminder':'end')
    const filter=r=>(!persoal||mapa.has(r.id))&&doTema(r,tema)
    const eventos=calendario(actual,q,filtro,{days:Number(dias),range,type,aidsOnly,filter,reminders},agora)
    if(ics)return process.stdout.write(icalendar(eventos,lang,agora,{alarm:Number(alarma),name:persoal?'Atallo Radar':undefined}))
    const items=eventos.slice(0,limit).map(e=>evento(e,ficha,lang))
    if(json)return print({date:data.date,...contexto(actual,lang),total:eventos.length,items})
    for(const i of items)output(i.date+(i.time?' '+i.time+' (Madrid)':'')+'  '+
      nomeTipo(i.type==='start'?'apertura':i.type==='reminder'?'recordatorio':'peche',lang)+' · '+i.id+'  '+i.title+
      (i.unconfirmed?t(' · Confirmar en la sede',' · Confirmar na sede'):''))
    if(!items.length)output(t('No hay fechas publicadas para este período.','Non hai datas publicadas para este período.'))
    if(eventos.length>items.length)output('…  --limite='+eventos.length)
    return
  }
  if(command==='cambios'){
    if(!actual.publicos.cambios)throw Error(t('Historial no disponible','Historial non dispoñible'))
    const codes=option('codigos')?.split(','),desde=option('desde')
    if(args.includes('--codigos')||codes&&!seleccionValida(codes))
      throw Error(t('Usa --codigos con hasta 100 códigos distintos.','Usa --codigos con ata 100 códigos distintos.'))
    if(args.includes('--desde')||desde!==undefined&&!inicioValido(desde))
      throw Error(t('Usa --desde=AAAA-MM-DD con una fecha válida.','Usa --desde=AAAA-MM-DD cunha data válida.'))
    const {since,entries,partial}=filtrarHistorial(actual.publicos.cambios,{codes,desde})
    if(json)return print({since,partial,total:entries.length,entries:entries.slice(0,limit)})
    output(t('Historial desde ','Historial desde ')+since)
    if(partial)output(t('Historial parcial. Faltan días del período solicitado.','Historial parcial. Faltan días do período solicitado.'))
    for(const {at,added,removed,updated} of entries.slice(0,limit)){
      output(new Intl.DateTimeFormat('es-ES',{timeZone:'Europe/Madrid',dateStyle:'short',timeStyle:'short'}).format(new Date(at)))
      for(const row of added)output('+ '+row.id+'  '+row[lang].title)
      for(const row of removed)output('- '+row.id+'  '+row[lang].title)
      for(const par of updated){
        const {before,after,reasons}=par
        output('~ '+after.id+'  '+after[lang].title+' · '+reasons.map(k=>nomeMotivo(k,lang)).join(', '))
        const datas=[before,after].map(r=>[r.year+'/'+r.pub,r.start,!r.timeUnconfirmed&&r.startTime,
          r.end,!r.timeUnconfirmed&&r.endTime,r.timeUnconfirmed&&t('Horario sin confirmar','Horario sen confirmar')].filter(Boolean).join(' · '))
        if(datas[0]!==datas[1])output('  '+datas.join(' → '))
        for(const texto of textosAnexos(par,lang))output('  '+texto)
      }
    }
    if(!entries.length)output(t('Sin cambios detectados.','Sen cambios detectados.'))
    return
  }
  const describe=f=>{
    output(f.id+'  '+f.title)
    if(f.official)output(procedencia(f))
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
    const {items:list,question}=actual.engine.consultar(q,lang), result=list.slice(0,limit)
    if(json)print({date:data.date,total:list.length,items:opcionesPublicas({items:result,question}),question})
    else if(!list.length){
      const previas=buscarArquivo(anteriores(),q)
      if(previas.length){
        output(t('Hay convocatorias anteriores. Usa «node atallo.mjs archivo» para consultarlas.', 'Hai convocatorias anteriores. Usa «node atallo.mjs arquivo» para consultalas.'))
        for(const r of previas.slice(0,limit))output(r.id+'  '+r[lang].title+'\n  '+fichaArquivo(r,lang).url)
      }else output((gl?'Sen resultados. Consulta ':'Sin resultados. Consulta ')+guiaURL(lang))
    }
    else if(command==='buscar'&&!question&&result[0].archived){
      const f=result[0]
      output(f.id+' · '+f.title+'\n'+f.period+'\n'+f.url)
    }
    else if(command==='buscar'&&!question)describe(itinerario(actual,result[0]).ficha)
    else{
      if(question)output(question)
      output(list.length+' · '+data.date)
      for(const r of result)output(r.id.padEnd(13)+r.title+(r.archived?' · '+r.period:''))
      if(result.length<list.length)output('…  --limite='+list.length)
    }
    return
  }
  let r=ficha(q,lang)
  if(command==='tramitar'&&!r&&q){
    const {items:hits,question}=actual.engine.consultar(q,lang)
    if(!question)r=hits[0]
    else{
      const options=hits.slice(0,6)
      if(json){print({question,items:opcionesPublicas({items:options,question})});return}
      output(question)
      options.forEach((f,i)=>output('  '+(i+1)+'. '+f.title+' · '+f.id+(f.archived?' · '+f.period:'')))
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
  if(r?.archived)throw Error(t('Solo consulta. Usa «node atallo.mjs archivo ','Só consulta. Usa «node atallo.mjs arquivo ')+r.id+'».')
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
  r=itinerario(actual,r).ficha
  if(command==='tramitar'){if(json)return print(r);describe(r);return server(r)}
  if(command==='preparar'){
    const text=preparacion(r)
    return json?print({...r,text}):process.stdout.write(text)
  }
  return json?print(r):describe(r)
}
main().catch(e=>{console.error(json?JSON.stringify({error:e.message}):e.message);process.exitCode=1})
