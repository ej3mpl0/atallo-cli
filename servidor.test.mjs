import test from 'node:test'
import assert from 'node:assert/strict'
import {request} from 'node:http'
import {servir} from './servidor.mjs'

const caso = {id:'BS423A',steps:['uno','dos']}
const initial = {id:caso.id,lang:'gl',checks:[false,false]}
async function setup(t, overrides={}) {
  const logs = []
  const {server,url} = await servir({caso,lang:'gl',log:x=>logs.push(x),buscar:(q,lang)=>[{q,lang}], ...overrides})
  t.after(() => new Promise(resolve => {
    server.close(resolve)
    server.closeAllConnections()
  }))
  const {origin,hash}=new URL(url)
  const code = new URLSearchParams(hash.slice(1)).get('enlace')
  const post = (route,data={},cookie='',extra={}) => fetch(origin+'/api/'+route,{
    method:'POST',headers:{origin,'content-type':'application/json',cookie,...extra},
    body: typeof data === 'string' ? data : JSON.stringify(data)
  })
  const link = async () => {
    const res = await post('vincular',{code})
    assert.equal(res.status,200)
    assert.deepEqual(await res.json(),initial)
    const raw = res.headers.get('set-cookie')
    for (const attr of ['HttpOnly','Max-Age=1200','SameSite=Strict','Path=/api/']) assert.ok(raw.includes(attr))
    const cookie = raw.split(';')[0]
    assert.ok(!cookie.includes(code))
    return cookie
  }
  return {server,origin,url,code,post,link,logs}
}

test('El modo web sirve recursos públicos y sólo busca por POST JSON local',async t=>{
  const {server,origin,url,post,logs} = await setup(t,{caso:null})
  assert.equal(server.address().address,'127.0.0.1')
  assert.equal(url,origin+'/')
  const response = await fetch(origin+'/catalogo.json')
  assert.equal(response.status,200)
  assert.ok((await response.json()).items.length)
  assert.equal(response.headers.get('cache-control'),'no-store')
  assert.equal(response.headers.get('access-control-allow-origin'),null)
  for(const path of ['/servidor.mjs','/web/catalogo.json','/api/buscar','/%2e%2e%2fservidor.mjs','/catalogo.json?x=1']) {
    assert.equal((await fetch(origin+path)).status,404)
  }
  const query = {q:'licenza de pesca',lang:'gl'}
  assert.deepEqual(await (await post('buscar',query)).json(),[query])
  assert.equal((await post('buscar',{q:'',lang:'es'})).status,200)
  assert.equal((await post('buscar',query,'',{origin:'https://example.org'})).status,403)
  assert.equal((await post('buscar',query,'',{'content-type':'text/plain'})).status,415)
  assert.equal((await post('buscar','[')).status,400)
  assert.equal((await post('buscar',{q:'a'.repeat(17000),lang:'gl'})).status,413)
  assert.equal((await post('buscar',{q:'a'.repeat(1001),lang:'gl'})).status,400)
  assert.equal((await post('buscar',{q:'',lang:'xx'})).status,400)
  assert.equal((await post('buscar',{...query,extra:true})).status,400)
  assert.equal((await post('vincular',{code:'a'})).status,401)
  assert.equal((await post('estado')).status,401)
  assert.equal((await fetch(origin+'/api/buscar',{method:'OPTIONS'})).status,405)
  const status = await new Promise((resolve,reject) => {
    request(origin+'/catalogo.json',{headers:{Host:'example.org'}},res=>{
      res.resume()
      resolve(res.statusCode)
    }).on('error',reject).end()
  })
  assert.equal(status,403)
  assert.deepEqual(logs,[])
})

test('Un solo canje, progreso limitado al caso y cierre irreversible',async t=>{
  const {post,link,code,logs} = await setup(t)
  assert.ok(code?.length >= 40)
  assert.equal((await post('vincular',{code:'mal'})).status,401)
  assert.equal((await post('vincular',{code},'',{origin:'https://example.org'})).status,403)
  const cookie = await link()
  assert.equal((await post('vincular',{code})).status,401)
  assert.equal((await post('estado',{})).status,401)
  assert.equal((await post('estado',{},cookie+'x')).status,401)
  assert.deepEqual(await (await post('estado',{},cookie)).json(),initial)
  const track = {id:caso.id,checks:[true,false]}
  for(const wrong of [{...track,id:'PR004A'},{...track,checks:[true]},{...track,checks:['yes',false]},{...track,x:1}]) {
    assert.equal((await post('progreso',wrong,cookie)).status,400)
  }
  assert.equal((await post('progreso',track,cookie,{origin:'https://example.org'})).status,403)
  assert.deepEqual(await (await post('progreso',track,cookie)).json(),{...initial,...track})
  assert.deepEqual(await (await post('estado',{},cookie)).json(),{...initial,...track})
  assert.deepEqual(logs,['Preparación local, pasos sinalados 1/2'])
  const end = await post('cerrar',{},cookie)
  assert.equal(end.status,200)
  assert.match(end.headers.get('set-cookie'),/Max-Age=0/)
  assert.equal((await post('estado',{},cookie)).status,401)
  assert.equal((await post('progreso',track,cookie)).status,401)
  assert.equal((await post('vincular',{code})).status,401)
})

test('Dos canjes simultáneos producen una única sesión',async t=>{
  const {post,code} = await setup(t)
  const both = await Promise.all([post('vincular',{code}),post('vincular',{code})])
  assert.deepEqual(both.map(r=>r.status).sort(),[200,401])
})

test('Caduca el enlace a los dos minutos',async t=>{
  const {post,code}=await setup(t)
  const now=Date.now()
  t.mock.method(Date,'now',()=>now+120001)
  assert.equal((await post('vincular',{code})).status,401)
})

test('La actividad no prolonga los veinte minutos de sesión',async t=>{
  const {link,post}=await setup(t)
  const cookie=await link()
  let now=Date.now()+1190000
  t.mock.method(Date,'now',()=>now)
  assert.equal((await post('estado',{},cookie)).status,200)
  now+=20000
  assert.equal((await post('estado',{},cookie)).status,401)
})

test('Serve a web local, o chat e o editor de PDF e conserva a lista pechada',async t=>{
  const {recursos}=await import('./servidor.mjs')
  const {origin}=await setup(t,{caso:null})
  for(const path of ['/','/?chat=pesca','/?chat=BS423A','/?simular=PE405A']){
    const res=await fetch(origin+path)
    assert.equal(res.status,200)
    assert.match(res.headers.get('content-security-policy'),/worker-src 'self'/)
    assert.match(await res.text(),/<html lang="gl">/)
  }
  for(const name of recursos){
    const res=await fetch(origin+'/'+name,{method:'HEAD'})
    assert.equal(res.status,200,name)
    assert.ok(Number(res.headers.get('content-length'))>0)
    if(name.endsWith('mjs'))assert.match(res.headers.get('content-type'),/^text\/javascript/)
  }
  for(const name of ['Atallo.zip','check-page.html','motor.test.mjs','servidor.test.mjs','?chat=BS423A&dato=1'])
    assert.equal((await fetch(origin+'/'+name)).status,404)
  const {url}=await setup(t,{caso:null,lang:'es'})
  assert.equal(new URL(url).hash,'#es')
})
test('O galego é o idioma predeterminado do servidor e do CLI',async t=>{
  const {server,url}=await servir({caso,buscar:()=>[]})
  t.after(()=>server.close())
  const {origin,hash}=new URL(url)
  const code=new URLSearchParams(hash.slice(1)).get('enlace')
  const res=await fetch(origin+'/api/vincular',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({code})})
  assert.equal((await res.json()).lang,'gl')
  const {execFileSync}=await import('node:child_process')
  const {fileURLToPath}=await import('node:url')
  const cli=fileURLToPath(new URL('./atallo.mjs',import.meta.url))
  for(const [args,expected] of [[[],'gl'],[['--gl'],'gl'],[['--es'],'es']]){
    const result=execFileSync(process.execPath,[cli,'ficha','BS423A','--json',...args],{encoding:'utf8'})
    assert.equal(JSON.parse(result).lang,expected)
  }
})
