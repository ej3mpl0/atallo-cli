import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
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
  for(const name of ['app.js','estilo.css','marca.svg','guias.json','motor.mjs','catalogo.json','costa.png','dm.woff2','source.woff2','italic.woff2']){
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
