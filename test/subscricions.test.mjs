import test from 'node:test'
import assert from 'node:assert/strict'
import {servir} from '../servidor.mjs'
import {lerInicial} from '../consultas.mjs'
import {calendarioPublico,eventosPublicos,rutaCalendario,rutasPublicas} from '../web/subscricions.mjs'

const r={id:'VI110A',year:'2027',pub:'1',start:'2027-01-11',startTime:'09:00',end:'2027-04-04',endTime:'14:00',
  es:{title:'Ayudas de vivienda'},gl:{title:'Axudas de vivenda'}}
const catalogo={date:'2027-01-01',checkedAt:'2027-01-01T10:00:00Z',items:[r]}
const anterior={...r,pub:'2'}
const baja={...r,id:'VI200A'}
const cambios={entries:[{removed:[baja],updated:[{before:r,after:anterior}]}]}
const uids=txt=>txt.match(/^UID:.+$/gm)
test('Os calendarios públicos manteñen identificadores estables, horas de Madrid e cancelacións de eventos retirados',()=>{
  const antes=calendarioPublico(catalogo,null,'vivenda','es')
  const despois=calendarioPublico({...catalogo,items:[{...r,startTime:'11:15'}]},cambios,'vivenda','es')
  assert.match(antes,/DTSTART:20270111T080000Z/)
  assert.match(antes,/DTSTART:20270404T120000Z/)
  assert.match(despois,/DTSTART:20270111T101500Z/)
  assert.deepEqual(uids(antes),uids(despois).slice(0,2))
  assert.equal(despois.match(/STATUS:CANCELLED/g).length,2)
  const nova=calendarioPublico({...catalogo,items:[anterior]},cambios,'vivenda','gl')
  assert.equal(nova.match(/STATUS:CANCELLED/g).length,4)
  assert.equal(new Set(uids(nova)).size,6)
  assert.equal(eventosPublicos(catalogo,cambios,'educacion').length,0)
  assert.throws(()=>rutaCalendario('VI110A','es'))
  assert.throws(()=>rutaCalendario('vivenda','invalid'))
  assert.throws(()=>rutaCalendario('__proto__','es'))
})

test('GET e HEAD só serven subscricións públicas por tema e idioma coa última copia local',async t=>{
  let actual={catalogo,cambios}
  const {server,url}=await servir({buscar:()=>[],publicos:()=>actual})
  t.after(()=>server.close())
  const {origin}=new URL(url)
  const path='/axenda/vivenda-es.ics'
  let res=await fetch(origin+path)
  assert.equal(res.status,200)
  assert.equal(res.headers.get('content-type'),'text/calendar; charset=utf-8')
  assert.equal(await res.text(),calendarioPublico(catalogo,cambios,'vivenda','es'))
  actual={catalogo:{...catalogo,items:[anterior]},cambios}
  res=await fetch(origin+path)
  assert.equal((await res.text()).match(/STATUS:CANCELLED/g).length,4)
  res=await fetch(origin+path,{method:'HEAD'})
  assert.equal(res.status,200)
  assert.equal(await res.text(),'')
  for(const path of ['/axenda/vivenda-es.ics?id=VI110A','/axenda/radar-es.ics','/axenda/todo-xx.ics','/.atallo/radar.json'])
    assert.equal((await fetch(origin+path)).status,404)
})
test('As subscricións de cada tema son deterministas e non conteñen alarmas nin recordatorios persoais',()=>{
  const catalog=lerInicial('catalogo'),history=lerInicial('cambios')
  for(const [path,{key,lang}] of rutasPublicas){
    const ics=calendarioPublico(catalog,history,key,lang)
    assert.equal(ics,calendarioPublico(catalog,history,key,lang))
    assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'))
    assert.match(path,/^\/axenda\/[a-z]+-(es|gl)\.ics$/)
    assert.doesNotMatch(ics,/PRIVATE|VALARM|recordatorio|\/presenta\/novo\//i)
    const ids=uids(ics)||[]
    assert.equal(new Set(ids).size,ids.length)
    for(const line of ics.split('\r\n'))assert.ok(Buffer.byteLength(line)<=75)
  }
})
