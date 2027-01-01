import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,realpathSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {callTool,tools} from '../mcp-tools.mjs'
import {getPrompt} from '../mcp-prompts.mjs'
import {moverDia} from '../web/calendario.mjs'
import {iconSvg} from '../web/lunicons.mjs'

test('A demo bilingüe usa respostas reais, só exemplos públicos e ningún recurso de rede',t=>{
  const dir=realpathSync(mkdtempSync(join(tmpdir(),'Atallo demo ')))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const script=fileURLToPath(new URL('../scripts/demo-mcp.mjs',import.meta.url))
  const target=join(dir,'atallo-demo.html')
  const build=()=>execFileSync(process.execPath,[script],{cwd:dir,encoding:'utf8',stdio:'pipe'})
  assert.equal(build().trim(),target)
  const html=readFileSync(target,'utf8')
  assert.doesNotMatch(html,/<(?:script|link|img)[^>]+(?:src|href)="(?!data:)|@@[\w:]+@@|file:\/\/|127\.0\.0\.1/)
  for(const name of ['external','plus','minus','chevronRight'])assert.ok(html.includes(iconSvg(name)),name)
  assert.match(html,/default-src 'none'/)
  assert.match(html,/connect-src 'none'/)
  const data=JSON.parse(html.match(/<script type="application\/json" id="data">([^<]+)<\/script>/)[1])
  assert.ok(data.fontLicenses.every(s=>s.includes('SIL Open Font License')))
  assert.equal(data.to,moverDia(data.from,6))
  for(const lang of ['gl','es']){
    assert.deepEqual(data[lang].map(x=>x.name),['atallo_alugueiro','atallo_peches','atallo_nacemento'])
    const calls=data[lang].flatMap(x=>x.calls.map(c=>c.name))
    for(const name of ['atallo_aids','atallo_journey','atallo_radar'])assert.ok(calls.includes(name))
    for(const example of data[lang]){
      assert.equal(example.prompt,getPrompt(example.name,{lang}).messages[0].content.text)
      const base=example.calls[0]
      if(example.name==='atallo_peches')assert.deepEqual(base.arguments,{days:7,type:'end',limit:20,lang})
      else assert.deepEqual(base.arguments,{query:example.question,lang})
      for(const row of example.calls){
        const tool=tools.find(t=>t.name===row.name)
        assert.ok(tool.annotations.readOnlyHint)
        const result=callTool(tool,row.arguments)
        assert.equal(result.isError,false)
        assert.equal(row.output.lang,lang)
        // Ao pasar de minuto a lista de peches ou o estado do prazo pode cambiar.
        assert.equal(row.output.sourceDate,result.structuredContent.sourceDate)
        assert.equal(row.output.id,result.structuredContent.id)
        if(row.output.url)assert.equal(row.output.url,result.structuredContent.url)
      }
    }
  }
  assert.throws(build)
  assert.equal(readFileSync(target,'utf8'),html)
})
