import {alternativas} from './impreso-campos.mjs'

// A vista e a copia escrita no PDF comparten as coordenadas do CropBox.
// Mantemos só a páxina visible en memoria e as respostas fóra do lenzo.
export function crearPaxina({el,button,t,icon,pdf,lista,boxes,valores,extras,mar,modificado,aviso}){
  let pagina=0,zoom=1,actual,engadindo=false,movendo,ultimo=0,tarefa,seq=0
  const folla=el('div','pdfFolla'), papel=el('div','pdfPapel',folla)
  papel.tabIndex=0
  papel.setAttribute('aria-label',t('Página del PDF','Páxina do PDF'))
  const ferramenta=(symbol,fn,label)=>{
    const b=button(icon(symbol,18),fn,'pdfIcon')
    b.setAttribute('aria-label',label)
    b.title=label
    return b
  }
  const anterior=ferramenta('chevronLeft',()=>mudar(pagina-1),t('Página anterior','Páxina anterior'))
  const seguinte=ferramenta('chevronRight',()=>mudar(pagina+1),t('Página siguiente','Páxina seguinte'))
  const numero=el('span','pdfNumero'), nivel=button('100%',()=>ampliar(1),'pdfNivel')
  nivel.title=t('Ajustar al ancho','Axustar ao ancho')
  numero.setAttribute('aria-live','polite')
  const menos=ferramenta('minus',()=>ampliar(zoom-.25),t('Reducir','Reducir'))
  const mais=ferramenta('plus',()=>ampliar(zoom+.25),t('Ampliar','Ampliar'))
  const texto=button('Texto',()=>modo(!engadindo),'pdfTexto','plus')
  texto.setAttribute('aria-label',t('Añadir texto','Engadir texto'))
  texto.setAttribute('aria-pressed','false')
  const barra=el('div','pdfBarra',el('div','',anterior,numero,seguinte),el('div','',menos,nivel,mais),texto)
  const editor=el('div','pdfCampo'), axuda=el('p','pdfAxuda')
  const mensaxe=lista.length
    ?t('Pulsa en los campos azules del documento. Puedes añadir texto en los huecos sin campo.','Preme nos campos azuis do documento. Podes engadir texto nos ocos sen campo.')
    :t('Este PDF no tiene campos. Pulsa «Texto» y elige dónde escribir. Para marcar una casilla escribe X.','Este PDF non ten campos. Preme «Texto» e escolle onde escribir. Para marcar unha casa escribe X.')
  axuda.textContent=mensaxe
  const entradas=new Map()
  const valor=f=>f.extra?f.value:(valores[f.key]??f.initial)
  function refrescar(f){
    for(const input of entradas.get(f.key)||[]){
      const v=valor(f)
      if(f.kind==='radio')input.checked=v===Number(input.value)
      else if(f.kind==='check')input.checked=v
      else if(input.value!==v)input.value=v
    }
  }
  function gardar(f,v){
    if(f.extra)f.value=v
    else valores[f.key]=v
    if(mar&&f.kind==='check'&&v)for(const alt of alternativas(lista,f)){
      valores[alt.key]=false
      refrescar(alt)
    }
    refrescar(f)
    modificado()
  }
  function etiqueta(f,i=0){
    if(f.extra)return t('Texto añadido','Texto engadido')+' '+f.key.slice(1)
    if(f.kind==='radio'&&mar&&f.name.endsWith('Notificacion[0].rblModalidad[0]'))
      return [t('Notificación electrónica','Notificación electrónica'),t('Notificación postal','Notificación postal')][i]
    const partes=f.label.split(/\s*\/\s*/)
    const label=partes.length===2?t(partes[1],partes[0]):f.label
    const base=label||t('Campo ','Campo ')+f.key
    return f.kind==='radio'?base+' · '+(f.options[i]||i+1):base
  }
  function cambiarSeleccion(f,i,input){
    if(actual?.input===input)return
    if(actual){
      actual.input.classList.remove('seleccionado')
      entradas.get(actual.f.key)?.delete(actual.copia)
    }
    const label=etiqueta(f,i)
    const nome=el('span','pdfEtiqueta',label)
    nome.title=label
    const copia=control(f,i,true)
    actual={f,i,input,copia}
    input.classList.add('seleccionado')
    const tipo=f.kind==='check'||f.kind==='radio'
    const fila=el('label',tipo?'pdfOpcion':'',tipo?copia:nome,tipo?nome:copia)
    const botoes=el('div','pdfAvance')
    if(f.extra){
      botoes.append(ferramenta('minus',()=>ancho(f,-24),t('Acortar cuadro','Acurtar cadro')),
        ferramenta('plus',()=>ancho(f,24),t('Ensanchar cuadro','Ensanchar cadro')),
        button('Mover',()=>modo(true,f),'textLink'),
        button(t('Quitar','Quitar'),()=>quitar(f),'textLink'))
    }else{
      const mover=d=>{
        const nodes=[...folla.querySelectorAll('.pdfEntrada')]
        const next=nodes[nodes.indexOf(input)+d]
        if(next)enfocar(next,true)
        else if(pagina+d>=0&&pagina+d<boxes.length)mudar(pagina+d,d>0?'first':'last')
      }
      if(f.kind==='radio')botoes.append(button(t('Desmarcar','Desmarcar'),()=>gardar(f,-1),'textLink'))
      botoes.append(ferramenta('up',()=>mover(-1),t('Campo anterior','Campo anterior')),
        ferramenta('down',()=>mover(1),t('Campo siguiente','Campo seguinte')))
    }
    copia.onkeydown=e=>{
      if(f.extra&&e.altKey&&e.key.startsWith('Arrow')){
        e.preventDefault()
        const paso=e.shiftKey?8:1
        mover(f,f.left+({ArrowLeft:-paso,ArrowRight:paso}[e.key]||0),
          f.top+({ArrowUp:-paso,ArrowDown:paso}[e.key]||0))
      }
      if(e.key==='Enter'&&copia.tagName==='INPUT'&&!tipo&&!f.extra){
        e.preventDefault()
        botoes.lastElementChild.click()
      }
    }
    editor.replaceChildren(fila,botoes)
  }
  function control(f,i,grande=false){
    const radio=f.kind==='radio',check=f.kind==='check'
    const input=el(f.multiline?'textarea':'input',grande?'pdfCopia':'pdfEntrada')
    input.setAttribute('aria-label',etiqueta(f,i))
    input.autocomplete='off'
    input.spellcheck=false
    if(check||radio){
      input.type=radio?'radio':'checkbox'
      if(radio){
        input.name=(grande?'copia':'pdf')+f.key
        input.value=i
      }
      input.onchange=()=>gardar(f,radio?i:input.checked)
    }else{
      input.maxLength=f.max||240
      if(f.options?.length){
        const id='opcion-'+f.key
        if(!document.getElementById(id)){
          const lista=el('datalist')
          lista.id=id
          for(const s of f.options)lista.append(new Option(s,s))
          folla.append(lista)
        }
        input.setAttribute('list',id)
      }
      input.oninput=()=>gardar(f,input.value)
    }
    if(!grande){
      input.dataset.key=f.key
      input.title=etiqueta(f,i)
      input.onfocus=()=>cambiarSeleccion(f,i,input)
      input.onclick=()=>cambiarSeleccion(f,i,input)
    }
    if(!entradas.has(f.key))entradas.set(f.key,new Set())
    entradas.get(f.key).add(input)
    refrescar(f)
    return input
  }
  function colocar(f,w,i){
    const input=control(f,i)
    const box=boxes[pagina]
    input.style.left=w.left/box.width*100+'%'
    input.style.top=w.top/box.height*100+'%'
    input.style.width=w.width/box.width*100+'%'
    input.style.height=w.height/box.height*100+'%'
    input.style.fontSize=Math.min(10,w.height*.66)/box.width*100+'cqw'
    if(f.extra)input.classList.add('pdfLibre')
    folla.append(input)
    return input
  }
  function enfocar(input,grande=false){
    if(!input)return
    input.focus({preventScroll:true})
    input.scrollIntoView({block:'center',inline:'nearest'})
    if(grande&&actual?.input===input)actual.copia.focus({preventScroll:true})
  }
  function modo(activo,campo){
    engadindo=activo
    movendo=campo
    texto.setAttribute('aria-pressed',String(activo))
    folla.classList.toggle('pdfEngadindo',activo)
    axuda.textContent=campo?
      t('Pulsa en el nuevo lugar. En la caja de texto también puedes usar Alt y las flechas.','Preme no novo lugar. Na caixa de texto tamén podes usar Alt e as frechas.'):activo?
      t('Pulsa donde empieza el texto o usa Intro para colocarlo en el centro.','Preme onde comeza o texto ou usa Intro para colocalo no centro.'):mensaxe
    if(activo)papel.focus({preventScroll:true})
  }
  function engadir(x,y){
    if(movendo){
      mover(movendo,x-2,y-movendo.height/2)
      modo(false)
      actual.copia.focus({preventScroll:true})
      return
    }
    modo(false)
    if(extras.length>=250)return aviso(t('Límite de 250 cuadros de texto.','Límite de 250 cadros de texto.'))
    const box=boxes[pagina],height=15
    const left=Math.max(0,Math.min(x-2,box.width-10)),top=Math.max(0,Math.min(y-height/2,box.height-height))
    const f={key:'x'+(++ultimo),page:pagina,left,top,width:Math.min(126,box.width-left),height,value:'',extra:true,kind:'text'}
    extras.push(f)
    modificado()
    enfocar(colocar(f,f,0),true)
  }
  function mover(f,x,y){
    const box=boxes[pagina]
    f.left=Math.max(0,Math.min(x,box.width-f.width))
    f.top=Math.max(0,Math.min(y,box.height-f.height))
    actual.input.style.left=f.left/box.width*100+'%'
    actual.input.style.top=f.top/box.height*100+'%'
    modificado()
  }
  folla.onclick=e=>{
    if(!engadindo||!folla.querySelector('canvas'))return
    const rect=folla.getBoundingClientRect(),box=boxes[pagina]
    engadir((e.clientX-rect.x)*box.width/rect.width,(e.clientY-rect.y)*box.height/rect.height)
  }
  papel.onkeydown=e=>{
    if(!engadindo)return
    if(e.key==='Escape'){e.preventDefault();modo(false)}
    if(e.key==='Enter'){
      e.preventDefault()
      const box=boxes[pagina]
      engadir((papel.scrollLeft+papel.clientWidth/2)/folla.offsetWidth*box.width,
        (papel.scrollTop+papel.clientHeight/2)/folla.offsetHeight*box.height)
    }
  }
  function ancho(f,dx){
    f.width=Math.max(10,Math.min(boxes[pagina].width-f.left,f.width+dx))
    actual.input.style.width=f.width/boxes[pagina].width*100+'%'
    modificado()
  }
  function quitar(f){
    modo(false)
    extras.splice(extras.indexOf(f),1)
    entradas.delete(f.key)
    actual.input.remove()
    actual=null
    editor.replaceChildren()
    modificado()
    texto.focus()
  }
  function dimension(){
    const box=boxes[pagina]
    const base=Math.min(Math.max(255,papel.clientWidth-24),925)
    const w=Math.min(3400,Math.round(base*zoom))
    folla.style.width=w+'px'
    folla.style.height=Math.round(w*box.height/box.width)+'px'
  }
  function ampliar(n){
    zoom=Math.max(.75,Math.min(3,n))
    menos.disabled=zoom===.75
    mais.disabled=zoom===3
    nivel.textContent=Math.round(zoom*100)+'%'
    dimension()
    if(actual)actual.input.scrollIntoView({block:'center',inline:'nearest'})
  }
  const obs=new ResizeObserver(dimension)
  obs.observe(papel)
  async function mudar(n,foco=''){
    const id=++seq
    tarefa?.cancel()
    modo(false)
    actual=null
    editor.replaceChildren()
    entradas.clear()
    pagina=n
    numero.textContent=(n+1)+' / '+boxes.length
    anterior.disabled=n===0
    seguinte.disabled=n===boxes.length-1
    texto.disabled=true
    folla.replaceChildren(el('p','pdfCargando',t('Cargando página…','Cargando a páxina…')))
    dimension()
    papel.scrollTo(0,0)
    try{
      const page=await pdf.getPage(n+1)
      if(seq!==id)return
      const {width,height}=boxes[n]
      const scale=Math.min(3.2,3200/width,4200/height)
      const canvas=el('canvas')
      const viewport=page.getViewport({scale})
      canvas.width=Math.ceil(viewport.width)
      canvas.height=Math.ceil(viewport.height)
      tarefa=page.render({canvasContext:canvas.getContext('2d'),viewport,annotationMode:0})
      await tarefa.promise
      if(seq!==id)return
      folla.replaceChildren(canvas)
      texto.disabled=false
      const items=lista.flatMap(f=>f.widgets.map((w,i)=>({f,w,i}))).filter(o=>o.w.page===n)
      items.sort((a,b)=>a.w.top-b.w.top||a.w.left-b.w.left)
      for(const {f,w,i} of items)colocar(f,w,i)
      for(const f of extras)if(f.page===n)colocar(f,f,0)
      if(foco==='first'||foco==='last')enfocar([...folla.querySelectorAll('.pdfEntrada')].at(foco==='first'?0:-1),true)
      else if(foco)enfocar(entradas.get(foco)?.values().next().value,true)
    }catch{
      if(seq===id){
        const msg=t('No se pudo mostrar esta página. Comprueba el original antes de continuar.','Non se puido amosar esta páxina. Comproba o orixinal antes de continuar.')
        folla.replaceChildren(el('p','pdfCargando',msg))
        aviso(msg)
      }
    }
  }
  return {barra,papel,axuda,editor,iniciar:()=>mudar(0),etiqueta,retomar(datos){
    for(const k of Object.keys(valores))delete valores[k]
    Object.assign(valores,datos.valores)
    extras.splice(0,extras.length,...datos.extras)
    ultimo=extras.length
    mudar(0)
  },actualizar:()=>entradas.forEach((v,key)=>{
    const f=lista.find(x=>x.key===key)
    if(f)refrescar(f)
  }),corrixir(key){
    const f=lista.find(c=>c.key===key)||extras.find(c=>c.key===key)
    if(!f)return
    if(entradas.has(key))enfocar(entradas.get(key).values().next().value,true)
    else mudar(f.extra?f.page:f.widgets[0].page,key)
  },cerrar(){seq++;obs.disconnect();tarefa?.cancel()}}
}
