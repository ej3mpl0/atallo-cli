export const normal = s => String(s).toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')
  .replace(/[^a-z0-9]+/g,' ').trim().replace(/\b(?:clave|chave|xabe) ?365\b/g,'chave365')
  .replace(/\b([a-z]{2}) (\d{3}) ?([a-z])\b/g,'$1$2$3')
const ignore = new Set((
  'el la los las un una unos unas de del para por que como en hay sin mi con es son esto sobre tengo estar estoy ya necesito quiero puedo me cual se cuales a al y o u tu su tener hacer donde cuando quien cuanto cuesta tarda obtener galicia gallego gallega xunta solicitar pedir tramitar tramite tramites tramita dame busco requisitos documentos papeles documentacion debo presentar conseguir solicito pido procedimiento '+
  'as os ou unha unhos unhas uns no na do da dos das ao aos nos nas nun nunha hai eu teno quero podo meu mina preciso precisa ser co coa onde cando cal quen facer solicitalo galego galega procedemento'
).split(' '))
export const terms = s => normal(s).split(' ').filter(x=>x.length>1&&!ignore.has(x))
export const plural = s => s.length>4?s.replace(/s$/,''):s

export const aluguer=/\b(?:alquiler|alugueiro|alugamento|aluguer)\b/
export const axuda=/\b(?:ayudas?|axudas?|bono|subvencion\w*)\b/

export const tituloBuscable=(r,antes)=>normal([r.id,r.gl.title,r.es.title,antes?.gl.title,antes?.es.title].join(' '))

// A Xunta alterna «alugamento» e «alugueiro» nos títulos. Un filtro polo
// nome da axuda debe atopar tamén o bono, sen perder filtros como «social».
export function filtroTitulo(busca,min=1){
  const q=normal(busca)
  if(!q)return ()=>true
  const aluga=aluguer.test(q)
  const palabras=(aluga?terms(q):q.split(' ')).filter(s=>s.length>=min)
  if(!palabras.length)return ()=>false
  const filtros=palabras.map(s=>{
    if(aluga&&aluguer.test(s))return titulo=>aluguer.test(titulo)
    if(aluga&&/^(?:axudas?|ayudas?)$/.test(s))return titulo=>axuda.test(titulo)
    return titulo=>titulo.includes(s)
  })
  return titulo=>filtros.every(coincide=>coincide(titulo))
}
