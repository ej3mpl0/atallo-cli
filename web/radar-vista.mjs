import {memoriaRadar,claveRadar,seguir,estadoRadar,actualizarMarca,revisar,resumenRadar,
  datasRadar,maximo,fases,nomeFase,avisos,fichaRadar} from './radar.mjs'
import {nomeMotivo,textosAnexos,edicion} from './revision.mjs'
import {dataConHora,normal,hoxeMadrid,procedencia} from './motor.mjs'
import {buscarArquivo,fichaArquivo} from './arquivo.mjs'
import {descargarDatas,nomeTipo,horaEvento} from './calendario.mjs'
import {sensible} from './itinerario.mjs'

const data=d=>d?d.slice(0,10).split('-').reverse().join('/'):'—'
function tramo(r,t){
  const inicio=r.start&&dataConHora(r.start,horaEvento({reg:r,tipo:'apertura'}))
  const fin=r.end&&dataConHora(r.end,horaEvento({reg:r,tipo:'peche'}))
  if(inicio&&fin)return inicio+' – '+fin
  if(inicio)return t('Desde el ','Desde o ')+inicio
  if(fin)return t('Hasta el ','Ata o ')+fin
  return t('Sin fechas publicadas','Sen datas publicadas')
}

export function crearRadar({actual,idioma,el,button,t,icon,checks,modal,ligada,cambio}){
  const mem=memoriaRadar(),{mapa}=mem
  const listas=new WeakMap()
  const resumen=()=>resumenRadar(actual(),mapa,idioma())
  const estado=id=>mapa.has(id)?estadoRadar(actual(),mapa.get(id),idioma()):null
  function restaurar(){
    for(const [id,flags] of checks){
      if(ligada(id))continue
      const ctx=fichaRadar(actual(),id)
      if(!ctx||ctx.base.archived||flags.length!==ctx.steps.length)checks.delete(id)
    }
    for(const s of resumen().rows){
      if(ligada(s.id))continue
      // A ficha e a conversa poden ter unha lista aberta nesta mesma lapela.
      // Non substituír a referencia que empregan as súas caixas de verificación.
      const flags=checks.get(s.id)
      if(s.missing||s.base.archived||s.older)flags?.fill(false)
      else if(flags)flags.splice(0,flags.length,...s.progress.flags)
      else checks.set(s.id,[...s.progress.flags])
    }
  }
  window.addEventListener('storage',e=>{
    if((e.key!==claveRadar&&e.key!==null)||!mem.recordar)return
    const previos=[...mapa.keys()]
    if(mem.ler()){
      for(const id of previos)if(!mapa.has(id)&&!ligada(id))checks.get(id)?.fill(false)
      restaurar()
      for(const btn of document.querySelectorAll('[data-seguir]'))listas.get(btn)?.()
    }
    cambio(true)
  })
  function error(){
    return ({
      read:t('No se pudo leer el radar guardado. Puedes seguir en esta pestaña.','Non se puido ler o radar gardado. Podes seguir nesta lapela.'),
      write:t('No se guardaron los últimos cambios. La copia anterior puede seguir en el navegador.',
        'Non se gardaron os últimos cambios. A copia anterior pode seguir no navegador.'),
      conflict:t('Otra pestaña modificó el radar. Se ha pausado el guardado. Recarga para ver su versión.',
        'Outra lapela modificou o radar. Pausouse o gardado. Recarga para ver a súa versión.'),
      erase:t('No se pudo borrar la copia. Revisa los permisos y borra los datos del sitio en el navegador.',
        'Non se puido borrar a copia. Revisa os permisos e borra os datos do sitio no navegador.')
    })[mem.erro]
  }
  function gardar(){
    const ok=mem.gardar()
    cambio()
    if(!ok)modal('Atallo Radar',el('p','',error()))
  }
  function engadir(ids){
    const novas=[...new Set(ids)].filter(id=>!mapa.has(id))
    if(mapa.size+novas.length>maximo){
      modal('Atallo Radar',el('p','',t('Puedes seguir hasta 100 trámites. Quita uno antes de añadir otro.',
        'Podes seguir ata 100 trámites. Quita un antes de engadir outro.')))
      return false
    }
    for(const id of novas){
      const e=seguir(actual(),id,ligada(id)?undefined:checks.get(id))
      if(e)mapa.set(id,e)
    }
    gardar()
    return true
  }
  function modificar(id,params){
    const s=estado(id)
    if(!s||s.older||s.missing)return
    mapa.set(id,actualizarMarca(s,params))
    gardar()
  }
  function aceptar(id){
    mapa.set(id,revisar(actual(),estado(id)))
    gardar()
  }
  function pintar(b){
    const id=b.dataset.seguir,activo=mapa.has(id)
    b.replaceChildren(icon(activo?'tick':'plus',16),activo?t('Siguiendo','Seguindo'):'Seguir')
    b.setAttribute('aria-pressed',String(activo))
    b.setAttribute('aria-label',activo?t('Siguiendo','Seguindo')+' · '+id+' · '+t('Dejar de seguir','Deixar de seguir'):
      t('Seguir en mi radar','Seguir no meu radar')+' · '+id)
    b.title=activo?t('Dejar de seguir','Deixar de seguir'):mem.recordar?t('Guardar en el radar','Gardar no radar'):
      t('Seguir solo en esta pestaña','Seguir só nesta lapela')
  }
  function confirmar(pregunta,accion,fn){
    const cerrar=()=>document.getElementById('dialog').close()
    modal(pregunta,el('div','btnline',button('Cancelar',cerrar,'secondary'),button(accion,()=>{cerrar();fn()},'primary')))
  }
  function boton(id,onChange){
    const b=button('',()=>{
      const cambiar=()=>{
        if(mapa.has(id)){
          mapa.delete(id)
          if(!ligada(id))checks.get(id)?.fill(false)
          gardar()
        }else if(!engadir([id]))return
        pintar(b)
        onChange?.()
      }
      const p=mapa.get(id)?.progress
      if(p&&(p.flags.some(Boolean)||p.reminder||!['preparando','seguindo'].includes(p.stage))){
        confirmar(t('¿Quitar '+id+' y su progreso del radar?','Quitar '+id+' e o seu progreso do radar?'),
          'Quitar',cambiar)
      }else cambiar()
    },'follow')
    b.dataset.seguir=id
    pintar(b)
    return b
  }
  function actualizar(){
    for(const btn of document.querySelectorAll('[data-seguir]'))pintar(btn)
  }
  function botonLista(id,refrescar){
    const b=boton(id,refrescar)
    listas.set(b,refrescar)
    return b
  }
  function borrar(fn){
    confirmar(t('¿Borrar todo el radar y sus marcas?','Borrar todo o radar e as súas marcas?'),
      t('Borrar radar','Borrar radar'),()=>{
        for(const id of mapa.keys())if(!ligada(id))checks.delete(id)
        mapa.clear()
        mem.permitir(false)
        cambio()
        fn()
      })
  }
  const recordatorios=()=>datasRadar(resumen().rows).filter(e=>e.tipo==='recordatorio')
  return {mem,mapa,resumen,estado,restaurar,boton,botonLista,actualizar,engadir,modificar,aceptar,borrar,error,recordatorios}
}

export function vistaRadar({actual,lang,el,button,link,t,icon,estado,abrir,radar,verCalendario,verHistorial,check,sync}){
  const {mem,mapa}=radar
  const root=el('section','radar')
  const box=el('div','radarResults')
  const busca=el('input')
  busca.type='search'
  busca.autocomplete='off'
  busca.maxLength=160
  busca.placeholder=t('Busca un trámite o código para seguirlo','Busca un trámite ou código para seguilo')
  busca.setAttribute('aria-label',busca.placeholder)
  const resultados=el('div','radarOptions')
  const axuda=el('div','radarFind',el('label','',icon('search'),busca),resultados)
  function buscar(){
    const q=busca.value.trim()
    resultados.replaceChildren()
    if(!q)return
    if(sensible(q)||!normal(q)){
      resultados.append(el('p','small',t('Usa solo títulos o códigos públicos.','Usa só títulos ou códigos públicos.')))
      return
    }
    const {items,question}=actual.engine.consultar(q,lang)
    const vistos=new Set(items.map(f=>f.id))
    const anteriores=buscarArquivo(actual.anteriores(),q).filter(r=>!vistos.has(r.id)).slice(0,3).map(r=>fichaArquivo(r,lang))
    const filas=[...items.slice(0,6),...anteriores]
    if(question)resultados.append(el('p','small',question))
    if(!filas.length)resultados.append(el('p','small',t('Sin coincidencias. Prueba otro término.','Sen coincidencias. Proba outro termo.')))
    for(const f of filas){
      const rotulo=[f.id,f.archived?t('Solo consulta','Só consulta'):'',f.title].filter(Boolean).join(' · ')
      const nombre=f.archived?link(rotulo,f.url):button(rotulo,()=>abrir(f.id),'radarTitle')
      resultados.append(el('div','radarHit',nombre,radar.boton(f.id,()=>{
        if(mapa.has(f.id)){busca.value='';estado.filtro='all';estado.seleccion=f.id;buscar()}
        pintar()
        busca.focus({preventScroll:true})
      })))
    }
  }
  busca.oninput=buscar
  busca.onkeydown=e=>{
    if(e.key==='Escape'){busca.value='';buscar()}
    if(e.key==='Enter')resultados.querySelector('.follow')?.focus()
  }

  const guardar=el('input')
  guardar.type='checkbox'
  const nota=el('p','small')
  nota.setAttribute('role','status')
  const borrar=button(t('Borrar radar','Borrar radar'),()=>radar.borrar(()=>{estado.filtro='all';busca.value='';buscar();pintar()}),'textLink')
  guardar.onchange=()=>{mem.permitir(guardar.checked);pintar()}
  root.append(el('div','radarHeader',el('div','',el('h2','',t('Mi radar','O meu radar')),
    el('p','small',t('Comprueba qué cambió desde tu última revisión y apunta tus próximos pasos.',
      'Comproba que cambiou desde a túa última revisión e anota os seguintes pasos.'))),
    el('label','radarRemember',guardar,icon('lock',16),t('Recordar en este navegador','Lembrar neste navegador'))),
    el('div','radarNote',nota,borrar),axuda,box)

  function avisosCambio(s,card){
    if(s.older)card.append(el('p','radarWarn',t('Esta copia es anterior a tu revisión. Actualiza la guía antes de continuar.',
      'Esta copia é anterior á túa revisión. Actualiza a guía antes de continuar.')))
    if(s.pending&&!s.base.timeUnconfirmed)card.append(el('p','radarWarn',t('Plazo sin confirmar. Compruébalo en la sede.',
      'Prazo sen confirmar. Compróbao na sede.')))
    if(!s.changes.length)return
    const d=el('div','radarDelta',el('strong','',s.changes.map(k=>nomeMotivo(k,lang)).join(' · ')))
    if(s.changes.includes('removed'))d.append(el('p','',t('El código ya no figura en la guía actual. La baja no confirma el cierre.',
      'O código xa non figura na guía actual. A baixa non confirma o peche.')))
    if(s.changes.includes('edition'))d.append(el('p','',edicion(s.entry.base)+' → '+edicion(s.base)+t(' · Revisa los requisitos y el modelo antes de reutilizar documentos.',
      ' · Revisa os requisitos e o modelo antes de reutilizar documentos.')))
    if(s.changes.includes('list')||s.changes.includes('edition'))d.append(el('p','',
      t('Revisa los pasos de esta edición. Las marcas anteriores no se trasladan.',
        'Revisa os pasos desta edición. As marcas anteriores non se trasladan.')))
    if(s.changes.includes('deadline'))d.append(el('p','',tramo(s.entry.base,t)+' → '+tramo(s.base,t)),
      el('p','',t('Actualiza las fechas que hayas descargado.','Actualiza as datas que descargaches.')),
      s.events.length?button(t('Descargar nuevos plazos .ics','Descargar novos prazos .ics'),
        ()=>descargarDatas(s.events,lang,s.id),'textLink','calendar'):null)
    if(s.changes.includes('title'))d.append(el('p','',t('Título anterior · ','Título anterior · ')+s.entry.base[lang].title))
    if(s.changes.includes('channel')||s.changes.includes('model')){
      const via=r=>r.direct?t('Enlace directo','Ligazón directa'):t('Sin enlace directo','Sen ligazón directa')
      if(s.entry.base.direct!==s.base.direct)d.append(el('p','',via(s.entry.base)+' → '+via(s.base)))
      if(s.diff.channels?.length)d.append(el('p','',s.diff.channels.map(k=>nomeMotivo(k,lang)).join(' · ')))
      d.append(el('p','',t('Verifica el canal y el formulario antes de continuar.','Verifica a canle e o formulario antes de continuar.')))
    }
    const anexos=textosAnexos(s.diff,lang)
    if(anexos.length){
      d.append(el('ul','',...anexos.map(a=>el('li','',a))),
        el('p','',t('El índice cambió. Confirma en la sede qué documentos siguen siendo obligatorios.',
          'O índice cambiou. Confirma na sede que documentos seguen a ser obrigatorios.')),
        link(t('Revisar requisitos en la sede','Revisar requisitos na sede'),s.ficha.url+'#DS005','textLink','file'))
    }
    d.append(button(t('Marcar como revisado','Marcar como revisado'),()=>{
      radar.aceptar(s.id)
      pintar('tabs')
    },'textLink','tick'))
    card.append(d)
  }

  function progreso(s){
    const {id,progress,steps}=s
    const details=el('details','radarProgress')
    if(estado.aberto===id)details.open=true
    const count=el('span','')
    const actualizar=()=>count.textContent=progress.flags.filter(Boolean).length+' / '+steps.length+' pasos'
    actualizar()
    const fase=el('select')
    for(const key of fases)fase.add(new Option(nomeFase(key,lang),key,false,key===progress.stage))
    const lembra=el('input')
    lembra.type='date'
    lembra.value=progress.reminder
    lembra.min='1900-01-01'
    lembra.max='9999-12-31'
    const aviso=el('select')
    for(const n of avisos)aviso.add(new Option(n===0?t('Sin avisos','Sen avisos'):n===1?t('Solo hoy','Só hoxe'):n+' días',n,false,n===s.entry.days))
    const cambiar=(campo,params)=>{
      estado.aberto=id
      radar.modificar(id,params)
      pintar(campo+'-'+id)
    }
    const control=(k,label,ctrl)=>{
      ctrl.id=k+'-'+id
      return el('label','',el('span','',label),ctrl)
    }
    fase.onchange=()=>cambiar('stage',{stage:fase.value})
    aviso.onchange=()=>cambiar('days',{days:Number(aviso.value)})
    lembra.onchange=()=>{if(lembra.validity.valid)cambiar('reminder',{reminder:lembra.value})}
    const summary=el('summary','',el('span','',t('Mi progreso','O meu progreso')+' · '+nomeFase(progress.stage,lang)),
      steps.length?count:null,icon('chevron',18))
    summary.setAttribute('aria-label',summary.textContent+' · '+id)
    details.append(summary,el('div','radarFields',control('stage',t('Estado manual','Estado manual'),fase),
      control('reminder',t('Recordatorio personal','Recordatorio persoal'),lembra),
      !s.base.archived&&!s.base.shortcut?control('days',t('Avisos en el radar','Avisos no radar'),aviso):null))
    if(s.reset)details.append(el('p','radarWarn',t('La edición o la lista cambió. Comprueba los pasos de nuevo.',
      'A edición ou a lista cambiou. Comproba os pasos de novo.')))
    if(!s.base.archived&&steps.length){
      const flags=check(id,steps.length)
      for(const [i,text] of steps.entries()){
        const input=el('input')
        input.type='checkbox'
        input.checked=!!flags[i]
        input.onchange=()=>{
          flags[i]=input.checked
          sync(id,flags)
          count.textContent=flags.filter(Boolean).length+' / '+steps.length+' pasos'
          summary.setAttribute('aria-label',summary.textContent+' · '+id)
        }
        details.append(el('label','check',input,el('span','',text)))
      }
    }
    details.ontoggle=()=>{
      if(!details.isConnected)return
      if(details.open)estado.aberto=id
      else if(estado.aberto===id)estado.aberto=''
    }
    return details
  }

  function tarxeta(s){
    const {id,ficha:f,base}=s
    const card=el('article','radarCard')
    card.id='radar-'+id
    card.tabIndex=-1
    if(s.missing){
      card.append(el('h3','',id),el('p','small',t('Referencia no disponible en esta copia.','Referencia non dispoñible nesta copia.')),radar.boton(id,()=>pintar()))
      return card
    }
    const meta=[id,edicion(base),base.archived?t('Solo consulta','Só consulta'):''].filter(Boolean).join(' · ')
    card.append(el('div','radarLine',el('span','radarMeta',meta),radar.boton(id,()=>pintar('tabs'))),
      el('h3','',f.title))
    if(base.archived)card.append(el('p','small',t('Convocatoria anterior. Se avisará aquí si el código vuelve a la guía.',
      'Convocatoria anterior. Avisarase aquí se o código volve á guía.')))
    if(s.related.length)card.append(el('div','radarDelta',
      el('p','',t('Mismo título con otro código. Comprueba si hay relación.','Mesmo título con outro código. Comproba se hai relación.')),
      ...s.related.map(r=>link(r.id+' · '+r.title,r.url,'textLink'))))
    if(f.period)card.append(el('p','small',f.period))
    if(s.alerts.length||s.due)card.append(el('p','radarWarn',[
      ...s.alerts.map(e=>nomeTipo(e.tipo,lang)+' · '+dataConHora(e.dia,horaEvento(e))),
      ...(s.due?['Recordatorio · '+data(s.progress.reminder)]:[])].join(' · ')))
    avisosCambio(s,card)
    if(!s.older)card.append(progreso(s))
    const links=el('div','radarActions')
    if(s.next)links.append(link(s.next.title,s.next.url,'textLink','next'))
    else if(!base.archived&&!s.older)links.append(button(t('Continuar','Continuar'),()=>abrir(id),'textLink','next'))
    links.append(link(base.archived?t('Ficha histórica','Ficha histórica'):t('Fuente oficial','Fonte oficial'),f.url,'textLink','file'))
    if(!base.shortcut)links.append(button('Historial',()=>verHistorial(id),'textLink','history'))
    card.append(links)
    if(!base.shortcut){
      const fechas=[t('Referencia del ','Referencia do ')+data(hoxeMadrid(new Date(s.entry.at)))]
      if(!base.archived){
        fechas.push('Índice de anexos · '+(s.documentChecked?data(s.documentChecked):t('Sin fecha de revisión','Sen data de revisión')))
        fechas.push(procedencia(f))
      }
      card.append(el('p','radarDates',fechas.join('  /  ')))
      if(s.partial||s.incomplete)card.append(el('p','radarDates',t('Comparación parcial. Puede faltar historial o documentación.',
        'Comparación parcial. Pode faltar historial ou documentación.')))
    }
    return card
  }

  function agenda(rows){
    const events=datasRadar(rows)
    const panel=el('aside','radarAgenda',el('h3','',icon('calendar',20),t('Próximas fechas','Próximas datas')))
    if(!events.length)panel.append(el('p','small',t('Sin fechas próximas. Puedes añadir una fecha en «Mi progreso».',
      'Sen datas próximas. Podes engadir unha data en «O meu progreso».')))
    for(const e of events.slice(0,6)){
      const id=e.reg.id
      const b=button(el('span','',el('strong','',nomeTipo(e.tipo,lang)+' · '+id),
        el('span','',dataConHora(e.dia,horaEvento(e)))),()=>{
        estado.filtro='all'
        pintar('radar-'+id)
      },'radarDate')
      b.append(icon('next',16))
      panel.append(b)
    }
    panel.append(el('p','radarDates',t('Hora de Madrid. Confirma los plazos en la sede.','Hora de Madrid. Confirma os prazos na sede.')))
    if(events.length)panel.append(button(t('Descargar agenda .ics','Descargar axenda .ics'),()=>descargarDatas(events,lang,'Radar'),'textLink','file'))
    panel.append(button(t('Mi calendario','O meu calendario'),verCalendario,'textLink','calendar'))
    const legal=el('aside','radarLegal',el('h3','',t('Seguimiento oficial','Seguimento oficial')),
      el('p','small',t('Los estados los marcas tú. Para ver un expediente de la Xunta o responder a un aviso, entra en la sede.',
        'Os estados márcalos ti. Para ver un expediente da Xunta ou responder a un aviso, entra na sede.')))
    for(const [code,label] of [['EXPEDIENTES','Expedientes'],['NOTIFICA',t('Notificaciones','Notificacións')]]){
      const f=actual.engine.ficha(code,lang)
      if(f)legal.append(link(label,f.url,'textLink','next'))
    }
    return el('div','radarSide',panel,legal)
  }

  function pintar(foco){
    const {rows,changes,alerts}=radar.resumen()
    guardar.checked=mem.recordar
    nota.textContent=radar.error()||(mem.recordar?
      t('El navegador guarda los códigos, referencias públicas, marcas y recordatorios. Pueden revelar asuntos privados.',
        'O navegador garda os códigos, referencias públicas, marcas e recordatorios. Poden revelar asuntos privados.'):
      t('Solo en esta pestaña. Al recargar se perderán los códigos y las marcas. Los avisos se muestran al abrir Atallo.',
        'Só nesta lapela. Ao recargar perderanse os códigos e as marcas. Os avisos amósanse ao abrir Atallo.'))
    borrar.hidden=!rows.length&&!mem.recordar&&!mem.erro
    const tabs=el('div','radarTabs')
    tabs.id='tabs'
    tabs.tabIndex=-1
    tabs.setAttribute('role','group')
    tabs.setAttribute('aria-label',t('Filtrar mi radar','Filtrar o meu radar'))
    const groups={all:rows,changes,alerts}
    estado.filtro??='all'
    for(const [k,label] of [['all',t('Siguiendo','Seguindo')],['changes',t('Con cambios','Con cambios')],['alerts','Avisos']]){
      const b=button(el('span','',label,el('b','',String(groups[k].length))),()=>{estado.filtro=k;pintar('radarFilter-'+k)},'radarTab')
      b.id='radarFilter-'+k
      b.setAttribute('aria-pressed',String(estado.filtro===k))
      tabs.append(b)
    }
    const cards=el('div','radarCards')
    const visibles=groups[estado.filtro].slice().sort((a,b)=>Number(b.id===estado.seleccion)-Number(a.id===estado.seleccion)||
      Number(!!b.changes.length)-Number(!!a.changes.length)||Number(!!b.alerts.length||b.due)-Number(!!a.alerts.length||a.due))
    if(!rows.length){
      const ejemplos=el('div','radarSamples')
      cards.append(el('h3','',t('Empieza con un trámite','Comeza cun trámite')),
        el('p','small',t('Sigue un código para detectar cambios de convocatoria, plazos, formularios y anexos. También puedes seguir convocatorias anteriores.',
          'Segue un código para detectar cambios de convocatoria, prazos, formularios e anexos. Tamén podes seguir convocatorias anteriores.')),ejemplos)
      for(const [id,label] of [['VI482E',t('Ayuda al alquiler para emanciparse','Axuda ao alugueiro para emanciparse')],
        ['ED330B','Libros de texto'],['BS427A','Familia monoparental'],['VI406M',t('Rehabilitación de viviendas','Rehabilitación de vivendas')]]){
        const ctx=fichaRadar(actual,id,lang)
        if(ctx)ejemplos.append(el('div','radarHit',el('span','',el('strong','',label),el('small','',id+(ctx.base.archived?t(' · Anterior',' · Anterior'):''))),
          radar.boton(id,()=>{estado.filtro='all';pintar('radar-'+id)})))
      }
    }else if(!visibles.length)cards.append(el('p','small',estado.filtro==='changes'?t('Sin cambios desde tu revisión.','Sen cambios desde a túa revisión.'):
      t('Sin avisos pendientes.','Sen avisos pendentes.')))
    else cards.append(...visibles.map(tarxeta))
    box.replaceChildren(tabs,el('div','radarLayout',cards,agenda(rows)))
    if(foco){
      const control=root.querySelector('#'+foco)||tabs
      control.focus({preventScroll:true})
      control.scrollIntoView({block:'nearest'})
    }
  }
  pintar()
  return root
}
