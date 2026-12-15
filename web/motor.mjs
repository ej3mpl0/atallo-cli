// Motor común para el navegador, el servidor local y la CLI. Sin envío de consultas.
export const normal = s => String(s).toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')
  .replace(/[^a-z0-9]+/g,' ').trim().replace(/\b(?:clave|chave|xabe) ?365\b/g,'chave365')
  .replace(/\b([a-z]{2}) (\d{3}) ?([a-z])\b/g,'$1$2$3')
const ignore = new Set(('el la los las un una unos unas de del para por que como en hay sin mi con es son esto sobre tengo estar estoy ya necesito quiero puedo me cual se cual cuales a al y o u tu su tener hacer donde cuando quien cuanto cuesta tarda obtener galicia gallego gallega xunta solicitar pedir tramitar tramite tramites tramita dame busco requisitos documentos papeles documentacion necesito debo presentar conseguir cual necesito' +
  ' as os ou unha unhos unhas no na do da dos das nos nas hai eu teño quero podo meu mina meu preciso precisa ser co coa que onde cando cal quen solicitar pedir facer solicitalo galego galega documentacion' ).split(' '))
const terms = s => normal(s).split(' ').filter(x=>x.length>1&&!ignore.has(x))
const plural = s => s.length>4?s.replace(/s$/,''):s
const dateES = d=>d?.split('-').reverse().join('/')
export const guiaURL = lang=>'https://sede.xunta.gal/'+lang+'/guia-de-procedementos-e-servizos'
const madrid = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'})
const reloxo = new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Madrid',hourCycle:'h23',hour:'2-digit',minute:'2-digit'})
export const hoxeMadrid = (agora=new Date()) => madrid.format(agora)
export const horaMadrid = (agora=new Date()) => reloxo.format(agora)
export const horaValida = s => typeof s==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s)
export function situacion(reg,hoxe=hoxeMadrid(),hora=horaMadrid()){
  const {start,end,startTime,endTime}=reg||{}
  const pasado=!!end&&(end<hoxe||(end===hoxe&&horaValida(endTime)&&endTime<hora))
  const futuro=!!start&&(start>hoxe||(start===hoxe&&horaValida(startTime)&&startTime>hora))
  // Pasar a hora anunciada non confirma que a sede activase a solicitude.
  const anuncio=reg?.openingPending||(reg?.origin==='sede'&&
    (reg.verified<start||(reg.verified===start&&horaValida(startTime)&&(reg.verifiedTime||'')<startTime)))
  const pendiente=!!(reg?.pendingReview||(anuncio&&!futuro&&!pasado))
  return {pasado,futuro,pendiente}
}
export const dataConHora=(dia,hora)=>dateES(dia)+(horaValida(hora)?' '+hora:'')
const base = {
  es:['Confirma el plazo y a quién se dirige el trámite en la ficha oficial.','Revisa «Requisitos y documentación» y reúne los anexos y justificantes aplicables.','Comprueba el canal admitido. Si se tramita en línea, identifícate en el servicio oficial.','Revisa los datos antes de firmar y conserva el justificante de registro.'],
  gl:['Na ficha oficial, comproba a quen vai dirixido o trámite e cal é o prazo.','Revisa «Requisitos e documentación» e reúne os anexos e xustificantes aplicables.','Consulta como facer o trámite. Se o fas en liña, identifícate no servizo oficial.','Revisa os datos antes de asinar e conserva o xustificante de rexistro.']
}
const codePattern = /^[A-Z]{2}\d{3}[A-Z]$/
export function motor(data, guides){
  const cards = new Map(guides.map(x=>[x.id,x]))
  const lookup = new Map()
  const records = [...data.items,...guides.filter(x=>!codePattern.test(x.id))]
  for (const r of records){
    const c=cards.get(r.id)
    const keys=(c?.keywords||({MT806C:['pesca profesional de anguila','pesca profesional da anguía'],TU984E:['casa rural','turismo rural'],TU986D:['piso turístico','vivenda turística','vivienda turística']}[r.id])||[]).map(normal)
    const titles=[r.es.title,r.gl.title,c?.es.title,c?.gl.title].filter(Boolean).map(normal)
    const words = new Set(terms([...titles,...keys].join(' ')).map(plural))
    const tags = new Set(terms([r.es.topics,r.gl.topics,r.es.audience,r.gl.audience].flat().filter(Boolean).join(' ')).map(plural))
    lookup.set(r.id,{r,c,keys,titles,words,tags})
  }
  function ficha(id,lang='es',now=hoxeMadrid(),hour=horaMadrid()){
    const found=lookup.get(String(id).toUpperCase())
    if(!found)return null
    const {r,c}=found, info=r[lang], gl=lang==='gl', guide=c?.[lang], official=!!r.year
    const url=official?'https://sede.xunta.gal/'+lang+'/detalle-procedemento?codtram='+r.id+'&ano='+r.year+'&numPubAno='+r.pub:
      (gl&&c.glUrl?c.glUrl:c.url)
    const {pasado:past,futuro:future,pendiente}=situacion(r,now,hour)
    const startUrl=r.direct && !past && !future && !pendiente?'https://sede.xunta.gal/presenta/novo/'+r.id+'_'+r.year+'_'+r.pub:null
    const scope=(info.audience||[]).join(', ')
    const summary=guide?.summary || (scope?(gl?'Dirixido a ':'Dirigido a ')+scope+'. ':'')+
     (gl?'Consulta na ficha oficial que requisitos debes cumprir e que documentos precisas.':'Consulta en la ficha oficial los requisitos y documentos de este procedimiento.')
    const aviso=pendiente?(gl?'Convocatoria pendente de verificación. Consulta a sede. ':'Convocatoria pendiente de verificación. Consulta la sede. '):
      r.timeUnconfirmed?(gl?'Horario sen confirmar. Consulta a sede. ':'Horario sin confirmar. Consulta la sede. '):''
    const period= !official?'':aviso+(r.end?
      (past?(gl?'Prazo pechado':'Plazo cerrado'):future?'Próxima apertura':(gl?'Prazo publicado':'Plazo publicado'))+' · '+(r.start?dataConHora(r.start,r.startTime)+' – ':'')+dataConHora(r.end,r.endTime):
      future?'Apertura prevista · '+dataConHora(r.start,r.startTime):
      (r.start?(gl?'Desde o ':'Desde el ')+dataConHora(r.start,r.startTime)+' · ':'')+
      (gl?'Sen data de peche publicada. Confirma o prazo na ficha oficial.':'Sin fecha de cierre publicada. Confirma el plazo en la ficha oficial.'))
    return {id:r.id,official,title:guide?.title||info.title,officialTitle:official?info.title:'',category:info.topics?.[0]||(r.origin==='sede'?'Convocatoria':'Orientación'),
      audience:info.audience||[],summary,steps:guide?.steps||base[lang],guided:!!guide,period,url,startUrl,lang,sourceDate:data.date}
  }
  function buscar(q,lang='es'){
    const full=normal(q), code=full.match(/\b[a-z]{2}\d{3}[a-z]\b/)?.[0]
    if(code||lookup.has(full.toUpperCase()))return [ficha(code||full,lang)].filter(Boolean)
    // La cita que conocemos es española. Ante un pasaporte sin jurisdicción
    // reconocible evitamos atribuir su expedición a la Policía Nacional.
    if (/\bpasaporte\b/.test(full) && !/\b(?:espanol[a]?|espanha|espana|dni)\b/.test(full)) {
      const known=new Set(['pasaporte','cita','previa','sacar','renovar','renovacion','renuevo','renovo','pido','consigo','cita','solicito','expedicion','caducado','extraviado','nuevo','novo','pedir','tramito'])
      if(terms(full).some(t=>!known.has(t)))return []
    }
    const query=[...new Set(terms(full).map(plural))]
    const all=!full
    const pesca=/\b(?:licencia|licenza|permiso)\b/.test(full)&&/\b(?:pesca|pescar)\b/.test(full)
      && !/\b(?:rio|fluvial|mar|maritima|continental|submarina|costa|praia|playa|coto|cotos|anguila|profesional|embarcacion|truchas?|troitas?|dulce|doce)\b/.test(full)
    const ranked=[]
    for (const [id,{r,c,keys,titles,words,tags}] of lookup){
      if(all){ if(r.year)ranked.push([id,0]);continue }
      if(['PE405A','MT806A'].includes(id)&&/\b(?:profesional|anguila|anguia|coto|cotos|embarcacion)\b/.test(full))continue
      const phrases=[...keys,...titles].filter(k=>k&&(' '+full+' ').includes(' '+k+' '))
      let score=0, matched=0
      for(const token of query){
        if(words.has(token)){score+=14;matched++}
        else if(token.length>=5&&[...words].some(w=>w.startsWith(token.slice(0,Math.max(5,token.length-2))))){score+=7;matched++}
        else if(tags.has(token)){score+=3;matched++}
      }
      if(phrases.length)score+=100+Math.max(...phrases.map(k=>k.length))+(phrases.includes(full)?90:0)
      else if(!matched||matched<Math.ceil(query.length*.6))continue
      if(matched===query.length)score+=15
      if(c)score+=3
      if((pesca||query.join(' ')==='pescar'||query.join(' ')==='pesca') && ['PE405A','MT806A'].includes(id))score=400
      ranked.push([id,score])
    }
    const cmp=new Intl.Collator(lang)
    ranked.sort((a,b)=>b[1]-a[1]||cmp.compare(lookup.get(a[0]).r[lang].title,lookup.get(b[0]).r[lang].title))
    const now=hoxeMadrid(),hour=horaMadrid()
    return ranked.map(([id,score])=>({...ficha(id,lang,now,hour),best:score>=100&&score===ranked[0][1]&&score!==ranked[1]?.[1]}))
  }
  return {buscar,ficha}
}
export function texto(f,checks=[],fields=[]){
  const gl=f.lang==='gl'
  const out=['ATALLO  /  '+(gl?'Preparación · Sen presentar':'Preparación · Sin presentar'),'',f.id+' · '+f.title,f.period,f.summary,'',
    ...f.steps.map((step,i)=>(checks[i]?'[x] ':'[ ] ')+step)]
  if(f.id==='PR004A'){
    const labels=gl?['Órgano destinatario','Asunto','Expoño','Solicito']:['Órgano destinatario','Asunto','Expongo','Solicito']
    out.push('',gl?'Borrador para revisar e copiar na sede':'Borrador para revisar y copiar en la sede')
    labels.forEach((s,i)=>out.push('',s,fields[i]?.trim()||'________________________'))
  }
  out.push('',f.url)
  if(f.startUrl&&f.startUrl!==f.url)out.push(f.startUrl)
  out.push('',gl?'Comproba os prazos e os requisitos na fonte oficial. Este documento non acredita a presentación.':'Comprueba en la fuente oficial los plazos y requisitos. Este documento no acredita la presentación.')
  return out.join('\n')+'\n'
}
