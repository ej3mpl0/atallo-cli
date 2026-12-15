import test from 'node:test'
import assert from 'node:assert/strict'
import {PDFDocument,PDFName,PDFString} from '../web/pdf-lib.mjs'
import {abrirImpreso,gardarImpreso,recuperarImpreso} from '../web/impreso-core.mjs'
import {datosPropostos,alternativas} from '../web/impreso-campos.mjs'
import {avisoAnexoMar} from '../web/documentos.mjs'
import {leer,validar} from '../web/modelo-core.mjs'

const N=PDFName.of
async function exemplo(extra=()=>{}){
  const doc=await PDFDocument.create()
  const page=doc.addPage([600,800])
  page.setCropBox(10,20,550,775)
  const form=doc.getForm()
  const field=form.createTextField('Nombre')
  field.addToPage(page,{x:40,y:700,width:120,height:24,borderWidth:0})
  field.setMaxLength(20)
  const check=form.createCheckBox('Tipo')
  check.addToPage(page,{x:300,y:700,width:14,height:14})
  const radio=form.createRadioGroup('Medio')
  radio.addOptionToPage('Postal',page,{x:40,y:600,width:14,height:14})
  radio.addOptionToPage('Web',page,{x:90,y:600,width:14,height:14})
  const choice=form.createDropdown('Provincia')
  choice.setOptions(['Lugo','Ourense'])
  choice.addToPage(page,{x:40,y:550,width:130,height:21})
  const hidden=form.createTextField('Clave')
  hidden.addToPage(page,{x:40,y:350,width:130,height:21})
  hidden.enablePassword()
  const fijo=form.createTextField('Código')
  fijo.addToPage(page,{x:40,y:300,width:130,height:21})
  fijo.setText('AA000A')
  fijo.enableReadOnly()
  doc.addPage([600,800])
  form.updateFieldAppearances()
  extra(doc,form,field)
  return doc.save({updateFieldAppearances:false})
}

test('Modelo público, coordenadas, campos e aparencias visibles tras gardar e reabrir',async()=>{
  const base=await abrirImpreso(await exemplo())
  assert.equal(base.boxes.length,2)
  assert.deepEqual(base.lista.map(f=>f.kind),['text','check','radio','choice'])
  const [nome,check,radio,prov]=base.lista
  assert.deepEqual(nome.widgets[0],{page:0,left:30,top:71,width:120,height:24})
  const values={[nome.key]:'Ánxela',[check.key]:true,[radio.key]:1,[prov.key]:'Lugo'}
  const resultado=await gardarImpreso(base,values,[{page:1,left:90,top:50,width:96,height:16,value:'Revisión'}])
  const doc=await PDFDocument.load(resultado)
  validar(doc)
  const form=doc.getForm()
  assert.equal(form.getTextField('Nombre').getText(),'Ánxela')
  assert.equal(form.getTextField('Atallo_1').getText(),'Revisión')
  assert.equal(form.getTextField('Código').getText(),'AA000A')
  assert.equal(form.getRadioGroup('Medio').getSelected(),'Web')
  assert.equal(form.getCheckBox('Tipo').isChecked(),true)
  assert.deepEqual(form.getDropdown('Provincia').getSelected(),['Lugo'])
  for(const name of ['Nombre','Atallo_1','Medio','Tipo','Provincia']){
    const campo=form.getField(name)
    for(const w of campo.acroField.getWidgets())assert.ok(w.getAppearances()?.normal,name)
  }
  // Garda sempre sobre o orixinal, mesmo tras corrixir ou quitar unha opción.
  const novo=await PDFDocument.load(await gardarImpreso(base,{[nome.key]:'Brais'}))
  assert.equal(novo.getForm().getTextField('Nombre').getText(),'Brais')
  assert.equal(novo.getForm().getCheckBox('Tipo').isChecked(),false)
  assert.equal(novo.getForm().getFieldMaybe('Atallo_1'),undefined)
})

test('Unha opción conserva o seu código de exportación, a etiqueta visible e o texto libre',async()=>{
  const base=await abrirImpreso(await exemplo((doc,form)=>{
    const field=form.getDropdown('Provincia').acroField
    field.setOptions(['LUGO','OURENSE'].map((name,i)=>({
      value:PDFString.of(i?'32':'27'),display:PDFString.of(name)
    })))
    field.dict.set(N('V'),PDFString.of('32'))
  }))
  const campo=base.lista.find(f=>f.kind==='choice')
  assert.equal(campo.initial,'OURENSE')
  assert.deepEqual(campo.options,['LUGO','OURENSE'])
  for(const [text,code,display] of [['Lugo','27','LUGO'],['Monforte','Monforte','Monforte']]){
    const resultado=await gardarImpreso(base,{[campo.key]:text})
    const doc=await PDFDocument.load(resultado)
    const choice=doc.getForm().getDropdown('Provincia')
    assert.deepEqual(choice.getSelected(),[code])
    const option=choice.acroField.getOptions().find(o=>o.value.decodeText()===code)
    assert.equal(option.display.decodeText(),display)
    assert.ok(choice.acroField.getWidgets()[0].getAppearances()?.normal)
    const reaberto=await abrirImpreso(resultado)
    assert.equal(reaberto.lista.find(f=>f.key===campo.key).initial,display)
  }
})

test('Un impreso plano admite anotacións editables e comproba os límites da páxina',async()=>{
  const doc=await PDFDocument.create()
  doc.addPage([450,520]).drawText('Solicitude',{x:40,y:350})
  const base=await abrirImpreso(await doc.save())
  assert.deepEqual(base.lista,[])
  const extra={key:'x1',page:0,left:110,top:190,width:140,height:19,value:'Nome de proba'}
  const imp=await PDFDocument.load(await gardarImpreso(base,{},[extra]))
  assert.equal(imp.getForm().getTextField('Atallo_1').getText(),extra.value)
  for(const delta of [{page:1},{left:-1},{top:550},{width:Infinity},{height:1}]){
    await assert.rejects(gardarImpreso(base,{},[{...extra,...delta}]),/layout/)
  }
})

test('Os erros sinalan o campo sen expoñer o seu valor nin cortar o texto',async()=>{
  const base=await abrirImpreso(await exemplo())
  const [nome,,radio]=base.lista
  for(const [v,error] of [['L'.repeat(21),'length'],['X\nY','length'],['X🐚','encoding']]){
    await assert.rejects(gardarImpreso(base,{[nome.key]:v}),e=>e.message===error&&e.key===nome.key)
  }
  await assert.rejects(gardarImpreso(base,{}),/empty/)
  await assert.rejects(gardarImpreso(base,{[radio.key]:3}),/invalid/)
  await assert.rejects(abrirImpreso(new Uint8Array(10*1024*1024+1)),/size/)
  await assert.rejects(abrirImpreso(new TextEncoder().encode('<html>')),/invalid/)
})

test('Elimínanse as accións, XFA e os fluxos orfos só dos modelos públicos en branco',async()=>{
  const bytes=await exemplo((doc,form,f)=>{
    const ctx=doc.context
    const action=ctx.register(ctx.obj({S:'JavaScript',JS:ctx.register(ctx.stream('proba_sen_executar'))}))
    f.acroField.dict.set(N('AA'),ctx.obj({K:action}))
    form.acroForm.dict.set(N('XFA'),ctx.register(ctx.stream('segredo-xfa')))
    doc.catalog.set(N('OpenAction'),action)
  })
  await assert.rejects(leer(bytes),/active/)
  const base=await abrirImpreso(bytes)
  const pdf=await PDFDocument.load(base.pdf)
  validar(pdf)
  assert.equal(pdf.catalog.has(N('OpenAction')),false)
  assert.equal(pdf.getForm().acroForm.dict.has(N('XFA')),false)
  assert.equal(Buffer.from(base.pdf).includes(Buffer.from('segredo-xfa')),false)
  assert.equal(Buffer.from(base.pdf).includes(Buffer.from('proba_sen_executar')),false)
})

test('Non se borran sinaturas nin se converten formularios só XFA',async()=>{
  const firmado=await exemplo(doc=>doc.context.register(doc.context.obj({Type:'Sig',ByteRange:[0,40,60,10]})))
  await assert.rejects(abrirImpreso(firmado),/signed/)
  const puro=await PDFDocument.create()
  puro.addPage()
  puro.getForm().acroForm.dict.set(N('XFA'),puro.context.register(puro.context.stream('xml')))
  await assert.rejects(abrirImpreso(await puro.save({updateFieldAppearances:false})),/dynamic/)
})

test('Unha copia retoma só os datos do mesmo modelo, edición e idioma',async()=>{
  const raw=await exemplo()
  const orixe='PE405A/2009/1/es/13214966'
  const base=await abrirImpreso(raw,orixe)
  const datos={0:'Xoán',1:true,2:0,3:'Lugo'}
  const extra={key:'x3',page:1,top:15,left:46,width:102,height:16,value:'A Coruña'}
  const bytes=await gardarImpreso(base,datos,[extra])
  const again=await abrirImpreso(raw,orixe)
  const result=await recuperarImpreso(again,bytes)
  assert.deepEqual(result.valores,datos)
  assert.deepEqual(result.extras,[{...extra,key:'x1',kind:'text',extra:true}])
  const edited=await gardarImpreso(again,{...result.valores,0:'Iria',2:1},result.extras)
  const next=await recuperarImpreso(base,edited)
  assert.equal(next.valores[0],'Iria')
  assert.equal(next.valores[2],1)
  assert.deepEqual(next.extras,result.extras)
  for(const other of ['PE405A/2009/2/es/13214966','PE405A/2009/1/gl/13214966','PE405A/2009/1/es/13214967']){
    const changed=await abrirImpreso(raw,other)
    await assert.rejects(recuperarImpreso(changed,bytes),/incompatible/)
  }
  const changed=await abrirImpreso(await exemplo(doc=>doc.addPage()),orixe)
  await assert.rejects(recuperarImpreso(changed,bytes),/incompatible/)
  await assert.rejects(recuperarImpreso(base,raw),/incompatible/)
  await assert.rejects(recuperarImpreso(base,new Uint8Array(10*1024*1024+1)),/incompatible/)
})

test('A recuperación rexeita PDFs con accións, asinados ou cun campo distinto',async()=>{
  const base=await abrirImpreso(await exemplo(),'ED111A/2021/1/gl/1234')
  const saved=await gardarImpreso(base,{0:'Iria'})
  for(const change of [
    doc=>doc.catalog.set(N('OpenAction'),doc.context.obj({S:'JavaScript',JS:'exemplo'})),
    doc=>doc.context.register(doc.context.obj({Type:'Sig',ByteRange:[0,40,60,10]})),
    doc=>doc.getForm().getTextField('Nombre').acroField.dict.set(N('T'),PDFString.of('Outro')),
    doc=>doc.addPage()
  ]){
    const doc=await PDFDocument.load(saved,{updateMetadata:false})
    change(doc)
    const altered=await doc.save({updateFieldAppearances:false})
    await assert.rejects(recuperarImpreso(base,altered),/active|incompatible/)
  }
})

test('A discrepancia de numeración só se avisa nos PDF de pesca comprobados',()=>{
  const gl=(_,g)=>g, es=e=>e
  assert.match(avisoAnexoMar('cfc0ea9a2e77d69bd87eec26aeab02f650ad7fbdd7933022f60cee3b7f5ae31f',gl),/a ficha cita o anexo II.*«Anexo I»/)
  assert.match(avisoAnexoMar('876e6cb62b6a0456e9fd83499293d12207ccfb1c57694c968221ee03424ee7f0',es),/la ficha cita el anexo II.*«Anexo I»/)
  for(const hash of [undefined,'','0'.repeat(64)])assert.equal(avisoAnexoMar(hash,gl),'')
})

test('Pesca, perfil acoutado, notificación, tipo e duración en PE405A',()=>{
  const reg={id:'PE405A',year:'2009',pub:'1'}
  const lista=[]
  const campo=(grupo,nome,datos={})=>lista.push({key:String(lista.length),
    name:'ProcedimientoXunta[0].PE405A[0].'+grupo+'[0].'+nome+'[0]',
    kind:'text',widgets:[{page:0}],...datos})
  campo('Entidad','txtNombre')
  campo('Entidad','txtApel1')
  campo('Entidad','txtNifCif')
  campo('Declarante','txtNombre')
  campo('Notificacion','txtTelefono')
  campo('Notificacion','rblModalidad',{kind:'radio',options:['1','2']})
  campo('Notificacion','txtDireccion')
  campo('Entidad','txtEmail',{initial:'conservar'})
  campo('ComprobacionDatos','cvCasilla1',{kind:'check'})
  for(let i=1;i<=11;i++)campo('OtrosDatos','cvCasilla'+i,{kind:'check'})
  const persoa={nombre:'Iria',nif:'Exemplo',telefono:'+34 600 000 000',via:'Maior',email:'exemplo@example.org'}
  const pesca={tipo:'superficie',renovacion:false,mensual:true,postal:true}
  const datos=datosPropostos(lista,reg,'13214966',persoa,pesca)
  assert.deepEqual(datos,{0:'Iria',2:'Exemplo',4:'600000000',5:1,9:true,12:true})
  assert.deepEqual(alternativas(lista,lista[9]),[lista[10]])
  assert.deepEqual(alternativas(lista,lista[8]),[])
  const outro=datosPropostos(lista,reg,'11214966',{telefono:'981000000'},{tipo:'especial',mensual:false})
  assert.deepEqual(outro,{17:true,18:true})
  assert.deepEqual(datosPropostos(lista,reg,'999',persoa,pesca),{0:'Iria',2:'Exemplo'})
  assert.deepEqual(datosPropostos(lista.slice(1),reg,'13214966',persoa),{})
  campo('Entidad','txtTelefono')
  const gl=datosPropostos(lista,reg,'13214966',persoa,pesca)
  assert.equal(gl[20],persoa.telefono)
  campo('Entidad','txtTelefono1')
  const es=datosPropostos(lista,reg,'11214966',persoa,pesca)
  assert.equal(es[21],persoa.telefono)
  assert.ok(!Object.hasOwn(es,'20'))
})
