#!/usr/bin/env node
// MCP over stdio. Modern requests are independent. Legacy clients negotiate
// one version for the lifetime of the subprocess via initialize.
import {once} from 'node:events'
import {tools,callTool} from './mcp-tools.mjs'
import {prompts,getPrompt} from './mcp-prompts.mjs'

const modern='2026-07-28'
const legacy=['2025-11-25','2025-06-18']
const supportedVersions=[modern,...legacy]
const prefix='io.modelcontextprotocol/'
const serverInfo={name:'atallo',version:'1.2.0'}
const capabilities={tools:{},prompts:{}}
const instructions='Start public questions with atallo_guide in Galician or Spanish. Omit personal data and credentials. For clarify, ask before choosing. For explore, offer the private web view or use atallo_aids and atallo_journey one question at a time with option values only. Use atallo_compare for alternatives, atallo_calendar for date ranges and atallo_radar only for explicit public codes. Cite the official URL and flag refreshDue, unknown or unconfirmed dates. This local guide cannot read private Radar, verify eligibility, submit, sign or pay.'
const cache={ttlMs:300_000,cacheScope:'private'}
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const identity=v=>object(v)&&typeof v.name==='string'&&typeof v.version==='string'
const error=(id,code,message,data)=>({jsonrpc:'2.0',id:id??undefined,error:{code,message,data}})
const invalid=id=>error(id,-32602,'Invalid params')
let initialized=false,ready=false

function request(message){
  if(!object(message))return error(null,-32600,'Invalid request')
  const {id,method,params={}}=message
  if(id!==undefined&&typeof id!=='string'&&!Number.isSafeInteger(id))return error(null,-32600,'Invalid request ID')
  if(message.jsonrpc!=='2.0'||typeof method!=='string')return error(id,-32600,'Invalid request')
  if(id===undefined){
    if(method==='notifications/initialized'&&initialized&&object(params))ready=true
    return // No responses to notifications, including unknown ones.
  }
  if(!object(params)||params._meta!==undefined&&!object(params._meta))return invalid(id)
  const meta=params._meta||{}
  const version=meta[prefix+'protocolVersion']
  const current=version!==undefined||meta[prefix+'clientCapabilities']!==undefined
  const result=value=>({jsonrpc:'2.0',id,result:current
    ?{resultType:'complete',_meta:{[prefix+'serverInfo']:serverInfo},...value}
    :value})

  if(current){
    const client=meta[prefix+'clientInfo']
    if(typeof version!=='string'||!object(meta[prefix+'clientCapabilities'])||
      client!==undefined&&!identity(client))return invalid(id)
    if(version!==modern)return error(id,-32022,'Unsupported protocol version',{supported:supportedVersions,requested:version})
    if(method==='server/discover')return result({supportedVersions,capabilities,instructions,...cache})
  }else{
    if(method==='initialize'){
      const {protocolVersion,capabilities:clientCapabilities,clientInfo}=params
      if(initialized||typeof protocolVersion!=='string'||!object(clientCapabilities)||!identity(clientInfo))return invalid(id)
      initialized=true
      return result({protocolVersion:legacy.includes(protocolVersion)?protocolVersion:legacy[0],
        capabilities,serverInfo,instructions})
    }
    if(method==='ping')return result({})
    if(!ready||method==='server/discover')
      return error(id,-32602,'Provide MCP request metadata or complete legacy initialization')
  }

  if(method==='prompts/list'){
    if(params.cursor!==undefined)return invalid(id)
    return result(current?{prompts,...cache}:{prompts})
  }
  if(method==='prompts/get'){
    const {name,arguments:args={}}=params
    if(typeof name!=='string'||!object(args))return invalid(id)
    const prompt=getPrompt(name,args)
    return prompt?result(prompt):invalid(id)
  }
  if(method==='tools/list'){
    if(params.cursor!==undefined)return invalid(id)
    return result(current?{tools,...cache}:{tools})
  }
  if(method==='tools/call'){
    const {name,arguments:args={}}=params
    if(typeof name!=='string'||!object(args)||params.task!==undefined)return invalid(id)
    const tool=tools.find(t=>t.name===name)
    if(!tool)return error(id,-32602,'Unknown tool')
    return result(callTool(tool,args))
  }
  return error(id,-32601,'Method not found')
}

// Bound memory even if a peer never sends a delimiter. Decode only complete
// frames so multibyte characters can straddle arbitrary stdin chunks.
const frame=Buffer.alloc(64*1024)
const decoder=new TextDecoder('utf-8',{fatal:true})
let length=0
async function dispatch(){
  let response
  if(length>frame.length)response=error(null,-32600,'Message too large')
  else{
    let message
    try {message=JSON.parse(decoder.decode(frame.subarray(0,length)))}
    catch {response=error(null,-32700,'Parse error')}
    if(!response){
      try {response=request(message)}
      catch {response=error(message?.id??null,-32603,'Internal error')}
    }
  }
  length=0
  if(response&&!process.stdout.write(JSON.stringify(response)+'\n'))await once(process.stdout,'drain')
}

process.stdout.on('error',err=>process.exit(err.code==='EPIPE'?0:1))
for await(const chunk of process.stdin){
  let start=0
  while(start<chunk.length){
    const newline=chunk.indexOf(10,start)
    const end=newline===-1?chunk.length:newline
    if(length+end-start<=frame.length)chunk.copy(frame,length,start,end)
    length+=end-start
    if(newline!==-1)await dispatch()
    start=end+1
  }
}
if(length)await dispatch()
