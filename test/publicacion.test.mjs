import test from 'node:test'
import assert from 'node:assert/strict'
import {cargarCatalogo,validarPublicacion} from '../web/publicacion.mjs'
import {lerInicial,precisaActualizar} from '../sincronizacion.mjs'

const dia='2026-07-14'
function publicacion(n=1){
  const pub=String(n)
  const r={id:'AA111A',year:'2026',pub,gl:{title:'Proba'},es:{title:'Prueba'}}
  return {
    catalogo:{date:dia,checkedAt:dia+'T0'+n+':00:00Z',items:[r]},
    servizos:{[r.id]:{year:r.year,pub}},documentos:{[r.id]:{pub}},guias:[],
    cambios:{version:1,entries:[]},arquivo:{items:[]}
  }
}

function sitio(){
  const estado={datos:publicacion(),peticions:[],etag:true}
  estado.peticion=async (url,options)=>{
    assert.match(url,/^\.\/[a-z]+\.json$/)
    assert.equal(options.cache,'no-store')
    assert.equal(options.credentials,'omit')
    assert.equal(options.mode,'same-origin')
    assert.equal(options.redirect,'error')
    const nome=url.slice(2,-5)
    const {method}=options
    assert.ok(method==='HEAD'||method==='GET')
    estado.peticions.push([method,nome])
    estado.antes?.(nome,method)
    if(estado.falla===nome)return new Response(null,{status:503})
    const version='"'+estado.datos.catalogo.checkedAt+'"'
    const headers=estado.etag?{etag:method==='HEAD'?'W/'+version:version}:{}
    return new Response(method==='HEAD'?null:JSON.stringify(estado.datos[nome]),{headers})
  }
  estado.ler=anterior=>cargarCatalogo({anterior,peticion:estado.peticion})
  return estado
}

test('A copia distribuída é válida e comparte os prazos de actualización da aplicación local',()=>{
  validarPublicacion({catalog:lerInicial('catalogo'),extras:lerInicial('servizos'),docs:lerInicial('documentos'),
    log:lerInicial('cambios'),guides:lerInicial('guias'),indice:lerInicial('arquivo')})
  const items=[{start:dia,startTime:'09:00',end:dia,endTime:'14:00'}]
  const toca=(anterior,agora)=>precisaActualizar({checkedAt:dia+'T'+anterior+'Z',items},Date.parse(dia+'T'+agora+'Z'))
  assert.equal(toca('06:00:00','06:59:59'),false)
  assert.equal(toca('06:00:00','07:00:00'),true)
  assert.equal(toca('07:00:00','12:00:59'),false)
  assert.equal(toca('07:00:00','12:01:00'),true)
  assert.equal(toca('13:00:00','18:59:59'),false)
  assert.equal(toca('13:00:00','19:00:00'),true)
  assert.equal(toca('21:59:59','22:00:00'),true)
  assert.equal(precisaActualizar({checkedAt:dia}),true)
})

test('Sen cambios só se pide a cabeceira do catálogo. Unha nova versión renova o conxunto',async()=>{
  const s=sitio()
  const inicial=await s.ler()
  s.peticions.length=0
  assert.equal(await s.ler(inicial),null)
  assert.deepEqual(s.peticions,[['HEAD','catalogo']])
  s.datos=publicacion(2)
  const nova=await s.ler(inicial)
  assert.equal(nova.catalog.items[0].pub,'2')
  assert.equal(nova.docs.AA111A.pub,'2')
  assert.equal(nova.extras.AA111A.pub,'2')
  assert.equal(inicial.catalog.items[0].pub,'1')
  assert.equal(await s.ler(nova),null)
})

test('Un despregamento entre o catálogo e os anexos obriga a ler de novo todas as pezas',async()=>{
  const s=sitio()
  s.antes=nome=>{
    if(nome==='documentos')s.datos=publicacion(2)
  }
  const datos=await s.ler()
  assert.equal(datos.catalog.items[0].pub,'2')
  assert.equal(datos.extras.AA111A.pub,'2')
  assert.equal(datos.docs.AA111A.pub,'2')
  assert.equal(s.peticions.filter(([metodo,n])=>n==='catalogo'&&metodo==='GET').length,2)
  let version=2
  s.antes=nome=>{if(nome==='documentos')s.datos=publicacion(++version)}
  await assert.rejects(s.ler(),/Publicación en curso/)
})

test('Unha resposta incompleta, mesturada ou máis antiga non substitúe a última copia válida',async()=>{
  const s=sitio()
  s.datos=publicacion(2)
  const anterior=await s.ler()
  s.datos=publicacion(1)
  await assert.rejects(s.ler(anterior),/anterior/)
  s.datos=publicacion(3)
  s.falla='documentos'
  await assert.rejects(s.ler(anterior),/503/)
  s.falla=null
  s.datos.servizos.AA111A.pub='4'
  await assert.rejects(s.ler(anterior),/Edición/)
  s.datos=publicacion(3)
  s.datos.cambios.entries.push({at:dia+'T04:00:00Z',added:[],removed:[],updated:[]})
  await assert.rejects(s.ler(anterior),/incompleta/)
  assert.equal(anterior.catalog.items[0].pub,'2')
  s.datos=publicacion(4)
  assert.equal((await s.ler(anterior)).catalog.items[0].pub,'4')
})

test('Un servidor sen ETag usa checkedAt. A web local conserva as consultas opcionais e non usa HEAD',async()=>{
  const s=sitio()
  s.etag=false
  const v1=await s.ler()
  s.peticions.length=0
  assert.equal(await s.ler(v1),null)
  assert.deepEqual(s.peticions,[['GET','catalogo']])
  s.datos=publicacion(2)
  assert.equal((await s.ler(v1)).catalog.items[0].pub,'2')
  s.etag=true
  s.falla='documentos'
  s.peticions.length=0
  const local=await cargarCatalogo({local:true,peticion:s.peticion})
  assert.deepEqual(local.docs,{})
  assert.equal(s.peticions.length,6)
  assert.ok(s.peticions.every(([m])=>m==='GET'))
})
