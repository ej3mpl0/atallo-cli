// Exemplos escollidos pola persoa desde o seu cliente MCP. Devolver o texto
// non executa ferramentas nin insire datos da conversa ou do catálogo.
const exemplos=[
  {
    name:'atallo_alugueiro',
    title:'Axudas ao alugueiro · Ayudas al alquiler',
    description:'Vivenda ou habitación. Compara convocatorias e fontes oficiais.',
    gl:'Quero alugar unha habitación en Galicia. Consulta atallo_guide con «Axudas ao alugueiro» e lang gl. Se hai varias convocatorias, compara de dúas a catro coas súas referencias oficiais mediante atallo_compare. Dime cal menciona unha habitación, que podo preparar e en que data abre. Distingue as renovacións e pregúntame antes de elixir. Non deas por feito que cumpro os requisitos.',
    es:'Quiero alquilar una habitación en Galicia. Consulta atallo_guide con «Ayudas al alquiler» y lang es. Si hay varias convocatorias, compara de dos a cuatro con sus códigos oficiales mediante atallo_compare. Indica cuál menciona una habitación, qué puedo preparar y cuándo abre. Distingue las renovaciones y pregúntame antes de elegir. Evita dar por hecho que cumplo los requisitos.'
  },
  {
    name:'atallo_peches',
    title:'Peches en 7 días · Cierres en 7 días',
    description:'Axenda semanal con códigos, datas, horas e ligazóns oficiais.',
    gl:'Que prazos pechan nos vindeiros sete días, incluído hoxe? Usa atallo_calendar con days 7, type end, lang gl e limit 20. Ordena por día e indica código, título, hora cando conste e ligazón. Compara a cantidade de resultados con total e avisa se hai máis páxinas. Unha lista baleira só describe esta copia.',
    es:'¿Qué plazos cierran en los próximos siete días, incluido hoy? Usa atallo_calendar con days 7, type end, lang es y limit 20. Ordena por día e indica código, título, hora cuando conste y enlace. Compara la cantidad de resultados con total y avisa si hay más páginas. Una lista vacía solo describe esta copia.'
  },
  {
    name:'atallo_nacemento',
    title:'Tras un nacemento · Tras un nacimiento',
    description:'Distingue a axuda autonómica, a prestación estatal e o certificado.',
    gl:'Que xestións podo revisar despois dun nacemento? Usa atallo_guide con «Acabo de ter unha filla» e lang gl. Explica nunha frase cada opción que apareza e quen a xestiona. Distingue un prazo individual do peche da convocatoria. Fai unha soa pregunta para elixir a xestión sen pedir datos da familia.',
    es:'¿Qué gestiones puedo revisar tras un nacimiento? Usa atallo_guide con «Acabo de tener una hija» y lang es. Explica en una frase cada opción que aparezca y quién la gestiona. Distingue un plazo individual del cierre de la convocatoria. Haz una sola pregunta para elegir la gestión sin pedir datos de la familia.'
  }
]
const avisos={
  gl:'Responde en galego, usa a hora de Madrid e cita as fichas oficiais. Avisa se a copia precisa actualizarse ou hai datos sen confirmar. Non pidas datos persoais nin inicies solicitudes.',
  es:'Responde en castellano, usa la hora de Madrid y cita las fichas oficiales. Avisa si la copia requiere actualización o hay datos sin confirmar. Evita pedir datos personales o iniciar solicitudes.'
}
const idioma={name:'lang',description:'Idioma · gl (galego, por defecto) / es (castellano).',required:false}
export const prompts=exemplos.map(({name,title,description})=>({name,title,description,arguments:[idioma]}))

export function getPrompt(name,args){
  const exemplo=exemplos.find(p=>p.name===name)
  const {lang='gl'}=args
  if(!exemplo||Object.keys(args).some(k=>k!=='lang')||!['es','gl'].includes(lang))return null
  const text=exemplo[lang]+' '+avisos[lang]
  return {description:exemplo.title,messages:[{role:'user',content:{type:'text',text}}]}
}
