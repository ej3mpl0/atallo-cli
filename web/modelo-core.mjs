// Motor para formularios AcroForm locales, sin red ni ejecución de acciones PDF.
import {
  PDFDocument, PDFArray, PDFDict, PDFName, PDFStream, PDFTextField, PDFInvalidObject,
  StandardFonts, rgb
} from './pdf-lib.mjs'

const limite=10*1024*1024
const palabras={
  nombre:['nombre','nome','givenname','firstname','nomes','nombredepila'],
  apellido1:['apellido1','primerapellido','apellido1o','apellido','apelido1','primeiroapelido','apelido','1apellido','1apelido','1oapellido','1oapelido','firstsurname'],
  apellido2:['apellido2','segundoapellido','apellido2o','apelido2','segundoapelido','2apellido','2apelido','2oapellido','2oapelido','secondsurname'],
  email:['email','correo','correoelectronico','correoe','enderezoelectronico','emailaddress','direcciondecorreoelectronico'],
  telefono:['telefono','tlf','tel','phone','phonenumber','telefonodecontacto','telefonocontacto','telefono1'],
  via:['via','nombrevia','nomevia','nombredelavia','nomedavia','nomeviapublica','nombredelaviapublica'],
  numero:['numerovia','numerodavia','numerodelavia','numvia','numerodomicilio','numdomicilio','nrua'],
  municipio:['municipio','concello','ayuntamiento','municipality'],
  provincia:['provincia','province'],
  cp:['codigopostal','codpostal','cp','postalcode','zipcode'],
  localidad:['localidade','localidad','poblacion','poboacion','locality']
}
const mapa=new Map(Object.entries(palabras).flatMap(([k,arr])=>arr.map(x=>[x,k])))
const normal=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'')
function clave(texto){
  if (!texto||texto.length>200||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(texto))return
  const partes=texto.replace(/\[0\]/g,'').split('.').map(normal)
  const n=partes.pop()
  const generic=/^(?:form\d*|formulario\d*|subform\d*|pagina\d*|page\d*|datos|datospersonales|datospersoais|datosdesolicitante|datosdelsolicitante|datosdasolicitante|datosdapersoasolicitante|datosdelapersonasolicitante|solicitante|domicilio|contacto)$/
  if(!partes.every(x=>generic.test(x)))return
  return mapa.get(n.replace(/^(?:solicitante|persoasolicitante|personasolicitante|datossolicitante)/,'').replace(/(?:delapersonasolicitante|dapersoasolicitante|delsolicitante|dasolicitante|dosolicitante|solicitante)$/,''))
}

const prohibidas=new Set(('AA A OpenAction JS JavaScript Launch XFA EmbeddedFiles EmbeddedFile Filespec FileAttachment EF AF RichMedia RichMediaContent RichMediaSettings Sound Movie 3D 3DD Screen Rendition URI GoToR GoToE SubmitForm ImportData ResetForm Hide SetOCGState Trans Transforms ByteRange Sig SigFlags DocMDP FieldMDP Perms Encrypt Collection AcroFormData XRefStm Ref OPI').split(' '))
export function validar(doc){
  if(doc.isEncrypted||doc.context.trailerInfo.Encrypt)throw Error('locked')
  const objetos=doc.context.enumerateIndirectObjects()
  if(objetos.length>40000)throw Error('size')
  // Recorremos diccionarios y arrays directos y los objetos indirectos del archivo.
  // Los metadatos/acciones no se interpretan ni se insertan en el DOM.
  let visitados=0
  function revisar(v,depth=0){
    if(++visitados>500000||depth>60)throw Error('size')
    if(v instanceof PDFInvalidObject)throw Error('invalid')
    if(v instanceof PDFName&&prohibidas.has(v.decodeText())&&v.decodeText()!=='A')throw Error('active')
    if(v instanceof PDFStream){
      if(v.dict.has(PDFName.of('F')))throw Error('active')
      revisar(v.dict,depth+1)
    }else if(v instanceof PDFDict){
      for(const [k,val] of v.entries()){
        if(prohibidas.has(k.decodeText()))throw Error('active')
        revisar(val,depth+1)
      }
    }else if(v instanceof PDFArray){
      for(let i=0;i<v.size();i++)revisar(v.get(i),depth+1)
    }
  }
  for(const [,obj] of objetos)revisar(obj)
  if(!doc.catalog.has(PDFName.of('AcroForm')))throw Error('empty')
}
function camposVisibles(doc){
  const paginas=doc.getPages()
  if(!paginas.length||paginas.length>100)throw Error('size')
  const referencias=new Map()
  paginas.forEach((page,i)=>{
    const box=page.getCropBox()
    if(page.getRotation().angle%360||!Object.values(box).every(Number.isFinite)||box.width<250||box.width>4000||box.height<120||box.height>4000)throw Error('layout')
    const anotaciones=page.node.Annots()
    for(let n=0;n<(anotaciones?.size()??0);n++){
      const anotacion=anotaciones.lookup(n)
      referencias.set(anotacion,referencias.has(anotacion)?null:{page:i+1,box})
    }
  })
  const campos=doc.getForm().getFields(), disponibles=[], repetidos=new Map()
  if(campos.length>1500)throw Error('size')
  for(const f of campos){
    if(!(f instanceof PDFTextField))continue
    const key=clave(f.getName())
    if(!key)continue
    repetidos.set(key,(repetidos.get(key)||0)+1)
    const tooltip=f.acroField.dict.lookup(PDFName.of('TU'))?.decodeText?.()
    if(tooltip&&clave(tooltip)!==key)continue
    if(f.isReadOnly()||f.isFileSelector()||f.isPassword()||f.isRichFormatted()||f.isCombed()||f.isMultiline())continue
    if(f.getText()||f.acroField.dict.has(PDFName.of('DV')))continue
    const widgets=f.acroField.getWidgets()
    if(widgets.length!==1)continue
    const w=widgets[0],pagina=referencias.get(w.dict)
    if(!pagina||w.getFlags()&(1|2|32|64|128|256|512)||w.getAppearanceCharacteristics()?.getRotation())continue
    const rect=w.getRectangle()
    const {box,page}=pagina
    const {x,y,width,height}=rect
    if(!Object.values(rect).every(Number.isFinite)||width<14||height<10||x<box.x-1||x+width>box.x+box.width+1||y<box.y-1||y+height>box.y+box.height+1)continue
    const max=Math.min(f.getMaxLength()??180,180)
    if(!Number.isInteger(max)||max<1)continue
    disponibles.push({f,w,key,page,max,rect})
  }
  const filtrar=disponibles.filter(x=>repetidos.get(x.key)===1)
  if(!filtrar.length)throw Error('empty')
  return filtrar
}
export async function leer(bytes){
  if(!(bytes instanceof Uint8Array)||bytes.length>limite)throw Error('size')
  if(new TextDecoder().decode(bytes.subarray(0,5))!=='%PDF-')throw Error('invalid')
  const doc=await PDFDocument.load(bytes,{throwOnInvalidObject:true,updateMetadata:false})
  validar(doc)
  const campos=camposVisibles(doc)
  return {doc,campos,lista:campos.map(({key,page,max})=>({key,page,max}))}
}
function advertir(doc,font,lang){
  const texto=lang==='es'?'BORRADOR  ·  SIN PRESENTAR  ·  Revisa que el PDF esté bien':'BORRADOR  ·  SEN PRESENTAR  ·  Revisa que o PDF estea ben'
  for(const pagina of doc.getPages()){
    // El aviso se imprime fuera del área original, sin tapar las respuestas.
    const {x,y,width,height}=pagina.getCropBox(), media=pagina.getMediaBox()
    const top=y+height
    pagina.setMediaBox(media.x,media.y,media.width,Math.max(media.height,top+24-media.y))
    pagina.setCropBox(x,y,width,height+24)
    const size=Math.min(10,(width-16)/font.widthOfTextAtSize(texto,1))
    pagina.drawRectangle({x,y:top,width,height:24,color:rgb(.92,.95,1)})
    pagina.drawText(texto,{x:x+8,y:top+8,size,font,color:rgb(.07,.20,.49)})
  }
  doc.setTitle(texto)
}
export async function cubrir({doc,campos},valores,lang){
  const font=await doc.embedFont(StandardFonts.Helvetica)
  const aviso=await doc.embedFont(StandardFonts.HelveticaBold)
  const cambios=[]
  for(const campo of campos){
    const {key,rect,max,w}=campo
    const v=String(valores[key]??'').trim().normalize('NFC')
    if(!v)continue
    const fallo=tipo=>{throw Object.assign(Error(tipo),{key})}
    if(v.length>max||/[\u0000-\u001f\u007f-\u009f]/.test(v))fallo('length')
    let ancho
    try{ancho=font.widthOfTextAtSize(v,1)}catch{fallo('encoding')}
    const pad=2*(w.getBorderStyle()?.getWidth()||0)+5
    const size=Math.floor(Math.min(11,(rect.width-pad)/ancho,(rect.height-pad)/1.1)*10)/10
    if(!Number.isFinite(size)||size<6)fallo('length')
    cambios.push({...campo,v,size})
  }
  if(!cambios.length)throw Error('fields')
  for(const {f,w,v,size} of cambios){
    const da='0 g /Helvetica '+size+' Tf'
    f.acroField.setDefaultAppearance(da)
    w.setDefaultAppearance(da)
    f.setText(v)
    f.updateAppearances(font)
  }
  advertir(doc,aviso,lang)
  return doc.save({updateFieldAppearances:false,useObjectStreams:false,addDefaultPage:false})
}
