import {idModelo} from './documentos.mjs'
import {editorImpreso} from './impreso-editor.mjs'

export function crearImpresos({el,button,link,t,icon,local,registro}){
  const ui={el,button,link,t,icon}
  function abrir(f,c,anexo,datos,pesca){
    editorImpreso({...ui,f,c,reg:registro(f.id),anexo,datos:typeof datos==='function'?datos():datos,pesca,local:local()})
  }
  function principal(f,c,{datos,pesca,clase='primary'}={}){
    if(c.impreso&&!c.modelo)return link(t('Rellenar para imprimir en la Xunta','Cubrir para imprimir na Xunta'),c.impreso,clase,'file')
    if(c.copia){
      if(!local())return link(t('Copia de la solicitud','Copia da solicitude'),c.copia.url,clase,'file')
      return button(t('Preparar copia en PDF','Preparar copia en PDF'),()=>abrir(f,c,c.copia,datos),clase,'file')
    }
    if(!idModelo(c.modelo))return null
    if(!local()&&!c.hash)return link(t('Modelo en blanco','Modelo en branco'),c.modelo,clase,'file')
    const etiqueta=pesca?t('Completar solicitud en PDF','Completar solicitude en PDF'):t('Rellenar solicitud','Cubrir solicitude')
    return button(etiqueta,()=>abrir(f,c,null,datos,pesca),clase,'file')
  }
  function anexos(f,c){
    if(!c.anexos.length)return null
    const list=el('details','paper anexos',el('summary','',t('Anexos y documentos','Anexos e documentos')+' · '+c.anexos.length))
    list.append(el('p','chatNote',t('Comprueba en la ficha qué documentos te corresponden y en qué fase debes aportarlos.','Comproba na ficha que documentos che corresponden e en que fase debes achegalos.')))
    let etapa=''
    for(const anexo of c.anexos){
      const fase=anexo.later?[t('Después de presentar','Despois de presentar'),anexo.stage].filter(Boolean).join(' · '):anexo.stage
      if(fase&&fase!==etapa){
        etapa=fase
        list.append(el('h3','subHead',etapa))
      }
      const editar=anexo.format==='pdf'&&local()?button(t('Rellenar','Cubrir'),()=>abrir(f,c,anexo),'secondary','file'):null
      if(editar)editar.setAttribute('aria-label',t('Rellenar ','Cubrir ')+anexo.title)
      list.append(el('div','anexoFila',el('div','',el('span','anexoTipo',anexo.format==='file'?t('Archivo','Arquivo'):anexo.format.toUpperCase()),
        link(anexo.title,anexo.url)),editar))
    }
    return list
  }
  function requisitos(f,primera='documents'){
    const reg=registro(f.id)
    if(!reg||!f.official)return null
    const {id,year,pub}=reg,lang=f.lang
    const titulo=t('Requisitos y documentación de la Xunta','Requisitos e documentación da Xunta')
    const panel=el('details','paper requisitos',el('summary','',titulo))
    const contenido=el('div','reqContido')
    const apartados={
      audience:[t('Quién puede solicitarlo','Quen pode solicitalo'),'DS002'],
      period:[t('Plazo','Prazo'),'DS003'],
      documents:[t('Documentación','Documentación'),'DS005']
    }
    const origen=k=>link(apartados[k][0],f.url+'#'+apartados[k][1],'textLink')
    const fallback=()=>el('div','chatActions',...Object.keys(apartados).map(origen))
    let cargando=false,listo=false
    async function cargar(){
      if(cargando||listo||!panel.open)return
      if(!local()){
        contenido.replaceChildren(fallback())
        return
      }
      cargando=true
      const msg=el('p','chatNote',t('Consultando la ficha oficial…','Consultando a ficha oficial…'))
      msg.setAttribute('role','status')
      contenido.replaceChildren(msg)
      try{
        const res=await fetch('/api/requisitos',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({id,year,pub,lang}),mode:'same-origin',credentials:'omit',
          redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000)})
        if(!res.ok)throw Error('Ficha')
        const data=await res.json()
        if(!panel.isConnected)return
        const keys=Object.keys(apartados).filter(k=>Array.isArray(data[k])&&data[k].length)
        if(!keys.length)throw Error('Ficha')
        const tabs=el('div','reqTabs')
        tabs.setAttribute('role','group')
        tabs.setAttribute('aria-label',titulo)
        const texto=el('div','reqTexto')
        texto.tabIndex=0
        texto.setAttribute('role','region')
        const fuente=el('div','reqFonte')
        function ver(k){
          const [name,anchor]=apartados[k]
          for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.value===k))
          texto.setAttribute('aria-label',name)
          texto.replaceChildren(...data[k].map(s=>el('p','',s)))
          texto.scrollTop=0
          fuente.replaceChildren(link(t('Ver en la ficha oficial','Ver na ficha oficial')+' · '+id,f.url+'#'+anchor,'textLink','next'))
        }
        for(const k of keys){
          const b=button(apartados[k][0],()=>ver(k),'reqOpt')
          b.value=k
          tabs.append(b)
        }
        contenido.replaceChildren(tabs,texto,fuente)
        ver(keys.includes(primera)?primera:keys[0])
        listo=true
      }catch{
        contenido.replaceChildren(el('p','chatNote',t('No se pudo leer la ficha aquí. Consulta la sección en la sede.','Non se puido ler a ficha aquí. Consulta a sección na sede.')),fallback(),
          button(t('Reintentar','Tentar de novo'),cargar,'textLink','refresh'))
      }finally{cargando=false}
    }
    panel.ontoggle=cargar
    panel.append(contenido)
    return panel
  }
  return {principal,anexos,requisitos}
}
