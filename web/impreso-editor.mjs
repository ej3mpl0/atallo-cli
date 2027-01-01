import {avisoAnexoMar,idModelo} from './documentos.mjs'
import {datosPropostos,pescaVixente} from './impreso-campos.mjs'
import {crearPaxina} from './impreso-paxina.mjs'
import {copiarCampos} from './itinerario.mjs'

async function verificar(file,hash){
  if(!file||file.size>10*1024*1024||!hash||!crypto.subtle)throw Error('hash')
  const bytes=await file.arrayBuffer()
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
  if(Array.from(digest,x=>x.toString(16).padStart(2,'0')).join('')!==hash)throw Error('hash')
  return bytes
}

// Só saen da pestana os identificadores públicos do impreso en branco.
// As respostas non se incorporan a ningunha petición, ligazón ou rexistro.
export function editorImpreso({el,button,link,t,icon,f,c,reg,anexo,datos,pesca,local}){
  if(document.querySelector('.impreso[open]'))return
  const orixe=anexo?.url||c.modelo,number=anexo?.id||idModelo(orixe)
  if(!reg||!number)return
  const {id,year,pub}=reg,lang=f.lang
  const hash=!anexo&&c.hash
  const mar=!anexo&&pescaVixente(reg,number)
  const valores={},extras=[]
  let worker,lector,timeout,tarefa,paxina,modelo,descarga='',sucio=false,pechado=false,ocupado=false
  const stop=new AbortController()
  const dialog=el('dialog','impreso')
  const copia=!!anexo&&anexo===c.copia
  const inicio=anexo?.later?'':c.ruta
  const titulo=el('h2','',id+' · '+(anexo&&!copia?'Anexo':t('Solicitud','Solicitude')))
  titulo.id='impresoTitulo'
  dialog.setAttribute('aria-labelledby',titulo.id)
  const cerrar=button(icon('close',21),sair,'pdfPechar')
  cerrar.setAttribute('aria-label',t('Cerrar editor','Pechar editor'))
  const cab=el('div','pdfCab',el('div','',icon('file',20),titulo),cerrar)
  const centro=el('div','pdfCentro')
  const orixinal=()=>link(t('Abrir el original','Abrir o orixinal'),orixe,'textLink')
  const estado=el('div','pdfEstado')
  estado.setAttribute('role','status')
  const revision=el('div','pdfRevision')
  revision.setAttribute('role','alert')
  const saida=el('div','pdfSaida')
  const gardar=button(t('Descargar PDF','Descargar PDF'),xerar,'primary','file')
  function aviso(msg){
    estado.textContent=msg
    estado.classList.toggle('pdfErro',!!msg)
  }
  function descartar(){
    if(descarga)URL.revokeObjectURL(descarga)
    descarga=''
    saida.replaceChildren()
  }
  function modificado(){
    sucio=true
    descartar()
    aviso('')
  }
  function antesDeSair(e){
    if(sucio){e.preventDefault();e.returnValue=true}
  }
  function limpar(){
    if(pechado)return
    pechado=true
    stop.abort()
    clearTimeout(timeout)
    worker?.terminate()
    lector?.terminate()
    paxina?.cerrar()
    tarefa?.destroy().catch(()=>{})
    descartar()
    dialog.remove()
    window.removeEventListener('beforeunload',antesDeSair)
    window.removeEventListener('pagehide',limpar)
  }
  function sair(){
    if(sucio&&!window.confirm(t('Si cierras sin descargar el PDF, perderás los cambios. ¿Cerrar el editor?','Se pechas sen descargar o PDF, perderás os cambios. Pechar o editor?')))return
    dialog.close()
    limpar()
  }
  dialog.oncancel=e=>{e.preventDefault();sair()}
  dialog.onclose=limpar
  window.addEventListener('pagehide',limpar)
  window.addEventListener('beforeunload',antesDeSair)
  dialog.append(cab,centro)
  document.body.append(dialog)
  dialog.showModal()

  function executar(data,transfer=[],taller=worker){
    return new Promise((resolve,reject)=>{
      function fallo(){clearTimeout(timeout);taller.terminate();reject(Error('worker'))}
      timeout=setTimeout(fallo,30000)
      taller.onmessage=({data:r})=>{
        clearTimeout(timeout)
        if(r.error)reject(Object.assign(Error(r.error),{key:r.key}))
        else resolve(r)
      }
      taller.onerror=e=>{e.preventDefault();fallo()}
      taller.onmessageerror=fallo
      taller.postMessage(data,transfer)
    })
  }
  function ofrecerDatos(){
    const campos=[]
    const grupos=new Map([['Entidad','Solicitante'],['Declarante',mar?'Representante':'Declarante'],
      ['Notificacion','Notificación'],['Firma',t('Firma','Sinatura')]])
    for(const campo of [...modelo.lista,...extras]){
      const dato=campo.extra?campo.value:valores[campo.key]
      if(typeof dato!=='string'||!dato.trim())continue
      const pagina=(campo.extra?campo.page:campo.widgets[0].page)+1
      // Nome, enderezo ou teléfono adoitan repetirse en seccións diferentes.
      const grupo=campo.name?.match(/^ProcedimientoXunta\[0\]\.[^.]+\[0\]\.(\w+)\[0\]\./)?.[1]
      const seccion=grupos.get(grupo)
      const nombre=[seccion||t('Pág. ','Páx. ')+pagina,paxina.etiqueta(campo)].join(' · ')
      campos.push({nombre,valor:dato.trim()})
    }
    if(campos.length)saida.append(copiarCampos({el,button,t},campos))
  }
  function retomar(){
    const panel=el('details','pdfInstrucions pdfRetomar',el('summary','',t('Retomar un PDF guardado','Retomar un PDF gardado')))
    const input=el('input')
    input.type='file'
    input.accept='application/pdf,.pdf'
    panel.append(el('label','',t('Elige tu copia de Atallo de este impreso e idioma. Solo se recuperan los campos. El archivo se queda en tu dispositivo.','Escolle a túa copia de Atallo deste impreso e idioma. Só se recuperan os campos. O ficheiro queda no teu dispositivo.'),input))
    input.onchange=async()=>{
      const file=input.files[0]
      input.value=''
      if(!file||ocupado)return
      if(sucio&&!window.confirm(t('Se sustituirán los cambios sin guardar por los datos de la copia. ¿Continuar?','Substituiranse os cambios sen gardar polos datos da copia. Continuar?')))return
      ocupado=centro.inert=true
      aviso('')
      estado.textContent=t('Comprobando la copia…','Comprobando a copia…')
      try{
        if(file.size>10*1024*1024)throw Error('size')
        const bytes=await file.arrayBuffer()
        if(pechado)return
        // A lectura dun arquivo local nunca reutiliza o proceso que garda
        // o modelo. Un fallo non afecta aos datos que xa se introduciron.
        lector=new Worker(new URL('./impreso-worker.mjs',import.meta.url),{type:'module'})
        const datos=await executar({op:'retomar',modelo,bytes},[bytes],lector)
        if(pechado)return
        descartar()
        paxina.retomar(datos)
        ofrecerDatos()
        sucio=false
        panel.open=false
        estado.textContent=t('Datos recuperados. Revísalos antes de continuar.','Datos recuperados. Revísaos antes de continuar.')
      }catch{
        if(!pechado)aviso(t('No se pudo recuperar el PDF. Elige una copia sin firmar guardada en Atallo para la misma edición e idioma. Se conservan tus cambios.','Non se puido recuperar o PDF. Escolle unha copia sen asinar gardada en Atallo para a mesma edición e idioma. Consérvanse os teus cambios.'))
      }finally{
        lector?.terminate()
        lector=null
        ocupado=centro.inert=false
      }
    }
    return panel
  }
  async function xerar(){
    if(ocupado)return
    ocupado=gardar.disabled=true
    centro.inert=true
    descartar()
    aviso('')
    estado.textContent=t('Creando el PDF…','Creando o PDF…')
    try{
      const {pdf}=await executar({op:'gardar',valores,extras})
      if(pechado)return
      descarga=URL.createObjectURL(new Blob([pdf],{type:'application/pdf'}))
      const ver=el('a','textLink',t('Ver PDF','Ver PDF'))
      ver.href=descarga
      ver.target='_blank'
      ver.rel='noopener noreferrer'
      const a=el('a')
      a.href=descarga
      a.download='Atallo-'+id+(anexo?'-'+number:'')+'-'+lang+'.pdf'
      estado.textContent=t('PDF listo. Revisa todas las páginas antes de firmar.','PDF listo. Revisa todas as páxinas antes de asinar.')
      saida.append(ver)
      ofrecerDatos()
      sucio=false
      a.click()
    }catch(e){
      if(pechado)return
      const msg={
        length:t('El texto no cabe. Acórtalo o amplía el cuadro que has añadido.','O texto non colle. Acúrtao ou amplía o cadro que engadiches.'),
        encoding:t('Este campo contiene caracteres no admitidos en el PDF.','Este campo contén caracteres non admitidos no PDF.'),
        empty:t('Rellena al menos un campo antes de descargar.','Cubre polo menos un campo antes de descargar.'),
        worker:t('Se agotó el tiempo de edición. Vuelve a abrir el modelo.','Esgotouse o tempo de edición. Abre de novo o modelo.')
      }
      aviso(msg[e.message]||t('No se pudo guardar este modelo. Comprueba los campos o utiliza el original.','Non se puido gardar este modelo. Comproba os campos ou usa o orixinal.'))
      centro.inert=false
      if(e.key)paxina.corrixir(e.key)
    }finally{
      ocupado=gardar.disabled=centro.inert=false
    }
  }
  function comoSeguir(){
    const titulo=t('Cómo presentarlo','Como presentalo')
    const info=el('details','pdfInstrucions',el('summary','',titulo))
    const papel=t('Si puedes presentarlo en papel, revisa el modelo completo, imprímelo, fírmalo y llévalo al registro con los documentos requeridos.','Se podes presentalo en papel, revisa o modelo completo, imprímeo, asínao e lévao ao rexistro cos documentos requiridos.')
    const electronica=mar
      ?t('En SIPMAR completa su formulario. Para superficie paga con «€» y continúa hasta firmar y enviar. Guarda el justificante.','En SIPMAR cubre o seu formulario. Para superficie paga con «€» e continúa ata asinar e enviar. Garda o xustificante.')
      :t('En línea completa el formulario del servicio oficial. Adjunta solo los documentos que te pida, firma y guarda el justificante.','En liña cubre o formulario do servizo oficial. Achega só os documentos que che pida, asina e garda o xustificante.')
    if(anexo?.later)info.append(el('p','',t('Este anexo corresponde a una fase posterior. Consulta en la ficha cómo aportarlo al expediente que ya has iniciado.','Este anexo corresponde a unha fase posterior. Consulta na ficha como achegalo ao expediente que xa iniciaches.')))
    else if(anexo&&!copia)info.append(el('p','',t('Adjunta el PDF solo si la convocatoria admite este anexo y formato. Revisa las firmas y la fase de entrega.','Achega o PDF só se a convocatoria admite este anexo e formato. Revisa as sinaturas e a fase de entrega.')))
    else{
      if(c.oficina)info.append(el('p','',papel))
      if(c.ruta)info.append(el('p','',electronica))
    }
    info.append(el('p','',t('Esta copia para impresión conserva las páginas, sin cálculos ni validaciones automáticas. Comprueba el modelo vigente.','Esta copia para imprimir conserva as páxinas, sen cálculos nin validacións automáticas. Comproba o modelo vixente.')),
      el('div','pdfLinks',orixinal(),link('Ficha oficial',f.url,'textLink')))
    return info
  }
  function amosar(pdf,lista,boxes){
    const propostas=anexo&&!copia?{}:datosPropostos(lista,reg,number,datos,pesca)
    const notaMar=mar&&avisoAnexoMar(modelo.orixe?.split(' ').at(-1),t)
    // A conversa de pesca xa revisou os datos. Noutros trámites esíxese
    // unha acción expresa e só se enchen os campos aínda baleiros.
    if(pesca&&mar&&Object.keys(propostas).length){
      Object.assign(valores,propostas)
      sucio=true
    }
    paxina=crearPaxina({el,button,t,icon,pdf,lista,boxes,valores,extras,mar,modificado,aviso})
    const copiar=button(t('Usar mis datos','Usar os meus datos'),()=>{
      for(const [k,v] of Object.entries(propostas))if(!Object.hasOwn(valores,k))valores[k]=v
      copiar.disabled=true
      paxina.actualizar()
      modificado()
      estado.textContent=t('Revisa los datos copiados al apartado de solicitante.','Revisa os datos copiados no apartado de solicitante.')
    },'textLink','user')
    const lateral=el('div','pdfLateral',
      el('div','pdfIntro',el('strong','',copia?t('Copia de apoyo','Copia de apoio'):t('Copia para imprimir','Copia para imprimir')),
        el('p','pdfNome',anexo?.title||f.title),paxina.axuda,
        !pesca&&Object.keys(propostas).length?copiar:null),
      paxina.editor,
      el('div','pdfFinal',estado,saida,revision,
        notaMar?el('p','pdfCopiaNota',notaMar):null,
        c.futuro?el('p','pdfCopiaNota',t('Revisa el modelo vigente cuando se abra el plazo.','Revisa o modelo vixente cando abra o prazo.')):null,
        copia?el('p','pdfCopiaNota',t('Copia informativa. Completa el formulario electrónico en la sede.','Copia informativa. Cubre o formulario electrónico na sede.')):null,
        el('div','pdfAccions',gardar,
          link(inicio?(mar?'Ir a SIPMAR':t('Continuar en la Xunta','Continuar na Xunta')):'Ficha oficial',inicio||f.url,'secondary','next')),
        el('p','pdfAviso',icon('lock',15),t('Solo en tu dispositivo. Sin presentar.','Só no teu dispositivo. Sen presentar.')),
        comoSeguir(),modelo.orixe?retomar():null))
    cab.insertBefore(paxina.barra,cerrar)
    centro.replaceChildren(paxina.papel,lateral)
    if(sucio)estado.textContent=t('Revisa los datos de la conversación y completa lo que falte.','Revisa os datos da conversa e completa o que falte.')
    paxina.iniciar()
  }
  async function preparar(bytes){
    if(pechado)return
    worker=new Worker(new URL('./impreso-worker.mjs',import.meta.url),{type:'module'})
    const ref=[id,year,pub,lang,number].join('/')
    const [{lista,boxes,pdf,total,orixe},js]=await Promise.all([executar({op:'abrir',bytes,ref},[bytes]),import('./pdf.min.mjs')])
    modelo={lista,boxes,total,orixe}
    if(pechado)return
    js.GlobalWorkerOptions.workerSrc=new URL('./pdf.worker.min.mjs',import.meta.url).href
    tarefa=js.getDocument({data:pdf,useWasm:false,useSystemFonts:true,enableXfa:false,isEvalSupported:false})
    const doc=await tarefa.promise
    if(pechado)return
    if(doc.numPages!==boxes.length)throw Error('layout')
    amosar(doc,lista,boxes)
  }
  function alternativa(msg,reintentar=false){
    if(pechado)return
    const box=el('div','pdfEspera',el('strong','',msg),el('p','',t('Puedes usar el documento original de la ficha oficial.','Podes usar o documento orixinal da ficha oficial.')))
    if(hash&&(!local||reintentar)){
      const file=el('input')
      file.type='file'
      file.accept='application/pdf,.pdf'
      file.onchange=async()=>{
        if(!file.files[0])return
        try{
          const bytes=await verificar(file.files[0],hash)
          if(pechado)return
          cargando()
          await preparar(bytes)
        }catch(e){fallo(e)}
      }
      box.append(el('label','',t('Si guardaste el modelo en blanco, elígelo aquí. Comprobaremos que coincide con el original sin subirlo.','Se gardaches o modelo en branco, escólleo aquí. Comprobaremos que coincide co orixinal sen subilo.'),file))
    }
    box.append(el('div','pdfLinks',reintentar?button(t('Reintentar','Tentar de novo'),iniciar,'secondary'):null,orixinal(),link('Ficha oficial',f.url,'textLink')))
    centro.replaceChildren(box)
  }
  function cargando(){
    centro.replaceChildren(el('div','pdfEspera',el('strong','',t('Abriendo el formulario…','Abrindo o formulario…')),
      el('p','',t('Tus respuestas se quedan en esta pestaña.','As túas respostas quedan nesta lapela.'))))
  }
  function fallo(e){
    worker?.terminate()
    tarefa?.destroy().catch(()=>{})
    const msg={
      hash:t('El archivo no coincide con el original de esta edición.','O ficheiro non coincide co orixinal desta edición.'),
      stale:t('La convocatoria ha cambiado. Vuelve al catálogo y abre la ficha actual.','Cambiou a convocatoria. Volve ao catálogo e abre a ficha actual.'),
      red:t('No se pudo descargar el modelo de la Xunta.','Non se puido descargar o modelo da Xunta.'),
      signed:t('El PDF contiene una firma que debe conservarse.','O PDF contén unha sinatura que se debe conservar.')
    }
    alternativa(msg[e.message]||t('Este PDF no se puede editar aquí.','Este PDF non se pode editar aquí.'),local&&e.message==='red')
  }
  async function iniciar(){
    if(!local)return alternativa(t('Abre el modelo original de la Xunta','Abre o modelo orixinal da Xunta'))
    cargando()
    let bytes
    try{
      const res=await fetch('/api/modelo',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({id,year,pub,lang,number}),mode:'same-origin',credentials:'omit',
        redirect:'error',cache:'no-store',signal:stop.signal})
      if(!res.ok)throw Error(res.status===409?'stale':'red')
      bytes=await res.arrayBuffer()
    }catch(e){fallo(e.message==='stale'?e:Error('red'));return}
    try{await preparar(bytes)}catch(e){fallo(e)}
  }
  iniciar()
}
