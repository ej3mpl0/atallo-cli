import {nomePlan,rutas} from './preguntas.mjs'
import {preguntasPlan,plan,follaPlan,datasPlan} from './plans.mjs'
import {descargarDatas} from './calendario.mjs'
import {procedencia} from './motor.mjs'

const simbolo={vivenda:'house',familia:'family',nacemento:'family',emprego:'briefcase',desemprego:'briefcase',
  estudos:'book',coidados:'care',dependencia:'care',inclusion:'compass'}

export const vistaAxudas=opts=>cuestionario(opts,false)
export const vistaPercorridos=opts=>cuestionario(opts,true)

function cuestionario(opts,percorrido){
  const {actual,el,button,t,icon,estado,lang,aoCambiar}=opts
  const root=el('section','plan')
  const titulo=percorrido?t('Recorridos guiados','Percorridos guiados'):
    t('¿Qué ayudas puedo solicitar?','Que axudas podo solicitar?')
  const privacidade=()=>el('p','planPrivacy small',icon('lock',16),
    t('Las respuestas se quedan en esta pestaña. Puedes borrarlas o cerrar la pestaña.',
      'As respostas quedan nesta lapela. Podes borralas ou pechar a lapela.'))
  function comezar(ruta=''){
    Object.assign(estado,{ruta,answers:{},selected:null,current:'',draft:null,open:new Set()})
    aoCambiar()
    debuxar(true)
  }
  function debuxar(focus=false){
    root.replaceChildren()
    const {ruta='',answers:a={}}=estado
    const campos=preguntasPlan(actual,a,lang,ruta)
    // Se se actualiza o catálogo, unha pregunta específica dunha edición
    // anterior podería deixar de existir. Non arrastrar esa resposta.
    for(const key of Object.keys(a))if(!campos.some(c=>c.id===key))delete a[key]
    let campo=campos.find(c=>c.id===estado.current)
    if(!campo)campo=campos.find(c=>a[c.id]===undefined)
    if(percorrido&&!ruta){
      const grid=el('div','planGrid')
      for(const r of rutas(lang)){
        const b=button(el('span','planRouteTitle',icon(simbolo[r.key],24),r.title,icon('next')),
          ()=>comezar(r.key),'planRoute')
        b.append(el('span','small',r.summary))
        b.dataset.ruta=r.key
        grid.append(b)
      }
      root.append(el('h2','',titulo),el('p','summary',t('Elige una situación para ordenar las gestiones y preparar una lista conjunta.',
        'Escolle unha situación para ordenar as xestións e preparar unha lista conxunta.')),grid,privacidade())
    }else{
      const nome=ruta?nomePlan(ruta,lang):titulo
      const borrar=()=>comezar()
      const reset=button(percorrido?t('Cambiar recorrido','Cambiar percorrido'):
        t('Borrar respuestas','Borrar respostas'),borrar,'textLink',percorrido?'route':'close')
      const cabeceira=el('div','planTop',el('span','planName',icon(ruta?simbolo[ruta]:'compass'),nome),reset)
      root.append(cabeceira)
      const ir=id=>{estado.current=id;estado.draft=null;debuxar(true)}
      if(campo){
        const {id,multiple,options}=campo
        const posicion=campos.indexOf(campo)
        const responder=value=>{
          // As preguntas posteriores poden cambiar segundo esta resposta.
          // Conservar as anteriores, pero revalidar a rama dependente.
          if(JSON.stringify(a[id])!==JSON.stringify(value)){
            estado.answers={...a,[id]:value}
            for(const c of campos.slice(posicion+1))delete estado.answers[c.id]
            estado.selected=null
            estado.open=new Set()
          }
          estado.draft=null
          const novas=preguntasPlan(actual,estado.answers,lang,ruta)
          estado.current=novas[posicion+1]?.id||''
          debuxar(true)
        }
        const avanzar=button(t('Continuar','Continuar'),()=>responder(options.map(o=>o.value)
          .filter(v=>estado.draft.includes(v))),'primary')
        avanzar.append(icon('next',17))
        const choices=el('div',multiple?'planAreas':'planAnswers')
        choices.setAttribute('role','group')
        choices.setAttribute('aria-labelledby','planQuestion')
        const heading=el('h2','',campo.title)
        heading.id='planQuestion'
        choices.dataset.pregunta=id
        if(multiple){
          estado.draft??=[...(a[id]||[])]
          avanzar.disabled=!estado.draft.length
        }
        for(const {value,label} of options){
          if(multiple){
            const input=el('input')
            input.type='checkbox'
            input.value=value
            input.checked=estado.draft.includes(value)
            input.onchange=()=>{
              estado.draft=Array.from(choices.querySelectorAll('input:checked'),i=>i.value)
              avanzar.disabled=!estado.draft.length
            }
            choices.append(el('label','planOption',icon(simbolo[value],21),el('span','',label),input))
          }else{
            const b=button(el('span','',label),()=>responder(value),'planOption')
            b.dataset.valor=value
            b.append(icon(a[id]===value?'tick':'next',18))
            if(a[id]===value)b.setAttribute('aria-current','true')
            choices.append(b)
          }
        }
        const skip=button(t('No lo sé o prefiero saltar','Non o sei ou prefiro saltar'),()=>responder('?'),'textLink planSkip')
        const back=posicion?button(t('Anterior','Anterior'),()=>ir(campos[posicion-1].id),'textLink','back'):null
        const info=multiple?t('Puedes elegir varias. Te orientamos con una selección de programas y sus requisitos.',
          'Podes escoller varias. Orientámoste cunha selección de programas e os seus requisitos.'):
          t('Pregunta ','Pregunta ')+(posicion+1)
        const area=el('div','planStep',heading,el('p','small',info),choices,
          el('div','planControls',back,multiple?avanzar:skip),privacidade())
        root.append(area)
      }else{
        const resultado=plan(actual,a,lang,ruta)
        const editar=button(t('Revisar respuestas','Revisar respostas'),()=>ir(campos[0].id),'textLink','back')
        root.append(el('h2','',ruta?t('Tu recorrido de ','O teu percorrido de ')+resultado.title.toLocaleLowerCase(lang):resultado.title),
          el('p','small planNotice',resultado.notice),editar)
        if(resultado.notes.length)root.append(el('aside','notice',...resultado.notes.map(n=>el('p','',n))))
        root.append(folla(opts,resultado),el('div','planEnd',privacidade(),
          button(t('Terminar y borrar respuestas','Rematar e borrar respostas'),borrar,'textLink','close')))
      }
    }
    if(focus){
      const h=root.querySelector('h2')
      h.tabIndex=-1
      h.focus({preventScroll:true})
      root.scrollIntoView({block:'start'})
    }
  }
  debuxar()
  return root
}

function descargarTexto(txt){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([txt],{type:'text/plain;charset=utf-8'}))
  a.download='Atallo-lista.txt'
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}

function folla({actual,el,button,link,t,icon,estado,lang,radar,check,sync,seguir,abrir,verRadar},resultado){
  const {items}=resultado
  const content=el('div','planSheet'),lista=el('div','planItems'),panel=el('aside','planPanel')
  const ids=new Set(items.map(i=>i.id))
  const marcas=new Map(),seleccion=new Map()
  estado.open??=new Set()
  estado.selected??=new Set(items.filter(i=>!i.optional&&!i.reference).map(i=>i.id))
  const selected=estado.selected
  for(const id of selected)if(!ids.has(id))selected.delete(id)
  const total=el('p','planTotal'),fechas=el('span','small'),avance=el('progress')
  const cabeceira=el('h3','',t('Mi lista','A miña lista'))
  cabeceira.tabIndex=-1
  const atallo=button('',()=>{
    cabeceira.focus({preventScroll:true})
    panel.scrollIntoView({block:'start'})
  },'textLink planJump','list')
  total.setAttribute('role','status')
  avance.setAttribute('aria-label',t('Pasos completados','Pasos completados'))
  const ver=button(t('Ver mi radar','Ver o meu radar'),verRadar,'textLink','radar')
  const engadir=button(t('Seguir selección','Seguir selección'),()=>{
    if(radar.engadir([...selected]))verRadar()
  },'primary','radar')
  const descargar=button(t('Descargar lista .txt','Descargar lista .txt'),()=>{
    descargarTexto(follaPlan(resultado,selected,marcas,lang))
  },'textLink','file')
  const ics=button(t('Guardar fechas .ics','Gardar datas .ics'),()=>{
    descargarDatas(datasPlan(actual,resultado,selected),lang,'lista')
  },'textLink','calendar')
  const todo=button('',()=>{
    const marcar=selected.size!==items.length
    for(const [id,input] of seleccion){
      input.checked=marcar
      if(marcar)selected.add(id)
      else selected.delete(id)
    }
    actualizar()
  },'textLink')
  function actualizar(){
    const flags=[...selected].flatMap(id=>marcas.get(id)||[])
    const feitos=flags.filter(Boolean).length
    total.textContent=selected.size+t(' en la lista',' na lista')+(flags.length?' · '+feitos+'/'+flags.length+' pasos':'')
    atallo.replaceChildren(icon('list'),t('Ir a mi lista','Ir á miña lista')+' · '+selected.size,icon('chevron',16))
    avance.max=flags.length||1
    avance.value=feitos
    avance.hidden=!flags.length
    todo.textContent=selected.size===items.length?t('Quitar selección','Quitar selección'):t('Seleccionar todo','Seleccionar todo')
    descargar.disabled=!selected.size
    const seguindo=selected.size&&[...selected].every(id=>radar.mapa.has(id))
    engadir.disabled=!selected.size
    engadir.hidden=!!seguindo
    ver.hidden=!seguindo
    const n=datasPlan(actual,resultado,selected).length
    ics.hidden=!n
    fechas.textContent=n?n+t(' fechas próximas · Hora de Madrid',' datas próximas · Hora de Madrid'):
      selected.size?t('Sin próximas fechas publicadas para la selección.','Sen próximas datas publicadas para a selección.'):''
  }
  const papel={aid:t('Ayuda','Axuda'),management:t('Gestión','Xestión'),directory:'Portal'}
  let fase='',index=0
  for(const item of items){
    const {id,steps,reference}=item
    if(estado.ruta&&fase!==item.phase){
      fase=item.phase
      lista.append(el('h3','planPhase',el('span','',String(++index)),fase))
    }
    const card=el('article','planItem')
    card.dataset.codigo=id
    const input=el('input')
    input.type='checkbox'
    input.checked=selected.has(id)
    input.setAttribute('aria-label',t('Incluir en la lista','Incluír na lista')+' · '+item.title)
    input.onchange=()=>{
      if(input.checked)selected.add(id)
      else selected.delete(id)
      actualizar()
    }
    seleccion.set(id,input)
    const titulo=el(estado.ruta?'h4':'h3','',item.title)
    const etiqueta=[reference?t('Solo consulta','Só consulta'):papel[item.role],item.official?id:item.agency,
      item.edition].filter(Boolean).join(' · ')
    const seguirUn=seguir(id,()=>{
      const flags=marcas.get(id)
      if(flags){
        card.querySelectorAll('.planChecks input').forEach((c,i)=>{c.checked=flags[i]})
        card.querySelector('summary span').textContent=flags.filter(Boolean).length+' / '+steps.length
      }
      actualizar()
    })
    card.append(el('div','planCode',el('label','',input,etiqueta),seguirUn),titulo,
      el('p','planWhy',item.why),el('p','small planVerify',item.verify))
    if(item.period)card.append(el('p','small planPeriod',icon('calendar',16),item.period))
    if(steps.length){
      const flags=check(id,steps.length)
      marcas.set(id,flags)
      const contador=el('span')
      const detalles=el('details','planChecks',el('summary','',t('Preparación','Preparación'),contador))
      detalles.open=estado.open.has(id)
      detalles.ontoggle=()=>{
        if(detalles.open)estado.open.add(id)
        else estado.open.delete(id)
      }
      const contar=()=>{contador.textContent=flags.filter(Boolean).length+' / '+steps.length}
      contar()
      for(const [i,paso] of steps.entries()){
        const c=el('input')
        c.type='checkbox'
        c.checked=flags[i]
        c.onchange=()=>{
          flags[i]=c.checked
          sync(id,flags)
          contar()
          actualizar()
        }
        detalles.append(el('label','check',c,el('span','',paso)))
      }
      card.append(detalles)
    }
    card.append(el('div','planLinks',
      reference?null:button(t('Ver guía','Ver guía'),()=>abrir(id),'textLink','chat'),
      link(t('Fuente oficial','Fonte oficial')+' · '+item.agency,item.url,'small')))
    if(item.reviewedOn)card.append(el('p','small',procedencia(item,lang)))
    lista.append(card)
  }
  if(!items.length)return link(t('Buscar en la sede','Buscar na sede'),resultado.url,'textLink','search')
  panel.append(cabeceira,total,avance,todo,engadir,ver,
    el('p','small',radar.mem.recordar?t('El radar se guarda en este navegador.','O radar gárdase neste navegador.'):
      t('Para volver otro día, activa «Recordar en este navegador» en Radar.',
        'Para volver outro día, activa «Lembrar neste navegador» en Radar.')),
    descargar,ics,fechas,el('p','small',t('La lista incluye trámites, fuentes y marcas, sin las respuestas.',
      'A lista inclúe trámites, fontes e marcas, sen as respostas.')))
  content.append(atallo,lista,panel)
  actualizar()
  return content
}
