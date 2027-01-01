// Exemplo autónomo, reproducible desde o repo. Só consultas públicas fixas.
// O HTML garda as respostas da mostra, non o catálogo ou o perfil da persoa.
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {tools,callTool} from '../mcp-tools.mjs'
import {getPrompt} from '../mcp-prompts.mjs'
import {hoxeMadrid,moverDia} from '../web/calendario.mjs'
import {iconSvg} from '../web/lunicons.mjs'

const read=name=>readFileSync(new URL(name,import.meta.url))
const hoxe=hoxeMadrid()
const mostra={from:hoxe,to:moverDia(hoxe,6)}
const ficheiro=resolve(process.argv[2]||'atallo-demo.html')
if(process.argv.length>3)throw Error('Uso: node scripts/demo-mcp.mjs [destino.html]')

for(const lang of ['gl','es']){
  const t=(es,gl)=>lang==='es'?es:gl
  const chamar=(name,args)=>{
    const tool=tools.find(t=>t.name===name)
    const input={...args,lang}
    const result=callTool(tool,input)
    if(result.isError)throw Error(name+' · '+result.content[0].text)
    return {name,arguments:input,output:result.structuredContent}
  }
  const exemplo=(name,question,calendar=false)=>{
    const prompt=getPrompt(name,{lang}).messages[0].content.text
    const base=calendar?chamar('atallo_calendar',{days:7,type:'end',limit:20}):chamar('atallo_guide',{query:question})
    const calls=[base]
    if(base.output.kind==='clarify'){
      const items=base.output.items
      const codes=items.filter(i=>i.official).slice(0,4).map(i=>i.id)
      if(codes.length>=2)calls.push(chamar('atallo_compare',{codes}))
      for(const i of items)calls.push(chamar('atallo_procedure',{code:i.id}))
    }
    if(name==='atallo_alugueiro'){
      const aids=chamar('atallo_aids',{answers:{areas:['vivenda'],obxectivo:'alugueiro',contrato:'cuarto'}})
      calls.push(aids)
      const codes=aids.output.items.filter(i=>i.official).map(i=>i.id)
      if(codes.length)calls.push(chamar('atallo_radar',{codes,days:30}))
    }
    if(name==='atallo_nacemento')calls.push(chamar('atallo_journey',{route:'nacemento',answers:{momento:'despois'}}))
    return {name,question,prompt,calls}
  }
  mostra[lang]=[
    exemplo('atallo_alugueiro',t('Alquilo una habitación. ¿Qué ayuda miro?','Alugo unha habitación. Que axuda miro?')),
    exemplo('atallo_peches',t('¿Qué plazos cierran en siete días?','Que prazos pechan en sete días?'),true),
    exemplo('atallo_nacemento',t('Mi hijo acaba de nacer. ¿Qué gestiones puedo revisar?','Acabo de ter unha filla. Que xestións podo revisar?'))
  ]
}
const fontes=['OFL-DMSans.txt','OFL-SourceSerif.txt'].map(n=>read('../web/'+n).toString())
const datos=JSON.stringify({...mostra,fontLicenses:fontes}).replaceAll('<','\\u003c')
const html=read('demo-mcp.html').toString()
  .replaceAll(/@@ICON:(\w+)@@/g,(_,name)=>iconSvg(name))
  .replaceAll('@@LOGO@@',read('../web/marca.svg').toString('base64'))
  .replace('@@DM@@',read('../web/dm.woff2').toString('base64'))
  .replace('@@SERIF@@',read('../web/source.woff2').toString('base64'))
  .replace('@@DATA@@',()=>datos)
writeFileSync(ficheiro,html,{flag:'wx'})
console.log(ficheiro)
