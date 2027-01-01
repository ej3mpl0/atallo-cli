// O mesmo cuestionario e os mesmos límites que na web. Non se gardan
// respostas nin se le o radar. Só se imprimen opcións e información pública.
import {createInterface} from 'node:readline'
import {contexto} from './consultas.mjs'
import {plan,preguntasPlan,validarRespostas,follaPlan,datasPlan} from './web/plans.mjs'
import {rutas,percorridos} from './web/preguntas.mjs'
import {icalendar} from './web/calendario.mjs'

const campos={objetivo:'obxectivo',gestion:'xestion',edad:'idade',empleo:'emprego',estudios:'estudos',apoyo:'apoio',red:'rede'}
const nomes={vivienda:'vivenda',empleo:'emprego',estudios:'estudos',cuidados:'coidados',
  nacimiento:'nacemento',desempleo:'desemprego',alquiler:'alugueiro',alquilar:'alugueiro',protegida:'protexida',
  nueva:'nova',subsanar:'emenda',subsanacion:'emenda',justificar:'xustificar',otra:'outra',ninguna:'ningunha',
  habitacion:'cuarto',escuela:'escola',despues:'despois',otro:'outro',descuentos:'descontos',no:'non',grado:'grao',
  prestaciones:'prestacions',estancia:'estadia',seguimiento:'seguimento',agencia:'axencia',personal:'persoal',pendiente:'pendente',edad:'idade'}
const clave=x=>x.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')
const traducir=(mapa,k)=>Object.hasOwn(mapa,k)?mapa[k]:k
const valor=x=>traducir(nomes,clave(x))
const verOpcion=c=>'--'+c.id+'='+c.options.map(o=>o.value).join('|')
const informe=(items,t)=>items.map((o,i)=>(i+1)+'. '+t(o)).join('\n')

async function preguntar(actual,a,ruta,lang,t){
  const rl=createInterface({input:process.stdin,crlfDelay:Infinity})
  const lines=rl[Symbol.asyncIterator]()
  try{
    while(true){
      const c=preguntasPlan(actual,a,lang,ruta).find(q=>a[q.id]===undefined)
      if(!c)break
      console.error('\n'+c.title+'\n'+informe(c.options,o=>o.label))
      console.error(c.multiple?t('Indica uno o varios números separados por comas.','Indica un ou varios números separados por comas.'):
        t('Elige un número o pulsa Intro para saltar.','Escolle un número ou preme Intro para saltar.'))
      const {value,done}=await lines.next()
      if(done)throw Error(t('Cuestionario interrumpido.','Cuestionario interrompido.'))
      const raw=value.trim()
      if(!raw&&!c.multiple){a[c.id]='?';continue}
      const numeros=raw.split(',').map(s=>s.trim())
      if((!c.multiple&&numeros.length!==1)||new Set(numeros).size!==numeros.length||
        numeros.some(n=>!/^[1-9]\d*$/.test(n)||Number(n)>c.options.length)){
        console.error(t('Revisa la selección.','Revisa a selección.'))
        continue
      }
      const opciones=numeros.map(n=>c.options[Number(n)-1].value)
      a[c.id]=c.multiple?opciones:opciones[0]
    }
  }finally{rl.close()}
}

export async function plansCLI(actual,{positional,lang,option,args,json,t,print,output}){
  const [cmd,...rest]=positional
  const axudas=['ayudas','axudas'].includes(cmd)
  const ruta=axudas||!rest.length?'':valor(rest[0])
  const a={}
  const txt=args.includes('--txt'),ics=args.includes('--ics')
  const alarma=option('alarma')
  const error=()=>{throw Error(t(
    'Revisa las opciones de la consulta. Usa «ayudas --json» o «recorridos --json» para ver los valores admitidos.',
    'Revisa as opcións da consulta. Usa «axudas --json» ou «percorridos --json» para ver os valores admitidos.'))}
  if([json,txt,ics].filter(Boolean).length>1||alarma!==undefined&&(!ics||!['1','3','7'].includes(alarma)))error()
  if(!axudas&&(rest.length>1||rest.length&&!percorridos.includes(ruta)))error()
  if(axudas&&rest.length)a.areas=rest.flatMap(s=>s.split(',')).map(valor)
  const flags=new Set()
  for(const arg of args.filter(s=>s.startsWith('--'))){
    const [key,raw,...extra]=arg.slice(2).split('=')
    const id=traducir(campos,clave(key))
    if(flags.has(id)||extra.length)error()
    flags.add(id)
    if(['es','gl','json','txt','ics','interactivo'].includes(id)){
      if(raw!==undefined)error()
      continue
    }
    if(!raw)error()
    if(['codigos','alarma'].includes(id))continue
    if(!/^[a-z]+$/.test(id)||Object.hasOwn(a,id))error()
    a[id]=id==='areas'?raw.split(',').map(valor):valor(raw)
  }
  if(!validarRespostas(a,ruta,actual))error()
  const ctx=contexto(actual,lang)
  if(!axudas&&!ruta){
    if(Object.keys(a).length||txt||ics||args.includes('--interactivo')||option('codigos'))error()
    const items=rutas(lang)
    if(json)return print({...ctx,kind:'journeys',items})
    for(const r of items)output(r.key+' · '+r.title+' — '+r.summary)
    output(t('Prueba «node atallo.mjs recorrido nacimiento --es».','Proba «node atallo.mjs percorrido nacemento».'))
    return
  }
  if(args.includes('--interactivo')||process.stdin.isTTY&&!json&&!txt&&!ics&&!Object.keys(a).length)
    await preguntar(actual,a,ruta,lang,t)
  const questions=preguntasPlan(actual,a,lang,ruta).filter(c=>a[c.id]===undefined)
  const r=plan(actual,a,lang,ruta)
  const codigos=option('codigos')?.split(',').map(x=>x.trim().toUpperCase())
  const ids=new Set(codigos||r.items.map(i=>i.id))
  if(codigos&&(ids.size!==codigos.length||!codigos.every(id=>r.items.some(i=>i.id===id))))error()
  if(txt||ics){
    if(!ids.size)error()
    if(txt)return process.stdout.write(follaPlan(r,ids,new Map(),lang))
    return process.stdout.write(icalendar(datasPlan(actual,r,ids),lang,new Date(),{alarm:Number(alarma)}))
  }
  const items=r.items.filter(i=>ids.has(i.id))
  if(json)return print({...ctx,...r,kind:axudas?'aids':'journey',questions,items})
  output(r.title+' · '+ctx.sourceDate+' · '+ctx.timeZone)
  output(r.notice)
  if(ctx.refreshDue)output(t('Copia pendiente de actualizar.','Copia pendente de actualizar.')+' · node atallo.mjs actualizar')
  for(const note of r.notes)output(note)
  for(const i of items){
    output('\n'+[i.phase,i.id,i.edition,i.title].filter(Boolean).join(' · '))
    if(i.reference)output(t('Solo consulta','Só consulta'))
    output(i.why)
    output(i.verify)
    if(i.period)output(i.period)
    output(i.agency+' · '+i.url)
  }
  if(questions.length){
    output('\n'+t('Para afinar, usa --interactivo o añade opciones.','Para afinar, usa --interactivo ou engade opcións.'))
    for(const c of questions)output(c.title+'  '+verOpcion(c))
  }
  if(items.length)output('\n'+t('Lista con pasos','Lista con pasos')+' · --txt\nnode atallo.mjs radar seguir '+
    items.map(i=>i.id).join(' ')+(lang==='es'?' --es':''))
}
