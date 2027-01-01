// O cuestionario só acepta opcións públicas. Non hai texto libre, situación
// económica exacta nin identificadores persoais. Unha resposta pódese omitir.
export const ambitos=['vivenda','familia','emprego','estudos','coidados','inclusion']
export const percorridos=['vivenda','nacemento','desemprego','dependencia']
export const nomes={
  vivenda:['Vivienda','Vivenda'],familia:['Familia','Familia'],emprego:['Empleo','Emprego'],
  estudos:['Estudios y juventud','Estudos e mocidade'],coidados:['Cuidados y discapacidad','Coidados e discapacidade'],
  inclusion:['Inclusión social','Inclusión social'],nacemento:['Nacimiento','Nacemento'],
  desemprego:['Desempleo','Desemprego'],dependencia:['Dependencia','Dependencia']
}
export const nomePlan=(key,lang)=>nomes[key][lang==='es'?0:1]

export function rutas(lang){
  const t=(es,gl)=>lang==='es'?es:gl
  const texto={
    vivenda:t('Alquiler, compra, rehabilitación o vivienda protegida.','Alugueiro, compra, rehabilitación ou vivenda protexida.'),
    nacemento:t('Qué preparar antes, qué pedir después y a qué organismo acudir.',
      'Que preparar antes, que pedir despois e a que organismo acudir.'),
    desemprego:t('Inscripción, prestaciones, renovación de la demanda y formación.',
      'Inscrición, prestacións, renovación da demanda e formación.'),
    dependencia:t('Valoración, apoyos y seguimiento de una solicitud de cuidados.',
      'Valoración, apoios e seguimento dunha solicitude de coidados.')
  }
  return percorridos.map(key=>({key,title:nomePlan(key,lang),summary:texto[key]}))
}

// Para o esquema de entrada do asistente enumeramos tamén as ramas que aínda
// non se abriron. Ao aplicar respostas só se admiten as preguntas activas.
export function preguntas(a={},lang='gl',ruta='',{todas=false}={}){
  const t=(es,gl)=>lang==='es'?es:gl
  const result=[]
  const aonde=key=>ruta?key===ruta:todas?ambitos.includes(key):Array.isArray(a.areas)&&a.areas.includes(key)
  function engadir(id,es,gl,opciones){
    result.push({id,title:t(es,gl),options:opciones.map(([value,txt,g])=>({value,label:t(txt,g||txt)})),
      multiple:id==='areas'})
  }
  if(!ruta)engadir('areas','¿Para qué necesitas ayuda?','Para que precisas axuda?',
    ambitos.map(id=>[id,...nomes[id]]))
  if(aonde('vivenda')){
    engadir('obxectivo','¿Qué quieres hacer con la vivienda?','Que queres facer coa vivenda?',[
      ['alugueiro','Alquilar o pagar el alquiler','Alugar ou pagar o alugueiro'],
      ['compra','Comprar una vivienda','Mercar unha vivenda'],
      ['rehabilitar','Rehabilitar o hacer obras','Rehabilitar ou facer obras'],
      ['protexida','Acceder a vivienda protegida','Acceder a vivenda protexida']
    ])
    if(todas||a.obxectivo==='alugueiro'){
      engadir('xestion','¿En qué punto está tu alquiler?','En que punto está o teu alugueiro?',[
        ['nova','Busco una ayuda nueva','Busco unha axuda nova'],
        ['renovar','Quiero renovar una ayuda','Quero renovar unha axuda'],
        ['social','Necesito apoyo para conservar la vivienda','Preciso apoio para conservar a vivenda'],
        ['emenda','Tengo un requerimiento','Teño un requirimento'],
        ['xustificar','Debo justificar una ayuda concedida','Debo xustificar unha axuda concedida'],
        ...(ruta?[['fianza','Tengo que gestionar una fianza','Teño que xestionar unha fianza']]:[])
      ])
      if(todas||a.xestion==='renovar')engadir('plan','¿Qué ayuda tienes concedida?','Que axuda tes concedida?',[
        ['estatal','Plan estatal 2022–2025'],['outra','Otro programa','Outro programa'],['ningunha','Ninguna todavía','Aínda ningunha']])
      if(ruta&&(todas||a.xestion==='fianza'))engadir('fianza','¿Qué necesitas hacer con la fianza?','Que precisas facer coa fianza?',[
        ['depositar','Depositarla como arrendador','Depositala como arrendador'],
        ['cancelar','Cancelar el depósito al terminar el contrato','Cancelar o depósito ao rematar o contrato'],
        ['devolucion','Pedir el saldo como inquilino','Pedir o saldo como inquilino']])
      if(todas||!['social','emenda','xustificar','fianza'].includes(a.xestion)&&(a.xestion!=='renovar'||a.plan==='ningunha')){
        engadir('contrato','¿Qué alquilas o vas a alquilar?','Que alugas ou vas alugar?',[
          ['vivenda','Una vivienda completa','Unha vivenda completa'],['cuarto','Una habitación','Un cuarto']])
        engadir('idade','¿En qué franja de edad estás al solicitarla?','En que franxa de idade estás ao solicitala?',[
          ['18-35','De 18 a 35 años','De 18 a 35 anos'],['36+','36 años o más','36 anos ou máis'],['menor','Menos de 18 años','Menos de 18 anos']])
      }
    }
    if(todas||a.obxectivo==='rehabilitar')engadir('obras','¿Dónde se harían las obras?','Onde se farían as obras?',[
      ['edificio','En el conjunto del edificio o en una vivienda unifamiliar','No conxunto do edificio ou nunha vivenda unifamiliar'],
      ['piso','Dentro de un piso en un edificio','Dentro dun piso nun edificio'],
      ['rural','En una vivienda en el rural','Nunha vivenda no rural']])
  }
  if(aonde('familia'))engadir('familia','¿Qué situación familiar quieres consultar?','Que situación familiar queres consultar?',[
    ['nacemento','Embarazo o nacimiento','Embarazo ou nacemento'],['adopcion','Adopción, guarda o acogimiento','Adopción, garda ou acollemento'],
    ['numerosa','Familia numerosa'],['monoparental','Familia monoparental'],['escola','Escuela infantil de 0 a 3 años','Escola infantil de 0 a 3 anos']])
  if(aonde('familia')&&(todas||a.familia==='escola'))engadir('rede','¿En qué red buscas plaza?','En que rede buscas praza?',[
    ['axencia','Agencia Gallega de Servicios Sociales','Axencia Galega de Servizos Sociais'],
    ['consorcio','Consorcio · A Galiña Azul'],
    ['persoal','Centros para personal del sector público autonómico','Centros para persoal do sector público autonómico']])
  if(aonde('nacemento'))engadir('momento','¿En qué momento estás?','En que momento estás?',[
    ['antes','Antes del nacimiento','Antes do nacemento'],['despois','El bebé ya nació','O bebé xa naceu'],
    ['adopcion','Adopción, guarda o acogimiento','Adopción, garda ou acollemento']])
  if(aonde('nacemento')||aonde('familia')&&(todas||['nacemento','adopcion'].includes(a.familia)))
    engadir('periodo','¿Alguno de los hechos de la convocatoria de Benvida ocurrió en 2026?',
      'Algún dos feitos da convocatoria de Benvida ocorreu en 2026?',[
        ['2026','Sí, gestación desde la semana 21, nacimiento, adopción, guarda o acogimiento en 2026',
          'Si, xestación desde a semana 21, nacemento, adopción, garda ou acollemento en 2026'],
        ['outro','Solo en otro año','Só noutro ano']])
  if(aonde('emprego'))engadir('emprego','¿Qué opción laboral te interesa?','Que opción laboral che interesa?',[
    ['paro','Prestaciones por desempleo','Prestacións por desemprego'],
    ['curso','Formación para el empleo estando en paro','Formación para o emprego estando en paro'],
    ['inicio','Empezar por cuenta propia','Comezar por conta propia'],
    ['autonomo','Ya trabajo por cuenta propia','Xa traballo por conta propia']])
  if(aonde('desemprego')){
    engadir('demanda','¿Ya figuras como demandante de empleo?','Xa figuras como demandante de emprego?',[
      ['alta','Necesito inscribirme','Preciso inscribirme'],['inscrito','Sí, ya tengo la demanda','Si, xa teño a demanda'],
      ['renovar','Me toca renovarla','Tócame renovala']])
    engadir('formacion','¿Estás en un curso de formación para el empleo?','Estás nun curso de formación para o emprego?',
      [['si','Sí','Si'],['non','No','Non']])
  }
  if(aonde('estudos'))engadir('estudos','¿Qué gasto o servicio quieres consultar?','Que gasto ou servizo queres consultar?',[
    ['libros','Libros de texto y material escolar','Libros de texto e material escolar'],
    ['transporte','Transporte escolar'],['permiso','Permiso de conducir A2 o B','Permiso de conducir A2 ou B'],
    ['descontos','Descuentos con el Carné Xove','Descontos co Carné Xove']])
  if(aonde('estudos')&&(todas||a.estudos==='permiso'))engadir('permiso',
    '¿Tienes entre 18 y 30 años y ya obtuviste el permiso A2 o B?',
    'Tes entre 18 e 30 anos e xa obtiveches o permiso A2 ou B?',[
      ['si','Sí','Si'],['pendente','Aún no lo tengo','Aínda non o teño'],
      ['idade','Tengo otra edad','Teño outra idade']])
  if(aonde('coidados')||aonde('dependencia'))
    engadir('apoio','¿Qué necesitas en este momento?','Que precisas neste momento?',[
      ['valoracion','Pedir la valoración por primera vez','Pedir a valoración por primeira vez'],
      ['grao','Acreditar una discapacidad reconocida','Acreditar unha discapacidade recoñecida'],
      ['prestacions','Revisar prestaciones por discapacidad','Revisar prestacións por discapacidade'],
      ['estadia','Una estancia temporal en un centro','Unha estadía temporal nun centro'],
      ['traslado','Un traslado entre centros','Un traslado entre centros'],
      ...(ruta?[['seguimento','Ya presenté la solicitud','Xa presentei a solicitude']]:[])])
  if(aonde('inclusion'))engadir('inclusion','¿Qué tipo de apoyo buscas?','Que tipo de apoio buscas?',[
    ['puntual','Un gasto urgente o puntual','Un gasto urxente ou puntual'],
    ['periodico','Una renta para necesidades básicas','Unha renda para necesidades básicas']])
  return result
}
