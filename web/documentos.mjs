// O RDF e a ficha web teñen ciclos de publicación distintos. Nunca se
// reutiliza un impreso doutra edición, aínda que teña o mesmo código.
const sede = 'https://sede.xunta.gal'
export const baseAnexos = sede + '/doc-invia/rest/anexos/'
const idAnexo = /^\d{1,14}$/
const formatos = new Set(['pdf','doc','docx','xls','xlsx','odt','ods','web','zip','rtf','file'])

export function conDocumentos(servizos,indice={}) {
  return Object.fromEntries(Object.entries(servizos).map(([code,extra]) => [
    code, {...extra, documentos:indice[code]}
  ]))
}

export function documentos(reg,extra,lang) {
  const vacio = {impreso:'',anexos:[]}
  const doc = extra?.documentos
  if(!reg||!doc||!doc[lang]||!['es','gl'].includes(lang)
    || !/^[A-Z]{2}\d{3}[A-Z]$/.test(reg.id)||!/^\d{4}$/.test(reg.year)||!/^\d+$/.test(reg.pub)
    || [extra,doc].some(r=>r.year!==reg.year||r.pub!==reg.pub))return vacio
  const info=doc[lang]
  const impreso=extra.paper&&info.print===true
    ? sede+'/presenta/anonimo/'+reg.id+'_'+reg.year+'_'+reg.pub : ''
  const anexos=[]
  const principal=extra[lang]?.formUrl?.split('/').pop()
  for(const a of info.annexes||[]){
    if(typeof a.id!=='string'||!idAnexo.test(a.id)||!formatos.has(a.format)||!a.title)continue
    // O enlace de descarga de «Solicitude presencial» (1…) e a copia
    // en «Anexos» (2…) poden designar o mesmo documento.
    if(a.format==='pdf'&&principal?.startsWith('1')&&a.id==='2'+principal.slice(1))continue
    const nome=a.filename&&/^[^/?#\\\u0000-\u001f]{1,250}\.[a-z0-9]{2,5}$/i.test(a.filename)
      &&a.filename.toLowerCase().endsWith('.'+a.format)?'/'+encodeURIComponent(a.filename):''
    const url=a.format==='web'?sede+'/presenta/anonimo-documento/'+a.id:baseAnexos+a.id+nome
    anexos.push({...a,url})
  }
  const hash=info.model?.id===principal&&/^[a-f0-9]{64}$/.test(info.model?.sha256)?info.model.sha256:''
  // Algunhas fichas publican a solicitude como anexo informativo. Só se
  // destaca se é inequívoca, e non se ofrece como vía de presentación.
  const candidatos=anexos.filter(a=>a.format==='pdf'&&!a.later&&
    /^(?:(?:documento de )?solicitude?(?: \(anexo(?: [ivxlcdm0-9]+(?:[.-][a-z])?)? *\))?|anexo [ivxlcdm0-9]+ \(solicitude?\))\.?$/i.test(a.title))
  const copia=!principal&&!impreso&&candidatos.length===1?candidatos[0]:null
  return {impreso,anexos,hash,copia}
}

// O 15/12/2026 a ficha e «Tramitar presencialmente» usaban numeracións
// diferentes. O aviso só corresponde aos dous PDF comprobados ese día.
export function avisoAnexoMar(hash,t){
  if(!['876e6cb62b6a0456e9fd83499293d12207ccfb1c57694c968221ee03424ee7f0',
       'cfc0ea9a2e77d69bd87eec26aeab02f650ad7fbdd7933022f60cee3b7f5ae31f'].includes(hash))return ''
  return t('Para superficie, la ficha cita el anexo II y el PDF para imprimir lleva «Anexo I». Confirma con la Xunta el modelo vigente antes de entregarlo.',
    'Para superficie, a ficha cita o anexo II e o PDF para imprimir leva «Anexo I». Confirma coa Xunta o modelo vixente antes de entregalo.')
}

export function idModelo(url){
  if(!url?.startsWith(baseAnexos))return ''
  const id=url.slice(baseAnexos.length)
  return idAnexo.test(id)?id:''
}

// O servidor resolve de novo a edición e a canle. A petición do navegador
// identifica un documento do catálogo e nunca proporciona un URL de descarga.
export function permiteModelo(canal,numero){
  if(!idAnexo.test(numero))return false
  return idModelo(canal.modelo)===numero ||
    canal.anexos.some(a=>a.format==='pdf'&&a.id===numero)
}
