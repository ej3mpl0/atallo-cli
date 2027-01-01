import {esPesca,entender} from './pesca.mjs'
import {normal,aluguer,axuda} from './lingua.mjs'

// Conservar a intención ao engadir un código coñecido. A mera mención
// dun campo de notificación ou do estado civil non implica seguimento.
function seguimentoConCodigo(texto){
  const expediente=/\b(?:consultar|consulto|ver|vexo|veo|abrir|revisar) (?:(?:el|o|mi|meu|o meu|un) )?expediente\b/.test(texto)||
    /\b(?:como vai?|(?:estado|seguimiento|seguimento) (?:del?|do|da)) (?:(?:el|o|la|a|mi|meu|mina|o meu|a mina) )?(?:expediente|solicitude?|[a-z]{2}\d{3}[a-z])\b/.test(texto)||
    /\b(?:presentei?|presentad[ao]|solicitei?|solicitad[ao])\b/.test(texto)&&/\b(?:ver|consultar|consulto) (?:el |o |su |seu |o seu )?estado\b/.test(texto)
  const aviso=/\b(?:recibin?|recibido|llego|llegado|chegou|envioume|tengo|teno|consultar|consulto|abrir|abro|leer|ler|ver|vexo|veo|revisar) (?:(?:la|a|las|as|mi|a mina|una|unha) )?notificacion(?:s|es)?\b/.test(texto)
  if(expediente&&aviso||expediente&&/\b(?:y|e|o|ou) (?:las |as |la |a )?notificacion(?:s|es)?\b/.test(texto)||
    aviso&&/\b(?:y|e|o|ou) (?:el |o |mi |o meu )?expediente\b/.test(texto))return 'seguimento'
  if(expediente)return 'expediente'
  if(aviso)return 'aviso'
}

// Unha petición de documentos pode ser unha emenda, unha xustificación
// ou outra acción sobre un expediente. Non abrir unha nova solicitude
// só porque a persoa lembre o código do procedemento orixinal.
export function accionExpediente(texto,{conCodigo=false}={}){
  const emenda=/\b(?:subsan\w*|emenda\w*|enmenda\w*|enmienda\w*)\b/.test(texto)
  const aviso=/\b(?:requerimiento|requirimento|notificaci\w*)\b/.test(texto)
  const pedido=/\b(?:me (?:han |estan )?(?:pedido|pide\w*|pedi\w*|solicita\w*|requir\w*)|pidenme|pideme|pediu\w*|pediron\w*|solicitanme|solicitoume|xunta (?:te |che )?(?:pide\w*|solicita\w*))\b/.test(texto)
  const papeis=/\b(?:documentacion|documentos?|papeis|papel(?:es)?|anexos?)\b/.exec(texto)
  const corrixir=/\b(?:correg\w*|corrij\w*|corrig\w*|corrix\w*)\b/.test(texto)&&
    (aviso||/\b(?:solicitud|solicitude|expediente)\b/.test(texto)||
      pedido&&(papeis||/\b(?:formulario|xunta|[a-z]{2}\d{3}[a-z])\b/.test(texto)))
  const xustificar=/\b(?:justifica\w*|xustifica\w*)\b/.test(texto)&&
    /\b(?:ayuda|axuda|subvencion|documentacion)\b/.test(texto)&&!/\b(?:justificante|xustificante)\b/.test(texto)
  const seguimento=conCodigo?seguimentoConCodigo(texto):undefined
  // As instrucións da Xunta non serven para notificacións doutros organismos.
  if((aviso||emenda||papeis||corrixir||xustificar||seguimento||/\bexpediente\b/.test(texto))&&
    /\b(?:aeat|agencia (?:estatal de administracion )?tributaria|axencia tributaria|hacienda|facenda|sepe|dgt|inss|tgss|seguridad social|seguridade social|mec|ministerio|ayuntamiento|concello)\b/.test(texto)&&
    !/\b(?:xunta|atriga)\b/.test(texto))return 'alleo'
  if(emenda)return 'emenda'
  if(/\b(?:borrador|sin presentar|sen presentar|antes de|inicial|primera|primeira|para (?:solicitar|pedir))\b/.test(texto))return
  if(corrixir)return 'emenda'
  if(xustificar)return 'xustificar'
  if(/\b(?:requerimiento|requirimento)\b/.test(texto)||
    aviso&&/\b(?:respon\w*|contest\w*)\b/.test(texto))return 'requirimento'
  const achegar=/\b(?:falta\w*|aporta\w*|acheg\w*|adjunt\w*|adxunt\w*|anexar|enviar|envio|entreg\w*|subir\w*|subo)\b/.test(texto)
  if(papeis&&(pedido||achegar)&&!/\bque $/.test(texto.slice(0,papeis.index)))return 'documentos'
  return seguimento
}

// A pregunta serve para escoller unha xestión, nunca para determinar se a
// persoa ten dereito a ela. As datas e as opcións saen da copia consultada.
export function consultaGuiada(texto,lang,ficha,registros,accion=accionExpediente(texto)){
  const t=(es,gl)=>lang==='es'?es:gl
  const get=id=>ficha(id,lang)
  const unica=id=>{
    const f=get(id)
    return {items:f?[{...f,best:true}]:[]}
  }
  function escoller(question,ids){
    const items=ids.map(get).filter(Boolean).map(f=>({...f,best:false}))
    return items.length?{question,items}:{items}
  }
  function programasDoPortal(question,prefiltro,coincide,portal){
    const ids=[]
    for(const reg of registros){
      if(!prefiltro(reg))continue
      const titulo=normal(reg.es.title+' '+reg.gl.title)
      if(axuda.test(titulo)&&coincide(titulo))ids.push(reg.id)
    }
    return ids.length?escoller(question,[...ids,portal]):unica(portal)
  }
  if(accion==='alleo')return {items:[]}
  if(accion==='emenda')return unica('EMENDA')
  if(accion==='xustificar')return unica('XUSTIFICAR')
  if(accion==='expediente')return unica('EXPEDIENTES')
  if(accion==='aviso')return unica('NOTIFICA')
  if(accion==='seguimento')return escoller(t('¿Quieres consultar el expediente o abrir una notificación?',
    'Queres consultar o expediente ou abrir unha notificación?'),['EXPEDIENTES','NOTIFICA'])
  if(accion==='requirimento')return escoller(t('¿Quieres abrir la notificación o responder a una subsanación?',
    'Queres abrir a notificación ou responder a unha emenda?'),['NOTIFICA','EMENDA'])
  if(accion==='documentos'){
    const pregunta=t('¿Quieres completar una solicitud, justificar una ayuda o ver tu expediente?',
      'Queres completar unha solicitude, xustificar unha axuda ou ver o teu expediente?')
    return {...escoller(pregunta,['EMENDA','XUSTIFICAR','EXPEDIENTES']),comparando:true}
  }
  if(/\bcita\b/.test(texto)){
    if(/\b(?:seguridad social|seguridade social|inss|tgss)\b/.test(texto))return unica('CITAINSS')
    if(/\b(?:pediatra|pediatria|centro de salud|centro de saude)\b/.test(texto)&&
      !/\b(?:privad\w*|hospital\w*|especialista|urgencias|urxencias)\b/.test(texto))return unica('CITASERGAS')
    if(/\b(?:oficina de (?:empleo|emprego)|emprego galicia)\b/.test(texto)&&
      !/\b(?:sepe|prestacion\w*|subsidio\w*|renov\w*)\b/.test(texto))return unica('CITAEMPREGO')
    if(/\b(?:xunta|012|chave365|fnmt)\b/.test(texto)&&
      !/\b(?:sergas|medic[ao]|emprego|empleo|paro|dni|pasaporte)\b/.test(texto))return unica('CITAXUNTA')
    if(/^(?:(?:quiero|quero|necesito|preciso) )?(?:(?:pedir|solicitar|sacar|reservar) )?(?:una |unha )?cita(?: previa)?$/.test(texto))
      return escoller(t('¿Dónde necesitas la cita?','Onde precisas a cita?'),
        ['CITAXUNTA','CITASERGAS','CITAEMPREGO','CITAINSS','IDENTIDAD'])
  }
  // Un nacemento pode motivar varias xestións con organismos diferentes.
  // Respectar unha petición concreta antes de preguntar pola axuda galega.
  const nacemento=/\b(?:nacimiento|nacemento)\b/.test(texto)
  const bebe=/\b(?:(?:(?:acabo de|voy a|vou) (?:ter|tener)|he tenido|me ha nacido|naceume) (?:un|una|unha) (?:hij[oa]|fill[oa]|nin[oa]|nen[oa]|bebe)|acaba de nacer|acabo de ser (?:madre|padre|nai|pai)|acabamos de ser (?:padres|pais)|(?:acabo de dar|he dado) a luz)\b/.test(texto)
  const certificado=/\b(?:partida|certificad[oa]|certificacion)(?: literal)? de (?:nacimiento|nacemento)\b/.test(texto)
  const descanso=/\b(?:baja|baixa|prestacion|permiso) (?:por |de )?(?:maternidad[e]?|paternidad[e]?|nacimiento|nacemento)\b/.test(texto)||
    nacemento&&/\b(?:cuidado|coidado|inss)\b/.test(texto)
  if(certificado||descanso){
    if(certificado&&descanso)return escoller(t('¿Quieres pedir el certificado o consultar la prestación?',
      'Queres pedir o certificado ou consultar a prestación?'),['CERTNACEMENTO','COIDADOMENOR'])
    return unica(certificado?'CERTNACEMENTO':'COIDADOMENOR')
  }
  if((bebe||/^(?:nacimiento|nacemento)(?: de (?:un |unha |una )?(?:bebe|hij[oa]|fill[oa]))?$/.test(texto))&&
    !aluguer.test(texto)&&!/\b(?:inscri\w*|registr\w*|rexistr\w*|certifica\w*|empadro\w*|dni|sanitari\w*|numerosa|monoparental|seguridad social|seguridade social)\b/.test(texto)){
    const benvida=get('BS403B')
    if(axuda.test(texto)||/\b(?:benvida|bienvenida)\b/.test(texto))return unica('BS403B')
    return escoller(benvida?t('¿Necesitas la ayuda de la Xunta, la prestación por nacimiento o el certificado?',
      'Precisas a axuda da Xunta, a prestación por nacemento ou o certificado?'):
      t('¿Buscas la prestación por nacimiento o el certificado?','Buscas a prestación por nacemento ou o certificado?'),
      ['BS403B','COIDADOMENOR','CERTNACEMENTO'])
  }
  if(/\bchave365\b/.test(texto)){
    if(/\b(?:olvid\w*|esquec\w*|recuper\w*|regener\w*|rexener\w*|non lembro|non recordo|no recuerdo|perdi\w*)\b/.test(texto))
      return unica('RECUPERARCHAVE')
    if(/\b(?:(?:no puedo|non podo) (?:entrar|acceder)|bloquead\w*|problemas?)\b/.test(texto))
      return escoller(t('¿Quieres recuperar la clave o revisar el alta y la renovación de Chave365?',
        'Queres recuperar a clave ou revisar a alta e a renovación de Chave365?'),['RECUPERARCHAVE','PR001A'])
  }
  if(/\b(?:tarjeta|tarxeta) sanitaria europea\b/.test(texto))return {items:[]}
  const senEmprego=/\b(?:(?:perdi|perdin|he perdido) (?:el |mi |o |o meu )?|sin |sen )(?:trabajo|traballo|empleo|emprego)\b/.test(texto)
  if((senEmprego||/\b(?:paro|desemprego|desempleo|desempregad[ao]|desemplead[ao]|me (?:acaban de despedir|despidieron|despediron|han despedido)|demanda de (?:empleo|emprego)|darde)\b/.test(texto))&&
    !aluguer.test(texto)&&!/\b(?:pesque\w*|actividad(?:e)?|sector|agrari\w*|autonom\w*|empresas?|contrata\w*)\b/.test(texto)){
    const renovacion=/\b(?:sellar|selar|fichar|renov\w*|renuev\w*|darde)\b/.test(texto)
    const prestacion=/\b(?:prestacion\w*|subsidio\w*|cobrar|cobro|sepe)\b/.test(texto)
    const alta=/\b(?:apuntar\w*|inscri\w*|alta|darme de alta|anotar\w*)\b/.test(texto)
    if(renovacion&&!prestacion&&!alta)return unica('RENOVARDEMANDA')
    if(prestacion&&!alta)return unica('SEPE')
    if(alta&&!prestacion&&!renovacion)return unica('CITAEMPREGO')
    return escoller(t('¿Quieres inscribirte, renovar tu demanda o consultar una prestación?',
      'Queres inscribirte, renovar a demanda ou consultar unha prestación?'),['CITAEMPREGO','RENOVARDEMANDA','SEPE'])
  }
  if(/\b(?:pesca|pescar)\b/.test(texto)&&/\b(?:puertos?|portos?)\b/.test(texto)&&
    !/\b(?:profesional|comercial|buque\w*)\b/.test(texto)){
    return escoller(t('¿Buscas la licencia de mar o las condiciones para pescar en un puerto?',
      'Buscas a licenza de mar ou as condicións para pescar nun porto?'),['PE405A','IF502A'])
  }
  if(esPesca(texto)){
    const {agua}=entender(texto)
    if(agua)return unica(agua==='rio'?'MT806A':'PE405A')
    return escoller(t('¿Dónde quieres pescar?','Onde queres pescar?'),['MT806A','PE405A'])
  }
  if(/\b(?:discapacidad|discapacidade)\b/.test(texto)&&/\b(?:tarjeta|tarxeta)\b/.test(texto)){
    // O permiso municipal de estacionamento non é a tarxeta acreditativa.
    if(/\b(?:aparc\w*|estaciona\w*|parking|mobilidade|movilidad)\b/.test(texto))return {items:[]}
    if(/\b(?:acreditativa|duplicado|perdi|perdin|perdida|perda|renov\w*)\b/.test(texto))
      return unica('BS611B')
    return escoller(t('¿Buscas la tarjeta o el reconocimiento del grado de discapacidad?',
      'Buscas a tarxeta ou o recoñecemento do grao de discapacidade?'),['BS611B','BS210A'])
  }
  if(/\b(?:madres? solteras?|padres? solteros?|nais? solteiras?|pais? solteiros?)\b/.test(texto)&&
    !aluguer.test(texto)&&!/\b(?:discapacid\w*|dependen\w*|nacimiento|nacemento)\b/.test(texto)){
    return escoller(t('¿Quieres revisar los requisitos del certificado de familia monoparental?',
      'Queres revisar os requisitos do certificado de familia monoparental?'),['BS427A'])
  }

  // Incluir novas convocatorias polo título, non polos códigos dun ano
  // concreto. Unha axuda xeral, un bono e unha renovación non son equivalentes.
  const alugar=/\b(?:alug(?:ar|o|as?|amos|an|uei|ad[ao]s?)|alquil(?:ar|o|as?|amos|an|e|ad[ao]s?))\b/.test(texto)
  const alugando=alugar||aluguer.test(texto)
  const compartido=/\b(?:compart(?:ir|o|imos) (?:un )?piso|piso compartido)\b/.test(texto)
  const habitacion=alugando&&/\b(?:habitacions?|habitaciones|cuartos?)\b/.test(texto)
  if(axuda.test(texto)&&/\b(?:autonomos?|autonomas?)\b/.test(texto)&&
    !aluguer.test(texto)&&!/\b(?:comunidad|comunidade|asociaci\w*|vivienda|vivenda)\b/.test(texto)){
    return programasDoPortal(t('¿Qué ayuda al trabajo autónomo buscas?','Que axuda ao traballo autónomo buscas?'),
      ()=>true,s=>/\b(?:autonomos|autonomas|(?:bono|trabajo|traballo|empleo|emprego) autonomo)\b/.test(s),'AUTONOMOS')
  }
  const compra=/\b(?:compra|comprar|mercar|adquirir|adquisicion)\b/
  if(axuda.test(texto)&&compra.test(texto)&&/\b(?:vivienda|vivenda|piso|casa)\b/.test(texto)&&!aluguer.test(texto)){
    return programasDoPortal(t('¿Qué ayuda para comprar vivienda buscas?','Que axuda para mercar vivenda buscas?'),
      r=>r.id.startsWith('VI'),s=>compra.test(s)&&/\b(?:viviendas?|vivendas?)\b/.test(s),'COMPRAVIVENDA')
  }
  if((alugando||compartido)&&/\b(?:parcela\w*|predio\w*|local(?:es)?|locais|(?:bajo|baixo) comercial|fianza\w*|pension\w*|turist\w*|hotel\w*|vacacion\w*|vacanz\w*|garaje|garaxe|vehiculo\w*|maquinaria)\b/.test(texto)){
    // As axudas ao alugueiro da vivenda habitual non serven para outros usos.
    return {items:[]}
  }
  const renovar=/\b(?:renov\w*|renuev\w*|prorroga\w*)\b/.test(texto)&&
    !/\b(?:renov\w*|renuev\w*|prorroga\w*) (?:(?:el|o|mi|meu|un|del|do) )?contrato\b/.test(texto)
  if(habitacion||compartido&&axuda.test(texto)||alugando&&(axuda.test(texto)||
    /\b(?:pagar|pagar?l[oa]s?|emancipa\w*|social)\b/.test(texto)||renovar&&/\bplan\b/.test(texto))){
    const programas=[]
    // Un plan anterior ou o Bono Alugueiro Mocidade poden estar ausentes.
    // Non substituír o programa nomeado por outro coas súas propias datas.
    const anos=/\bplan\b.*?\b(20\d\d 20\d\d)\b/.exec(texto)?.[1]
    const bonoMozo=s=>/\bbono\b/.test(s)&&/\b(?:joven|mozo|mocidade|xove)\b/.test(s)
    const buscaBonoMozo=bonoMozo(texto)&&!/\b(?:social|emancipa\w*)\b/.test(texto)
    for(const reg of registros){
      const titulo=normal(reg.es.title+' '+reg.gl.title)
      if(!reg.id.startsWith('VI')||!aluguer.test(titulo)||!axuda.test(titulo))continue
      if(anos&&!titulo.includes(anos)||buscaBonoMozo&&!bonoMozo(titulo))continue
      const tipo=/\brenova\w*/.test(titulo)?'renovar':/\bbono\b.*\bsocial\b/.test(titulo)?'social':
        /\bemancipa\w*/.test(titulo)?'emancipacion':'outro'
      programas.push({id:reg.id,tipo})
    }
    const pedidos=[]
    if(renovar)pedidos.push('renovar')
    if(/\bsocial\b/.test(texto))pedidos.push('social')
    if(/\bemancipa\w*/.test(texto))pedidos.push('emancipacion')
    const candidatos=programas.filter(p=>pedidos.includes(p.tipo))
    if(pedidos.length===1&&candidatos.length===1)return unica(candidatos[0].id)
    const orde=habitacion?['emancipacion','outro','social','renovar']:['outro','emancipacion','social','renovar']
    programas.sort((a,b)=>orde.indexOf(a.tipo)-orde.indexOf(b.tipo)||a.id.localeCompare(b.id))
    if(!programas.length)return unica('ALQUILER')
    const pregunta=habitacion&&programas.some(p=>p.tipo==='renovar')?
      t('¿Buscas una ayuda nueva para una habitación o quieres renovar una anterior?',
        'Buscas unha axuda nova para unha habitación ou queres renovar unha anterior?'):
      t('¿Qué ayuda al alquiler buscas?','Que axuda ao alugueiro buscas?')
    return {...escoller(pregunta,[...programas.map(p=>p.id),'ALQUILER']),comparando:habitacion}
  }
  if(/\b(?:parejas? de hecho|parellas? de feito)\b/.test(texto)){
    const cancelar=/\b(?:cancel\w*|baixa|baja|disol\w*)\b/.test(texto)
    const certificar=/\b(?:certific\w*|xustificante|justificante)\b/.test(texto)
    const modificar=/\b(?:modifica\w*|cambi\w*)\b/.test(texto)
    const inscribir=/\b(?:inscri\w*|rexistrarnos|registrarnos|hacernos|facernos|constitu\w*|alta)\b/.test(texto)
    if(cancelar&&!modificar&&!certificar){
      if(/\b(?:individual\w*|unilateral\w*)\b/.test(texto))return unica('PR212E')
      if(/\b(?:conjunta\w*|conxunta\w*|mutuo acuerdo|mutuo acordo)\b/.test(texto))return unica('PR212B')
      return escoller(t('¿La cancelación es conjunta o individual?','A cancelación é conxunta ou individual?'),['PR212B','PR212E'])
    }
    if(!cancelar&&certificar&&!modificar)return unica('PR212D')
    if(!cancelar&&!certificar&&modificar)return unica('PR212C')
    if(inscribir&&!cancelar&&!modificar&&!certificar)return unica('PR212A')
    return escoller(t('¿Qué necesitas hacer en el registro de parejas de hecho?','Que precisas facer no rexistro de parellas de feito?'),
      ['PR212A','PR212D','PR212C','PR212B','PR212E'])
  }
}
