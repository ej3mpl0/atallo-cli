import test from 'node:test'
import assert from 'node:assert/strict'
import {hoxeMadrid,diasDoMes,moverMes,dataTecla,prazos,axendaDatas,icalendar} from '../web/calendario.mjs'
import {situacion,horaMadrid} from '../web/motor.mjs'
import {resolver} from '../web/itinerario.mjs'
import {calendario,evento} from '../consultas.mjs'
import {doTema} from '../web/subscricions.mjs'

const ficha=(id,start,end='')=>({
  id,year:'2023',pub:'2',start,end,direct:false,
  gl:{title:'Axudas á pesca',topics:[],audience:[]},
  es:{title:'Ayudas a la pesca',topics:[],audience:[]}
})
const ids=filas=>filas.map(f=>f.id)

test('Cambio de día en Madrid no inverno, no verán e nas transicións horarias',()=>{
  for(const [utc,dia] of [
    ['2025-12-31T22:59:59Z','2025-12-31'],['2025-12-31T23:00:00Z','2026-01-01'],
    ['2026-03-28T23:00:00Z','2026-03-29'],['2026-03-29T21:59:59Z','2026-03-29'],
    ['2026-03-29T22:00:00Z','2026-03-30'],['2026-07-14T22:00:00Z','2026-07-15'],
    ['2026-10-24T22:00:00Z','2026-10-25'],['2026-10-25T22:59:59Z','2026-10-25'],
    ['2026-10-25T23:00:00Z','2026-10-26']
  ])assert.equal(hoxeMadrid(new Date(utc)),dia,utc)
})

test('As horas de Madrid limítanse ao día indicado e expórtanse a UTC co horario de verán',()=>{
  const reg={...ficha('AA000A','2026-07-14','2026-12-16'),startTime:'09:00',endTime:'14:00'}
  assert.equal(horaMadrid(new Date('2026-07-14T07:00:00Z')),'09:00')
  assert.equal(horaMadrid(new Date('2026-12-16T13:00:00Z')),'14:00')
  assert.equal(situacion(reg,reg.start,'08:59').futuro,true)
  assert.equal(situacion(reg,reg.start,'09:00').futuro,false)
  assert.equal(situacion(reg,reg.end,'14:00').pasado,false)
  assert.equal(situacion(reg,reg.end,'14:01').pasado,true)
  assert.equal(situacion(reg,'2026-11-18','18:30').pasado,false)
  const f={id:reg.id,startUrl:'https://sede.xunta.gal/'}
  assert.equal(resolver(f,reg,{},reg.start,'08:30').ruta,'')
  assert.ok(resolver(f,reg,{},reg.end,'13:59').ruta)
  assert.equal(resolver(f,reg,{},reg.end,'14:01').ruta,'')
  const {datas,abertos}=prazos([reg],reg.end,'','15:00')
  assert.equal(abertos.length,0)
  assert.equal(axendaDatas(datas,{mes:'2026-12'},reg.end,'13:59').proximas.length,1)
  assert.equal(axendaDatas(datas,{mes:'2026-12'},reg.end,'14:01').proximas.length,0)
  const ics=icalendar(datas,'gl')
  assert.match(ics,/DTSTART:20260714T070000Z/)
  assert.match(ics,/DTSTART:20261216T130000Z/)
  assert.equal(ics.match(/DURATION:PT1M/g).length,2)
})

test('Semanas de luns a domingo, meses de catro e seis filas e anos bisestos',()=>{
  const febreiro=diasDoMes('2024-02')
  assert.deepEqual(febreiro.slice(0,4),['','','','2024-02-01'])
  assert.equal(febreiro.filter(Boolean).length,29)
  assert.equal(diasDoMes('2100-02').filter(Boolean).length,28)
  assert.equal(diasDoMes('2021-02').length,28)
  const marzo=diasDoMes('2026-03')
  assert.equal(marzo.length,42)
  assert.equal(marzo[6],'2026-03-01')
  assert.equal(marzo[36],'2026-03-31')
  assert.ok(marzo.slice(37).every(d=>d===''))
})

test('Navegación por mes, ano, semana e teclado sen saltar febreiro',()=>{
  assert.equal(moverMes('2026-12',1),'2027-01')
  assert.equal(moverMes('2027-01',-1),'2026-12')
  assert.equal(dataTecla('2024-01-31','PageDown'),'2024-02-29')
  assert.equal(dataTecla('2024-02-29','PageUp',true),'2023-02-28')
  assert.equal(dataTecla('2026-12-31','ArrowRight'),'2027-01-01')
  assert.equal(dataTecla('2027-01-01','ArrowLeft'),'2026-12-31')
  assert.equal(dataTecla('2026-03-29','Home'),'2026-03-23')
  assert.equal(dataTecla('2026-03-23','End'),'2026-03-29')
  assert.equal(dataTecla('2026-03-29','ArrowDown'),'2026-04-05')
  assert.equal(dataTecla('2026-10-26','ArrowUp'),'2026-10-19')
  assert.equal(dataTecla('2026-12-31','Tab'),null)
  assert.equal(dataTecla('9999-12-31','ArrowRight'),'9999-12-31')
  assert.equal(moverMes('0001-01',-1),'0001-01')
})

test('Inicio e fin inclusivos, sen trasladar un inicio antigo ao ano actual',()=>{
  const hoxe='2026-12-31'
  const items=[
    ficha('AA101A','1988-12-31'),ficha('AA102A','2026-12-30',hoxe),
    ficha('AA103A',hoxe,'2027-01-03'),ficha('AA104A',hoxe,hoxe),
    ficha('AA105A','2027-01-01'),ficha('AA106A','2025-01-01','2026-12-30'),
    ficha('AA107A',hoxe),ficha('AA108A','','2027-02-01')
  ]
  const {datas,abertos,senFin}=prazos(items,hoxe)
  assert.deepEqual(ids(abertos),['AA102A','AA104A','AA103A'])
  assert.deepEqual(ids(senFin),['AA107A','AA101A'])
  assert.ok(!datas.some(d=>d.reg.id==='AA101A'))
  const axenda=axendaDatas(datas,{mes:'2026-12',dia:hoxe},hoxe)
  assert.equal(axenda.mes.length,7)
  assert.equal(axenda.seguinte,'2027-01-01')
  assert.deepEqual(axenda.proximas.map(d=>[d.reg.id,d.tipo]),[
    ['AA103A','apertura'],['AA104A','apertura'],['AA107A','apertura'],
    ['AA102A','peche'],['AA104A','peche'],['AA105A','apertura'],
    ['AA103A','peche'],['AA108A','peche']
  ])
  assert.equal(axenda.dia.length,5)
  const peches=axendaDatas(datas,{mes:'2026-12',dia:hoxe,tipo:'peche'},hoxe)
  assert.equal(peches.seguinte,'2027-01-03')
  assert.equal(peches.dia.length,2)
  assert.ok(peches.proximas.every(d=>d.tipo==='peche'))
})

test('Busca bilingüe por título e código e meses sen datas',()=>{
  const items=[ficha('PE405A','2026-10-05','2027-10-01')]
  for(const q of ['axudas a PESCA','ayudas pesca','pe 405 a']){
    const {datas}=prazos(items,'2026-12-01',q)
    assert.equal(datas.length,2)
    const vista=axendaDatas(datas,{mes:'2026-12'},'2026-12-01')
    assert.deepEqual(vista.mes,[])
    assert.equal(vista.seguinte,'2027-10-01')
    assert.equal(axendaDatas(datas,{mes:'2028-01'},'2026-12-01').seguinte,undefined)
  }
  assert.deepEqual(prazos(items,'2026-12-01','vivenda'),prazos([],'2026-12-01'))
})

test('As datas ausentes, imposibles ou invertidas non xeran aperturas nin peches',()=>{
  const items=[ficha('AA111A',''),ficha('AA112A','2026-02-29'),
    ficha('AA113A','2025-03-10','2025-02-10'),ficha('AA114A','2024-02-29','2026-02-30')]
  assert.deepEqual(prazos(items,'2026-01-01'),{datas:[],abertos:[],senFin:[],senDatas:items})
})

test('iCalendar de día completo con fin exclusivo, UID estable e ligazón á edición oficial',()=>{
  const agora=new Date('2026-03-29T01:15:17.999Z')
  const items=[ficha('AA123B','2026-03-29','2026-12-31'),ficha('AA124B','1988-03-29')]
  const {datas}=prazos(items,'2026-03-29')
  const xerar=lang=>icalendar(datas,lang,agora).replaceAll('\r\n ','')
  const gl=xerar('gl'), es=xerar('es')
  assert.ok(gl.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:'))
  assert.ok(gl.endsWith('END:VEVENT\r\nEND:VCALENDAR\r\n'))
  assert.equal(gl.match(/BEGIN:VEVENT/g).length,2)
  assert.equal(gl.match(/DTSTAMP:20260329T011517Z/g).length,2)
  assert.ok(gl.includes('DTSTART;VALUE=DATE:20260329\r\nDTEND;VALUE=DATE:20260330'))
  assert.ok(gl.includes('DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101'))
  assert.ok(gl.includes('SUMMARY:Peche · AA123B · Axudas á pesca'))
  assert.ok(es.includes('SUMMARY:Cierre · AA123B · Ayudas a la pesca'))
  assert.ok(gl.includes('URL:https://sede.xunta.gal/gl/detalle-procedemento?codtram=AA123B&ano=2023&numPubAno=2'))
  assert.doesNotMatch(gl,/AA124B|RRULE/)
  const uids=texto=>texto.match(/^UID:.+$/gm)
  assert.equal(new Set(uids(gl)).size,2)
  assert.deepEqual(uids(gl),uids(es))
})

test('iCalendar escapa texto, usa CRLF e dobra as liñas UTF-8 sen partir caracteres',()=>{
  const reg=ficha('AA123B','2024-02-29','2024-02-29')
  reg.gl.title='A, B; C\\D\r\nEND:VEVENT\n'+('á🐟'.repeat(48))
  const {datas}=prazos([reg],'2024-02-29')
  const ics=icalendar(datas)
  assert.doesNotMatch(ics.replaceAll('\r\n',''),/[\r\n]/)
  for(const liña of ics.split('\r\n')){
    assert.ok(Buffer.byteLength(liña)<=75,liña)
    assert.ok(liña.isWellFormed())
  }
  const texto=ics.replaceAll('\r\n ','')
  assert.equal(texto.match(/^END:VEVENT$/gm).length,2)
  assert.ok(texto.includes('A\\, B\\; C\\\\D\\nEND:VEVENT\\n'+'á🐟'.repeat(48)))
  assert.equal(texto.match(/DTEND;VALUE=DATE:20240301/g).length,2)
})
test('O filtro persoal, as datas e o tema aplícanse tamén aos recordatorios, sen inventar unha canle',()=>{
  const item=ficha('VI901B','2027-01-03','2027-02-01')
  const outro=ficha('TR913E','2027-01-02')
  const actual={data:{items:[item,outro]},anteriores:()=>[]}
  const ago=new Date('2027-01-01T10:00:00Z')
  const reminders=[{dia:'2027-01-02',tipo:'recordatorio',reg:item},{dia:'2027-01-01',tipo:'recordatorio',reg:outro}]
  const filter=r=>doTema(r,'vivenda')
  const lista=opt=>calendario(actual,'','',{filter,reminders,...opt},ago)
  assert.deepEqual(lista({days:3}).map(e=>[e.reg.id,e.tipo]),[['VI901B','recordatorio'],['VI901B','apertura']])
  const persoais=lista({type:'reminder'})
  assert.equal(persoais.length,1)
  assert.deepEqual(evento(persoais[0],assert.fail,'es'),{
    date:'2027-01-02',time:null,type:'reminder',id:'VI901B',title:item.es.title,personal:true
  })
  assert.equal(calendario(actual,'','TR913E',{filter,reminders},ago).length,0)
  assert.equal(calendario(actual,'2027-02','',{filter,reminders},ago).length,1)
  assert.ok(calendario(actual,'','',{},ago).every(x=>x.tipo!=='recordatorio'))
})

test('Unha hora non confirmada non se exporta como instante exacto nin se programa unha alarma dunha baixa',()=>{
  const instante=new Date('2027-02-01T12:00:00Z')
  const reg={...ficha('VI901B','2027-02-01','2027-03-01'),startTime:'08:15',endTime:'19:45',timeUnconfirmed:true}
  assert.deepEqual(situacion(reg,'2027-03-01','22:00'),{pasado:false,futuro:false,pendiente:true})
  assert.deepEqual(situacion(reg,'2027-02-01','07:59'),{pasado:false,futuro:false,pendiente:true})
  const {datas}=prazos([reg],'2027-02-01')
  const filas=axendaDatas(datas,{},'2027-02-01','14:00').proximas
  assert.equal(filas.length,2)
  const texto=icalendar([filas[0],{...filas[1],cancelled:true}],'es',instante,{alarm:1})
  assert.match(texto,/DTSTART;VALUE=DATE:20270201/)
  assert.match(texto,/STATUS:TENTATIVE/)
  assert.match(texto,/STATUS:CANCELLED/)
  assert.equal(texto.match(/BEGIN:VALARM/g).length,1)
  assert.ok(!texto.includes('DTSTART:'))
})
