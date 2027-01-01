// Exemplos escollidos pola persoa desde o seu cliente MCP. Devolver o texto
// non executa ferramentas nin insire datos da conversa ou do catálogo.
const exemplos=[
  {
    name:'atallo_alugueiro',
    title:'Axudas ao alugueiro · Ayudas al alquiler',
    description:'Vivenda ou habitación. Compara convocatorias e fontes oficiais.',
    gl:'Quero alugar unha habitación en Galicia. Usa atallo_aids con areas ["vivenda"], obxectivo "alugueiro" e contrato "cuarto" en answers e lang gl. Non supoñas a miña idade. Distingue unha solicitude nova dunha renovación. Se hai varias opcións, compara de dúas a catro con atallo_compare. Revisa as datas dos códigos con atallo_radar. Pregúntame antes de elixir e indica que debo comprobar.',
    es:'Quiero alquilar una habitación en Galicia. Usa atallo_aids con areas ["vivenda"], obxectivo "alugueiro" y contrato "cuarto" en answers y lang es. No supongas mi edad. Distingue una solicitud nueva de una renovación. Si hay varias opciones, compara de dos a cuatro con atallo_compare. Revisa las fechas de los códigos con atallo_radar. Pregúntame antes de elegir e indica qué debo comprobar.'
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
    gl:'Que xestións podo revisar despois dun nacemento? Usa atallo_journey con route "nacemento", answers {"momento":"despois"} e lang gl. Explica as fases e quen xestiona cada opción. Distingue un prazo individual do peche da convocatoria. Fai unha soa pregunta para elixir a xestión sen pedir datas exactas nin datos da familia.',
    es:'¿Qué gestiones puedo revisar tras un nacimiento? Usa atallo_journey con route "nacemento", answers {"momento":"despois"} y lang es. Explica las fases y quién gestiona cada opción. Distingue un plazo individual del cierre de la convocatoria. Haz una sola pregunta para elegir la gestión sin pedir fechas exactas ni datos de la familia.'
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
