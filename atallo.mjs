#!/usr/bin/env node
import {createInterface} from 'node:readline/promises'
import {readFileSync} from 'node:fs'
import {spawn,spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {motor,texto,guiaURL} from './web/motor.mjs'
import {servir} from './servidor.mjs'
const args=process.argv.slice(2)
const option=n=>args.find(a=>a.startsWith('--'+n+'='))?.split('=')[1]
const positional=args.filter(a=>!a.startsWith('--'))
const command=positional[0]||'ayuda', q=positional.slice(1).join(' ').trim()
const lang=args.includes('--gl')?'gl':'es', gl=lang==='gl', json=args.includes('--json')
const limit=Number(option('limite')||10)
const output=console.log
const print=o=>output(JSON.stringify(o,null,2))
const read=f=>JSON.parse(readFileSync(new URL('./web/'+f+'.json',import.meta.url),'utf8'))
const showHelp=()=>output(`Atallo · Guía independiente de trámites de Galicia

node atallo.mjs buscar "¿Cómo renuevo el título de familia numerosa?"
node atallo.mjs ficha BS423A                Información y enlaces oficiales
node atallo.mjs preparar PR004A             Lista y plantilla de escrito por stdout
node atallo.mjs tramitar BS423A             Vincula el progreso con la web local
node atallo.mjs tramitar "Licencia de pesca"   Ofrece elegir entre río y mar
node atallo.mjs abrir BS423A                Abre la ficha oficial en el navegador
node atallo.mjs web                         Sirve la web y API en 127.0.0.1
node atallo.mjs catalogo                    Lista los códigos de la Xunta
node atallo.mjs actualizar                  Renueva el RDF con Python 3.9+

--gl   galego     --json   salida estructurada     --limite=20   resultados
--abrir   abre la web local en web/tramitar       --puerto=8080   puerto local

No escribas datos personales ni claves. La firma y el registro se hacen
en la sede oficial. Las consultas son locales. No se envían solicitudes.`)
function openURL(address) {
  const u=new URL(address)
  if(u.protocol!=='https:'&&!(u.protocol==='http:'&&u.hostname==='127.0.0.1'))throw Error('Destino inválido')
  const [bin,...arg]=process.platform==='win32'?['rundll32.exe','url.dll,FileProtocolHandler',u.href]:[process.platform==='darwin'?'open':'xdg-open',u.href]
  const child=spawn(bin,arg,{stdio:'ignore',detached:true,shell:false})
  child.on('error',()=>console.error('No se pudo abrir el navegador. Usa el enlace mostrado.'))
  child.unref()
}
async function main(){
  if(args.some(a=>a==='--help'||a==='-h')||command==='ayuda')return showHelp()
  if(command==='actualizar'){
    const py=process.platform==='win32'?'python':'python3'
    const result=spawnSync(py,[fileURLToPath(new URL('./actualizar.py',import.meta.url))],{stdio:'inherit'})
    if(result.status!==0)throw Error('Actualización fallida. Comprueba Python 3.9+ y la conexión.')
    return
  }
  if(!Number.isInteger(limit)||limit<1||limit>5000)throw Error('Límite fuera de rango (1–5000)')
  const data=read('catalogo'),{buscar,ficha}=motor(data,read('guias'))
  const describe=f=>{
    output(f.id+'  '+f.title+'\n'+f.summary)
    if(f.period)output(f.period)
    f.steps.forEach((s,i)=>output('  '+(i+1)+'. '+s))
    output('\n'+f.url)
    if(f.startUrl)output((gl?'Inicio oficial · ':'Inicio oficial · ')+f.startUrl)
    output(gl?'Confirma as condicións na fonte oficial. Sen presentar.':'Confirma las condiciones en la fuente oficial. Sin presentar.')
  }
  async function server(caso){
    if(json)throw Error('Usa ficha --json para consultar el trámite sin iniciar la web.')
    const {url}=await servir({buscar,caso,lang,port:Number(option('puerto')||0)})
    const link=url+(!caso&&gl?'#gl':'')
    output(caso?'Enlace local privado de un solo uso. Ábrelo en 2 min. El progreso caduca a los 20 min.':'Atallo · servidor local')
    output(link)
    output('Pulsa Ctrl+C para cerrar. No se envían solicitudes a la Xunta.')
    if(args.includes('--abrir'))openURL(link)
  }
  if(command==='web')return server(null)
  if(command==='catalogo'||command==='buscar'){
    if(!q&&command==='buscar')throw Error('Indica una pregunta o código.')
    const list=buscar(q,lang), result=list.slice(0,limit)
    if(json)print({date:data.date,total:list.length,items:result})
    else if(!list.length)output((gl?'Sen resultados. Consulta ':'Sin resultados. Consulta ')+guiaURL(lang))
    else if(command==='buscar'&&(result[0].best||list.length===1))describe(result[0])
    else{
      output(list.length+' · '+data.date)
      for(const r of result)output(r.id.padEnd(13)+r.title)
      if(result.length<list.length)output('…  --limite='+list.length)
    }
    return
  }
  if(!['ficha','preparar','tramitar','abrir'].includes(command))throw Error('Comando desconocido. Usa --help.')
  let r=ficha(q,lang)
  if(command==='tramitar'&&!r&&q){
    const hits=buscar(q,lang)
    if(hits.length===1||hits[0]?.best)r=hits[0]
    else if(hits.length>1){
      const ids=hits.slice(0,2).map(h=>h.id)
      const fish=ids.includes('PE405A')&&ids.includes('MT806A')
      const options=fish?['MT806A','PE405A'].map(id=>ficha(id,lang)):hits.slice(0,6)
      const question=fish?(gl?'Onde queres pescar?':'¿Dónde quieres pescar?'):(gl?'Que trámite necesitas?':'¿Qué trámite necesitas?')
      if(json){print({question,items:options});return}
      output(question)
      options.forEach((f,i)=>output('  '+(i+1)+'. '+f.title+' · '+f.id))
      if(!process.stdin.isTTY){output('node atallo.mjs tramitar <código>');return}
      const io=createInterface({input:process.stdin,output:process.stdout})
      try{
        const answer=(await io.question(gl?'Número ou código (Enter para cancelar) › ':'Número o código (Enter para cancelar) › ')).trim()
        if(!answer)return
        r=options.find((f,i)=>f.id===answer.toUpperCase()||String(i+1)===answer)
        if(!r)throw Error('Selección incorrecta.')
      }finally{io.close()}
    }
  }
  if(!r)throw Error('Código no encontrado. Usa buscar y elige un resultado.')
  if(command==='tramitar'){if(json)return print(r);describe(r);return server(r)}
  if(command==='abrir'&&!json){output(r.url);return openURL(r.url)}
  if(command==='preparar')return json?print({...r,text:texto(r)}):process.stdout.write(texto(r))
  return json?print(r):describe(r)
}
main().catch(e=>{console.error(json?JSON.stringify({error:e.message}):e.message);process.exitCode=1})
