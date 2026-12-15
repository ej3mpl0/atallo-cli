import {test} from 'node:test'
import assert from 'node:assert/strict'
import {folla} from '../web/folla.mjs'
const muestra={
  id:'BS423A',
  title:'Título de familia numerosa',
  organo:'Consellería de Política Social e Igualdade',
  url:'https://sede.xunta.gal/gl/detalle-procedemento?codtram=BS423A',
  startUrl:'https://sede.xunta.gal/',
  period:'Comproba o prazo na ficha oficial',
  pasos:[
    {texto:'Confirma o prazo e a quen se dirixe o trámite na ficha oficial.',hecho:true},
    {texto:'Revisa «Requisitos e documentación» e reúne os anexos e xustificantes aplicables.',hecho:false},
    {texto:'Comproba a canle admitida. Se se tramita en liña, identifícate no servizo oficial.',hecho:true},
    {texto:'Revisa os datos antes de asinar e conserva o xustificante de rexistro.',hecho:false}
  ],
  campos:[
    {nombre:'Nome',valor:'Xoán'},
    {nombre:'Apelidos',valor:'Pérez Fariña'},
    {nombre:'Correo electrónico',valor:'mostra@example.org'},
    {nombre:'Enderezo',valor:'Rúa da Mostra, 7, 2º A · 15001 A Coruña'},
    {nombre:'Documentación achegada',valor:'Copia do documento de identidade e documentación acreditativa cando corresponda.'},
    {nombre:'Outras observacións',valor:''}
  ],
  notas:'É un exemplo. Revisar a documentación coas persoas interesadas.'
}
const dec=datos=>new TextDecoder().decode(folla(datos))
const pdfhex=s=>Array.from(s,c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join('')
test('El valor devuelto es un PDF y no almacena respuestas anteriores',async()=>{
  const bytes=await folla(muestra)
  assert.ok(bytes instanceof Uint8Array)
  assert.ok(bytes.length<20000)
  const texto=dec(muestra)
  assert.ok(texto.startsWith('%PDF-1.4'))
  assert.ok(texto.endsWith('%%EOF\n'))
  assert.ok(texto.includes(pdfhex('Xoán'))&&texto.includes(pdfhex('Pérez Fariña')))
  assert.ok(!dec({}).includes(pdfhex('Xoán')))
  assert.ok(texto.includes(pdfhex(muestra.url)))
  assert.ok(texto.includes(pdfhex(muestra.startUrl)))
})
test('Se mencionan los caracteres incompatibles y los datos nunca alteran el PDF',()=>{
  const notas='Nin 🐟 nin € (texto) >> /JavaScript endobj /SubmitForm'
  const out=dec({...muestra,url:'javascript:alert(7)',startUrl:'http://ejemplo.test',notas})
  assert.ok(out.includes(pdfhex('[U+1F41F]')))
  assert.ok(out.includes(pdfhex('marcas')))
  assert.doesNotMatch(out,/\/JavaScript|\/SubmitForm|\/URI|\/Launch/)
})
test('Cada página incluye avisos, ficha y campos completos incluso en notas largas',()=>{
  for(const lang of ['es','gl']){
    const out=dec({...muestra,lang,notas:'Áéóñ — '.repeat(3500)+'\nFIN '+('z'.repeat(733))+'\nFinalizado'})
    const total=Number(out.match(/\/Count (\d+)/)[1])
    assert.ok(total>3)
    const veces=s=>out.split(pdfhex(s)).length-1
    assert.equal(veces(lang==='gl'?'Revisa que o PDF estea ben':'Revisa que el PDF esté bien'),total)
    assert.equal(veces(muestra.url),total)
    assert.equal(veces('Finalizado'),1)
    assert.equal(veces('Áéóñ'),3500)
  }
})
test('Las palabras largas no se cortan ni se pierde texto al paginar',()=>{
  const token='Z'.repeat(2000)
  const out=dec({lang:'gl',campos:[{nombre:'Exemplo',valor:token}]})
  const texto=[...out.matchAll(/<([0-9a-f]+)> Tj/g)].map(([,s])=>Buffer.from(s,'hex').toString('latin1')).filter(r=>/^Z+$/.test(r)).join('')
  assert.ok(texto.includes(token))
})
