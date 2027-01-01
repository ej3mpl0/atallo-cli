import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {arquivo,buscarArquivo,fichaArquivo,datasArquivo} from '../web/arquivo.mjs'
import {axendaDatas,prazos} from '../web/calendario.mjs'

const anterior={id:'ED202A',year:'2026',pub:'1',start:'2026-10-13',startTime:'00:00',
  end:'2026-11-13',endTime:'23:59',es:{title:'Ayudas a la formación'},gl:{title:'Axudas á formación'}}
const retirada={...anterior,id:'IN123A',year:'2025',pub:'2',direct:true}
const vixente={...anterior,id:'IN124B'}
const log={entries:[{removed:[retirada,vixente]},{removed:[{...retirada,year:'2019'}]}]}
const lista=arquivo({items:[vixente]},log,{items:[anterior,retirada,vixente]})

test('Un código activo ten prioridade. Unha baixa mantén a última edición coñecida',()=>{
  assert.deepEqual(lista.map(r=>r.id),['ED202A','IN123A'])
  assert.equal(lista[1].year,'2025')
  assert.equal(fichaArquivo(lista[1],'gl').status,'Baixa na guía local')
  assert.equal(fichaArquivo(lista[0],'es').status,'Plazo cerrado')
  assert.equal(arquivo({items:[]},log,null).length,2)
  assert.deepEqual(arquivo({items:[]},null,null),[])
})
test('Só se ofrecen referencias históricas, con datas, idioma e edición',()=>{
  const ficha=fichaArquivo(lista[0],'es')
  assert.equal(ficha.url,'https://sede.xunta.gal/es/detalle-procedemento?codtram=ED202A&ano=2026&numPubAno=1')
  assert.equal(ficha.period,'13/10/2026 00:00 – 13/11/2026 23:59')
  assert.equal(ficha.archived,true)
  assert.ok(!('direct' in lista[1])&&!('startUrl' in ficha)&&!('formUrl' in ficha))
  assert.equal(buscarArquivo(lista,'ed 202 a')[0].id,'ED202A')
  assert.equal(buscarArquivo(lista,'formacion axudas').length,2)
  assert.equal(buscarArquivo(lista,'ayudas').length,2)
  assert.deepEqual(buscarArquivo(lista,'IN123B'),[])
  assert.deepEqual(arquivo({items:[]},null,{items:[null,{...anterior,id:'FA123A?x'},{...anterior,pub:'0'}]}),[])
})
test('Unha baixa sen prazo ou cun peche futuro nunca crea un evento pendente',()=>{
  const hoxe='2026-11-20'
  const extra=[...lista,{...lista[1],end:'2026-11-25'},{...lista[1],end:''}]
  const previas=datasArquivo(extra,'2026-11',hoxe)
  assert.deepEqual(previas,lista)
  assert.deepEqual(datasArquivo(extra,'2026-11','2026-11-13','13:30'),[])
  assert.deepEqual(datasArquivo(extra,'2026-09',hoxe),[])
  const {datas,abertos}=prazos(previas,hoxe)
  assert.deepEqual(abertos,[])
  const {mes,proximas}=axendaDatas(datas,{mes:'2026-11'},hoxe)
  assert.deepEqual(proximas,[])
  assert.deepEqual(mes.map(r=>r.dia),['2026-11-13','2026-11-13'])
})
test('A CLI consulta o índice local nas dúas linguas sen abrir unha sesión',()=>{
  const run=(...args)=>JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL('../atallo.mjs',import.meta.url)),...args,'--json'],{
    env:{...process.env,ATALLO_OFFLINE:'1'},encoding:'utf8'
  }))
  const first=run('arquivo').items[0]
  assert.equal(first.archived,true)
  const es=run('archivo',first.id,'--es')
  assert.equal(es.total,1)
  assert.match(es.items[0].url,/^https:\/\/sede\.xunta\.gal\/es\//)
  assert.equal(es.items[0].id,first.id)
  const hits=run('buscar',first.id,'--es')
  assert.equal(hits.total,1)
  assert.equal(hits.items[0].archived,true)
  assert.equal(hits.items[0].url,es.items[0].url)
  assert.ok(!hits.items[0].startUrl)
})
