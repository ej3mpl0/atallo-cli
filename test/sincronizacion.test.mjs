import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {spawn,spawnSync} from 'node:child_process'
import {copyFileSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {crearSincronizacion,lerDatos,lerInicial} from '../sincronizacion.mjs'

const inicio = '2026-01-15T12:00:00.000Z'
const anterior = '2026-01-14T12:00:00Z'

test('A lectura conserva a revisión anterior ata que se publique o conxunto completo',t=>{
  const dir=mkdtempSync(join(tmpdir(),'atallo-copia-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const base=pathToFileURL(join(dir,'atallo.mjs'))
  const gardar=(nome,dato)=>writeFileSync(join(dir,nome),JSON.stringify(dato))
  mkdirSync(join(dir,'web'))
  mkdirSync(join(dir,'.atallo','.actualizar.tmp'),{recursive:true})
  const nomes=['catalogo','servizos','documentos','cambios']
  for(const nome of nomes)gardar('web/'+nome+'.json','inicial')
  gardar('web/guias.json',[])
  gardar('.atallo/cambios.json','nova')
  assert.equal(lerDatos('cambios',base),'inicial')
  for(const nome of nomes){
    gardar('.atallo/'+nome+'.json','nova')
    gardar('.atallo/.actualizar.tmp/'+nome+'.json.bak','anterior')
  }
  gardar('.atallo/.actualizar.tmp/pendente',true)
  for(const nome of nomes)assert.equal(lerDatos(nome,base),'anterior')
  rmSync(join(dir,'.atallo','.actualizar.tmp','pendente'))
  for(const nome of nomes){
    assert.equal(lerDatos(nome,base),'nova')
    assert.equal(lerInicial(nome,base),'inicial')
  }
  assert.deepEqual(lerDatos('guias',base),[])
  assert.throws(()=>lerDatos('../catalogo',base),/Datos/)
})

test('A CLI recupera a copia distribuída sen sobrescribir unha caché local danada',t=>{
  const dir=mkdtempSync(join(tmpdir(),'atallo-reserva-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  mkdirSync(join(dir,'web'))
  mkdirSync(join(dir,'.atallo'))
  for(const nome of ['atallo','servidor','sincronizacion','consultas','actualidade','modelos','web/motor','web/lingua','web/orientacion','web/pesca','web/itinerario','web/documentos','web/calendario','web/arquivo','web/revision','web/subscricions']){
    copyFileSync(new URL('../'+nome+'.mjs',import.meta.url),join(dir,nome+'.mjs'))
  }
  const es={title:'Prueba',topics:[],audience:[]}
  const r={id:'AA111A',year:'2026',pub:'1',start:'2026-03-01',end:'2026-04-15',direct:true,es,gl:es}
  const data={date:'2026-03-01',items:[r]}
  const historial={version:1,since:data.date,entries:[]}
  for(const [k,v] of Object.entries({guias:[],catalogo:data,cambios:historial,servizos:{[r.id]:r}}))
    writeFileSync(join(dir,'web',k+'.json'),JSON.stringify(v))
  writeFileSync(join(dir,'.atallo','cambios.json'),'pendente de revisar')
  const executar=(...args)=>spawnSync(process.execPath,['atallo.mjs',...args,'--es','--json'],{
    cwd:dir,env:{...process.env,ATALLO_OFFLINE:'1'},encoding:'utf8',windowsHide:true
  })
  for(const catalogo of ['{',JSON.stringify(data)]){
    writeFileSync(join(dir,'.atallo','catalogo.json'),catalogo)
    const res=executar('calendario','2026-04')
    assert.equal(res.status,0,res.stderr)
    assert.match(res.stderr,/catálogo incluido/)
    const {total,items}=JSON.parse(res.stdout)
    assert.equal(total,1)
    assert.equal(items[0].id,r.id)
    assert.equal(items[0].type,'end')
    assert.equal(readFileSync(join(dir,'.atallo','catalogo.json'),'utf8'),catalogo)
    assert.equal(readFileSync(join(dir,'.atallo','cambios.json'),'utf8'),'pendente de revisar')
  }
})

// Catálogo en memoria e proceso simulado. Ningunha proba lanza o actualizador real.
function proba({checkedAt,fecha=inicio,rematar,items=[],...opciones}={}) {
  let tempo = Date.parse(fecha)
  const datos = {date:fecha.slice(0,10),items,checkedAt}
  const chamadas = []
  function lanzar(bin,args,config) {
    const fillo = new EventEmitter()
    chamadas.push({bin,args,config})
    queueMicrotask(() => {
      if (rematar) return rematar(fillo,datos,chamadas.length)
      datos.checkedAt = new Date(tempo).toISOString()
      fillo.emit('close',0)
    })
    return fillo
  }
  const sync = crearSincronizacion({
    leerCatalogo:async()=>datos, ahora:()=>tempo, lanzar, offline:false, ...opciones
  })
  return {sync,datos,chamadas,avanzar:ms=>{ tempo += ms }}
}

test('Unha comprobación dura seis horas exactas e a manual pode adiantala',async()=>{
  const checkedAt = '2026-01-15T06:00:00.001000+00:00'
  const {sync,chamadas,avanzar} = proba({checkedAt})
  assert.deepEqual(sync.estado(),{status:'idle',checkedAt:null})
  assert.deepEqual(await sync.comprobar(),{status:'ok',checkedAt})
  assert.equal(chamadas.length,0)
  avanzar(1)
  const nova = '2026-01-15T12:00:00.001Z'
  assert.deepEqual(await sync.comprobar(),{status:'ok',checkedAt:nova})
  await sync.comprobar()
  assert.equal(chamadas.length,1)
  avanzar(5000)
  const resultado = await sync.comprobar({forzar:true})
  assert.equal(chamadas.length,2)
  assert.deepEqual(resultado,{status:'ok',checkedAt:'2026-01-15T12:00:05.001Z'})
  resultado.status = 'error'
  assert.equal(sync.estado().status,'ok')
})

test('A medianoite de Madrid caduca a marca en inverno e verán, a de UTC non',async()=>{
  for (const [checkedAt,fecha,veces] of [
    ['2026-01-15T22:59:59Z','2026-01-15T23:00:00Z',1],
    ['2026-07-15T21:59:59Z','2026-07-15T22:00:00Z',1],
    ['2026-07-15T23:59:59Z','2026-07-16T00:00:00Z',0]
  ]) {
    const {sync,chamadas} = proba({checkedAt,fecha})
    assert.equal((await sync.comprobar()).status,'ok')
    assert.equal(chamadas.length,veces,fecha)
  }
})

test('Un prazo en Madrid forza unha única revisión ao abrir e tras o último minuto de peche',async()=>{
  const hoxe='2026-07-14'
  const items=[{start:hoxe,startTime:'09:00',end:hoxe,endTime:'14:00'}]
  const {sync,chamadas,avanzar}=proba({items,checkedAt:hoxe+'T06:00:00Z',fecha:hoxe+'T06:59:59Z'})
  await sync.comprobar()
  assert.equal(chamadas.length,0)
  avanzar(1000)
  await sync.comprobar()
  await sync.comprobar()
  assert.equal(chamadas.length,1)
  avanzar(5*3600*1000)
  await sync.comprobar()
  assert.equal(chamadas.length,1)
  avanzar(60000)
  await sync.comprobar()
  await sync.comprobar()
  assert.equal(chamadas.length,2)
})

test('A data do catálogo non substitúe unha marca ausente, inválida ou futura',async()=>{
  for (const checkedAt of [undefined,null,123,'2026-01-15','2026-01-15T11:00:00','2026-01-15T12:01:00Z']) {
    const {sync,chamadas} = proba({checkedAt})
    assert.deepEqual(await sync.comprobar(),{status:'ok',checkedAt:inicio})
    assert.equal(chamadas.length,1)
  }
  let lecturas = 0
  const {sync,chamadas} = proba({leerCatalogo:async()=>{
    if (++lecturas === 1) throw new Error('ENOENT')
    return {checkedAt:inicio}
  }})
  assert.deepEqual(await sync.comprobar(),{status:'ok',checkedAt:inicio})
  assert.equal(chamadas.length,1)
})

test('As chamadas simultáneas comparten promesa e só lanzan un proceso',async()=>{
  const {sync,chamadas} = proba({checkedAt:'2026-01-15T11:00:00Z'})
  const primeira = sync.comprobar()
  assert.equal(sync.estado().status,'checking')
  assert.equal(sync.comprobar({forzar:true}),primeira)
  assert.equal(sync.comprobar(),primeira)
  assert.deepEqual(await primeira,{status:'ok',checkedAt:inicio})
  await sync.comprobar()
  assert.equal(chamadas.length,1)
})

test('O estado durante a descarga conserva a marca e non inclúe datos do catálogo',async()=>{
  const {promise,resolve} = Promise.withResolvers()
  const {sync,chamadas,datos} = proba({checkedAt:anterior,rematar:resolve})
  const primeira = sync.comprobar()
  const fillo = await promise
  assert.deepEqual(sync.estado(),{status:'checking',checkedAt:anterior})
  assert.equal(sync.comprobar({forzar:true}),primeira)
  datos.checkedAt = inicio
  fillo.emit('close',0)
  assert.deepEqual(await primeira,{status:'ok',checkedAt:inicio})
  assert.equal(chamadas.length,1)
})

test('ATALLO_OFFLINE=1 conserva a marca e impide tamén a descarga manual',async t=>{
  const valor = process.env.ATALLO_OFFLINE
  t.after(()=>{
    if (valor === undefined) delete process.env.ATALLO_OFFLINE
    else process.env.ATALLO_OFFLINE = valor
  })
  process.env.ATALLO_OFFLINE = '1'
  const {sync,chamadas} = proba({checkedAt:anterior,offline:undefined})
  assert.deepEqual(await sync.comprobar(),{status:'idle',checkedAt:anterior})
  assert.deepEqual(await sync.comprobar({forzar:true}),sync.estado())
  assert.equal(chamadas.length,0)
})

test('Un fallo non expón datos, conserva a última marca e limita os reintentos',async()=>{
  const {sync,datos,chamadas,avanzar} = proba({
    checkedAt:anterior, plataforma:'linux', reintentoMs:1000,
    rematar(fillo,local,n) {
      if (n === 1) return fillo.emit('error',new Error('ruta privada'))
      local.checkedAt = inicio
      fillo.emit('close',0)
    }
  })
  const erro = {status:'error',checkedAt:anterior}
  assert.deepEqual(await sync.comprobar(),erro)
  assert.deepEqual(sync.estado(),erro)
  assert.equal(datos.checkedAt,anterior)
  avanzar(999)
  assert.deepEqual(await sync.comprobar({forzar:true}),erro)
  assert.equal(chamadas.length,1)
  avanzar(1)
  assert.deepEqual(await sync.comprobar(),{status:'ok',checkedAt:inicio})
  assert.equal(chamadas.length,2)
})

test('Nin unha saída fallida nin unha marca sen renovar acreditan unha comprobación',async()=>{
  for (const codigo of [1,null,0]) {
    const {sync,chamadas} = proba({checkedAt:anterior,plataforma:'linux',
      rematar:fillo=>fillo.emit('close',codigo)})
    assert.deepEqual(await sync.comprobar(),{status:'error',checkedAt:anterior})
    assert.equal(chamadas.length,1)
  }
})

test('Python só recibe o actualizador e o modo local, con tempo limitado e sen consola',async()=>{
  for (const [plataforma,bin] of [['win32','python'],['darwin','python3']]) {
    const {sync,chamadas} = proba({plataforma})
    await sync.comprobar()
    assert.equal(chamadas.length,1)
    const [chamada] = chamadas
    assert.equal(chamada.bin,bin)
    assert.deepEqual(chamada.args,[fileURLToPath(new URL('../actualizar.py',import.meta.url)),'--local'])
    assert.equal(chamada.config.stdio,'ignore')
    assert.equal(chamada.config.shell,false)
    assert.equal(chamada.config.windowsHide,true)
    assert.ok(chamada.config.timeout > 90_000 && chamada.config.timeout <= 150_000)
  }
})

test('Unha consulta breve libera o proceso pero o servidor segue a supervisalo',async()=>{
  let libres=0
  const {sync,chamadas}=proba({segundoPlano:true,lanzar(){
    const fillo=new EventEmitter()
    fillo.unref=()=>libres++
    queueMicrotask(()=>fillo.emit('close',1))
    chamadas.push(1)
    return fillo
  }})
  await sync.comprobar()
  assert.equal(libres,1)
  assert.equal(chamadas.length,1)
})

test('Se non se atopa python3 úsase python',async()=>{
  const {sync,chamadas} = proba({plataforma:'linux',rematar(fillo,datos,n) {
    if (n === 1) return fillo.emit('error',Object.assign(new Error(),{code:'ENOENT'}))
    datos.checkedAt = inicio
    fillo.emit('close',0)
  }})
  assert.deepEqual(await sync.comprobar(),{status:'ok',checkedAt:inicio})
  assert.deepEqual(chamadas.map(c=>c.bin),['python3','python'])
})

test('O límite remata un proceso lento e mantén a copia local',{timeout:5000},async()=>{
  let fillo
  const {sync} = proba({checkedAt:anterior,timeoutMs:100,lanzar(bin,args,config) {
    fillo = spawn(process.execPath,['-e','setTimeout(()=>{},10000)'],config)
    return fillo
  }})
  assert.deepEqual(await sync.comprobar(),{status:'error',checkedAt:anterior})
  assert.equal(fillo.killed,true)
})

test('O servidor comproba ao abrir, programa unha soa vez con unref e cancela ao pechar',async t=>{
  const timers = new Set()
  t.mock.method(globalThis,'setInterval',(fn,ms)=>{
    const timer = {fn,ms,unref(){ this.libre = true }}
    timers.add(timer)
    return timer
  })
  t.mock.method(globalThis,'clearInterval',timer=>timers.delete(timer))
  const {sync,chamadas,avanzar} = proba()
  const inicioWeb = sync.iniciar()
  assert.equal(sync.estado().status,'checking')
  assert.equal(sync.iniciar(),inicioWeb)
  assert.equal(timers.size,1)
  const [timer] = timers
  assert.equal(timer.libre,true)
  assert.ok(timer.ms > 0 && Number.isFinite(timer.ms))
  await inicioWeb
  assert.equal(chamadas.length,1)
  assert.ok(chamadas[0].config.timeout > 0 && Number.isFinite(chamadas[0].config.timeout))
  await timer.fn()
  assert.equal(chamadas.length,1)
  avanzar(6*60*60*1000)
  await timer.fn()
  assert.equal(chamadas.length,2)
  sync.detener()
  sync.detener()
  assert.equal(timers.size,0)
})
