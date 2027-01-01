import test from 'node:test'
import assert from 'node:assert/strict'
import {cambios} from '../web/cambios.mjs'

// Os mesmos helpers de app.js, cunha árbore mínima para probar a vista sen navegador.
function el(tag, cls, ...children) {
  const nodo = {
    tag,cls,children:[],attrs:{},
    append(...items) { this.children.push(...items.filter(x => x != null)) },
    replaceChildren(...items) { this.children = []; this.append(...items) },
    setAttribute(k,v) { this.attrs[k] = v },
    focus() { this.focused = true },
    get textContent() { return this.children.map(x => x.textContent ?? x).join('') },
    set textContent(s) { this.replaceChildren(s) }
  }
  nodo.append(...children)
  return nodo
}
const nodos = (n,tag) => n.tag ? [...(n.tag === tag ? [n] : []),...n.children.flatMap(x => nodos(x,tag))] : []
const boton = (n,s) => nodos(n,'button').find(b => b.textContent.startsWith(s))
const textos = (n,tag) => nodos(n,tag).map(x => x.textContent)
function vista(historial,items = [],estado = {},lang = 'gl',abrir = assert.fail,radar) {
  return cambios({
    catalog:{items},historial,lang,estado,el,abrir,radar,
    t:(es,gl) => lang === 'gl' ? gl : es,
    icon:() => el('svg'),
    button:(s,onclick,cls) => Object.assign(el('button',cls,s),{onclick}),
    link:(s,href,cls) => Object.assign(el('a',cls,s),{href})
  })
}
const rexistro = {
  id:'AB123C',year:'2025',pub:'1',start:'2025-04-01',end:'2025-05-01',direct:false,
  gl:{title:'Axudas á formación',topics:['Ensino'],audience:[]},
  es:{title:'Ayudas a la formación',topics:['Enseñanza'],audience:[]}
}
const outro = {...rexistro,id:'CD456E',start:'',end:'',
  gl:{...rexistro.gl,title:'Transporte escolar'},es:{...rexistro.es,title:'Transporte escolar'}}
const actual = {...rexistro,year:'2026',pub:'2',start:'2026-03-30',end:'',direct:true,
  gl:{title:'Bolsas de estudo',topics:['Educación'],audience:['Estudantes']},
  es:{title:'Becas de estudio',topics:['Educación'],audience:['Estudiantes']}}
const entrada = (at,datos) => ({at,added:[],removed:[],updated:[],...datos})
const historial = (...entries) => ({version:1,since:'2025-03-01',entries})
const mostra = historial(
  entrada('2026-03-30T06:15:00Z',{updated:[{before:rexistro,after:actual}]}),
  entrada('2026-03-29T22:00:00.000Z',{removed:[outro]}),
  entrada('2026-03-29T21:59:00+00:00',{added:[rexistro]}))

test('Agrupa por día de detección en Madrid no cambio de hora, mantendo a orde',() => {
  const n = vista(mostra)
  assert.deepEqual(textos(n,'h3'),['30 de marzo de 2026','29 de marzo de 2026'])
  assert.deepEqual(textos(n,'time'),['08:15','00:00','23:59'])
  assert.match(n.textContent,/Desde o 01\/03\/2025/)
  assert.match(n.textContent,/baixa no catálogo non confirma/)
  const inverno = vista(historial(entrada('2026-12-31T23:01:00Z',{added:[rexistro]})),[],{},'es')
  assert.deepEqual(textos(inverno,'h3'),['1 de enero de 2027'])
  assert.deepEqual(textos(inverno,'time'),['00:01'])
  const decembro = vista(historial(entrada('2026-12-31T22:59:00Z',{added:[rexistro]})))
  assert.deepEqual(textos(decembro,'h3'),['31 de decembro de 2026'])
})

test('Mostra a revisión e os valores previos sen confundir o prazo coa detección',() => {
  const [revision,baixa,alta] = nodos(vista(mostra),'article')
  assert.match(revision.textContent,/Revisión.*AB123C Bolsas de estudo/)
  assert.deepEqual(textos(revision,'dt'),['Prazo','Versión','Ligazón directa','Título anterior','Temas','Destinatarios'])
  assert.match(revision.textContent,/30\/03\/2026.*Fin non indicada.*Antes 01\/04\/2025 – 01\/05\/2025/)
  assert.match(revision.textContent,/2026 · n.º 2.*Antes 2025 · n.º 1/)
  assert.match(revision.textContent,/Axudas á formación.*Educación.*Ensino.*Estudantes/)
  assert.match(baixa.textContent,/Baixa.*Datas non indicadas/)
  assert.match(alta.textContent,/Alta.*Axudas á formación/)
  const es = vista(mostra,[],{},'es')
  assert.match(es.textContent,/Becas de estudio.*Plazo.*Fin no indicado/)
  assert.match(es.textContent,/Enlace directoSíAntes No/)
  assert.match(es.textContent,/Baja.*Fechas no indicadas/)
})

test('Unha revisión só en castelán segue sendo comprensible en galego',() => {
  const after = {...rexistro,es:{...rexistro.es,title:'Becas'}}
  const n = vista(historial(entrada('2026-01-01T10:00:00Z',{updated:[{before:rexistro,after}]})))
  assert.match(n.textContent,/Título \(ES\).*Becas.*Antes Ayudas a la formación/)
})

test('Un cambio só no prazo non repite a versión nin inventa unha data de inicio',() => {
  const after = {...rexistro,start:'',end:'2025-05-15'}
  const n = vista(historial(entrada('2025-04-04T21:59:00Z',{updated:[{before:rexistro,after}]})),[after])
  assert.deepEqual(textos(n,'dd'),[
    'Inicio non indicado · Ata o 15/05/2025Antes 01/04/2025 – 01/05/2025','2025 · n.º 1'
  ])
  assert.equal(nodos(n,'a').length,0)
})

test('Busca nos títulos actuais e anteriores das dúas linguas, conserva filtros e permite limpalos',() => {
  const estado = {}
  const gl = vista(mostra,[actual],estado)
  const [q] = nodos(gl,'input')
  q.value = 'ayudas FORmacion'
  q.oninput()
  assert.equal(nodos(gl,'article').length,2)
  assert.equal(boton(gl,'Baixas').textContent,'Baixas 0')
  boton(gl,'Cambios').onclick()
  assert.equal(nodos(gl,'article').length,1)
  const es = vista(mostra,[actual],estado,'es')
  const [input] = nodos(es,'input')
  assert.equal(input.value,q.value)
  assert.equal(boton(es,'Cambios').attrs['aria-pressed'],'true')
  assert.equal(nodos(es,'article').length,1)
  input.value = 'ab-123-c estudo'
  input.oninput()
  assert.equal(nodos(es,'article').length,1)
  boton(es,'Bajas').onclick()
  assert.equal(nodos(es,'article').length,0)
  assert.equal(nodos(es,'h3').length,0)
  assert.match(nodos(es,'p').find(p => p.attrs.role === 'status').textContent,/No hay coincidencias/)
  boton(es,'Limpiar').onclick()
  assert.ok(input.focused)
  assert.equal(input.value,'')
  assert.equal(nodos(es,'article').length,3)
  boton(es,'Altas').onclick()
  assert.deepEqual(textos(es,'h3'),['29 de marzo de 2026'])
})

test('Só abre códigos actuais. Unha baixa conserva a ficha histórica aínda que volva o código',() => {
  const abertos = []
  const n = vista(mostra,[actual],{},'es',id => abertos.push(id))
  const [revision,baixa,alta] = nodos(n,'article')
  boton(revision,'Abrir').onclick()
  assert.deepEqual(abertos,['AB123C'])
  assert.equal(nodos(revision,'a').length,0)
  assert.equal(nodos(baixa,'button').length,0)
  assert.equal(nodos(baixa,'a')[0].href,'https://sede.xunta.gal/es/detalle-procedemento?codtram=CD456E&ano=2025&numPubAno=1')
  assert.match(nodos(alta,'a')[0].href,/codtram=AB123C&ano=2025&numPubAno=1$/)
  const recuperada = nodos(vista(mostra,[outro]),'article')[1]
  assert.ok(boton(recuperada,'Abrir'))
  assert.match(nodos(recuperada,'a')[0].href,/\/gl\/detalle-procedemento/)
})

test('Distingue primeira sincronización, ausencia, formato descoñecido e erros parciais',() => {
  const baleiro = vista(historial())
  assert.match(baleiro.textContent,/primeira sincronización/)
  assert.equal(nodos(baleiro,'p')[0].attrs.role,'status')
  for (const h of [null,{...historial(),version:2},{...historial(),since:'2026-02-30'},historial(null)]) {
    const n = vista(h)
    assert.equal(nodos(n,'p')[0].attrs.role,'alert')
    assert.doesNotMatch(n.textContent,/non se detectaron/)
  }
  const n = vista(historial(entrada('2026-06-05T07:00:00Z',{
    removed:[outro,{...rexistro,pub:'1&x=3'},{...rexistro,id:'../../'},{...rexistro,end:'2024-01-01'}],
    updated:[{before:outro,after:actual}]
  }),entrada('2026-02-31T00:00:00Z',{added:[rexistro]})))
  assert.equal(nodos(n,'p')[0].attrs.role,'alert')
  assert.equal(nodos(n,'article').length,1)
  assert.equal(nodos(n,'a').length,1)
})

test('Amplía o historial sen repetir o día, mantén o foco e busca tamén nas filas ocultas',() => {
  const added = Array.from({length:25},(_,i) => ({...rexistro,id:'XY'+(100+i)+'Z'}))
  const h = historial(entrada('2026-04-01T00:00:00Z',{added}))
  const estado = {}
  const n = vista(h,[],estado)
  assert.equal(nodos(n,'article').length,20)
  boton(n,'Ver máis').onclick()
  assert.equal(nodos(n,'article').length,25)
  assert.equal(nodos(n,'h3').length,1)
  assert.ok(nodos(n,'article')[20].focused)
  const outraVista = vista(h,[],estado,'es')
  assert.equal(nodos(outraVista,'article').length,25)
  const senAmpliar = vista(h)
  const [input] = nodos(senAmpliar,'input')
  input.value = 'XY124Z'
  input.oninput()
  assert.equal(nodos(senAmpliar,'article').length,1)
  assert.match(textos(senAmpliar,'h4')[0],/XY124Z/)
  assert.ok(boton(senAmpliar,'Ver máis').hidden)
})
test('O filtro de data usa o día de Madrid e combínase co radar privado',()=>{
  const estado={},radar={mapa:new Map([[actual.id,{}]])}
  const n=vista(mostra,[actual],estado,'gl',assert.fail,radar)
  const [,desde,meus]=nodos(n,'input')
  desde.value='2026-03-30'
  desde.onchange()
  assert.equal(nodos(n,'article').length,2)
  meus.checked=true
  meus.onchange()
  assert.equal(nodos(n,'article').length,1)
  assert.equal(estado.radar,true)
  const parcial=nodos(n,'p').find(p=>p.textContent.includes('historial gardado'))
  assert.ok(parcial.hidden)
  desde.value='2025-02-02'
  desde.onchange()
  assert.ok(!parcial.hidden)
  assert.equal(nodos(n,'article').length,2)
  boton(n,'Limpar').onclick()
  assert.equal(estado.radar,false)
  assert.equal(estado.desde,'')
  assert.equal(nodos(n,'article').length,3)
})
