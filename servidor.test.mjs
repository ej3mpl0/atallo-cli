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

test('La vista local usa la revisión vigente y comparte las actualizaciones manuales',async t=>{
  let actual={catalogo:{items:['antes']},servizos:{a:1},documentos:{b:2},cambios:{entries:[]}}
  let inicio=0,comprobaciones=0,detenido=false
  const sincronizacion={
    iniciar(){inicio++}, detener(){detenido=true},
    comprobar({forzar}){assert.equal(forzar,true);comprobaciones++},
    estado:()=>({status:'checking',checkedAt:null})
  }
  const {origin,post,server}=await setup(t,{caso:null,sincronizacion,publicos:()=>actual})
  assert.equal(inicio,1)
  for(const name of Object.keys(actual))assert.deepEqual(await(await fetch(origin+'/'+name+'.json')).json(),actual[name])
  actual={...actual,catalogo:{items:['después']}}
  assert.deepEqual(await(await fetch(origin+'/catalogo.json')).json(),actual.catalogo)
  for(const path of ['/?vista=calendario','/?vista=cambios','/?vista=peches','/?vista=alugueiro','/?vista=agentes','/?chat=pesca']){
    assert.equal((await fetch(origin+path)).status,200)
  }
  assert.equal((await fetch(origin+'/.atallo/catalogo.json')).status,404)
  assert.equal((await fetch(origin+'/?vista=privado')).status,404)
  for(const vista of ['aperturas-mana','peches-hoxe-axudas','peches-trinta','peches-axudas','aperturas-resto'])
    assert.equal((await fetch(origin+'/?vista='+vista)).status,200)
  assert.equal((await fetch(origin+'/?vista=peches-axudas&dato=1')).status,404)
  for(const ruta of ['sincronizacion','actualizar']){
    assert.equal((await post(ruta,{q:'no aceptado'})).status,400)
    assert.equal((await post(ruta,{},'',{origin:'https://example.org'})).status,403)
  }
  assert.equal((await(await post('sincronizacion')).json()).manualAt,null)
  assert.equal(comprobaciones,0)
  const estado=await(await post('actualizar')).json()
  assert.equal(estado.status,'checking')
  assert.ok(estado.manualAt>Date.now())
  await post('actualizar')
  assert.equal(comprobaciones,1)
  await new Promise(resolve=>server.close(resolve))
  assert.equal(detenido,true)
})

test('El servidor de modelos acepta solo identificadores, nunca las respuestas de la persona',async t=>{
  let solicitudes=0
  const query={id:'AA111X',year:'2026',pub:'1',lang:'es',number:'1111234'}
  const {origin,post,logs}=await setup(t,{modelo:data=>{
    solicitudes++
    assert.deepEqual(data,query)
    return {status:200,bytes:Buffer.from('%PDF-1.6')}
  }})
  assert.equal((await fetch(origin+'/api/modelo')).status,404)
  for(const obj of [{},{...query,nombre:'test'},{...query,url:'https://example.org/'}]){
    assert.equal((await post('modelo',obj)).status,400)
  }
  assert.equal((await post('modelo',query,'',{origin:'https://example.org'})).status,403)
  const response=await post('modelo',query)
  assert.equal(response.status,200)
  assert.equal(response.headers.get('cache-control'),'no-store')
  assert.equal(response.headers.get('content-type'),'application/octet-stream')
  assert.match(response.headers.get('content-disposition'),/^attachment/)
  assert.equal(await response.text(),'%PDF-1.6')
  assert.equal(solicitudes,1)
  assert.deepEqual(logs,[])
})

test('Los requisitos se consultan por edición sin enviar campos de la solicitud',async t=>{
  const llamadas=[]
  const ficha={id:'PE405A',year:'2009',pub:'1',lang:'es'}
  const data={documents:['Texto de la ficha']}
  const {post,logs}=await setup(t,{requisitos:ref=>{llamadas.push(ref);return {status:200,data}}})
  assert.equal((await post('requisitos',{...ficha,nombre:'Ejemplo'})).status,400)
  assert.equal((await post('requisitos',{...ficha,pub:undefined})).status,400)
  assert.equal((await post('requisitos',ficha,'',{origin:'https://example.org'})).status,403)
  assert.deepEqual(await(await post('requisitos',ficha)).json(),data)
  assert.deepEqual(llamadas,[ficha])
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
test('Cloudflare publica só os recursos estáticos, sen activar a API local',async t=>{
  const {readFile,readdir}=await import('node:fs/promises')
  const {recursos}=await import('./servidor.mjs')
  const config=JSON.parse(await readFile(new URL('./wrangler.json',import.meta.url),'utf8'))
  assert.equal(config.build.command,'node scripts/publicar.mjs')
  assert.equal(config.main,undefined)
  assert.equal(config.assets.html_handling,'none')
  assert.equal(config.assets.not_found_handling,'none')
  await import('./scripts/publicar.mjs')
  const dir=new URL(config.assets.directory+'/',import.meta.url)
  const files=await readdir(dir)
  assert.deepEqual(files.sort(),[...recursos,'axenda','novas','descargas','_headers','_redirects'].sort())
  assert.equal((await readFile(new URL('_redirects',dir),'utf8')).trim(),'/ /index.html 200')
  const rules=await readFile(new URL('_headers',dir),'utf8')
  assert.match(rules,/^\/axenda\/\*\s+Content-Type: text\/calendar; charset=utf-8$/m)
  assert.match(rules,/^\/novas\/\*\s+Content-Type: application\/atom\+xml; charset=utf-8$/m)
  assert.match(rules,/^\/descargas\/\*\s+Content-Disposition: attachment$/m)
  const {rutasPublicas,rutasNovas}=await import('./web/subscricions.mjs')
  for(const [prefix,map] of [['axenda',rutasPublicas],['novas',rutasNovas]]){
    const rutas=await readdir(new URL(prefix+'/',dir))
    assert.deepEqual(rutas.map(n=>'/'+prefix+'/'+n).sort(),[...map.keys()].sort())
  }
  const downloads=await readdir(new URL('descargas/',dir),{recursive:true})
  assert.deepEqual(downloads.sort(),(await readdir(new URL('./web/descargas/',import.meta.url),{recursive:true})).sort())
  const html=await readFile(new URL('index.html',dir),'utf8')
  assert.doesNotMatch(html,/atallo-(?:local|sesion)/)
  const {origin}=await setup(t,{caso:null})
  const local=await fetch(origin+'/',{method:'HEAD'})
  const [global]=rules.split(/\r?\n\r?\n/)
  const [pattern,...lines]=global.split(/\r?\n/)
  assert.equal(pattern,'/*')
  const headers=new Headers(lines.map(line=>line.trim().split(': ')))
  for(const key of ['content-security-policy','referrer-policy','x-content-type-options','cross-origin-resource-policy','cache-control']){
    assert.ok(headers.has(key),key)
    assert.equal(headers.get(key),local.headers.get(key),key)
  }
  assert.equal((await fetch(origin+'/descargas/v1.1.0/atallo.mcpb')).status,404)
})
test('Só se publican os paquetes versionados, a demo e as súas sumas',async()=>{
  const {readFile,readdir}=await import('node:fs/promises')
  const {createHash}=await import('node:crypto')
  const base=new URL('./web/descargas/',import.meta.url)
  const {version}=JSON.parse(await readFile(new URL('./.agents/skills/atallo/assets/atallo-mcpb.json',import.meta.url)))
  const versions=await readdir(base)
  assert.ok(versions.includes('v'+version))
  for(const name of versions){
    assert.match(name,/^v\d+\.\d+\.\d+$/)
    const dir=new URL(name+'/',base)
    const packages=['atallo.mcpb','atallo-skill.zip','atallo-demo.html']
    assert.deepEqual((await readdir(dir)).sort(),[...packages,'SHA256SUMS.txt'].sort())
    const sums=await readFile(new URL('SHA256SUMS.txt',dir),'utf8')
    for(const file of packages){
      const digest=createHash('sha256').update(await readFile(new URL(file,dir))).digest('hex')
      assert.ok(sums.split('\n').includes(digest+'  '+file),name+'/'+file)
    }
  }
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
    const result=execFileSync(process.execPath,[cli,'ficha','BS423A','--json',...args],{encoding:'utf8',env:{...process.env,ATALLO_OFFLINE:'1'}})
    assert.equal(JSON.parse(result).lang,expected)
  }
})
