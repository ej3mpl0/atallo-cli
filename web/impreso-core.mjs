// Exclusivo para modelos EN BRANCO obtidos do catálogo. O editor de arquivos
// persoais mantén as comprobacións máis restritivas de modelo-core.
import {
  PDFDocument, PDFArray, PDFDict, PDFName, PDFRef, PDFStream, PDFTextField,
  PDFCheckBox, PDFDropdown, PDFRadioGroup, PDFSignature, StandardFonts
} from './pdf-lib.mjs'
import {validar} from './modelo-core.mjs'

const N=PDFName.of
const maxBytes=10*1024*1024
const fail=(message,key)=>{throw Object.assign(Error(message),{key})}
const clean=s=>String(s||'').replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,320)
const eliminar=(dict,keys)=>{for(const key of keys)dict.delete(N(key))}

function quitarAccions(doc,pages){
  const {catalog,context}=doc
  const acro=catalog.lookupMaybe(N('AcroForm'),PDFDict)
  const permisos=catalog.lookupMaybe(N('Perms'),PDFDict)
  // UR3 é unha extensión de Adobe Reader en modelos en branco. Non é unha
  // sinatura da persoa solicitante e non se incorpora á copia de impresión.
  const ur3=permisos?.lookup(N('UR3'))
  if(permisos?.keys().some(k=>k!==N('UR3')))fail('signed')
  const objects=context.enumerateIndirectObjects()
  if(objects.length>40000)fail('size')
  for(const [,o] of objects){
    if(o instanceof PDFDict&&o!==ur3&&(o.has(N('ByteRange'))||o.get(N('Type'))===N('Sig')))fail('signed')
  }
  const xfa=acro?.has(N('XFA'))
  if(acro)eliminar(acro,['XFA','CO','NeedAppearances','SigFlags'])
  const fields=doc.getForm().getFields()
  if(fields.length>1500)fail('size')
  if(fields.some(f=>f instanceof PDFSignature))fail('signed')
  if(xfa&&!fields.length)fail('dynamic')
  for(const k of catalog.keys()){
    if(!['Type','Pages','AcroForm','Lang','OCProperties'].includes(k.decodeText()))catalog.delete(k)
  }
  for(const page of pages){
    eliminar(page.node,['AA','A','Metadata','PresSteps','Trans'])
    const list=page.node.Annots()
    for(let i=(list?.size()||0)-1;i>=0;i--){
      const a=list.lookup(i)
      if(!(a instanceof PDFDict)||a.get(N('Subtype'))!==N('Widget'))list.remove(i)
      else eliminar(a,['A','AA','Dest'])
    }
  }
  // Eliminar todos os obxectos inalcanzables, incluídos os fluxos XFA e os
  // scripts do orixinal. pdf-lib por defecto tamén serializa os orfos.
  // As referencias indirectas poden formar ciclos moi longos (por exemplo,
  // widgets que apuntan á páxina). Percorremos o grafo sen recursión.
  const refs=new Set(),seen=new Set(),pendentes=[context.trailerInfo.Root]
  while(pendentes.length){
    const obj=pendentes.pop()
    if(!obj||seen.has(obj))continue
    if(pendentes.length+seen.size>500000)fail('size')
    seen.add(obj)
    if(obj instanceof PDFRef){
      refs.add(obj)
      pendentes.push(context.lookup(obj))
    }else if(obj instanceof PDFArray){
      for(let i=0;i<obj.size();i++)pendentes.push(obj.get(i))
    }else if(obj instanceof PDFStream)pendentes.push(obj.dict)
    else if(obj instanceof PDFDict){
      if(obj.has(N('FT'))||obj.has(N('Kids'))||obj.has(N('T')))eliminar(obj,['A','AA'])
      for(const [,v] of obj.entries())pendentes.push(v)
    }
  }
  context.trailerInfo.Info=undefined
  for(const [ref] of objects)if(!refs.has(ref))context.delete(ref)
  validar(doc)
  return fields
}

function localizar(pages){
  const widgets=new Map()
  const boxes=pages.map((page,index)=>{
    const box=page.getCropBox()
    if(page.getRotation().angle%360||!Object.values(box).every(Number.isFinite)
        ||box.width<120||box.height<120||box.width>4000||box.height>4000)fail('layout')
    const list=page.node.Annots()
    for(let i=0;i<(list?.size()||0);i++){
      const a=list.lookup(i)
      widgets.set(a,widgets.has(a)?null:{page:index,box})
    }
    return box
  })
  const posicion=w=>{
    const p=widgets.get(w.dict)
    if(!p||w.getFlags()&(1|2|32|64|128|256|512)||w.getAppearanceCharacteristics()?.getRotation())return
    const {box,page}=p
    const {x,y,width,height}=w.getRectangle()
    const left=x-box.x,top=box.y+box.height-y-height
    if(![left,top,width,height].every(Number.isFinite)||width<3||height<3||left<-.5||top<-.5||
       left+width>box.width+.5||top+height>box.height+.5)return
    return {page,left,top,width,height}
  }
  return {boxes,posicion}
}

function tipo(f){
  if(f.isReadOnly())return
  if(f instanceof PDFCheckBox)return 'check'
  if(f instanceof PDFRadioGroup)return 'radio'
  if(f instanceof PDFDropdown&&!f.isMultiselect())return 'choice'
  if(f instanceof PDFTextField&&!f.isPassword()&&!f.isFileSelector()&&!f.isRichFormatted())return 'text'
}

// Nun despregable cada opción pode ter un código interno e outro texto
// para amosar. Por exemplo, a provincia «LUGO» expórtase co valor «27».
const etiqueta=opcion=>clean((opcion.display||opcion.value).decodeText())

function listaCampos(fields,posicion){
  const result=[]
  for(const [i,f] of fields.entries()){
    const kind=tipo(f)
    if(!kind)continue
    const widgets=f.acroField.getWidgets().map(posicion)
    if(!widgets.length||widgets.some(w=>!w)||widgets.length>100)continue
    const name=clean(f.getName())
    const label=clean(f.acroField.dict.lookup(N('TU'))?.decodeText?.())
    const field={key:String(i),name,label,kind,widgets}
    if(kind==='check'){
      if(!f.acroField.getOnValue())continue
      field.initial=f.isChecked()
    }
    if(kind==='radio'){
      const opts=f.getOptions()
      if(opts.length!==widgets.length||new Set(opts).size!==opts.length)continue
      field.initial=opts.indexOf(f.getSelected())
      field.options=opts.map(clean)
    }
    if(kind==='choice'){
      const options=f.acroField.getOptions()
      if(options.length>3000)continue
      field.options=options.map(etiqueta).filter(Boolean)
      const selected=f.getSelected()[0]
      const match=options.find(o=>o.value.decodeText()===selected)
      field.initial=match?etiqueta(match):selected?.trim()||''
      field.max=200
    }
    if(kind==='text'){
      field.multiline=f.isMultiline()
      field.max=Math.min(f.getMaxLength()||4000,4000)
      field.initial=f.getText()||''
    }
    result.push(field)
  }
  return result
}

// A pegada corresponde ao impreso baleiro, sen incluír respostas. Identifica
// a versión para recuperar só os campos dunha copia sobre o mesmo orixinal.
async function referencia(bytes,ref){
  if(!ref||!globalThis.crypto?.subtle)return ''
  if(!/^[A-Z]{2}\d{3}[A-Z]\/\d{4}\/\d{1,6}\/(?:gl|es)\/\d{1,14}$/.test(ref))fail('invalid')
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
  return 'Atallo/1 '+ref+' '+Array.from(hash,n=>n.toString(16).padStart(2,'0')).join('')
}

export async function abrirImpreso(bytes,ref=''){
  if(!(bytes instanceof Uint8Array)||bytes.length>maxBytes)fail('size')
  if(new TextDecoder().decode(bytes.subarray(0,5))!=='%PDF-')fail('invalid')
  const doc=await PDFDocument.load(bytes,{throwOnInvalidObject:true,updateMetadata:false})
  const pages=doc.getPages()
  if(!pages.length||pages.length>100)fail('size')
  const fields=quitarAccions(doc,pages)
  const {boxes,posicion}=localizar(pages)
  const lista=listaCampos(fields,posicion)
  const pdf=await doc.save({updateFieldAppearances:false,addDefaultPage:false})
  return {lista,boxes,pdf,total:fields.length,orixe:await referencia(bytes,ref)}
}

// O ficheiro escollido pola persoa é de confianza descoñecida. A referencia
// comproba compatibilidade, nunca autenticidade. Non se amosan as súas
// páxinas nin se incorporan obxectos deste PDF ao novo documento.
export async function recuperarImpreso({orixe,lista,boxes,total},bytes){
  if(!orixe||!(bytes instanceof Uint8Array)||bytes.length>maxBytes||
    new TextDecoder().decode(bytes.subarray(0,5))!=='%PDF-')fail('incompatible')
  const doc=await PDFDocument.load(bytes,{throwOnInvalidObject:true,updateMetadata:false})
  validar(doc)
  if(doc.getProducer()!=='Atallo'||doc.getSubject()!==orixe)fail('incompatible')
  const pages=doc.getPages()
  if(pages.length!==boxes.length)fail('incompatible')
  const actual=localizar(pages)
  const igual=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
  if(!igual(actual.boxes,boxes))fail('incompatible')
  const fields=doc.getForm().getFields()
  if(fields.length<total||fields.length>total+250)fail('incompatible')
  const copia=listaCampos(fields,actual.posicion)
  if(copia.length!==lista.length+fields.length-total)fail('incompatible')
  const valores={},extras=[]
  function texto(s,max,multiline){
    const value=s.replace(/\r\n?/g,'\n').normalize('NFC')
    if(value.length>max||/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(value)
       ||(!multiline&&value.includes('\n')))fail('incompatible')
    return value
  }
  for(const [i,f] of lista.entries()){
    const c=copia[i]
    if(c.key!==f.key||c.name!==f.name||c.kind!==f.kind||!igual(c.widgets,f.widgets)
      ||(f.kind==='radio'&&!igual(f.options,c.options)))fail('incompatible')
    if(c.initial!==f.initial)valores[f.key]=typeof c.initial==='string'?texto(c.initial,f.max,f.multiline):c.initial
  }
  for(const f of copia.slice(lista.length)){
    const w=f.widgets[0],box=boxes[w.page]
    if(+f.key<total||!/^Atallo_[1-9]\d{0,2}$/.test(f.name)||f.kind!=='text'||f.widgets.length!==1||
       w.left<0||w.top<0||w.width<6||w.height<6||w.left+w.width>box.width+.1||w.top+w.height>box.height+.1)fail('incompatible')
    extras.push({...w,key:'x'+(extras.length+1),extra:true,kind:'text',value:texto(f.initial,240,false)})
  }
  return {valores,extras}
}

function tamano(value,font,field){
  const {key,widgets,multiline,max}=field
  if(value.length>max||/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/.test(value)||(!multiline&&value.includes('\n')))fail('length',key)
  let longitudes
  try{longitudes=value.split('\n').map(s=>font.widthOfTextAtSize(s,1))}
  catch{fail('encoding',key)}
  const ancho=Math.min(...widgets.map(w=>w.width))-5
  const alto=Math.min(...widgets.map(w=>w.height))-3
  for(let size=10;size>=5.5;size-=.25){
    if(size*1.1>alto)continue
    if(!multiline&&longitudes[0]*size<=ancho)return size
    if(multiline&&longitudes.every(n=>n*size<=ancho)&&longitudes.length*size*1.35<=alto)return size
    if(multiline){
      let n=0
      for(const linea of value.split('\n')){
        n++
        let w=0
        for(const palabra of linea.split(/(?<=\s)/u)){
          const part=font.widthOfTextAtSize(palabra,size)
          if(part>ancho){n=Infinity;break}
          if(w+part>ancho){n++;w=0}
          w+=part
        }
      }
      if(n*size*1.4<=alto)return size
    }
  }
  fail('length',key)
}

function escribir(f,value,field,font){
  const {key,kind}=field
  if(kind==='check'){
    if(typeof value!=='boolean')fail('invalid',key)
    if(value)f.check()
    else f.uncheck()
    return
  }
  if(kind==='radio'){
    const options=f.getOptions()
    if(!Number.isInteger(value)||value< -1||value>=options.length)fail('invalid',key)
    if(value===-1)f.clear()
    else f.select(options[value])
    return
  }
  if(typeof value!=='string')fail('invalid',key)
  value=value.normalize('NFC').replace(/\r\n?/g,'\n').trim()
  let choice
  if(kind==='choice'&&value){
    const options=f.acroField.getOptions()
    choice=options.find(o=>etiqueta(o)===value)
      ||options.find(o=>etiqueta(o).toUpperCase()===value.toUpperCase())
    if(choice)value=etiqueta(choice)
  }
  const size=value?tamano(value,font,field):9
  const da='0 g /Helvetica '+size+' Tf'
  f.acroField.setDefaultAppearance(da)
  for(const w of f.acroField.getWidgets())w.setDefaultAppearance(da)
  if(kind==='text')f.setText(value)
  else {
    // Os concellos dependen de JavaScript no orixinal. Engadir a opción
    // escrita fai que os visores interactivos tamén a poidan seleccionar.
    if(value&&!choice){
      f.addOptions([value])
      f.enableEditing()
    }
    if(value)f.select(choice?(choice.display||choice.value).decodeText():value)
    else f.clear()
  }
  f.updateAppearances(font)
  // pdf-lib crea a aparencia co texto visible. O valor persistido (/V)
  // debe ser o de exportación, tamén nos visores que rexeneran a aparencia.
  if(choice)f.acroField.dict.set(N('V'),choice.value)
}

function libre(doc,form,font,boxes,campo,i){
  const {page,left,top,width,height,value,key}=campo
  const box=boxes[page]
  if(!Number.isInteger(page)||!box||![left,top,width,height].every(Number.isFinite)
     ||left<0||top<0||width<6||height<6||left+width>box.width+.1||top+height>box.height+.1)fail('layout',key)
  const f=form.createTextField('Atallo_'+(i+1))
  f.addToPage(doc.getPage(page),{font,x:box.x+left,y:box.y+box.height-top-height,width,height,
    borderWidth:0,borderColor:undefined,backgroundColor:undefined})
  escribir(f,value,{key,kind:'text',max:240,widgets:[campo]},font)
}

export async function gardarImpreso({pdf,lista,boxes,orixe},valores,extras=[]){
  const doc=await PDFDocument.load(pdf,{throwOnInvalidObject:true,updateMetadata:false})
  const form=doc.getForm(),fields=form.getFields()
  const font=await doc.embedFont(StandardFonts.Helvetica)
  let cambios=0
  for(const campo of lista){
    const key=campo.key
    if(!Object.hasOwn(valores,key)||valores[key]===campo.initial)continue
    const f=fields[Number(key)]
    if(!f||clean(f.getName())!==campo.name||tipo(f)!==campo.kind)fail('invalid',key)
    escribir(f,valores[key],campo,font)
    cambios++
  }
  if(!Array.isArray(extras)||extras.length>250)fail('size')
  for(const [i,campo] of extras.entries()){
    if(!campo.value?.trim())continue
    libre(doc,form,font,boxes,campo,i)
    cambios++
  }
  if(!cambios)fail('empty')
  doc.setProducer('Atallo')
  if(orixe)doc.setSubject(orixe)
  doc.setTitle('Atallo · '+(doc.getTitle()||'PDF'))
  validar(doc)
  return doc.save({updateFieldAppearances:false,addDefaultPage:false})
}
