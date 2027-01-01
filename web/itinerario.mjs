import { normal, situacion, procedencia } from './motor.mjs'
import { avisoAnexoMar, documentos, idModelo } from './documentos.mjs'
import { botonPrazos } from './calendario.mjs'
import { accionExpediente, destinoConsulta } from './orientacion.mjs'

// A guía e as canles cambian entre convocatorias, mesmo co mesmo código.
export function resolver(f,reg,extra,hoxe,hora){
  const coincide=!!(reg&&reg.id===f.id&&extra&&extra.year===reg.year&&extra.pub===reg.pub)
  const info=coincide?extra[f.lang]:null
  const seguro=s=>{
    try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}
  }
  const {pasado,futuro,pendiente}=situacion(reg,hoxe,hora)
  const poliza=f.id==='MR443A'&&reg?.year==='2026'
  const activo=!pasado&&!futuro&&!poliza&&!pendiente
  const ruta=activo?seguro(f.startUrl)||seguro(info?.serviceUrl):''
  // Antes da apertura só se ofrecen os ficheiros públicos da fase inicial,
  // se o índice verifica as mesmas datas. Nunca se activa a presentación.
  const prazo=extra?.documentos?.schedule
  const anunciado=coincide&&futuro&&!pendiente&&!pasado&&!poliza&&
    prazo?.start===reg.start&&prazo?.end===reg.end
  const docs=documentos(reg,(activo||anunciado)&&coincide?extra:null,f.lang)
  if(anunciado){
    docs.impreso=''
    docs.anexos=docs.anexos.filter(a=>!a.later&&a.format!=='web')
    if(!docs.anexos.includes(docs.copia))docs.copia=null
  }
  return {...docs,pasado,futuro,poliza,pendiente,ruta,oficina:activo&&coincide&&!!extra.paper,modelo:activo&&idModelo(info?.formUrl)?info.formUrl:'',guia:seguro(info?.guideUrl),
    sede:!!ruta&&new URL(ruta).hostname==='sede.xunta.gal',organo:info?.agency||'',tipo:info?.type||''}
}
export function sensible(q){
  if(/(?:\b\d{8}[a-z]\b|\b[xyz]\d{7}[a-z]\b|@\w+\.|\b\d{5,}\b|\b(?:clave|chave|contrasinal|contrase[nñ]a|pin|c[oó]digo sms)\s*(?:[:=]|(?:es|é)\s+\S+)|\b(?:sms|pin)\s+\d{3,}\b)/i.test(q))return true
  // «Plan 2022-2025» é o nome dun programa público. Non facer a mesma
  // excepción para números soltos, referencias de expediente ou teléfonos.
  const plan=/\b(?:plan(?: estatal)?(?: (?:para el acceso a la |para o acceso á |de )?(?:vivenda|vivienda|alquiler|alugueiro|aluguer|alugamento))?|pepac|programaci[oó]n) (20\d\d) *[-–] *(20\d\d)\b(?![ .(),–-]*\d)/gi
  const texto=q.replace(plan,(nome,a,b)=>b-a>0&&b-a<=10?'plan':nome)
  return /(?:\d[ .(),–-]*){7}/.test(texto)
}

export function resposta(q){
  const x=normal(q)
  if(/\b(prazo|plazo|caduca|pecha|data limite|fecha limite|cando|cuando|ata cando|hasta cuando|abert\w*|abiert\w*)\b/.test(x))return 'prazo'
  if(/\b(recuperar|recupero|presentados|presentadas|carpeta|perfil|autocompletar|autorrelleno|reutilizar|meus datos|mis datos)\b/.test(x))return 'perfil'
  if(/\b(que|cales|cuales|cantos|cuantos)\s+(?:outros? |otros? )?(papeis|papeles|document\w*|anexos?|requisitos?)\b/.test(x))return 'lista'
  if(/\b(chave365|chave|clave|acceso|identific\w*|asina\w*|sinatura\w*|firm\w*|present(ar|o|ase|amos|acion)\w*|entreg(ar|o|a)\w*|envi(ar|o|amos)\w*|rexistr\w*|registr\w*|tramitar|onde|donde|online|en lina|en linea|presencial\w*|en papel|xustificante|justificante)\b/.test(x))return 'sede'
  if(/\b(pdf|modelo|formulario)\b/.test(x)&&/\b(teno|tengo|abrir|subir|cubrir|cubre|cubreme|encher|rellen\w*|completar|editable|en branco|en blanco|oficial)\b/.test(x))return 'modelo'
  if(/\b(papeis|papeles|document\w*|requisitos?|pasos?|achegar|adjuntar|anexos?|preciso|necesito|preparar|precisa|paso a paso)\b/.test(x))return 'lista'
  if(/\b(quen|quien\w*|destinatari\w*|solicitantes?|beneficiari\w*|podo|puedo)\b/.test(x))return 'persoas'
  if(/\b(taxas?|tasas?|pagamentos?|pago|pagar|custa|cuesta|prezo|precio|custo|coste)\b/.test(x))return 'taxas'
  if(/\b(pdf|modelo|formulario|cubrir|rellenar|borrador|descargar)\b/.test(x))return 'datos'
  if(/\b(inicio|salir|sair|borrar|nova consulta|nueva consulta)\b/.test(x))return 'inicio'
  return ''
}

export function comoRematar(f,c,t){
  if(!f.official)return f.steps
  if(c.pasado||c.futuro)return [
    t('El plazo indicado no está abierto.','O prazo indicado non está aberto.'),
    t('Consulta las fechas y la convocatoria vigente en la ficha oficial antes de continuar.','Consulta as datas e a convocatoria vixente na ficha oficial antes de continuar.')
  ]
  if(c.poliza)return [
    t('Comprueba en la ficha las condiciones y los plazos del seguro agrario.','Comproba na ficha as condicións e os prazos do seguro agrario.'),
    t('Si se cumplen, formalizar la póliza puede contar como solicitud de ayuda. Comprueba qué documentación debes conservar.','Se se cumpren, formalizar a póliza pode contar como solicitude de axuda. Comproba que documentación debes conservar.')
  ]
  if(c.sede)return [
    t('Abre la solicitud en la sede e identifícate con un método admitido.','Abre a solicitude na sede e identifícate cun método admitido.'),
    t('Rellena el formulario de la sede. Puedes guardarlo en «Borradores». El PDF para imprimir no sustituye al formulario en línea.','Cubre o formulario da sede. Podes gardalo en «Borradores». O PDF para imprimir non substitúe o formulario en liña.'),
    t('Adjunta los documentos que te pidan. Revisa cada PDF y las declaraciones antes de firmar y presentar.','Achega os documentos que che pidan. Revisa cada PDF e as declaracións antes de asinar e presentar.'),
    t('Guarda el justificante de registro. Puedes consultarlo en «Mi sede» → «Expedientes».','Garda o xustificante de rexistro. Podes consultalo en «A miña sede» → «Expedientes».')
  ]
  if(f.id==='PE405A'&&c.ruta&&new URL(c.ruta).hostname==='sipmar.xunta.gal')return [
    t('Entra en sipmar.xunta.gal e identifícate. Elige la modalidad y completa la solicitud en SIPMAR.','Entra en sipmar.xunta.gal e identifícate. Escolle a modalidade e cubre a solicitude en SIPMAR.'),
    t('Para superficie paga desde «€» en el propio formulario. Para otras modalidades, revisa si debes adjuntar el justificante.','Para superficie paga desde «€» no propio formulario. Para outras modalidades, revisa se debes achegar o xustificante.'),
    t('Continúa hasta firmar y enviar. Guarda el justificante de registro. El pago por sí solo no presenta la solicitud.','Continúa ata asinar e enviar. Garda o xustificante de rexistro. O pagamento por si só non presenta a solicitude.'),
    c.modelo&&avisoAnexoMar(c.hash,t)
  ].filter(Boolean)
  if(c.ruta)return [
    t('Abre el servicio en ','Abre o servizo en ')+new URL(c.ruta).hostname+t(' y localiza el trámite ',' e localiza o trámite ')+f.id+'.',
    t('Identifícate si te lo pide. Completa el formulario y añade los documentos que indique el portal.','Identifícate se o portal cho pide. Cubre o formulario e achega os documentos que se indiquen.'),
    t('Revisa los datos y cada PDF. Sigue las indicaciones del portal para terminar y guarda el justificante si lo emite.','Revisa os datos e cada PDF. Segue as indicacións do portal para rematar e garda o xustificante se o emite.')
  ]
  if(c.modelo)return [
    t('Abre el modelo oficial en blanco. Descárgalo y completa los campos que te correspondan.','Abre o modelo oficial en branco. Descárgao e completa os campos que che correspondan.'),
    t('Revisa todas las páginas y reúne los anexos que indique la ficha.','Revisa todas as páxinas e reúne os anexos que indique a ficha.'),
    t('Comprueba en la ficha dónde y cómo entregarlo. Si puedes hacerlo en papel, lleva el modelo firmado y los anexos al registro indicado. Guarda el justificante.','Comproba na ficha onde e como entregalo. Se podes facelo en papel, leva o modelo asinado e os anexos ao rexistro indicado. Garda o xustificante.')
  ]
  return [
    t('Abre la ficha oficial y comprueba el plazo, los destinatarios y el canal de presentación.','Abre a ficha oficial e comproba o prazo, os destinatarios e a canle de presentación.'),
    t('Reúne la documentación indicada y sigue el procedimiento de la ficha. Guarda el justificante si se emite.','Reúne a documentación indicada e segue o procedemento da ficha. Garda o xustificante se se emite.')
  ]
}

export function pasos(f,canle,t){
  if(!f.official)return f.steps
  const fin=comoRematar(f,canle,t)
  // Só listas revisadas para a fase previa. Non anticipar os pasos de envío.
  if(canle.futuro&&!canle.pasado&&!canle.pendiente&&f.canPrepareAhead)return f.steps
  if(canle.pasado||canle.futuro)return [...fin,
    t('Verifica que los requisitos siguen vigentes.','Verifica que os requisitos seguen vixentes.'),
    t('Descarga los modelos de la convocatoria vigente.','Descarga os modelos da convocatoria vixente.')
  ]
  if(f.guided)return f.steps
  const dirixido=(f.audience.length?t('Comprueba si perteneces a estos grupos','Comproba se pertences a estes grupos')+' · '+f.audience.join(', ')+'. ':t('Comprueba a quién va dirigido. ','Comproba a quen se dirixe. '))+f.period
  const requisitos=t('Revisa «Requisitos y documentación» de la ficha ','Revisa «Requisitos e documentación» da ficha ')+f.id+'.'
  const metade=Math.ceil(fin.length/2)
  return [dirixido,requisitos,fin.slice(0,metade).join(' '),fin.slice(metade).join(' ')]
}

export function copiarCampos({el,button,t},campos){
  if(!campos.length)return null
  const seccion=el('details','paper',el('summary','',t('Copiar datos para el formulario','Copiar datos para o formulario')))
  seccion.append(el('p','chatNote',t('Elige el dato que necesites. Se copiará al portapapeles de tu dispositivo.','Escolle o dato que precises. Copiarase no portapapeis do teu dispositivo.')))
  for(const {nombre,valor:dato} of campos){
    const valor=el('strong','',dato)
    const copiar=button(t('Copiar','Copiar'),async()=>{
      try{
        await navigator.clipboard.writeText(valor.textContent)
        copiar.textContent=t('Copiado','Copiado')
        setTimeout(()=>{copiar.textContent=t('Copiar','Copiar')},1800)
      }catch{
        const rango=document.createRange()
        rango.selectNodeContents(valor)
        window.getSelection()?.removeAllRanges()
        window.getSelection()?.addRange(rango)
        copiar.textContent=t('Copia la selección','Copia a selección')
      }
    },'textLink','copy')
    copiar.setAttribute('aria-live','polite')
    copiar.setAttribute('aria-label','Copiar '+nombre.toLowerCase())
    seccion.append(el('div','summaryLine',el('span','small',nombre),valor,copiar))
  }
  return seccion
}

export function conversaTramite({id,ficha,reg,extra,el,button,link,t,icon,result,query,home,detail,back,perfil,check,sync,avisoPDF,buscar,impresos,copiarGuia,seguir}){
  let fase='portada',texto='',url='',seq=0,limparEditor,langPDF='',aviso='',busy=false
  const entrada={}, activas=new Set()
  let usouPerfil=false
  if(id!=='PR004A'&&/\b(renovar|renovacion|renovo|renuev\w*)\b/.test(normal(query)))entrada.xestion='Renovación'
  const primeira=ficha(id)
  const pregunta=normal(query)
  if(primeira.official&&/\b(como|onde|donde|cando|cuando|que documentos|que papeis|que papeles|cal e o prazo|cual es el plazo)\b/.test(pregunta)){
    const proposito=resposta(pregunta)
    if(['lista','prazo','sede','taxas','perfil'].includes(proposito))fase=proposito
  }
  const flags=check(id,pasos(primeira,resolver(primeira,reg,extra),t).length)
  const get=()=>ficha(id)
  const nota=(...c)=>el('p','chatNote',...c)
  const fila=(...c)=>el('div','chatActions',...c)
  const bot=(n,k,css='answer')=>button(n,()=>ir(k),css)
  const etiqueta=()=>({
    portada:t('Volver','Volver'),lista:t('¿Qué necesito?','Que preciso?'),persoas:t('¿Quién puede pedirlo?','Quen pode pedilo?'),
    taxas:t('Tasas','Taxas'),prazo:t('Consultar plazo','Consultar o prazo'),perfil:t('Recuperar datos','Recuperar datos'),
    datos:t('Preparar mis datos','Preparar os meus datos'),sede:t('¿Cómo lo presento?','Como o presento?'),
    revisar:t('Revisar el borrador','Revisar o borrador'),modelo:t('Rellenar un PDF','Cubrir un PDF'),pdf:t('Crear PDF','Crear PDF')
  })
  const campos=()=>({
    nombre:t('Nombre','Nome'),apellido1:t('Primer apellido','Primeiro apelido'),apellido2:t('Segundo apellido','Segundo apelido'),
    email:t('Correo electrónico','Correo electrónico'),telefono:'Teléfono',tipoVia:'Tipo de vía',via:t('Vía','Vía'),numero:'Número',
    municipio:t('Municipio','Concello'),provincia:'Provincia',cp:'Código postal',localidad:t('Localidad','Localidade'),
    entidade:t('Entidad o razón social','Entidade ou razón social'),referencia:t('Referencia o expediente','Referencia ou expediente'),
    organo:'Órgano destinatario',asunto:'Asunto',feitos:t('Expongo','Expoño'),solicito:'Solicito',
    xestion:t('Gestión','Xestión'),anexos:t('Documentos que voy a aportar','Documentos que vou achegar'),notas:t('Notas para el formulario','Notas para o formulario')
  })
  const keysPerfil=['nombre','apellido1','apellido2','email','telefono','tipoVia','via','numero','cp','municipio','provincia','localidad']
  const perfilActual=()=>Object.fromEntries(keysPerfil.filter(k=>entrada[k]?.trim()).map(k=>[k,entrada[k].trim()]))
  const principal=(f,c,clase)=>impresos.principal(f,c,{datos:()=>usouPerfil?perfilActual():{...perfil.leer(),...perfilActual()},clase})
  const anexos=(nodo,f,c)=>{
    const requisitos=impresos.requisitos(f)
    if(requisitos)nodo.append(requisitos)
    const docs=impresos.anexos(f,c)
    if(docs)nodo.append(docs)
  }
  const reutilizar=datos=>{usouPerfil=true;for(const k of keysPerfil){if(datos[k]&&(!entrada[k]||activas.has(k))){entrada[k]=datos[k];activas.add(k)}else if(activas.has(k)&&!datos[k]){delete entrada[k];activas.delete(k)}}}
  function soltar(){
    seq++
    busy=false
    limparEditor?.()
    limparEditor=null
    if(url)URL.revokeObjectURL(url)
    url=''
  }
  function cerrar(){
    soltar()
    for(const k in entrada)delete entrada[k]
    activas.clear()
    result.replaceChildren()
  }
  function ir(k,mover=true){
    if(k==='inicio')return home()
    if(k==='modelo'&&primeira.official){
      const c=resolver(get(),reg,extra)
      if(c.poliza||c.pasado||c.futuro)k='sede'
    }
    if((k==='datos'||k==='modelo')&&!usouPerfil&&perfil.completo())reutilizar(perfil.leer())
    if(fase==='modelo'||fase==='pdf'||busy)soltar()
    fase=k
    aviso=''
    texto=''
    dibujar(mover)
  }
  function debuxarEntrada(nodo){
    const campo=el('input')
    campo.type='text'
    campo.maxLength=220
    campo.autocomplete='off'
    campo.value=texto
    campo.placeholder=t('Pregunta por el plazo, los documentos o la firma…','Pregunta polo prazo, os documentos ou a sinatura…')
    campo.setAttribute('aria-label',t('Preguntar sobre el trámite','Preguntar polo trámite'))
    const enviar=el('button','sendText',icon('up',22))
    enviar.setAttribute('aria-label',t('Preguntar','Preguntar'))
    const form=el('form','chatInput',campo,enviar)
    const estado=el('div','chatHint')
    estado.hidden=true
    campo.oninput=()=>{texto=campo.value;estado.hidden=true}
    form.onsubmit=e=>{
      e.preventDefault()
      const v=campo.value.trim()
      if(!v)return
      if(sensible(v)){
        estado.textContent=t('Usa solo palabras del trámite, sin datos personales.','Escribe só palabras relacionadas co trámite, sen datos persoais.')
      }else{
        const k=resposta(v)
        const codes=normal(v).match(/\b[a-z]{2}\d{3}[a-z]\b/g)||[]
        // Conservar o texto ao cambiar de código. Unha notificación ou
        // unha emenda deben abrir o expediente, non outra solicitude.
        if(codes.some(code=>code.toUpperCase()!==id)||destinoConsulta(v,get().lang))return buscar(v)
        if(primeira.official){
          const consulta=codes.length?v:v+' '+id
          if(accionExpediente(normal(consulta),{conCodigo:true}))return buscar(consulta)
        }
        if(k)return ir(k)
        estado.replaceChildren(t('Puedo ayudarte con plazos, requisitos, documentos y presentación.','Podo axudarche cos prazos, cos requisitos e coa documentación. Tamén che podo explicar como presentar a solicitude.'),button(t('Buscar en el catálogo','Buscar no catálogo'),()=>buscar(v),'textLink'))
      }
      estado.hidden=false
    }
    nodo.append(form,estado)
  }
  function botonOficial(f,c,css='primary'){
    if(!f.official)return link(t('Abrir el servicio oficial','Abrir o servizo oficial'),f.url,css,'next')
    if(!c.ruta)return link(t('Consultar la ficha oficial','Consultar a ficha oficial'),f.url,css,'next')
    return link(c.sede?t('Continuar en la sede','Continuar na sede'):t('Ir al servicio oficial','Ir ao servizo oficial'),c.ruta,css,'next')
  }
  function listaPasos(nodo,f,c){
    const list=el('div','list checklist')
    for(const [i,str] of pasos(f,c,t).entries()){
      const box=el('input')
      box.type='checkbox'
      box.checked=!!flags[i]
      box.onchange=()=>{flags[i]=box.checked;sync(id,flags)}
      list.append(el('label','check',box,el('span','',str)))
    }
    nodo.append(list)
  }
  function destino(f,c){
    if(c.futuro&&c.anexos.length)return t('Puedes preparar los anexos publicados. Para presentar la solicitud, espera a que se abra el plazo y comprueba la convocatoria.','Podes preparar os anexos publicados. Para presentar a solicitude, agarda a que abra o prazo e comproba a convocatoria.')
    if(c.pasado||c.futuro)return t('El plazo indicado no está abierto. Comprueba la convocatoria en la ficha.','O prazo indicado non está aberto. Comproba a convocatoria na ficha.')
    if(c.poliza)return t('Comprueba si la póliza ya cuenta como solicitud de ayuda.','Comproba se a póliza xa conta como solicitude de axuda.')
    if(!f.official)return t('Te guío para continuar en ','Guíote para continuar en ')+new URL(f.url).hostname+'.'
    if(c.modelo&&c.ruta)return t('Rellena una copia para imprimir si puedes presentarla en papel. Para hacerlo en línea, completa el formulario del servicio oficial.','Cubre unha copia para imprimir se podes presentala en papel. Para facelo en liña, cubre o formulario do servizo oficial.')
    if(c.copia&&c.ruta)return t('Puedes preparar una copia del anexo. Para presentar en línea debes completar el formulario del servicio oficial.','Podes preparar unha copia do anexo. Para presentar en liña debes cubrir o formulario do servizo oficial.')
    if(c.sede)return t('Aquí puedes preparar tus datos. La firma y la presentación se hacen en la sede de la Xunta.','Aquí podes preparar os teus datos. A sinatura e a presentación fanse na sede da Xunta.')
    if(c.ruta)return t('Prepara aquí tus datos y termina en ','Prepara aquí os teus datos e remata en ')+new URL(c.ruta).hostname+'.'
    return c.modelo?t('Puedes preparar el modelo aquí. La ficha oficial indica dónde entregarlo.','Podes preparar o modelo aquí. A ficha oficial indica onde entregalo.'):t('Comprueba en la ficha oficial dónde y cómo continuar.','Comproba na ficha oficial onde e como continuar.')
  }
  function ligazons(nodo,f,c){
    const modelo=fase!=='modelo'?principal(f,c,c.ruta?'secondary':'primary'):null
    nodo.append(fila(
      botonOficial(f,c,modelo&&!c.ruta?'secondary':'primary'),modelo,
      c.ruta?link(t('Ficha oficial','Ficha oficial'),f.url,'textLink'):null))
    anexos(nodo,f,c)
  }
  function detallesSede(nodo,f,c){
    if(!f.official){
      nodo.append(nota(f.summary))
      listaPasos(nodo,f,c)
      nodo.append(fila(botonOficial(f,c)))
      return
    }
    const rematar=comoRematar(f,c,t)
    if(c.pasado||c.futuro)nodo.append(nota(f.period))
    else nodo.append(nota(t('Atallo no envía tus datos. Tú decides si continúas.','Atallo non envía os teus datos. Ti decides se continúas.')))
    nodo.append(el('ol','nextSteps',...rematar.map(s=>el('li','',s))))
    const copiar=copiarCampos({el,button,t},filas())
    if(copiar&&!c.pasado&&!c.futuro&&!c.poliza)nodo.append(copiar)
    ligazons(nodo,f,c)
    if(c.sede)nodo.append(el('details','paper',el('summary','',t('Ya presenté documentos en la Xunta','Xa presentei documentos na Xunta')),
      nota(t('Al añadir un anexo, busca «Acciones» → «Buscar en documentos ya presentados». Comprueba que sea el documento correcto y que siga vigente.','Ao engadir un anexo, busca «Accións» → «Buscar en documentos xa presentados». Comproba que sexa o documento correcto e que siga vixente.')),
      fila(link(t('Cómo recuperar documentos','Como recuperar documentos'),'https://sede.xunta.gal/'+f.lang+'/como-podo/achegar-documentacion-presentada','textLink'))))
    if(c.oficina)nodo.append(el('details','paper',el('summary','',t('Presentación presencial','Presentación presencial')),
      nota(t('Comprueba en la ficha si puedes usar esta vía y qué oficinas la admiten. Lleva el modelo oficial firmado y los anexos que correspondan. Pide una copia registrada.','Comproba na ficha se podes usar esta vía e que oficinas a admiten. Leva o modelo oficial asinado e os anexos que correspondan. Pide unha copia rexistrada.')),
      fila(link(t('Ver instrucciones','Ver instrucións'),f.url+'#DS004','textLink'),c.modelo?link(t('Modelo de solicitud','Modelo de solicitude'),c.modelo,'textLink'):null,link(t('Buscar oficina','Buscar oficina'),'https://012.xunta.gal/servizos-destacados/oficinas-de-atencion','textLink'))))
  }
  function datos(nodo,f,c){
    const labels=campos()
    const html={nombre:'given-name',email:'email',telefono:'tel',cp:'postal-code',municipio:'address-level2',provincia:'address-level1'}
    const field=k=>{
      const grande=['feitos','solicito','notas','anexos'].includes(k)
      const input=el(grande?'textarea':'input')
      if(grande)input.rows=3
      else input.type=k==='email'?'email':k==='telefono'?'tel':'text'
      input.autocomplete=html[k]||'off'
      input.id='at-'+k
      input.maxLength=grande?3500:200
      input.spellcheck=false
      input.value=entrada[k]||''
      input.oninput=()=>{entrada[k]=input.value;activas.delete(k)}
      return el('label','field '+(grande?'ancho':''),labels[k],input)
    }
    const form=el('form','prepForm')
    const perfilBtn=button(perfil.completo()?t('Usar mi perfil','Usar o meu perfil'):t('Crear un perfil para reutilizar datos','Crear un perfil para reutilizar datos'),()=>{
      if(perfil.completo()){reutilizar(perfil.leer());dibujar(false)}
      else perfil.abrir(d=>{reutilizar(d);dibujar(false)})
    },'textLink','user')
    nodo.append(nota(t('Rellena solo lo que te sea útil. Esta hoja es para ti y no sustituye al formulario oficial. Evita contraseñas y datos sensibles.','Cubre só os campos que precises. Esta folla é para ti e non substitúe o formulario oficial. Evita contrasinais e datos sensibles.')),perfilBtn)
    const grid=(...ks)=>el('div','prepGrid',...ks.map(field))
    if(['PR004A'].includes(id))form.append(grid('organo','asunto','feitos','solicito'))
    else form.append(grid('xestion','referencia'))
    form.append(grid('nombre','apellido1','apellido2','email','telefono','entidade'))
    const enderezo=el('details','extraFields',el('summary','',t('Dirección','Enderezo')),grid(...keysPerfil.slice(5)))
    if(keysPerfil.slice(5).some(k=>entrada[k]))enderezo.open=true
    form.append(enderezo,grid('anexos','notas'))
    const seguir=el('button','primary',etiqueta().revisar,icon('next'))
    form.append(fila(seguir,bot(t('Ver pasos','Ver pasos'),'lista','textLink')))
    form.onsubmit=e=>{
      e.preventDefault()
      for(const field of form.querySelectorAll('input,textarea'))entrada[field.id.slice(3)]=field.value.trim()
      ir('revisar')
    }
    nodo.append(form)
  }
  const filas=()=>Object.entries(campos()).filter(([k])=>entrada[k]?.trim()).map(([k,nombre])=>({nombre,valor:entrada[k].trim()}))
  async function pdf(f,c){
    if(busy)return
    const n=++seq
    busy=true;langPDF=f.lang
    aviso=''
    dibujar(false)
    try{
      const {folla}=await import('./folla.mjs')
      if(n!==seq)return
      const bytes=await folla({lang:f.lang,id,title:f.title,period:f.period,url:f.url,startUrl:c.ruta||'',formUrl:c.modelo,organo:c.organo,
        pasos:pasos(f,c,t).map((texto,i)=>({texto,hecho:!!flags[i]})),campos:filas(),notas:''})
      if(n!==seq)return
      url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}))
      langPDF=f.lang
      fase='pdf'
    }catch{aviso=t('No pude preparar el PDF. Revisa los datos e inténtalo de nuevo.','Non puiden preparar o PDF. Revisa os datos e téntao de novo.')}
    finally{if(seq===n){busy=false;dibujar()}}
  }
  function borrador(nodo,f,c){
    const tbo=el('dl','revisionDatos')
    for(const {nombre,valor} of filas())tbo.append(el('dt','',nombre),el('dd','',valor))
    nodo.append(nota(t('Comprueba los datos y marca solo los pasos que hayas hecho. Los campos que dejes en blanco se omiten.','Comproba os datos e marca só os pasos que xa fixeches. Os campos que deixes en branco non aparecerán na folla.')))
    if(tbo.childNodes.length)nodo.append(tbo)
    else nodo.append(el('p','testNote',t('La hoja solo incluirá la información del trámite y tus pasos.','Na folla só aparecerán os datos do trámite e a lista de pasos.')))
    listaPasos(nodo,f,c)
    const crear=button(busy?t('Preparando…','Preparando…'):t('Crear PDF de preparación','Crear PDF de preparación'),()=>pdf(f,c),'primary','file')
    crear.disabled=busy
    nodo.append(avisoPDF(),fila(crear,bot(t('Editar datos','Editar datos'),'datos','textLink')))
    if(!busy)nodo.append(fila(bot(t('Continuar sin crear un PDF','Continuar sen crear un PDF'),'sede','textLink')))
    if(aviso)nodo.append(el('p','chatError',aviso))
  }
  function descargar(nodo,f,c){
    const ver=el('a','primary',icon('file'),t('Ver PDF','Ver PDF'))
    ver.href=url
    ver.target='_blank'
    ver.rel='noopener noreferrer'
    const descarga=el('a','secondary',t('Descargar PDF','Descargar PDF'))
    descarga.href=url
    descarga.download='Atallo-'+id+'-'+langPDF+'.pdf'
    nodo.append(avisoPDF(),nota(t('Es una hoja personal de apoyo. No la adjuntes como solicitud. No se ha presentado nada.','Esta folla sérveche de guía. Non a presentes como solicitude. Non se presentou nada.')),fila(ver,descarga,bot(t('Corregir','Corrixir'),'datos','textLink')))
    const final=el('div','handoff',el('h3','',t('Cómo terminar','Como rematar')))
    detallesSede(final,f,c)
    nodo.append(final)
  }
  async function editor(nodo,f,c){
    if(c.modelo||c.impreso||c.copia)nodo.append(fila(principal(f,c),c.modelo?link(t('Modelo en blanco','Modelo en branco'),c.modelo,'textLink'):null))
    else nodo.append(nota(t('Si dispones de un PDF rellenable del trámite, puedes abrirlo aquí. También puedes usar la hoja de preparación.','Se tes un PDF que se poida cubrir para este trámite, podes abrilo aquí. Tamén podes usar a folla de preparación.')))
    const host=el('div','pdfLocal')
    const instrucions=el('details','paper',el('summary','',t('Cómo terminar el trámite','Como rematar o trámite')))
    detallesSede(instrucions,f,c)
    nodo.append(host,instrucions)
    const n=++seq
    try{
      const {editorModelo}=await import('./modelo.mjs')
      if(n!==seq||!host.isConnected)return
      limparEditor=editorModelo({host,datos:perfilActual(),id,lang:f.lang})
    }catch{if(n===seq)host.replaceChildren(nota(t('No se pudo abrir el editor. Continúa con la hoja de preparación.','Non se puido abrir o editor. Continúa coa folla de preparación.')))}
  }
  function dibujar(mover=true){
    const f=get(),c=resolver(f,reg,extra),e=etiqueta()
    if((fase==='pdf'||busy)&&langPDF&&langPDF!==f.lang){soltar();fase='revisar'}
    if(fase==='modelo')soltar()
    const chat=el('article','chatThread tramite')
    const top=el('div','chatTop',el('span','chatTopic',icon('file',19),f.official?f.id:t('Orientación','Orientación')),
      seguir?.(id,()=>chat.querySelectorAll('.checklist input').forEach((box,i)=>{box.checked=!!flags[i]})),
      button(t('Salir del chat','Saír da conversa'),home,'textLink','close'))
    const primeiraMensaxe=query&&!([id,f.title].map(normal).includes(normal(query)))&&query.length<140?query:''
    const anteriorBtn=back?button(t('Volver a resultados','Volver aos resultados'),back,'textLink','list'):null
    chat.append(top)
    const heads=el('div','chatHistory')
    if(fase==='portada'){
      if(anteriorBtn)heads.append(anteriorBtn)
      if(primeiraMensaxe)heads.append(el('div','chatMine',primeiraMensaxe))
    }else{
      const tema=button(el('span','',f.title),()=>ir('portada'),'topicBack','back')
      heads.append(tema,el('div','chatMine',e[fase]||e.datos))
    }
    if(heads.childElementCount)chat.append(heads)
    const panel=el('div','chatPanel')
    const who=el('div','who',el('img'),'Atallo')
    who.firstChild.src='marca.svg';who.firstChild.alt=''
    const titulos={portada:f.title,lista:t('Vamos paso a paso.','Imos paso a paso.'),datos:t('¿Qué quieres dejar preparado?','Que queres deixar preparado?'),
      persoas:t('A quién va dirigido','A quen vai dirixido'),taxas:t('Tasas y pagos','Taxas e pagamentos'),prazo:t('Plazo de presentación','Prazo de presentación'),
      sede:t('Cómo terminar el trámite','Como rematar o trámite'),
      modelo:t('Tu formulario PDF','O teu formulario PDF'),perfil:t('Datos que puedes reutilizar','Datos que podes reutilizar'),
      revisar:t('¿Está todo bien?','Está todo ben?'),pdf:t('Tu hoja está lista.','A túa folla está lista.')}
    const heading=el('h2','chatHeading'+(titulos[fase].length>52?' extenso':''),titulos[fase])
    heading.tabIndex=-1
    panel.append(who,heading)
    const oficial=(tex,hash='')=>link(tex,f.url+(f.official?hash:''),'textLink')
    if(fase==='portada'&&!f.official){
      panel.append(nota(f.summary))
      listaPasos(panel,f,c)
      panel.append(fila(botonOficial(f,c),button(t('Ver ficha y lista','Ver a ficha e a lista'),detail,'textLink','list')))
    }else if(fase==='portada'){
      if(c.organo)panel.append(el('p','agency',c.organo))
      panel.append(el('p','small',procedencia(f)))
      panel.append(nota(f.summary))
      if(f.period){
        panel.append(el('p','prazo'+(c.pasado||c.futuro?' pechado':''),icon('calendar',17),f.period))
        const gardar=botonPrazos(reg,f.lang,button,t)
        if(gardar)panel.append(gardar)
      }
      const op=el('div','quickReplies',bot(e.lista,'lista'),bot(t('Preparar mi hoja','Preparar a miña folla'),'datos'),
        bot(f.official&&!c.poliza&&!c.pasado&&!c.futuro?e.sede:t('Cómo continuar','Como continuar'),'sede'))
      const modelo=principal(f,c)
      panel.append(nota(destino(f,c)),fila(modelo,botonOficial(f,c,modelo?'secondary':'primary'),
        button(t('Ver ficha y lista','Ver a ficha e a lista'),detail,'textLink','list'),copiarGuia(f)))
      panel.append(op)
      debuxarEntrada(panel)
      anexos(panel,f,c)
      const opc=el('details','paper',el('summary','',t('Más opciones','Máis opcións')),fila(c.modelo?link(t('Modelo en blanco','Modelo en branco'),c.modelo,'textLink'):null,!c.pasado&&!c.futuro&&!c.poliza?bot(t('Abrir un PDF propio','Abrir un PDF propio'),'modelo','textLink'):null,bot(e.perfil,'perfil','textLink'),f.official?bot(e.persoas,'persoas','textLink'):null,f.official?bot(e.prazo,'prazo','textLink'):null,f.official?bot(e.taxas,'taxas','textLink'):null))
      panel.append(opc)
    }else if(fase==='lista'){
      panel.append(nota(f.guided?f.summary:t('Esta es una lista de preparación. Consulta los requisitos exactos y los anexos del procedimiento antes de presentar.','Usa esta lista para preparar o trámite. Antes de presentar a solicitude, consulta os requisitos e os anexos na ficha oficial.')))
      listaPasos(panel,f,c)
      panel.append(fila(principal(f,c),oficial(f.official?t('Documentación oficial','Documentación oficial'):t('Fuente oficial','Fonte oficial'),'#DS005'),c.guia?link(t('Guía oficial en PDF','Guía oficial en PDF'),c.guia,'textLink'):null))
      anexos(panel,f,c)
    }else if(fase==='datos'){
      if(c.modelo||c.impreso||c.copia)panel.append(fila(principal(f,c,'secondary')))
      datos(panel,f,c)
      if(!c.pasado&&!c.futuro&&!c.poliza)panel.append(fila(bot(t('Ya tengo un PDF rellenable','Xa teño un PDF para cubrir'),'modelo','textLink')))
    }else if(fase==='revisar')borrador(panel,f,c)
    else if(fase==='modelo')editor(panel,f,c)
    else if(fase==='pdf')descargar(panel,f,c)
    else if(fase==='sede')detallesSede(panel,f,c)
    else if(fase==='perfil'){
      const help='https://sede.xunta.gal/'+f.lang+'/como-podo/'
      panel.append(nota(t('En Atallo puedes reutilizar un perfil temporal entre trámites en la misma pestaña. Es independiente del perfil de la Xunta.','Podes usar o teu perfil de Atallo en varios trámites mentres sigas nesta lapela. É independente do perfil da Xunta.')),
        fila(button(t('Mi perfil en Atallo','O meu perfil en Atallo'),()=>perfil.abrir(d=>{reutilizar(d);ir('datos')}),'primary','user')),
        el('h3','subHead',t('En la sede de la Xunta','Na sede da Xunta')),
        nota(t('Consulta tus datos en «Área privada → Mi perfil → Datos personales». Al anexar documentos puedes elegir «Acciones → Buscar en documentos ya presentados».','Consulta os teus datos en «Área privada → O meu perfil → Datos persoais». Ao anexar documentos podes escoller «Accións → Buscar en documentos xa presentados».')),
        fila(link(t('Datos personales','Datos persoais'),help+'actualizar-meus-datos-na-carpeta-cidada','textLink'),link(t('Recuperar documentos','Recuperar documentos'),help+'achegar-documentacion-presentada','textLink')))
    }else if(fase==='prazo')panel.append(nota(f.period||f.summary),fila(botonPrazos(reg,f.lang,button,t),oficial(t('Confirmar el plazo','Confirmar o prazo'),'#DS003')))
    else if(fase==='persoas')panel.append(nota(f.audience.join(' · ')||f.summary),fila(oficial(t('Consultar requisitos','Consultar requisitos'),'#DS002')))
    else if(fase==='taxas')panel.append(nota(t('Comprueba en la ficha si hay una tasa, el importe vigente y las posibles exenciones antes de pagar.','Consulta na ficha se tes que pagar algunha taxa, cal é o importe e que exencións hai.')),fila(oficial(t('Consultar a ficha oficial','Consultar a ficha oficial'))))
    if(f.official&&['persoas','prazo','taxas'].includes(fase)){
      const consulta=impresos.requisitos(f,fase==='persoas'?'audience':fase==='prazo'?'period':'documents')
      if(consulta)panel.append(consulta)
    }
    if(!['portada','datos','revisar','pdf'].includes(fase)){
      panel.append(el('div','quickReplies',bot(e.datos,'datos'),fase==='lista'?(c.pasado||c.futuro||c.poliza?null:bot(e.modelo,'modelo')):bot(e.lista,'lista'),fase==='sede'?bot(e.perfil,'perfil'):bot(e.sede,'sede')))
      if(fase!=='modelo')debuxarEntrada(panel)
    }
    if(fase==='pdf')panel.append(fila(button(t('Borrar y terminar','Borrar e rematar'),home,'secondary')))
    chat.append(panel,el('p','localNote',icon('lock',16),t('Tus respuestas se quedan en esta pestaña. No escribas contraseñas ni códigos SMS.','As túas respostas quedan nesta lapela. Non escribas contrasinais nin códigos SMS.')))
    result.replaceChildren(chat)
    if(mover){heading.focus({preventScroll:true});window.scrollTo(0,0)}
  }
  return {dibujar,cerrar,id,perfilActualizado(d){if(!busy&&fase==='datos'){reutilizar(d);dibujar(false)}else if(!busy&&!['modelo','pdf','revisar'].includes(fase)&&usouPerfil)reutilizar(d)}}
}
