// Cada editor vive únicamente en este contenedor. No se guarda ningún archivo ni dato en el sitio.
export function editorModelo({host,datos={},lang='gl',id=''}){
  const t=(es,gl)=>lang==='es'?es:gl
  const etiqueta={
    nombre:t('Nombre','Nome'),apellido1:t('Primer apellido','Primeiro apelido'),apellido2:t('Segundo apellido','Segundo apelido'),
    via:t('Nombre de la vía','Nome da vía'),numero:'Número',telefono:'Teléfono',email:'Correo electrónico',
    municipio:t('Municipio','Concello'),provincia:'Provincia',cp:'Código postal',localidad:t('Localidad','Localidade')
  }
  const avisos={
    invalid:t('No se pudo leer este PDF. Elige un formulario oficial en blanco.','Non se puido ler este PDF. Escolle un formulario oficial en branco.'),
    locked:t('Este PDF está protegido. Consulta «Cómo terminar el trámite» más abajo.','Este PDF está protexido. Consulta «Como rematar o trámite» máis abaixo.'),
    active:t('Este PDF incluye firmas, acciones, adjuntos u otros elementos incompatibles. Consulta «Cómo terminar el trámite» más abajo.','Este PDF inclúe sinaturas, accións, anexos ou outros elementos incompatibles. Consulta «Como rematar o trámite» máis abaixo.'),
    size:t('El archivo es demasiado grande o complejo. Elige un PDF de hasta 10 MB y 100 páginas.','O ficheiro é demasiado grande ou complexo. Escolle un PDF de ata 10 MB e 100 páxinas.'),
    layout:t('El diseño de este modelo no es compatible. Consulta «Cómo terminar el trámite» más abajo.','O deseño deste modelo non é compatible. Consulta «Como rematar o trámite» máis abaixo.'),
    empty:t('No se han reconocido campos de texto vacíos y compatibles. Consulta «Cómo terminar el trámite» más abajo.','Non se recoñeceu ningún campo de texto baleiro que se poida cubrir aquí. Consulta «Como rematar o trámite» máis abaixo.'),
    fields:t('Introduce al menos un dato para crear el borrador.','Introduce polo menos un dato para crear o borrador.'),
    length:t('Este dato no cabe en la casilla del PDF. Revísalo o déjalo en blanco.','Este dato non cabe no campo do PDF. Revísao ou deixa o campo en branco.'),
    encoding:t('El PDF no admite algún carácter de este dato. Revísalo o déjalo en blanco.','Este dato contén algún carácter que o PDF non admite. Revísao ou deixa o campo en branco.'),
    worker:t('No se pudo abrir el editor local. Consulta «Cómo terminar el trámite» más abajo.','Non se puido abrir o editor local. Consulta «Como rematar o trámite» máis abaixo.'),
    timeout:t('La lectura tardó demasiado y se canceló. Usa el modelo de la sede.','Cancelouse a lectura porque tardaba demasiado. Usa o modelo da sede.')
  }
  const el=(tag,cls,...contenido)=>{
    const nodo=document.createElement(tag)
    if(cls)nodo.className=cls
    nodo.append(...contenido)
    return nodo
  }
  const boton=(texto,cls,onClick)=>{
    const btn=el('button',cls,texto)
    btn.type='button'
    btn.onclick=onClick
    return btn
  }
  const aviso=()=>el('div','testNote',el('strong','',t('Revisa que el PDF esté bien. ','Revisa que o PDF estea ben. ')),
    t('Comprueba todas las páginas, los datos, las casillas sin cubrir y los anexos. Este borrador no tiene validez oficial. Sigue las instrucciones de la ficha oficial para terminar.','Comproba todas as páxinas, os datos, os campos sen cubrir e os anexos. Este borrador non ten validez oficial. Segue as instrucións da ficha oficial para rematar.'))
  const estado=el('p','small'),panel=el('div'),salida=el('div'),grupo=el('div','fieldGrid')
  estado.setAttribute('role','status')
  const mensaje=(s,fallo=false)=>{
    estado.className=fallo?'chatError':'small'
    estado.textContent=s
  }
  const selector=el('input')
  selector.type='file'
  selector.accept='application/pdf,.pdf'
  selector.hidden=true
  const elegir=boton(t('Elegir PDF en blanco','Escoller PDF en branco'),'secondary',()=>selector.click())
  const quitar=boton(t('Quitar PDF','Retirar PDF'),'textLink',()=>{vaciar();elegir.focus()})
  const controles=el('div','chatActions',elegir,selector)
  const cuerpo=el('section','editorModelo',
    el('p','chatNote',t('Selecciona el modelo original de ','Escolle o modelo orixinal do trámite '),id,
    t('. Solo se procesa en este navegador. Comprueba el código del trámite y usa un PDF de la web oficial.','. Só se procesa neste navegador. Comproba o código do trámite e usa un PDF da web oficial.')),
    el('p','small',t('Admite campos de texto de AcroForm. No admite documentos escaneados, XFA, firmados, protegidos o con contenido activo.','Podes cubrir os campos de texto dos formularios AcroForm. Non se admiten formularios XFA nin documentos escaneados, asinados, protexidos ou con contido activo.')),
    controles,panel,estado,salida)
  host.replaceChildren(cuerpo)
  let worker=null, temporizador, url, secuencia=0, campos=new Map(), bloqueado=false
  const generar=boton(t('Crear copia para revisar','Crear copia para revisar'),'primary',()=>{
    if(!worker||bloqueado)return
    const valores={}
    for(const [key,input] of campos){
      input.removeAttribute('aria-invalid')
      if(input.value.length>input.maxLength){
        problema('length',key)
        return
      }
      if(!input.reportValidity())return
      valores[key]=input.value
    }
    invalidar()
    bloquear(true)
    mensaje(t('Preparando el borrador…','Preparando o borrador…'))
    iniciarTiempo()
    worker.postMessage({campos:valores,lang})
  })
  function bloquear(v){
    bloqueado=v
    generar.disabled=v
    for(const input of campos.values())input.readOnly=v
  }
  function iniciarTiempo(){
    clearTimeout(temporizador)
    temporizador=setTimeout(()=>{vaciar();problema('timeout')},14000)
  }
  function invalidar(){
    if(url)URL.revokeObjectURL(url)
    url=null
    salida.replaceChildren()
  }
  function vaciar(){
    secuencia++
    clearTimeout(temporizador)
    worker?.terminate()
    worker=null
    selector.value=''
    quitar.remove()
    invalidar()
    grupo.replaceChildren()
    panel.replaceChildren()
    campos.clear()
    bloquear(false)
    mensaje('')
  }
  function problema(error,key){
    const descripcion=Object.hasOwn(avisos,error)?avisos[error]:avisos.invalid
    const input=campos.get(key)
    mensaje(input?etiqueta[key]+'. '+descripcion:descripcion,true)
    if(input){
      input.setAttribute('aria-invalid','true')
      input.focus()
    }
  }
  function mostrar(lista){
    const perfil=typeof datos==='function'?datos():datos
    for(const {key,page,max} of lista){
      const input=el('input')
      input.type=key==='email'?'email':key==='telefono'?'tel':'text'
      input.autocomplete='off'
      input.spellcheck=false
      input.maxLength=max
      input.value=String(perfil?.[key]??'')
      input.oninput=()=>{
        invalidar()
        mensaje('')
        input.removeAttribute('aria-invalid')
      }
      campos.set(key,input)
      grupo.append(el('label','field',etiqueta[key]+' · '+t('pág. ','páx. ')+page,input))
    }
    panel.append(el('p','testNote',t('Estas son las casillas vacías que he reconocido. Revisa las sugerencias del perfil y borra las que no correspondan. Las demás casillas quedarán como estaban.','Estes son os campos baleiros que recoñecín. Revisa os datos do perfil e borra os que non correspondan. Os demais campos quedarán como estaban.')),grupo,aviso(),el('div','chatActions',generar))
    mensaje('')
  }
  function ofrecer(pdf){
    invalidar()
    url=URL.createObjectURL(new Blob([pdf],{type:'application/pdf'}))
    const ver=el('a','primary',t('Ver borrador','Ver borrador'))
    ver.href=url
    ver.rel='noopener noreferrer'
    ver.target='_blank'
    const bajar=el('a','secondary',t('Descargar borrador','Descargar borrador'))
    bajar.href=url
    bajar.download='Atallo-'+String(id).replace(/[^a-zA-Z0-9]/g,'')+'-borrador.pdf'
    salida.append(el('div','chatActions',ver,bajar))
    mensaje(t('Tu borrador está listo. No se ha presentado nada.','O teu borrador está listo. Non se presentou nada.'))
    ver.focus({preventScroll:true})
    salida.scrollIntoView({block:'nearest'})
  }
  selector.onchange=async()=>{
    const file=selector.files?.[0]
    if(!file)return
    vaciar()
    if(file.size>10*1024*1024){problema('size');return}
    const n=secuencia
    controles.append(quitar)
    mensaje(t('Comprobando el PDF en tu navegador…','Comprobando o PDF no teu navegador…'))
    iniciarTiempo()
    try{
      const bytes=await file.arrayBuffer()
      if(n!==secuencia)return
      worker=new Worker(new URL('./modelo-worker.mjs',import.meta.url),{type:'module'})
      worker.onerror=e=>{
        if(n!==secuencia)return
        e.preventDefault()
        vaciar()
        problema('worker')
      }
      worker.onmessage=({data})=>{
        if(n!==secuencia)return
        clearTimeout(temporizador)
        bloquear(false)
        if(data.error){
          if(!campos.size)vaciar()
          problema(data.error,data.key)
        }else if(data.lista)mostrar(data.lista)
        else if(data.pdf)ofrecer(data.pdf)
        else{vaciar();problema('invalid')}
      }
      worker.postMessage({file:bytes},[bytes])
    }catch{
      if(n===secuencia){vaciar();problema('worker')}
    }
  }
  return ()=>{vaciar();cuerpo.remove()}
}
