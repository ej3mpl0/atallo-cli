import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PDFDocument,PDFName,PDFString} from '../web/pdf-lib.mjs'
import {leer,cubrir} from '../web/modelo-core.mjs'
import {writeFile} from 'node:fs/promises'
async function ejemplo(extra=async()=>{}){
  const pdf=await PDFDocument.create()
  const page=pdf.addPage([595,800])
  const form=pdf.getForm()
  let y=720
  for(const name of ['Nome','Primeiro apelido','Email','Código postal','Nombre representante','Provincia','Municipio','Teléfono','enderezo.localidade','Datos persoais.Vía','NIF','sinatura']){
    const field=form.createTextField(name)
    page.drawText(name,{x:40,y:y+8,size:11})
    field.addToPage(page,{x:200,y,width:200,height:24})
    if(name==='Provincia')field.setText('A Coruña')
    if(name==='Municipio')field.enableReadOnly()
    if(name==='Teléfono')field.enablePassword()
    if(name==='Código postal')field.setMaxLength(5)
    y-=54
  }
  form.updateFieldAppearances()
  await extra(pdf,form,page)
  return pdf.save({updateFieldAppearances:false})
}
test('Só suxire nomes recoñecidos, visibles e baleiros. Conserva o orixinal.',async()=>{
  const bytes=await ejemplo()
  const antes=bytes.slice()
  const lectura=await leer(bytes)
  assert.deepEqual(lectura.lista.map(c=>c.key),['nombre','apellido1','email','cp','via'])
  const salida=await cubrir(lectura,{nombre:'Brais',apellido1:'Muñoz',email:'exemplo@example.org',cp:'15001',via:'das Camelias',provincia:'Outra provincia'},'gl')
  assert.deepEqual(bytes,antes)
  const pdf=await PDFDocument.load(salida)
  const f=pdf.getForm()
  assert.equal(f.getTextField('Nome').getText(),'Brais')
  assert.equal(f.getTextField('Primeiro apelido').getText(),'Muñoz')
  assert.equal(f.getTextField('Provincia').getText(),'A Coruña')
  assert.equal(f.getTextField('Nombre representante').getText(),undefined)
  assert.match(pdf.getTitle(),/Revisa que o PDF estea ben/)
  if(process.env.MOSTRA){await writeFile('mostra.pdf',bytes);await writeFile('saída.pdf',salida)}
})
test('Evita abreviaturas silenciosas e caracteres incompatibles',async()=>{
  const lectura=await leer(await ejemplo())
  await assert.rejects(cubrir(lectura,{cp:'123456'},'es'),/length/)
  await assert.rejects(cubrir(lectura,{nombre:'W'.repeat(160)},'es'),/length/)
  await assert.rejects(cubrir(lectura,{via:'🎣'},'es'),/encoding/)
  await assert.rejects(cubrir(lectura,{},'es'),/fields/)
})
test('Rexeita ficheiros incompatibles, sinaturas, anexos e accións',async()=>{
  await assert.rejects(leer(new Uint8Array(8)),/invalid/)
  const pdf=await PDFDocument.create()
  pdf.addPage()
  await assert.rejects(leer(await pdf.save()),/empty/)
  for(const key of ['AA','XFA','SigFlags','JS','OpenAction','ByteRange','EmbeddedFiles']){
    const w=await ejemplo(async(pdf,form)=>form.acroForm.dict.set(PDFName.of(key),PDFString.of('placeholder')))
    await assert.rejects(leer(w),/active/)
  }
  await assert.rejects(leer(await ejemplo(async pdf=>{await pdf.attach(new Uint8Array([0]),'example.txt')})),/active/)
})
test('Non asigna datos se a etiqueta é ambigua',async()=>{
  const {lista}=await leer(await ejemplo(async(pdf,form,page)=>{
    const f=form.createTextField('Nombre')
    f.addToPage(page,{x:80,y:36,width:130,height:20})
  }))
  assert.ok(!lista.some(d=>d.key==='nombre'))
})
test('O worker xera novas versións desde o documento orixinal e avisa tamén en castelán',async()=>{
  let resposta
  const anterior=globalThis.self
  try{
    globalThis.self={postMessage(a){resposta=a}}
    await import('../web/modelo-worker.mjs')
    const bytes=await ejemplo()
    await self.onmessage({data:{file:bytes.buffer}})
    assert.equal(resposta.lista.length,5)
    for(const nombre of ['Antía','', 'Xaime']){
      await self.onmessage({data:{campos:{nombre},lang:'es'}})
      if(!nombre){assert.equal(resposta.error,'fields');continue}
      const pdf=await PDFDocument.load(resposta.pdf)
      assert.match(pdf.getTitle(),/Revisa que el PDF esté bien/)
      assert.equal(pdf.getForm().getTextField('Nome').getText(),nombre)
      assert.equal(pdf.getPages()[0].getCropBox().height,824)
    }
  }finally{if(anterior===undefined)delete globalThis.self;else globalThis.self=anterior}
})
