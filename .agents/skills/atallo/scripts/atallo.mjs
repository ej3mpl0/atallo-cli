#!/usr/bin/env node
// The skill uses the same read-only tools in a checkout or its portable ZIP.
// Resolve relative to this script, never the caller's working directory.
import {existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

function fail(message){
  console.error(JSON.stringify({error:message}))
  process.exitCode=1
}

function runtime(){
  const bundled=new URL('./runtime/',import.meta.url)
  if(existsSync(new URL('mcp-tools.mjs',bundled)))return bundled
  const root=new URL('../../../../',import.meta.url)
  if(new URL('.agents/skills/atallo/scripts/atallo.mjs',root).href===import.meta.url&&
    existsSync(new URL('atallo.mjs',root))&&existsSync(new URL('mcp-tools.mjs',root)))return root
}

const maxBytes=4096
async function stdin(){
  const chunks=[]
  let bytes=0
  for await(const chunk of process.stdin){
    bytes+=chunk.length
    if(bytes>maxBytes)throw Error()
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

async function main(){
  const base=runtime()
  if(!base)return fail('Falta el motor de Atallo. Extrae la Skill completa o usa el repositorio.')
  const server=new URL('mcp.mjs',base)
  const [name,input,...extra]=process.argv.slice(2)
  if(name==='mcp'&&input===undefined)return import(server)
  if(name==='--config'&&input===undefined){
    const atallo={command:process.execPath,args:[fileURLToPath(server)]}
    console.log(JSON.stringify({mcpServers:{atallo}},null,2))
    return
  }
  const {tools,callTool}=await import(new URL('mcp-tools.mjs',base))
  if(!name||name==='--help'){
    console.log('node atallo.mjs <herramienta> [JSON | -]\n'+tools.map(t=>t.name).join(' · ')+
      '\n--config   Configuración MCP para copiar\nmcp        Iniciar servidor stdio')
    return
  }
  const tool=tools.find(t=>t.name===name||t.name==='atallo_'+name)
  if(!tool||extra.length)return fail('Usa una herramienta de Atallo y un único objeto JSON.')
  let args
  try{
    const json=input==='-'?await stdin():input??'{}'
    if(Buffer.byteLength(json)>maxBytes)throw Error()
    args=JSON.parse(json)
    if(!args||Array.isArray(args)||typeof args!=='object')throw Error()
  }catch{return fail('Se necesita un objeto JSON de hasta 4096 bytes.')}
  const result=callTool(tool,args)
  if(result.isError)return fail(result.content[0].text)
  console.log(JSON.stringify(result.structuredContent))
}

try{await main()}catch{fail('No se pudo cargar Atallo. Comprueba los archivos y la versión de Node.js.')}
