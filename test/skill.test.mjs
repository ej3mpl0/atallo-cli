import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {callTool,tools} from '../mcp-tools.mjs'

const skill=new URL('../.agents/skills/atallo/',import.meta.url)
const entry=fileURLToPath(new URL('scripts/atallo.mjs',skill))
const offline="import net from 'node:net';globalThis.fetch=net.Socket.prototype.connect=net.Server.prototype.listen=()=>process.exit(91)"
const run=(args,input)=>spawnSync(process.execPath,['--import=data:text/javascript,'+encodeURIComponent(offline),entry,...args],{
  cwd:tmpdir(),input,encoding:'utf8',timeout:15000,windowsHide:true
})
const json=(args,input)=>{
  const r=run(args,input)
  assert.equal(r.status,0,r.stderr)
  assert.equal(r.stderr,'')
  return JSON.parse(r.stdout)
}

test('A Skill describe as ferramentas dispoñibles e resolve o servidor desde outro directorio',()=>{
  const text=readFileSync(new URL('SKILL.md',skill),'utf8')
  assert.match(text,/^---\r?\nname: atallo\r?\ndescription: [^\r\n]+\r?\n---/)
  assert.match(readFileSync(new URL('agents/openai.yaml',skill),'utf8'),/\$atallo\b/)
  const names=[...new Set(text.match(/\batallo_[a-z]+\b/g))].sort()
  assert.deepEqual(names,tools.map(t=>t.name).sort())
  assert.deepEqual(json(['--config']),{mcpServers:{atallo:{
    command:process.execPath,args:[fileURLToPath(new URL('../mcp.mjs',import.meta.url))]
  }}})
})

test('A Skill sen MCP devolve os mesmos datos de só lectura para as once ferramentas',()=>{
  const queries={
    atallo_guide:{lang:'es',query:'¿Qué hago si me piden subsanar la solicitud?'},
    atallo_compare:{codes:['PR212A','PR212D']},
    atallo_search:{query:'familia numerosa',lang:'es',limit:1},
    atallo_procedure:{code:'PE405A'},
    atallo_prepare:{code:'PR004A'},
    atallo_archive:{limit:1},
    atallo_changes:{limit:1},
    atallo_calendar:{days:7,type:'end',topic:'vivenda'},
    atallo_aids:{answers:{areas:['vivenda'],obxectivo:'alugueiro'},lang:'es'},
    atallo_journey:{route:'desemprego',answers:{demanda:'renovar',formacion:'non'}},
    atallo_radar:{codes:['VI482E','BS423A'],days:30,since:'2026-12-27',lang:'es'}
  }
  for(const tool of tools){
    const args=queries[tool.name]
    const result=callTool(tool,args)
    assert.equal(result.isError,false,tool.name)
    const actual=json([tool.name,'-'],JSON.stringify(args))
    assert.deepEqual(actual,JSON.parse(JSON.stringify(result.structuredContent)))
  }
  assert.equal(json(['guide','{"query":"Quero pescar"}']).kind,'clarify')
})

test('O acceso da Skill rexeita datos privados, obxectos malformados e opcións de escritura',()=>{
  for(const args of [['guide','null'],['guide','[]'],['guide','{'],['guide','{"query":"12345678X"}'],
    ['guide','{"query":"privado@example.org"}'],['prepare','{"code":"PR004A","submit":true}'],
    ['guide','{"query":"privado"}','--abrir'],['atallo_submit'],['guide','-']]){
    const r=run(args,'privado'.repeat(650))
    assert.equal(r.status,1)
    assert.equal(r.stdout,'')
    assert.ok(JSON.parse(r.stderr).error)
    assert.doesNotMatch(r.stderr,/12345678|privado|at file:/)
  }
})
