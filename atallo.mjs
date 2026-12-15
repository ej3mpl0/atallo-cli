#!/usr/bin/env node
import {createInterface} from 'node:readline/promises'
import {readFileSync} from 'node:fs'
import {spawn,spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {motor,texto,guiaURL} from './web/motor.mjs'
import {resolver,pasos,comoRematar} from './web/itinerario.mjs'
import {servir} from './servidor.mjs'
const args=process.argv.slice(2)
const option=n=>args.find(a=>a.startsWith('--'+n+'='))?.split('=')[1]
const positional=args.filter(a=>!a.startsWith('--'))
const command=positional[0]||'ayuda', q=positional.slice(1).join(' ').trim()
const lang=args.includes('--es')?'es':'gl', gl=lang==='gl', json=args.includes('--json')
const limit=Number(option('limite')||10)
const output=console.log
const print=o=>output(JSON.stringify(o,null,2))
const read=f=>JSON.parse(readFileSync(new URL('./web/'+f+'.json',import.meta.url),'utf8'))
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
node atallo.mjs actualizar                  Actualiza o catálogo con Python 3.9+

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
node atallo.mjs actualizar                  Renueva el RDF con Python 3.9+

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
    const py=process.platform==='win32'?'python':'python3'
    const result=spawnSync(py,[fileURLToPath(new URL('./actualizar.py',import.meta.url))],{stdio:'inherit',env:{...process.env,ATALLO_LANG:lang}})
    if(result.status!==0)throw Error(t('Actualización fallida. Comprueba Python 3.9+ y la conexión.','Fallou a actualización. Comproba a versión de Python (3.9 ou posterior) e a conexión.'))
    return
  }
  if(!Number.isInteger(limit)||limit<1||limit>5000)throw Error(t('Límite fuera de rango (1–5000)','Límite fóra do intervalo (1–5000)'))
  const data=read('catalogo'),{buscar,ficha}=motor(data,read('guias'))
  const itinerario=f=>{
    const reg=data.items.find(r=>r.id===f.id)
    const c=resolver(f,reg,read('servizos')[f.id])
    const steps=pasos(f,c,t)
    const finishSteps=f.official?comoRematar(f,c,t).filter(s=>!steps.some(step=>step.includes(s))):[]
    return {...f,steps,finishSteps,startUrl:c.ruta||null,formUrl:c.modelo||null}
  }
  const remate=(f,previo='')=>{
    const lines=[]
    if(f.finishSteps.length){
      lines.push(t('Cómo terminar','Como rematar'),...f.finishSteps.map((s,i)=>'  '+(i+1)+'. '+s),'')
    }
    if(f.startUrl&&f.startUrl!==f.url&&!previo.includes(f.startUrl))lines.push(t('Servicio oficial','Servizo oficial')+' · '+f.startUrl)
    if(f.formUrl&&f.formUrl!==f.url&&f.formUrl!==f.startUrl&&!previo.includes(f.formUrl))lines.push(t('Modelo en blanco','Modelo en branco')+' · '+f.formUrl)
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
    const {url}=await servir({buscar,caso,lang,port:Number(option('puerto')||0)})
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
    else if(!list.length)output((gl?'Sen resultados. Consulta ':'Sin resultados. Consulta ')+guiaURL(lang))
    else if(command==='buscar'&&(result[0].best||list.length===1))describe(itinerario(result[0]))
    else{
      output(list.length+' · '+data.date)
      for(const r of result)output(r.id.padEnd(13)+r.title)
      if(result.length<list.length)output('…  --limite='+list.length)
    }
    return
  }
  if(!['ficha','preparar','tramitar','abrir'].includes(command))throw Error(t('Comando desconocido. Usa --help.','Orde descoñecida. Usa --help.'))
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
