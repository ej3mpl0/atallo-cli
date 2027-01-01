import {copiarCampos,resposta} from './itinerario.mjs'
import {avisoAnexoMar} from './documentos.mjs'
import * as marGL from './gl-pesca-pdf.mjs'
import * as rioGL from './gl-rio-pdf.mjs'
import {entender,grupos,ejemplo,formato,limpiarTexto} from './pesca.mjs'
import {normal} from './motor.mjs'
import * as marPDF from './pesca-pdf.mjs'
import * as rioPDF from './rio-pdf.mjs'

const guia='https://ficheiros-web.xunta.gal/sede/procedementos/PE405A/SIPMAR-guia-rapida-cas.pdf'

export function conversacion({el,button,link,t,icon,result,ficha,home,detail,query,perfil,avisoPDF,canal,impresos,volverLista,copiarGuia,seguir}) {
  const d=entender(query)
  const personal={}, borrador={}, completado=new Set()
  let editar='',url='',pendiente=false,turno=0,terminado=false,demo=false,errorPDF=false
  const rio=()=>d.agua==='rio'
  const id=()=>rio()?'MT806A':'PE405A'
  const galego=()=>ficha(id()).lang==='gl'
  const archivo=()=>rio()?(galego()?rioGL:rioPDF):(galego()?marGL:marPDF)
  let idiomaPDF=''
  function usarPerfil(dato){
    if(demo||!dato||!Object.keys(dato).length)return
    for(const [k,v] of Object.entries(dato))if(!personal[k]&&!borrador[k])personal[k]=v
    const validos=archivo().validarDatos(personal)
    for(const [k,ks] of Object.entries(grupos)){
      if(ks.some(j=>personal[j])&&!ks.some(j=>borrador[j])&&!validos.some(err=>ks.includes(err.campo)))completado.add(k)
    }
    editar=''
    dibujar()
  }
  const continuar=(css='primary')=>{
    const ruta=canal(id()).ruta
    const label=rio()?t('Abrir la solicitud MT806A','Abrir a solicitude MT806A'):t('Continuar en SIPMAR','Continuar en SIPMAR')
    return link(ruta?label:'Ficha oficial',ruta||ficha(id()).url,css,'next')
  }
  const impreso=(clase='primary',revisado=false)=>demo?null:impresos.principal(ficha(id()),canal(id()),{
    datos:revisado?{...personal}:{},pesca:{...d},clase
  })
  const anexos=nodo=>{
    const info=impresos.requisitos(ficha(id()))
    if(info)nodo.append(info)
    const docs=impresos.anexos(ficha(id()),canal(id()))
    if(docs)nodo.append(docs)
  }
  const eleccion=()=>[rio()?t('Pesca fluvial','Pesca fluvial'):t('Superficie','Superficie'),
     d.renovacion?'Renovación':rio()?t('Primera licencia','Primeira licenza'):'Concesión',
     rio()?({'15 días':'15 días · A1','1 año':t('1 año · A','1 ano · A'),'2 años':t('2 años · A2','2 anos · A2')})[d.duracion]:d.mensual?'Mensual':'Anual',
     rio()?'':d.postal?'Postal':'Notifica.gal'].filter(Boolean).join(' · ')
  const h=(...args)=>el('p','chatNote',...args)
  const acciones=(...args)=>el('div','chatActions',...args)
  const volver=()=>button(t('Borrar y salir','Borrar e saír'),home,'textLink','close')
  const abrirFicha=()=>button(t('Ver requisitos','Ver requisitos'),()=>detail(id()),'textLink','list')
  const oficial=()=>link(t('Ficha oficial','Ficha oficial')+' · '+id(),ficha(id()).url,'textLink')
  function limpiarPDF(){
    ++turno
    if(url)URL.revokeObjectURL(url)
    url=''
    terminado=pendiente=errorPDF=false
  }
  function borrarRespuestas(){
    for(const origen of [borrador,personal])for(const k of Object.keys(origen))delete origen[k]
    completado.clear()
    demo=false
  }
  function cerrar(){
    limpiarPDF()
    borrarRespuestas()
    result.replaceChildren()
  }
  function preguntas(){
    const lista=[
      ['agua',t('¿Dónde quieres pescar?','Onde queres pescar?'),[
        ['mar',t('En el mar','No mar')],['rio',t('En río o embalse','No río ou nun encoro')]
      ],t('La licencia depende del lugar. Te ayudo a elegirla y a preparar los datos.','A licenza depende do lugar. Axúdoche a escollela e a preparar os datos.')]]
    if(!d.agua)return lista
    if(rio()){
      lista.push(['perfil',t('¿Cuál es tu caso?','Cal é o teu caso?'),[
        ['adulto',t('Cumplo esas condiciones','Cumpro esas condicións')],['otro',t('Es otro caso','É outro caso')]
      ],t('Puedo preparar una ficha para pesca fluvial con caña desde la orilla, sin reo ni salmón, si resides en Galicia, tienes de 19 a 64 años y no solicitas bonificaciones.','Podo prepararche unha ficha para pescar con cana desde a beira, agás se vas pescar reo ou salmón. Esta opción é para quen reside en Galicia, ten entre 19 e 64 anos e non solicita bonificacións.')])
    } else {
      lista.push(['tipo',t('¿Cómo vas a pescar en el mar?','Como vas pescar no mar?'),[
        ['superficie',t('En superficie','En superficie')],['sub',t('Pesca submarina','Pesca submarina')],['especial',t('Embarcación de 6.ª lista','Embarcación da sexta lista')]
      ],t('Si vas con caña desde la costa, elige superficie. Puedes completar el modelo PE405A aquí o entrar en SIPMAR para presentarlo en línea.','Se vas pescar con cana desde a costa, escolle «En superficie». Podes cubrir o modelo PE405A aquí ou entrar en SIPMAR para presentalo en liña.')])
    }
    lista.push(['renovacion',t('¿Es la primera vez que la solicitas?','É a primeira vez que a solicitas?'),[
      [false,t('Sí, es la primera','Si, é a primeira')],[true,t('Quiero renovarla','Quero renovala')]
    ],rio()?t('Prepararemos tus datos para la licencia de pesca fluvial MT806A.','Prepararemos os teus datos para a licenza de pesca fluvial MT806A.'):t('Para la licencia de superficie PE405A debes tener al menos 16 años.','Para a licenza de superficie PE405A debes ter polo menos 16 anos.')])
    if(!rio())lista.push(['mensual',t('¿Para cuánto tiempo la quieres?','Para canto tempo a queres?'),[
      [false,t('Un año','Un ano')],[true,t('Un mes','Un mes')]
    ]])
    if(rio())lista.push(['duracion',t('¿Cuánto tiempo quieres pescar?','Canto tempo queres pescar?'),[
      ['15 días','15 días · A1'],['1 año',t('Un año · A','Un ano · A')],['2 años',t('Dos años · A2','Dous anos · A2')]
    ]])
    else lista.push(['postal',t('¿Cómo quieres recibir las notificaciones?','Como queres recibir as notificacións?'),[
      [false,t('Por vía electrónica','Por vía electrónica')],[true,t('Por correo postal','Por correo postal')]
    ],t('La opción electrónica utiliza Notifica.gal. Elige la postal solo si puedes recibir cartas en tu domicilio y no estás obligado a usar la vía electrónica.','Por vía electrónica recibirás as notificacións en Notifica.gal. Escolle o correo postal só se podes recibir cartas no teu domicilio e non tes a obriga de usar a vía electrónica.')])
    return lista.concat([
      ['nombre',t('¿Cómo te llamas?','Como te chamas?'),null,t('Solo el nombre de pila. Puedes usar el autorrelleno del navegador. La identificación con Chave365 se hace después en la web de la Xunta.','Só o nome de pía. Podes deixar que o navegador cubra este campo. Máis adiante poderás identificarte con Chave365 na web da Xunta.')],
      ['apellidos',t('¿Y tus apellidos?','E os teus apelidos?'),null,t('Puedes dejar el documento de identidad en blanco y completarlo en la web oficial.','Podes deixar en branco o número do documento de identidade e escribilo despois na web oficial.')],
      ['domicilio',t('¿Cuál es tu domicilio?','Cal é o teu domicilio?'),null,!rio()&&d.postal?t('Si prefieres recibir las cartas en otra dirección, añade esa dirección en el apartado de notificaciones del modelo.','Se prefires recibir as cartas noutro enderezo, engádeo no apartado de notificacións do modelo.'):t('Rellena lo que quieras incluir en el PDF.','Cubre o que queiras incluír no PDF.')],
      ['contacto',t('¿Dónde te pueden avisar?','Como queres que te avisen?'),null,rio()?t('Puedes anotar tus datos de contacto en la ficha.','Podes anotar os teus datos de contacto na ficha.'):t('El correo y el móvil español se incluirán también en el apartado de avisos del borrador.','O enderezo de correo electrónico e o número de móbil español tamén figurarán na sección de avisos do borrador.')]
    ])
  }
  const etiquetas=()=>({
    agua:t('Lugar de pesca','Lugar de pesca'),tipo:t('Modalidad','Modalidade'),duracion:'Duración',perfil:t('Perfil','Perfil'),renovacion:t('Solicitud','Solicitude'),mensual:t('Duración','Duración'),postal:t('Notificaciones','Notificacións'),
    nombre:t('Nombre','Nome'),apellidos:t('Apellidos y documento','Apelidos e documento'),apellido1:t('Primer apellido','Primeiro apelido'),apellido2:t('Segundo apellido','Segundo apelido'),nif:t('NIF o NIE (opcional)','NIF ou NIE (opcional)'),domicilio:'Domicilio',
    tipoVia:t('Tipo de vía','Tipo de vía'),via:t('Nombre de la vía','Nome da vía'),numero:'Número',bloque:'Bloque',piso:t('Piso','Andar'),puerta:t('Puerta','Porta'),parroquia:'Parroquia',lugar:'Lugar',cp:t('Código postal','Código postal'),provincia:'Provincia',municipio:t('Municipio','Concello'),localidad:t('Localidad','Localidade'),contacto:'Contacto',telefono:'Teléfono',email:t('Correo electrónico','Correo electrónico')
  })
  const contestada=([k,,opts])=>opts?opts.some(([v])=>v===d[k]):completado.has(k)
  function respuesta([k,,opts],ver=false){
    if(k==='renovacion')return d.renovacion?t('Renovación','Renovación'):t('Primera solicitud','Primeira solicitude')
    if(opts)return opts.find(([v])=>d[k]===v)?.[1]
    const campos=grupos[k].filter(key=>personal[key])
    if(!campos.length)return t('Pendiente','Pendente')
    if(!ver&&k!=='nombre')return el('span','chatAnswered',etiquetas()[k],icon('tick',16),
      el('span','visuallyHidden',t('Con datos','Con datos')))
    return campos.map(key=>key==='nif'&&!ver?'••••':personal[key]).join(k==='apellidos'?' ':' · ')
  }
  function corregir(k){
    limpiarPDF()
    editar=k
    dibujar()
  }
  function elegir(k,v,extra={}){
    if(['agua','tipo','perfil'].includes(k)&&d[k]!==undefined&&v!==d[k]){
      if(!demo&&[...Object.values(personal),...Object.values(borrador)].some(Boolean)&&
        !window.confirm(t('Al cambiar de licencia se borrarán las respuestas de esta solicitud. Podrás volver a usar tu perfil. ¿Continuar?','Ao mudar de licenza borraranse as respostas desta solicitude. Poderás volver usar o perfil. Continuar?')))return
      borrarRespuestas()
      delete d.renovacion
      delete d.duracion
      delete d.postal
      delete d.tipo
      delete d.perfil
      delete d.mensual
    }
    limpiarPDF()
    d[k]=v
    for(const [key,val] of Object.entries(extra))if(d[key]===undefined)d[key]=val
    editar=''
    dibujar()
  }
  function opciones(nodo,[k,,opts]){
    const respuestas=el('div','quickReplies')
    for(const [v,label] of opts){
      const b=button(label,()=>elegir(k,v),'answer')
      if(d[k]===v)b.classList.add('chosen')
      respuestas.append(b)
    }
    if(!rio()&&k==='renovacion')respuestas.append(button(t('Tengo menos de 16','Teño menos de 16 anos'),()=>elegir('edad',15),'answer'))
    const form=el('form','chatInput'), campo=el('input')
    campo.type='text'
    campo.autocomplete='off'
    campo.maxLength=180
    campo.placeholder=t('O escribe tu respuesta…','Ou escribe a túa resposta…')
    campo.setAttribute('aria-label',t('Tu respuesta','A túa resposta'))
    const enviar=el('button','sendText',icon('up',22))
    enviar.setAttribute('aria-label',t('Responder','Responder'))
    const aviso=el('p','chatError')
    aviso.setAttribute('role','status')
    form.append(campo,enviar)
    form.onsubmit=e=>{
      e.preventDefault()
      const s=normal(campo.value)
      if(!s)return
      if(/^(borrar|salir|sair|cancelar)$/.test(s))return home()
      if(/\b(chave365|chave|autorrelleno|autocompleta|identifico|identificarme|contrasena|contrasinal)\b/.test(s)){
        aviso.className='chatHint'
        aviso.textContent=t('Identifícate solo en la Xunta. Aquí puedes preparar el PDF sin iniciar sesión. Atallo no recibe tus datos de Chave365.','Identifícate só na Xunta. Aquí podes preparar o PDF sen iniciar sesión. Atallo non recibe os teus datos de Chave365.')
        campo.value=''
        return
      }
      if(/\b(cuesta|costa a licenza|prezo|precio|tarifa|tasas?|pago)\b/.test(s)&&d.agua){
        aviso.className='chatHint'
        aviso.replaceChildren(rio()?link(t('Consulta la tabla de tasas vigente de la Xunta','Consulta a táboa de taxas vixente da Xunta'),'https://cazaepescafluvial.xunta.gal/w_xescop/codigos-importes'):t('Para superficie verás la tasa en SIPMAR antes de pagar. Crear el PDF aquí no tiene coste.','Se escolles a modalidade de superficie, verás a taxa en SIPMAR antes de pagar. Crear o PDF aquí é de balde.'))
        campo.value=''
        return
      }
      if(resposta(s)==='sede'&&!/^(online|por internet)$/.test(s)){
        aviso.className='chatHint'
        aviso.replaceChildren(d.agua
          ?(rio()?t('Termina en la sede de la Xunta. Revisa la clase de licencia, la tasa y los anexos, firma y guarda el justificante.','Remata na sede da Xunta. Revisa a clase de licenza, a taxa e os anexos, asina e garda o xustificante.'):t('Termina en SIPMAR. Revisa la modalidad y la tasa antes de firmar y enviar. Guarda el justificante.','Remata en SIPMAR. Revisa a modalidade e a taxa antes de asinar e enviar. Garda o xustificante.'))
          :t('Elige mar o río y te indicaré dónde terminar. Aquí puedes preparar el PDF sin identificarte.','Escolle mar ou río e indicareiche onde rematar. Aquí podes preparar o PDF sen identificarte.'))
        if(d.agua&&!demo)aviso.append(' ',oficial())
        campo.value=''
        return
      }
      aviso.className='chatError'
      const r=entender(s)
      if(k==='renovacion'&&/^(si|si es la primera|si e a primeira|no|non)$/.test(s))r.renovacion=/^(no|non)$/.test(s)
      if(k==='perfil'&&/^(si|cumplo|cumpro|no|non|otro|outro)$/.test(s))r.perfil=/^(si|cumplo|cumpro)$/.test(s)?'adulto':'otro'
      if(k==='duracion'&&/^(15|quince|1|un|2|dos|dous)$/.test(s))r.duracion=/15|quince/.test(s)?'15 días':/1|un/.test(s)?'1 año':'2 años'
      if(k==='tipo'&&/\b(cana|orilla|beira|anz[u]?elo)\b/.test(s)&&!r.tipo)r.tipo='superficie'
      if(k==='postal'&&/^(?:digital|electronica|electronicamente|online|telematica|internet|dixital)$/.test(s))r.postal=false
      if(k==='postal'&&/^(por )?(correo|correo postal|a casa)$/.test(s))r.postal=true
      if(k==='renovacion'&&r.edad<16&&!rio())return elegir('edad',r.edad)
      if(r[k]===undefined){
        aviso.textContent=t('No he podido identificar la opción. Elige una de las respuestas de arriba.','Non entendín a resposta. Escolle unha das opcións de arriba.')
        return
      }
      elegir(k,r[k],r)
    }
    nodo.append(respuestas,form,aviso)
  }

  function datos(nodo,k){
    const labels=etiquetas()
    const auto={nombre:'given-name',cp:'postal-code',provincia:'address-level1',municipio:'address-level2',email:'email',telefono:'tel'}
    const form=el('form','chatFields '+k), campos=el('div','fieldGrid'), inputs={}
    const opcionales=el('details','extraFields',el('summary','',t('Añadir piso, puerta, bloque, parroquia o lugar','Engadir andar, porta, bloque, parroquia ou lugar')))
    const otros=el('div','fieldGrid')
    opcionales.append(otros)
    for(const key of grupos[k]){
      const input=el('input')
      inputs[key]=input
      input.type=key==='email'?'email':key==='telefono'?'tel':'text'
      input.autocomplete=auto[key]||'off'
      input.id='pesca-'+key
      input.value=borrador[key]??personal[key]??''
      input.maxLength=key==='cp'?5:120
      if(key==='cp')input.inputMode='numeric'
      if(key==='nombre')input.placeholder=t('Tu nombre','O teu nome')
      if(key==='tipoVia')input.placeholder='Rúa'
      if(key==='telefono')input.placeholder=t('Móvil o fijo','Móbil ou fixo')
      if(key==='nif'||key==='email'){input.spellcheck=false;input.autocapitalize='none'}
      input.oninput=()=>{borrador[key]=input.value;input.removeAttribute('aria-invalid')}
      const label=el('label','c-'+key,el('span','',labels[key]),input)
      if(['piso','puerta','bloque','parroquia','lugar'].includes(key)){
        otros.append(label)
        if(input.value)opcionales.open=true
      }else campos.append(label)
    }
    const error=el('p','chatError')
    error.setAttribute('role','alert')
    const seguir=el('button','primary',editar?t('Guardar cambios','Gardar cambios'):t('Continuar','Continuar'),icon('next'))
    const barra=acciones(seguir,button(t('Dejar en blanco','Deixar en branco'),()=>{
      for(const field of grupos[k])delete personal[field]
      completar()
    },'textLink'))
    const completar=()=>{
      for(const field of grupos[k])delete borrador[field]
      completado.add(k)
      editar=''
      dibujar()
    }
    function marcar(key,msg){
      const inp=inputs[key]||inputs.telefono
      if(otros.contains(inp))opcionales.open=true
      inp.setAttribute('aria-invalid','true')
      inp.focus()
      error.textContent=msg
    }
    form.onsubmit=e=>{
      e.preventDefault()
      const nuevos={}
      for(const [key,input] of Object.entries(inputs)){
        const val=limpiarTexto(key,input.value)
        if(!formato(key,val))return marcar(key,t('Revisa el campo «','Revisa o campo «')+labels[key]+'».')
        nuevos[key]=val
      }
      const invalid=archivo().validarDatos(nuevos).find(({campo})=>inputs[campo]||(campo==='movil'&&inputs.telefono))
      if(invalid)return marcar(invalid.campo,t(invalid.mensaje,'Revisa a lonxitude e os caracteres do campo marcado.'))
      Object.assign(personal,nuevos)
      completar()
    }
    form.append(campos)
    if(k==='domicilio')form.append(opcionales)
    form.append(error,barra)
    nodo.append(form)
    if(k==='nombre'&&!demo&&!Object.values(personal).some(Boolean)){
      if(perfil.completo())nodo.append(button(t('Usar los datos de mi perfil','Usar os datos do meu perfil'),()=>usarPerfil(perfil.leer()),'exampleLink','user'))
      nodo.append(button(t('Probar con datos de ejemplo','Probar con datos de exemplo'),usarEjemplo,'exampleLink','file'))
      nodo.append(el('details','paper direct',el('summary','',t('Prefiero identificarme en la Xunta','Prefiro identificarme na Xunta')),
        h(t('Puedes saltarte el PDF. Abre el formulario oficial, identifícate allí y completa solo lo que falte. Atallo no envía tus respuestas ni recibe datos de Chave365.','Podes continuar sen crear o PDF. Abre o formulario oficial, identifícate alí e completa só o que falte. Atallo non envía as túas respostas nin recibe datos de Chave365.')),
        el('p','testNote',eleccion()),acciones(continuar())))
    }
  }
  function usarEjemplo(){
    for (const key of Object.keys(borrador))delete borrador[key]
    Object.assign(personal,ejemplo)
    for(const k of Object.keys(grupos))completado.add(k)
    demo=true
    editar=''
    dibujar()
  }
  function resumen(lista){
    const tabla=el('div','chatSummary')
    for(const q of lista){
      const k=q[0], valor=respuesta(q,true)
      const editarBoton=button(t('Editar','Editar'),()=>corregir(k),'textLink')
      editarBoton.setAttribute('aria-label','Editar '+etiquetas()[k].toLowerCase())
      tabla.append(el('div','summaryLine',el('span','small',etiquetas()[k]),el('strong','',valor),editarBoton))
    }
    return tabla
  }
  async function generar(){
    if(pendiente)return
    idiomaPDF=ficha(id()).lang
    pendiente=true
    errorPDF=false
    const n=++turno, fluvial=rio()
    dibujar(false)
    try{
      const response=await fetch('./'+(galego()?'gl-':'')+(fluvial?'rio-base.bin':'pesca-base.bin'),{mode:'same-origin',credentials:'same-origin'})
      if(!response.ok)throw Error('Plantilla')
      const base=new Uint8Array(await response.arrayBuffer())
      if(n!==turno)return
      const bytes=await archivo().rellenar(base,{...personal,renovacion:d.renovacion,mensual:d.mensual,postal:d.postal,duracion:d.duracion,demo})
      if(n!==turno)return
      url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}))
      terminado=true
    }catch{if(n===turno)errorPDF=true}
    finally{if(n===turno){pendiente=false;dibujar()}}
  }
  function revision(nodo,lista){
    if(demo)nodo.append(el('div','testNote',t('Prueba con datos ficticios. El PDF quedará marcado como simulación.','Proba con datos ficticios. O PDF quedará marcado como simulación.')))
    nodo.append(h(rio()?t('Voy a preparar una ficha para que tengas los datos a mano al rellenar la solicitud MT806A.','Vou preparar unha ficha para teres os datos á man ao cubrir a solicitude MT806A.'):t('Voy a rellenar una copia en castellano del modelo PE405A. Lo que falte se quedará en blanco.','Vou cubrir unha copia en galego do modelo PE405A. O que falte quedará en branco.')))
    if(!rio())nodo.append(h(t('La solicitud de superficie es para personas de 16 años o más.','A licenza de pesca en superficie é para persoas de 16 anos ou máis.')))
    nodo.append(resumen(lista),avisoPDF())
    const baleiros=['nombre','apellido1','nif','via','cp','municipio','provincia','email','telefono'].filter(key=>!personal[key]).map(key=>etiquetas()[key])
    if(baleiros.length)nodo.append(el('p','small pendentes',t('Quedan en blanco · ','Quedan en branco · ')+baleiros.join(', ')+t('. Comprueba cuáles debes completar en el formulario oficial.','. Comproba cales debes completar no formulario oficial.')))
    if(errorPDF)nodo.append(el('p','chatError',t('No se pudo crear el PDF. Revisa los datos o vuelve a intentarlo.','Non se puido crear o PDF. Revisa os datos ou téntao de novo.')))
    const generarBtn=button(pendiente?t('Preparando…','Preparando…'):demo?t('Crear mi PDF','Crear o meu PDF'):rio()?t('Crear ficha de apoyo','Crear ficha de apoio'):t('Crear borrador','Crear borrador'),generar,demo||rio()?'primary':'secondary','file')
    generarBtn.disabled=pendiente
    if(!demo)nodo.append(h(rio()
      ?t('La Xunta genera el impreso MT806A en su web. Puedes usar tu ficha como referencia.','A Xunta xera o impreso MT806A na súa web. Podes usar a ficha como referencia.')
      :t('Para imprimir, completa el modelo con estos datos. Para presentar en línea, rellena el formulario de SIPMAR. No se transfieren tus respuestas.','Para imprimir, completa o modelo con estes datos. Para presentar en liña, cubre o formulario de SIPMAR. Non se transfiren as túas respostas.')))
    nodo.append(acciones(!demo&&!rio()?impreso('primary',true):null,generarBtn,button(t('Borrar datos','Borrar datos'),home,'textLink')))
    if(!demo){
      nodo.append(acciones(continuar('secondary'),rio()?impreso('textLink'):null))
      const campos=Object.values(grupos).flat().filter(k=>personal[k]).map(k=>({nombre:etiquetas()[k],valor:personal[k]}))
      if(campos.length)nodo.append(copiarCampos({el,button,t},campos))
      anexos(nodo)
    }
  }
  function pasos(nodo){
    const ver=el('a','primary',t('Ver PDF','Ver PDF'))
    ver.href=url
    ver.target='_blank'
    ver.rel='noopener noreferrer'
    const descarga=el('a','secondary',icon('file'),t('Descargar PDF','Descargar PDF'))
    descarga.href=url
    descarga.download='Atallo-'+id()+(demo?t('-ejemplo','-exemplo'):'-borrador')+'.pdf'
    nodo.append(h(t('No se ha presentado nada. ','Non se presentou nada. ')+(demo?t('Es un ejemplo con datos ficticios. Aquí termina la prueba.','É un exemplo con datos ficticios. Aquí remata a proba.'):t('Guarda este documento como referencia. Si lo descargas, quedará una copia en tu dispositivo.','Garda este documento como referencia. Se o descargas, quedará unha copia no teu dispositivo.'))))
    nodo.append(avisoPDF(),acciones(ver,descarga,button(t('Revisar datos','Revisar datos'),()=>{limpiarPDF();dibujar()},'textLink')))
    const instruccion=rio()?[
      t('Abre la solicitud MT806A de la sede electrónica.','Abre a solicitude MT806A da sede electrónica.'),
      t('Identifícate, revisa tus datos y elige la clase ','Identifícate, revisa os datos e escolle a clase ')+({'15 días':'A1','1 año':'A','2 años':'A2'})[d.duracion]+'.',
      t('Revisa la tasa y adjunta el justificante de pago que corresponda. Si decides presentarla, firma y guarda el justificante de registro.','Revisa a taxa e achega o xustificante de pagamento que corresponda. Se decides presentala, asina e garda o xustificante de rexistro.')
    ]:[
      t('Entra en SIPMAR con Chave365 o certificado digital.','Entra en SIPMAR con Chave365 ou certificado dixital.'),
      t('Elige «Superficie» y después ','Escolle «Superficie» e despois ')+(d.renovacion?'«Renovación»':'«Concesión»')+t('. Revisa los datos que aparezcan y completa lo que falte.','. Revisa os datos que aparezan e completa o que falte.'),
      t('Si decides presentarla, paga la tasa desde el botón «€» del formulario. Pulsa «Continuar» hasta llegar a «Firmar y enviar».','Se decides presentala, paga a taxa no botón «€» do formulario. Preme «Continuar» ata chegar a «Asinar e enviar».'),
      t('Guarda el justificante. Podrás descargar la licencia en «Mi sede».','Garda o xustificante. Poderás descargar a licenza en «A miña sede».')
    ]
    const pasos=el(demo?'details':'section','handoff',el(demo?'summary':'h3','',demo?t('¿Cómo se haría de verdad?','Como presento a solicitude?'):t('Cómo terminar en la Xunta','Como rematar o trámite na Xunta')))
    pasos.append(el('p','testNote',eleccion()),h(t('Atallo no transfiere tus datos. Usa el PDF como guía, sin adjuntarlo.','Atallo non transfire os teus datos. Usa o PDF como guía, sen achegalo.')),el('ol','',...instruccion.map(s=>el('li','',s))))
    if(!demo){
      pasos.append(acciones(continuar(),impreso('secondary',true),rio()?oficial():link(t('Guía de la Xunta','Guía da Xunta'),t(guia,'https://ficheiros-web.xunta.gal/sede/procedementos/PE405A/SIPMAR-guia-rapida-gal.pdf'),'textLink')))
      const papel=el('details','paper',el('summary','',t('Prefiero hacerlo en papel','Prefiro facelo en papel')))
      const notaMar=!rio()&&avisoAnexoMar(canal(id()).hash,t)
      if(notaMar)papel.append(h(notaMar))
      if(rio())papel.append(h(t('Abre «Tramitar presencialmente» en la ficha. Completa el modelo, descarga el PDF para impresión, fírmalo y preséntalo con los documentos que indique la Xunta.','Na ficha, escolle «Tramitar presencialmente». Cubre o modelo, descarga o PDF e imprímeo. Asina o impreso e preséntao cos documentos que indique a Xunta.')),oficial())
      else papel.append(h(t('Si puedes tramitar en papel, completa y firma el modelo oficial. Preséntalo en un registro con el justificante de la tasa y los documentos que indique la ficha.','Se podes facer o trámite en papel, cubre e asina o modelo oficial. Preséntao nun rexistro co xustificante do pagamento da taxa e os documentos que indique a ficha.')),acciones(canal(id()).modelo?link(t('Modelo en blanco','Modelo en branco'),canal(id()).modelo,'textLink'):null,link(t('Buscar oficina','Buscar oficina'),'https://012.xunta.gal/servizos-destacados/oficinas-de-atencion','textLink'),oficial()))
      const campos=Object.values(grupos).flat().filter(k=>personal[k]).map(k=>({nombre:etiquetas()[k],valor:personal[k]}))
      if(campos.length)pasos.append(copiarCampos({el,button,t},campos))
      pasos.append(papel)
      anexos(pasos)
    }
    nodo.append(pasos,acciones(button(t('Borrar y terminar','Borrar e rematar'),home,'secondary')))
  }
  function dibujar(mover=true){
    if((pendiente||terminado)&&idiomaPDF!==ficha(id()).lang)limpiarPDF()
    const lista=preguntas()
    const actual=lista.find(q=>q[0]===editar)||lista.find(q=>!contestada(q))
    const [k,prompt,opts,nota]=actual||[]
    const previas=lista.slice(0,actual?lista.indexOf(actual):lista.length).filter(contestada)
    const fuera=!editar&&((rio()&&d.perfil==='otro')||(!rio()&&d.agua&&d.tipo&&d.tipo!=='superficie'))
    const menor=!editar&&d.agua==='mar'&&d.edad<16&&d.tipo
    const titulo=el('div','chatTop',el('span','chatTopic',icon('fish',21),t('Licencia de pesca','Licenza de pesca')),
      !demo&&d.agua?seguir?.(id()):null,volver())
    const chat=el('article','chatThread',titulo)
    if(volverLista)chat.append(button(t('Volver a resultados','Volver aos resultados'),volverLista,'textLink','list'))
    if(!terminado&&actual&&!menor&&!fuera){
      const linea=el('div','chatProgress',el('span'))
      linea.firstChild.style.width=Math.round(100*(previas.length+1)/(d.agua?lista.length+1:10))+'%'
      chat.append(linea)
      const historial=el('div','chatHistory')
      const par=([clave,pregunta],ultima=false)=>{
        const preguntar=el('p','small',pregunta)
        const contestar=button(respuesta(lista.find(q=>q[0]===clave)),()=>corregir(clave),'chatMine')
        contestar.title=t('Cambiar respuesta','Cambiar resposta')
        return el('div',ultima?'lastPair':'olderPair',preguntar,contestar)
      }
      const primera=el('div','chatMine',query||t('Quiero pescar','Quero pescar'))
      if(previas.length===0)historial.append(primera)
      else{
        const anteriores=el('details','historyFold',el('summary','',t('Ver conversación','Ver conversa')),primera,...previas.slice(0,-1).map(q=>par(q)))
        historial.append(anteriores,par(previas.at(-1),true))
      }
      chat.append(historial)
    }
    const panel=el('div','chatPanel')
    const nombre=el('div','who',el('img'),'Atallo')
    nombre.firstChild.src='marca.svg'
    nombre.firstChild.alt=''
    const encabezado=el('h2','chatHeading')
    encabezado.tabIndex=-1
    panel.append(nombre,encabezado)
    if(menor||fuera){
      const exento=menor&&d.tipo==='superficie'
      encabezado.textContent=exento?t('No necesitas esta licencia.','Non precisas esta licenza.'):menor&&d.tipo==='sub'?t('La edad mínima es de 16 años.','A idade mínima é de 16 anos.'):t('Vamos a tu trámite.','Imos ao teu trámite.')
      panel.append(h(exento?t('Para pescar en superficie en el mar, si tienes menos de 16 años basta con poder acreditar tu edad cuando te lo pidan.','Se tes menos de 16 anos e vas pescar en superficie no mar, abonda con que poidas acreditar a túa idade cando cho pidan.'):menor&&d.tipo==='sub'?t('La licencia de pesca submarina exige haber cumplido 16 años.','Para pedir a licenza de pesca submarina tes que ter feitos os 16 anos.'):t('Esta modalidad tiene otros requisitos. Puedes consultarlos antes de introducir datos personales.','Esta modalidade ten outros requisitos. Podes consultalos antes de introducir datos persoais.')))
      if(!menor&&!demo){
        panel.append(acciones(impreso(),continuar('secondary')))
        anexos(panel)
      }
      panel.append(acciones(oficial(),abrirFicha(),button(t('Cambiar respuesta','Cambiar resposta'),()=>{delete d.edad;corregir(rio()?'perfil':'tipo')},'secondary')))
    }else if(terminado){
      encabezado.textContent=demo?t('Tu ejemplo está listo.','O teu exemplo está listo.'):rio()?t('Tu ficha está lista.','A túa ficha está lista.'):t('Tu borrador está listo.','O teu borrador está listo.')
      pasos(panel)
    }else if(!actual){
      encabezado.textContent=t('¿Está todo bien?','Está todo ben?')
      revision(panel,lista)
    }else{
      encabezado.textContent=prompt
      if(nota)panel.append(h(nota))
      if(opts)opciones(panel,actual)
      else datos(panel,k)
      if(!demo&&d.agua&&opts&&k!=='agua'&&!(d.edad<16)){
        panel.append(acciones(impreso('secondary'),continuar('textLink'),copiarGuia(ficha(id()))))
        const info=impresos.requisitos(ficha(id()),'audience')
        if(info)panel.append(info)
      }
    }
    chat.append(panel)
    if(!terminado)chat.append(el('p','localNote',icon('lock',16),t('Atallo prepara el PDF en este navegador. No escribas contraseñas ni códigos SMS.','Atallo prepara o PDF neste navegador. Non escribas contrasinais nin códigos SMS.')))
    result.replaceChildren(chat)
    if(mover){
      encabezado.focus({preventScroll:true})
      window.scrollTo(0,0)
    }
  }
  return {dibujar,cerrar,id,perfilActualizado(dato){if(!terminado&&!pendiente&&!demo&&result.querySelector('.chatFields.nombre'))usarPerfil(dato)}}
}
