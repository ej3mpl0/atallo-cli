import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {motor,texto} from './web/motor.mjs'
import {servir} from './servidor.mjs'
const read=f=>JSON.parse(readFileSync(new URL(f+'.json',import.meta.url)))
const data=read('./web/catalogo')
const {buscar,ficha}=motor(data,read('./web/guias'))
test('El catálogo y las dos versiones lingüísticas coinciden',()=>{
  const results=buscar('')
  assert.equal(results.length,data.items.length)
  assert.equal(new Set(results.map(r=>r.id)).size,results.length)
  for(const item of data.items)for(const lang of ['es','gl']){
    const r=ficha(item.id,lang)
    assert.ok(r.title)
    const u=new URL(r.url)
    assert.equal(u.origin,'https://sede.xunta.gal')
    assert.equal(u.searchParams.get('codtram'),item.id)
    if(r.startUrl)assert.equal(r.startUrl,'https://sede.xunta.gal/presenta/novo/'+item.id+'_'+item.year+'_'+item.pub)
  }
})
test('Si no hay enlace de inicio verificado o ya venció, solo se envía a la ficha',()=>{
  const sample=structuredClone(data.items.slice(0,2))
  sample[0].end='2001-01-01'
  sample[1].direct=false
  const m=motor({items:sample},[])
  for(const r of sample)assert.equal(m.ficha(r.id).startUrl,null)
})
test('Códigos parciales o inexistentes no se sustituyen por un genérico',()=>{
  assert.equal(ficha('PR001'),null)
  assert.deepEqual(buscar('ZZ999Z familia numerosa'),[])
  assert.equal(buscar('bs 423a')[0].id,'BS423A')
  assert.match(texto(ficha('PR004A'),[],['Órgano de prueba']),/Órgano de prueba/)
  assert.match(texto(ficha('PR004A')),/Sin presentar/)
})
test('La CLI y su servidor dan las mismas respuestas',async t=>{
  const {server,url}=await servir({buscar,log:()=>{}})
  t.after(()=>server.close())
  for(const {q,lang} of read('./consultas')){
    const res=await fetch(url+'api/buscar',{method:'POST',headers:{Origin:new URL(url).origin,'Content-Type':'application/json'},body:JSON.stringify({q,lang})})
    assert.equal(res.status,200)
    assert.deepEqual(await res.json(),buscar(q,lang))
  }
})
for (const {q,lang,expected} of read('./consultas')){
  test(q,()=>{
    const r=buscar(q,lang)
    if(!expected.length)assert.equal(r.length,0)
    else assert.deepEqual(r.slice(0,expected.length).map(x=>x.id).sort(),[...expected].sort())
    if(expected.length>1)assert.equal(r[0].best,false)
  })
}
test('Sesión de preparación de extremo a extremo desde un servidor real',async t=>{
  const caso=ficha('BS423A'), events=[]
  const {server,url}=await servir({buscar,caso,log:s=>events.push(s)})
  t.after(()=>server.close())
  const {origin,hash}=new URL(url)
  const code=new URLSearchParams(hash.slice(1)).get('enlace')
  const page=await (await fetch(origin)).text()
  assert.match(page,/name="atallo-local"/)
  assert.ok(!page.includes(code))
  for(const name of ['app.js','lunicons.mjs','estilo.css','marca.svg','guias.json','motor.mjs','catalogo.json','costa.png','dm.woff2','source.woff2','italic.woff2']){
    const res=await fetch(origin+'/'+name)
    assert.equal(res.status,200)
    await res.arrayBuffer()
  }
  const headers={'Content-Type':'application/json',Origin:origin}
  const post=(path,b)=>fetch(origin+'/api/'+path,{method:'POST',headers,body:JSON.stringify(b)})
  const entry=await post('vincular',{code})
  headers.Cookie=entry.headers.get('set-cookie').split(';')[0]
  const state=await entry.json()
  state.checks[0]=true
  const p=await post('progreso',{id:state.id,checks:state.checks})
  assert.deepEqual(await p.json(),state)
  assert.match(events[0],/1\/4/)
  assert.equal((await post('cerrar',{})).status,200)
  assert.equal((await post('estado',{})).status,401)
})

const cli=(...args)=>execFileSync(process.execPath,[fileURLToPath(new URL('./atallo.mjs',import.meta.url)),...args],{encoding:'utf8',timeout:10000,env:{...process.env,ATALLO_OFFLINE:'1'}})
test('Ninguna alternativa pendiente de elección expone una URL para presentar',()=>{
  const consulta='BS423A PR004A'
  assert.ok(buscar(consulta).every(f=>!f.startUrl))
  for(const command of ['buscar','tramitar']){
    const r=JSON.parse(cli(command,consulta,'--json'))
    assert.ok(r.question)
    assert.equal(r.items.length,2)
    assert.ok(r.items.every(f=>!f.startUrl))
  }
})
test('tramitar --json explica como rematar sen iniciar o servidor',()=>{
  const pesca=JSON.parse(cli('tramitar','PE405A','--json'))
  assert.equal(pesca.lang,'gl')
  assert.equal(new URL(pesca.startUrl).hostname,'sipmar.xunta.gal')
  assert.ok(pesca.finishSteps.some(s=>s.includes('sipmar.xunta.gal')))
  const xenerica=JSON.parse(cli('tramitar','PR004A','--es','--json'))
  assert.match(xenerica.startUrl,/^https:\/\/sede\.xunta\.gal\/presenta\/novo\/PR004A_/)
  assert.match(xenerica.finishSteps.join(' '),/identifícate|Identifícate/)
  assert.match(xenerica.finishSteps.join(' '),/justificante/)
})
test('A preparación conserva as ligazóns e os pasos sen repetilos nin inventar un inicio',()=>{
  const r=JSON.parse(cli('preparar','BS401F','--json'))
  assert.equal(r.startUrl,null)
  assert.equal(new URL(r.formUrl).hostname,'sede.xunta.gal')
  assert.equal(r.text.split(r.formUrl).length,2)
  assert.equal(r.text.split(r.url).length,2)
  assert.match(r.text,/modelo (?:oficial )?en branco/i)
  for(const s of r.finishSteps)assert.equal(r.text.split(s).length,2)
  assert.equal(r.text.split(r.steps[2].split('.')[0]).length,2)
  const pesca=JSON.parse(cli('preparar','PE405A','--json'))
  assert.equal(pesca.text.split(pesca.startUrl).length,2)
})
