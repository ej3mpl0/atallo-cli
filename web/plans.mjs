// Orientación por situación. Nunca se calcula unha puntuación de dereito
// nin se escolle unha axuda para presentala automaticamente.
import {fichaRadar} from './radar.mjs'
import {edicion} from './revision.mjs'
import {preguntas,percorridos,nomePlan} from './preguntas.mjs'
import {guiaURL,horaMadrid,procedencia} from './motor.mjs'
import {prazos,axendaDatas,hoxeMadrid} from './calendario.mjs'

const xestions=new Set(['BS423A','BS427A','BS210A','BS604A','BS605A','BS611B','BS319A','BS402A','BS404A','BS402B',
  'VI428C','VI436A','VI436B','CITAEMPREGO','RENOVARDEMANDA','CERTNACEMENTO','TARXETASERGAS','PADRON',
  'ALTAUTONOMO','EXPEDIENTES','NOTIFICA','EMENDA','XUSTIFICAR','FIANZAINQUILINO'])
const portais=new Set(['ALQUILER','COMPRAVIVENDA','AUTONOMOS','SEPE'])

export function preguntasPlan(actual,a={},lang='gl',ruta=''){
  const especificas={periodo:'BS403B',permiso:'BS321A'}
  return preguntas(a,lang,ruta).filter(c=>!especificas[c.id]||edicion(actual.registros.get(especificas[c.id]))==='2026/1')
}

export function validarRespostas(a,ruta='',actual){
  if(!a||typeof a!=='object'||Array.isArray(a)||ruta&&!percorridos.includes(ruta))return false
  const campos=actual?preguntasPlan(actual,a,'gl',ruta):preguntas(a,'gl',ruta)
  return Object.entries(a).every(([key,v])=>{
    const campo=campos.find(c=>c.id===key)
    if(!campo)return false
    const values=campo.multiple?v:[v]
    return Array.isArray(values)&&values.length>0&&new Set(values).size===values.length&&
      values.every(k=>k==='?'&&!campo.multiple||campo.options.some(o=>o.value===k))
  })
}

export function plan(actual,a={},lang='gl',ruta='',agora=new Date()){
  if(!validarRespostas(a,ruta,actual))throw Error(lang==='gl'?'Revisa as opcións.':'Revisa las opciones.')
  const t=(es,gl)=>lang==='es'?es:gl
  const areas=ruta?[ruta]:a.areas||[]
  const items=[],notes=[],vistos=new Set()
  const ns=v=>!v||v==='?'
  const aplica=(v,...keys)=>ns(v)||keys.includes(v)
  const exacta=(id,ed)=>edicion(actual.registros.get(id))===ed
  const guia=t('Confirma los requisitos, la documentación y el plazo en la ficha oficial.',
    'Confirma os requisitos, a documentación e o prazo na ficha oficial.')
  const after=t('Si ya presentaste la solicitud','Se xa presentaches a solicitude')
  const opcional=t('Según tu situación','Segundo a túa situación')
  const primeiro=t('Para empezar','Para comezar')
  const revisar=t('Qué puedes revisar','Que podes revisar')
  const organismo=id=>actual.servizos[id]?.[lang]?.agency
  const add=(id,why,phase=revisar,{reference=false,optional=false,check}={})=>{
    if(vistos.has(id))return
    const c=fichaRadar(actual,id,lang,agora)
    if(!c){
      notes.push(id+t(' no está en esta copia. Comprueba en la guía oficial si se ha publicado otra convocatoria.',
        ' non está nesta copia. Comproba na guía oficial se se publicou outra convocatoria.'))
      return
    }
    vistos.add(id)
    const {base,ficha:f,steps}=c
    const archived=!!base.archived
    const role=xestions.has(id)?'management':portais.has(id)?'directory':'aid'
    const changed=!archived&&!base.shortcut&&!f.guided&&id!=='ED330B'
    const anterior=archived||f.deadlineStatus==='closed'
    const only=reference||anterior
    const edition=edicion(base)
    let verify=check||(f.guided?f.summary:guia)
    if(changed)verify=t('Esta edición carece de una guía revisada. ','Esta edición carece dunha guía revisada. ')+guia
    if(archived)verify=t('Solo referencia histórica. Sigue el código para ver si vuelve a la guía. Confirma la convocatoria del curso o año correspondiente.',
      'Só referencia histórica. Segue o código para ver se volve á guía. Confirma a convocatoria do curso ou ano correspondente.')
    if(f.deadlineStatus==='closed')verify=t('El plazo indicado ha terminado. Consulta la convocatoria vigente en la sede.',
      'O prazo indicado rematou. Consulta a convocatoria vixente na sede.')
    items.push({id,title:f.title,url:f.url,official:!!base.year,archived,edition,period:f.period||'',
      status:archived?'archived':f.deadlineStatus,role,phase,why,verify,optional,reference:only,
      reviewedOn:f.reviewedOn||null,agency:organismo(id)||new URL(f.url).hostname,
      steps:only?[]:steps})
  }
  const seguimiento=()=>{
    add('EXPEDIENTES',t('Consulta el estado y guarda los justificantes de la Xunta.',
      'Consulta o estado e garda os xustificantes da Xunta.'),after)
    add('NOTIFICA',t('Comprueba si tienes una notificación y lee su plazo individual.',
      'Comproba se tes unha notificación e le o seu prazo individual.'),after)
  }
  const programas=(query,portal,why)=>{
    for(const f of actual.engine.buscar(query,lang))if(f.official&&!f.archived)add(f.id,why,revisar,{optional:true})
    add(portal,why)
  }

  if(areas.includes('vivenda')){
    const {obxectivo,xestion,plan:previa,contrato,idade,obras}=a
    const igvs=()=>add('ALQUILER',t('Consulta las líneas del IGVS y los avisos sobre crédito y nuevas convocatorias.',
      'Consulta as liñas do IGVS e os avisos sobre crédito e novas convocatorias.'),opcional,{optional:true})
    let tramite=false
    if(obxectivo==='alugueiro'){
      if(xestion==='emenda'){
        add('NOTIFICA',t('Abre el requerimiento para identificar la documentación y el plazo exactos.',
          'Abre o requirimento para identificar a documentación e o prazo exactos.'),primeiro)
        add('EMENDA',t('Usa el expediente ya iniciado para corregir lo que te piden.',
          'Usa o expediente xa iniciado para corrixir o que che piden.'),t('Responder','Responder'))
        tramite=true
      }else if(xestion==='xustificar'){
        add('XUSTIFICAR',t('Localiza la resolución de concesión y las instrucciones para justificar el gasto.',
          'Localiza a resolución de concesión e as instrucións para xustificar o gasto.'),primeiro)
        tramite=true
      }else if(xestion==='fianza'){
        if(aplica(a.fianza,'depositar'))add('VI436A',t('Para la parte arrendadora que constituye el depósito.','Para a parte arrendadora que constitúe o depósito.'))
        if(aplica(a.fianza,'cancelar'))add('VI436B',t('Para cancelar el depósito al finalizar el contrato.','Para cancelar o depósito ao rematar o contrato.'))
        if(aplica(a.fianza,'devolucion'))add('FIANZAINQUILINO',t('Para pedir el saldo a la parte arrendadora.','Para pedir o saldo á parte arrendadora.'))
        tramite=['depositar','cancelar'].includes(a.fianza)
      }else if(xestion==='social'){
        add('VI482F',t('El bono social contempla situaciones concretas de vulnerabilidad residencial.',
          'O bono social contempla situacións concretas de vulnerabilidade residencial.'))
        igvs()
        tramite=true
      }else if(xestion==='renovar'&&previa!=='ningunha'){
        if(previa!=='outra')add('VI483B',t('Contrasta el nombre del plan con tu resolución de concesión antes de renovar.',
          'Contrasta o nome do plan coa túa resolución de concesión antes de renovar.'),revisar,{optional:ns(previa)})
        else notes.push(t('Consulta en tu resolución qué convocatoria regula la renovación. No apliques el plazo de otro programa.',
          'Consulta na túa resolución que convocatoria regula a renovación. Non apliques o prazo doutro programa.'))
        igvs()
        tramite=true
      }else{
        const emancipa=exacta('VI482E','2026/1')
        const xeral=exacta('VI482H','2026/1')
        if(!emancipa||aplica(idade,'18-35'))add('VI482E',emancipa?
          t('La línea de emancipación de esta edición admite contratos de habitación y de vivienda para personas adultas menores de 36 años.',
            'A liña de emancipación desta edición admite contratos de cuarto e de vivenda para persoas adultas menores de 36 anos.'):
          t('Revisa la línea de emancipación de la edición disponible.','Revisa a liña de emancipación da edición dispoñible.'),revisar,
          {check:emancipa?t('Verifica edad, titularidad, duración mínima de un año, empadronamiento, ingresos y límite de alquiler. El crédito puede agotarse antes del cierre.',
            'Verifica idade, titularidade, duración mínima dun ano, empadroamento, ingresos e límite do alugueiro. O crédito pode esgotarse antes do peche.'):undefined})
        if(!xeral||contrato!=='cuarto'&&idade!=='menor')add('VI482H',
          t('Para revisar una ayuda al alquiler de vivienda habitual.','Para revisar unha axuda ao alugueiro de vivenda habitual.'),revisar,
          {check:xeral?t('Comprueba la duración del contrato, el padrón, los ingresos de la unidad de convivencia, la renta máxima y el crédito disponible.',
            'Comproba a duración do contrato, o padrón, os ingresos da unidade de convivencia, a renda máxima e o crédito dispoñible.'):undefined})
        if(contrato==='cuarto'&&xeral)notes.push(t('La línea A de esta edición se refiere a viviendas completas. Los contratos de habitación se contemplan en la línea B.',
          'A liña A desta edición refírese a vivendas completas. Os contratos de cuarto recóllense na liña B.'))
        if(emancipa&&!aplica(idade,'18-35'))notes.push(t('La línea B de esta edición exige ser mayor de edad y tener menos de 36 años al solicitarla.',
          'A liña B desta edición esixe ser maior de idade e ter menos de 36 anos ao solicitala.'))
        if(previa==='ningunha')notes.push(t('Sin una concesión anterior, revisa las solicitudes iniciales.',
          'Sen unha concesión anterior, revisa as solicitudes iniciais.'))
        tramite=items.some(i=>i.official&&!i.reference)
        igvs()
      }
    }
    if(obxectivo==='rehabilitar'){
      if(aplica(obras,'edificio'))add('VI406L',t('Para actuaciones en el conjunto del edificio o en una vivienda unifamiliar.',
        'Para actuacións no conxunto do edificio ou nunha vivenda unifamiliar.'))
      if(aplica(obras,'piso'))add('VI406M',t('Para obras en una vivienda de un edificio colectivo.','Para obras nunha vivenda dun edificio colectivo.'))
      if(aplica(obras,'rural'))add('VI435E',t('Para rehabilitación en municipios rurales incluidos en el programa.',
        'Para rehabilitación en concellos rurais incluídos no programa.'))
      tramite=true
    }
    if(obxectivo==='compra')programas('Ayudas para comprar vivienda','COMPRAVIVENDA',
      t('Contrasta las convocatorias de adquisición de vivienda y sus fechas.','Contrasta as convocatorias de adquisición de vivenda e as súas datas.'))
    if(obxectivo==='protexida'){
      add('VI428C',t('Comprueba si necesitas inscribirte o renovar la inscripción como demandante.',
        'Comproba se precisas inscribirte ou renovar a inscrición como demandante.'),primeiro)
      tramite=true
    }
    if(ns(obxectivo)){
      igvs()
      add('COMPRAVIVENDA',t('Si quieres comprar, consulta los programas de adquisición.','Se queres mercar, consulta os programas de adquisición.'))
      add('VI428C',t('Si buscas vivienda protegida, revisa primero la inscripción.','Se buscas vivenda protexida, revisa primeiro a inscrición.'))
    }
    if(ruta&&tramite)seguimiento()
  }

  if(areas.includes('familia')||ruta==='nacemento'){
    const antes=a.momento==='antes'
    const adopcion=a.familia==='adopcion'||a.momento==='adopcion'
    const nacemento=ruta==='nacemento'||aplica(a.familia,'nacemento','adopcion')
    const momento=antes?t('Después del nacimiento','Despois do nacemento'):
      adopcion?t('Con la resolución','Coa resolución'):t('Tras el nacimiento','Tras o nacemento')
    if(nacemento){
      const ano=exacta('BS403B','2026/1')
      const pasado=ano&&antes&&hoxeMadrid(agora)>'2026-12-31'
      const referencia=ano&&(a.periodo==='outro'||pasado)
      if(pasado)notes.push(t('En Benvida 2026, el plazo por embarazo terminó en 2026. Sigue el código para revisar la próxima convocatoria.',
        'En Benvida 2026, o prazo por embarazo rematou en 2026. Segue o código para revisar a próxima convocatoria.'))
      else if(referencia)notes.push(t('Benvida 2026 exige un hecho cubierto en 2026. Si solo ocurrió en otro año, comprueba la convocatoria de ese año. Puedes seguir el código.',
        'Benvida 2026 esixe un feito cuberto en 2026. Se só aconteceu noutro ano, comproba a convocatoria dese ano. Podes seguir o código.'))
      add('BS403B',t('La Tarxeta Benvida es la ayuda autonómica. Revisa el año y el plazo individual.',
        'A Tarxeta Benvida é a axuda autonómica. Revisa o ano e o prazo individual.'),antes?t('Durante el embarazo','Durante o embarazo'):primeiro,
        {reference:referencia})
      if(ruta&&!adopcion)add('CERTNACEMENTO',
        t('Si necesitas acreditar el nacimiento, pide el certificado cuando ya esté inscrito.',
          'Se precisas acreditar o nacemento, pide o certificado cando xa estea inscrito.'),momento,{optional:true})
      add('COIDADOMENOR',t('La prestación de la Seguridad Social cubre situaciones de descanso por cuidado de menor.',
        'A prestación da Seguridade Social cobre situacións de descanso por coidado de menor.'),momento)
      if(ruta){
        add('TARXETASERGAS',t('Consulta el alta de la tarjeta sanitaria cuando corresponda.',
          'Consulta a alta da tarxeta sanitaria cando corresponda.'),opcional,{optional:true})
        add('PADRON',t('Comprueba con tu ayuntamiento si hay que actualizar el padrón familiar.',
          'Comproba co teu concello se hai que actualizar o padrón familiar.'),opcional,{optional:true})
      }
    }
    if(!ruta&&aplica(a.familia,'numerosa'))add('BS423A',
      t('El título acredita la condición de familia numerosa para los beneficios que lo requieran.',
        'O título acredita a condición de familia numerosa para os beneficios que o requiran.'))
    if(!ruta&&aplica(a.familia,'monoparental'))add('BS427A',
      t('Si necesitas acreditar una familia monoparental, consulta los reconocimientos disponibles.',
        'Se precisas acreditar unha familia monoparental, consulta os recoñecementos dispoñibles.'))
    if(!ruta&&a.familia==='escola'){
      const escolas=[
        ['BS402A','axencia'],['BS404A','consorcio'],['BS402B','persoal']
      ]
      for(const [id,rede] of escolas)if(aplica(a.rede,rede))add(id,
        t('Para consultar plazas de 0 a 3 años. Confirma la red, el centro y la edad de ingreso.',
          'Para consultar prazas de 0 a 3 anos. Confirma a rede, o centro e a idade de ingreso.'),revisar,{optional:ns(a.rede)})
    }
  }

  if(areas.includes('emprego')||ruta==='desemprego'){
    if(ruta){
      const anotada=t('Con la demanda de empleo','Coa demanda de emprego')
      if(aplica(a.demanda,'alta'))add('CITAEMPREGO',t('Localiza tu oficina de Emprego Galicia para tramitar la inscripción.',
        'Localiza a túa oficina de Emprego Galicia para tramitar a inscrición.'),primeiro)
      if(a.demanda==='renovar')add('RENOVARDEMANDA',t('Comprueba la fecha asignada en tu documento de demanda y guarda el justificante.',
        'Comproba a data asignada no documento de demanda e garda o xustificante.'),primeiro)
      add('SEPE',t('El SEPE gestiona la prestación y los subsidios. Revisa cuanto antes los plazos, también si estás pendiente de inscripción.',
        'O SEPE xestiona a prestación e os subsidios. Revisa canto antes os prazos, tamén se estás pendente de inscrición.'),primeiro)
      if(a.demanda!=='renovar')add('RENOVARDEMANDA',t('Anota la fecha de renovación que figure en tu demanda.',
        'Anota a data de renovación que figure na túa demanda.'),anotada)
      if(aplica(a.formacion,'si'))add('TR301V',t('Si participas en formación para el empleo, revisa las becas y ayudas del curso.',
        'Se participas en formación para o emprego, revisa as bolsas e axudas do curso.'),opcional,{optional:ns(a.formacion)})
    }else{
      if(aplica(a.emprego,'paro'))add('SEPE',t('Para conocer las prestaciones y los subsidios de desempleo estatales.',
        'Para coñecer as prestacións e os subsidios de desemprego estatais.'))
      if(aplica(a.emprego,'curso'))add('TR301V',t('Para revisar si tu curso y la situación de desempleo encajan en el programa.',
        'Para revisar se o teu curso e a situación de desemprego encaixan no programa.'))
      if(a.emprego==='inicio')add('ALTAUTONOMO',t('Antes de iniciar la actividad, revisa las gestiones y los plazos de alta.',
        'Antes de iniciar a actividade, revisa as xestións e os prazos de alta.'),primeiro)
      if(aplica(a.emprego,'inicio','autonomo'))programas('Ayudas para autónomos','AUTONOMOS',
        t('Comprueba si la línea se dirige al inicio o al mantenimiento de la actividad.',
          'Comproba se a liña se dirixe ao inicio ou ao mantemento da actividade.'))
    }
  }

  if(areas.includes('estudos')){
    if(aplica(a.estudos,'libros'))add('ED330B',t('Esta es la referencia para familias y alumnado. El registro de librerías es un trámite distinto.',
      'Esta é a referencia para familias e alumnado. O rexistro de librarías é un trámite distinto.'))
    if(aplica(a.estudos,'transporte'))add('IF306A',t('Para comprobar si procede una compensación del desplazamiento al centro.',
      'Para comprobar se procede unha compensación do desprazamento ao centro.'))
    if(aplica(a.estudos,'permiso')){
      const idade=a.permiso==='idade'
      if(idade)notes.push(t('La edición consultada exige tener de 18 a 30 años. Puedes seguir el código para otras convocatorias.',
        'A edición consultada esixe ter de 18 a 30 anos. Podes seguir o código para outras convocatorias.'))
      if(a.permiso==='pendente')notes.push(t('Antes de solicitar la ayuda tendrás que obtener el permiso dentro del período admitido.',
        'Antes de solicitar a axuda terás que obter o permiso dentro do período admitido.'))
      add('BS321A',t('Revisa las ayudas a la juventud por obtener el permiso de conducir.',
        'Revisa as axudas á mocidade por obter o permiso de conducir.'),revisar,{reference:idade})
    }
    if(aplica(a.estudos,'descontos'))add('BS319A',t('El Carné Xove permite consultar descuentos de entidades colaboradoras.',
      'O Carné Xove permite consultar descontos de entidades colaboradoras.'))
  }
  if(areas.includes('coidados')||ruta==='dependencia'){
    if(aplica(a.apoio,'valoracion'))add('BS210A',t('Para solicitar la valoración de dependencia o de discapacidad.',
      'Para solicitar a valoración da dependencia ou da discapacidade.'),primeiro)
    if(aplica(a.apoio,'grao'))add('BS611B',t('Para acreditar un grado de discapacidad ya reconocido.',
      'Para acreditar un grao de discapacidade xa recoñecido.'),revisar)
    if(aplica(a.apoio,'prestacions'))add('BS613A',t('Si buscas prestaciones específicas por discapacidad, revisa su ámbito de aplicación.',
      'Se buscas prestacións específicas por discapacidade, revisa o seu ámbito de aplicación.'))
    if(aplica(a.apoio,'estadia'))add('BS605A',t('Para consultar estancias temporales, su duración y la antelación requerida.',
      'Para consultar estadías temporais, a súa duración e a antelación requirida.'))
    if(aplica(a.apoio,'traslado'))add('BS604A',t('Para un traslado entre servicios incluidos en la red prevista.',
      'Para un traslado entre servizos incluídos na rede prevista.'))
    if(ruta){
      seguimiento()
      add('EMENDA',t('Solo si te piden corregir o completar una solicitud, comprueba los documentos y el plazo que te han dado.',
        'Só se che piden corrixir ou completar unha solicitude, comproba os documentos e o prazo que che deron.'),opcional,{optional:true})
    }
  }
  if(areas.includes('inclusion')){
    if(aplica(a.inclusion,'puntual'))add('BS618D',t('Para revisar gastos puntuales con los servicios sociales de tu ayuntamiento.',
      'Para revisar gastos puntuais cos servizos sociais do concello.'))
    if(aplica(a.inclusion,'periodico')){
      add('BS626F',t('La RISGA prevé un apoyo autonómico en situaciones de exclusión o riesgo de exclusión.',
        'A RISGA prevé un apoio autonómico en situacións de exclusión ou risco de exclusión.'))
      add('IMV',t('El ingreso mínimo vital es una prestación estatal. Comprueba las compatibilidades.',
        'O ingreso mínimo vital é unha prestación estatal. Comproba as compatibilidades.'))
    }
  }
  const title=ruta?nomePlan(ruta,lang):t('Ayudas y gestiones para revisar','Axudas e xestións para revisar')
  const notice=t('Orientación según una selección de programas. Cada organismo comprueba los requisitos. El plazo individual o el crédito disponible pueden limitar la solicitud.',
    'Orientación segundo unha selección de programas. Cada organismo comproba os requisitos. O prazo individual ou o crédito dispoñible poden limitar a solicitude.')
  return {title,notice,notes,items,sourceDate:actual.data.date,url:guiaURL(lang)}
}

export function datasPlan(actual,resultado,ids,agora=new Date()){
  const regs=resultado.items.filter(i=>ids.has(i.id)&&!i.reference&&i.official)
    .map(i=>actual.registros.get(i.id)).filter(Boolean)
  const hoxe=hoxeMadrid(agora),hora=horaMadrid(agora)
  return axendaDatas(prazos(regs,hoxe,'',hora).datas,{},hoxe,hora).proximas
}

// A folla contén unicamente información pública dos trámites seleccionados
// e as marcas dos seus pasos. Nin respostas, nin perfil, nin números privados.
export function follaPlan(resultado,ids,marcas,lang){
  const t=(es,gl)=>lang==='es'?es:gl
  const lines=['Atallo · '+resultado.title,t('Guía del ','Guía do ')+resultado.sourceDate+' · Europe/Madrid',
    resultado.notice,t('Lista de preparación. Sin presentar.','Lista de preparación. Sen presentar.')]
  for(const item of resultado.items){
    if(!ids.has(item.id))continue
    lines.push('',[item.id,item.title,item.edition].filter(Boolean).join(' · '))
    if(item.reference)lines.push(t('Solo consulta','Só consulta'))
    if(item.official&&!item.archived)lines.push(procedencia(item,lang))
    if(item.period)lines.push(item.period)
    lines.push(item.verify)
    for(const [i,s] of item.steps.entries())lines.push((marcas.get(item.id)?.[i]?'[x] ':'[ ] ')+s)
    lines.push(item.agency+' · '+item.url)
  }
  return lines.join('\n')+'\n'
}
