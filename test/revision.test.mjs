import test from 'node:test'
import assert from 'node:assert/strict'
import {captura,compararCopias,motivos,textosAnexos,filtrarHistorial,seleccionValida,inicioValido} from '../web/revision.mjs'
import {revisarGuias} from '../scripts/revisar-guias.mjs'
import {lerInicial} from '../consultas.mjs'
import {procedencia} from '../web/motor.mjs'

const r={id:'VI406M',year:'2026',pub:'1',start:'2027-01-11',end:'2027-03-11',endTime:'14:00',direct:false,
  es:{title:'Rehabilitación',topics:['A','B'],audience:['Comunidad']},gl:{title:'Rehabilitación'}}
const anexo={id:'1797204',title:'Certificado (Anexo V)',format:'pdf',stage:'Inicio'}
const outro={...anexo,id:'42',title:'Anexo IV'}
function extra(annexes){
  const doc={annexes,print:true}
  return {year:r.year,pub:r.pub,paper:true,es:{},gl:{},documentos:{year:r.year,pub:r.pub,gl:doc,es:doc}}
}
const base=captura(r,extra([anexo,outro]))
test('A lista editorial prioriza novas edicións e separa as datas de guía e de anexos',()=>{
  const {id,year,pub}=r
  const g={id,year,pub,reviewedOn:'2026-12-30'}
  const guias=[g,{...g,id:'VI101A',reviewedOn:''},{...g,id:'VI102A',year:'2025'},{...g,id:'VI103A'},
    {id:'VI104A'}, {...g,id:'VI105A',reviewedOn:'2027-01-01'}, {id:'EXEMPLO'}]
  const datos={
    guias,catalogo:{date:'2027-01-02',items:guias.filter(v=>v.id!=='VI103A'&&v.id!=='EXEMPLO').map(v=>({...r,id:v.id}))},
    documentos:{[id]:{es:{annexes:[anexo]}},VI105A:{checked:'2027-01-01',gl:{annexes:[outro]}}},
    cambios:{since:'2026-12-20',entries:[{at:'2026-12-31T23:12:34Z',removed:[],
      updated:[{before:r,after:{...r,end:'2027-03-16'}},{before:{...r,id:'VI105A'},after:{...r,id:'VI105A',direct:true}}]}]}
  }
  const res=revisarGuias(k=>datos[k])
  assert.deepEqual(res.items.map(v=>v.reason),['edition','unversioned','date','changed','removed'])
  assert.deepEqual(res.items[3].changes,['deadline'])
  assert.equal(res.guides,6)
  assert.equal(res.withAnnexes,2)
  assert.equal(res.withoutCheckDate,1)
  assert.match(procedencia({...g,official:true}),/30\/12\/2026/)
  assert.match(procedencia({official:true,lang:'gl'}),/Orientación xeral/)
})
test('Cada guía de procedemento identifica a edición e a revisión en lugar de se aplicar a calquera ano',()=>{
  for(const g of lerInicial('guias').filter(g=>/^[A-Z]{2}\d{3}[A-Z]$/.test(g.id))){
    assert.match(g.year,/^[1-9]\d{3}$/,g.id)
    assert.match(g.pub,/^[1-9]\d*$/,g.id)
    assert.ok(inicioValido(g.reviewedOn),g.id)
    for(const lang of ['es','gl'])assert.ok(g[lang].summary&&g[lang].steps.length,g.id)
  }
})
test('Compara o índice de anexos por idioma e fase sen confundir orde e revisión',()=>{
  const mesmos=extra([outro,{...anexo,title:' Certificado   (Anexo V). '}])
  mesmos.documentos.checked='2027-01-02'
  const outra={...r,es:{...r.es,topics:['B','A']}}
  assert.deepEqual(motivos(compararCopias(base,captura(outra,mesmos))),[])
  const par=compararCopias(base,captura(r,extra([outro])))
  assert.deepEqual(motivos(par),['annexes'])
  assert.equal(par.annexes.es[0].id,'1797204')
  assert.equal(par.annexes.gl[0].after,null)
  assert.match(textosAnexos(par,'es')[0],/Retirado .*Anexo V.*Inicio/)
  const novo=extra([outro,anexo])
  novo.documentos.gl={print:true,annexes:[{...outro,stage:'Final',later:true,format:'web'},anexo]}
  assert.match(textosAnexos(compararCopias(base,captura(r,novo)),'es')[0],/^GL .*Modificado.*Final/)
})
test('Os datos incompletos, os cambios de canle e as edicións novas teñen significados distintos',()=>{
  for(const d of [null,{}, {year:'2025',pub:'1',es:{},gl:{}},{year:r.year,pub:r.pub,es:{}},
    extra([anexo,anexo]).documentos,extra([{}]).documentos]){
    const proba=captura(r,{...extra([]),documentos:d})
    assert.deepEqual(motivos(compararCopias(base,proba)),[])
  }
  const b={...extra([outro,anexo]),paper:false,es:{formUrl:'https://sede.xunta.gal/modelo.pdf'}}
  const par=compararCopias(base,captura({...r,endTime:'15:00'},b))
  assert.deepEqual(motivos(par),['deadline','channel','model'])
  assert.deepEqual(motivos(compararCopias(base,captura({...r,pub:'2'},b))),['edition'])
  assert.deepEqual(motivos(compararCopias(base,captura({...r,archived:true}))),['removed'])
  assert.deepEqual(motivos(compararCopias({...base,archived:true},base)),['returned'])
})
test('Os filtros do historial conservan a compatibilidade e usan o día de Madrid',()=>{
  const historial={since:'2026-12-01',entries:[{at:'2026-12-31T23:05:00Z',added:[{...r,id:'BS400A'}],
    removed:[],updated:[{before:r,after:{...r,pub:'2'}}]}]}
  const res=filtrarHistorial(historial,{codes:['vi406m'],desde:'2027-01-01'})
  assert.equal(res.entries.length,1)
  assert.equal(res.entries[0].added.length,0)
  assert.equal(res.partial,false)
  assert.deepEqual(res.entries[0].updated[0].reasons,['edition'])
  assert.equal(filtrarHistorial(historial,{desde:'2026-11-30'}).partial,true)
  assert.equal(filtrarHistorial(historial,{codes:['ZZ999Z']}).entries.length,0)
  assert.equal(inicioValido('2027-02-29'),false)
  assert.ok(seleccionValida(['VI406M']))
  for(const c of [[],['VI406M','vi406m'],['VI406M','12345678X']])assert.equal(seleccionValida(c),false)
})
test('Se as dúas linguas teñen cambios diferentes, mantéñense os anexos exclusivos de cada versión',()=>{
  const cambio=a=>({id:a.id,before:a,after:null})
  const par={annexes:{es:[cambio(anexo)],gl:[cambio(anexo),cambio(outro)]}}
  const es=textosAnexos(par,'es')
  assert.equal(es.length,2)
  assert.match(es[1],/^GL · Retirado · 42/)
  assert.equal(textosAnexos(par,'gl').length,2)
})
