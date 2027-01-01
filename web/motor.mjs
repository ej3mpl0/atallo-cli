// Motor común para el navegador, el servidor local y la CLI. Sin envío de consultas.
import {normal,terms,plural} from './lingua.mjs'
import {consultaGuiada,accionExpediente} from './orientacion.mjs'
export {normal}
const dateES = d=>d?.split('-').reverse().join('/')
export function procedencia(f,lang=f.lang){
  if(!f.official||f.archived)return ''
  if(f.reviewedOn)return 'Guía revisada · '+dateES(f.reviewedOn)
  return lang==='es'?'Datos del catálogo · Orientación general':'Datos do catálogo · Orientación xeral'
}
export const guiaURL = lang=>'https://sede.xunta.gal/'+lang+'/guia-de-procedementos-e-servizos'
const madrid = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'})
const reloxo = new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Madrid',hourCycle:'h23',hour:'2-digit',minute:'2-digit'})
export const hoxeMadrid = (agora=new Date()) => madrid.format(agora)
export const horaMadrid = (agora=new Date()) => reloxo.format(agora)
export const horaValida = s => typeof s==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s)
export function situacion(reg,hoxe=hoxeMadrid(),hora=horaMadrid()){
  const {start,end,startTime,endTime}=reg||{}
  const horario=!reg?.timeUnconfirmed
  const pasado=!!end&&(end<hoxe||(horario&&end===hoxe&&horaValida(endTime)&&endTime<hora))
  const futuro=!!start&&(start>hoxe||(horario&&start===hoxe&&horaValida(startTime)&&startTime>hora))
  // Pasar a hora anunciada non confirma que a sede activase a solicitude.
  const anuncio=reg?.openingPending||(reg?.origin==='sede'&&
    (reg.verified<start||(reg.verified===start&&horaValida(startTime)&&(reg.verifiedTime||'')<startTime)))
  // Se as dúas versións oficiais discrepan, conservar a ficha e as datas
  // co aviso, sen dar por confirmada a apertura da canle de presentación.
  const pendiente=!!(reg?.pendingReview||reg?.timeUnconfirmed||(anuncio&&!futuro&&!pasado))
  return {pasado,futuro,pendiente}
}
export const dataConHora=(dia,hora)=>dateES(dia)+(horaValida(hora)?' '+hora:'')
const base = {
  es:['Confirma el plazo y a quién se dirige el trámite en la ficha oficial.','Revisa «Requisitos y documentación» y reúne los anexos y justificantes aplicables.','Comprueba el canal admitido. Si se tramita en línea, identifícate en el servicio oficial.','Revisa los datos antes de firmar y conserva el justificante de registro.'],
  gl:['Na ficha oficial, comproba a quen vai dirixido o trámite e cal é o prazo.','Revisa «Requisitos e documentación» e reúne os anexos e xustificantes aplicables.','Consulta como facer o trámite. Se o fas en liña, identifícate no servizo oficial.','Revisa os datos antes de asinar e conserva o xustificante de rexistro.']
}
const codePattern = /^[A-Z]{2}\d{3}[A-Z]$/
// Non reutilizar o URL da xanela: pode ser unha ligazón privada co terminal.
export const webPublica='https://atallo.jairoms.dev'
export function enlacePublico(id,lang){
  if(!codePattern.test(id))return null
  return webPublica+'/?chat='+id+(lang==='es'?'#es':'')
}
// Por si sós, «duplicado» e «título» non identifican o documento.
const xenericos=new Set('ayuda axuda bono pagar alta baja baixa registro rexistro carne carnet tarjeta tarxeta titulo duplicado renovar renovacion solicitud solicitude cita previa social certificado certificacion licencia licenza permiso'.split(' '))
const sinonimos={
  MT806C:['pesca profesional de anguila','pesca profesional da anguía'],
  TU984E:['casa rural','turismo rural'],
  TU986D:['piso turístico','vivenda turística','vivienda turística','vivenda de uso turístico','vivienda de uso turístico']
}
export function motor(data, guides, anterior){
  const cards = new Map(guides.map(x=>[x.id,x]))
  const lookup = new Map()
  const porTitulo = new Map()
  const records = [...data.items,...guides.filter(x=>!codePattern.test(x.id))]
  for (const r of records){
    const card=cards.get(r.id)
    // Os requisitos revisados para unha edición non pasan á seguinte.
    const c=!card?.year||card.year===r.year&&card.pub===r.pub?card:null
    const keys=(c?.keywords||sinonimos[r.id]||[]).map(normal)
    const titles=[r.es.title,r.gl.title,c?.es.title,c?.gl.title].filter(Boolean).map(normal)
    const words = new Set(terms([...titles,...keys].join(' ')).map(plural))
    const tags = new Set(terms([r.es.topics,r.gl.topics,r.es.audience,r.gl.audience].flat().filter(Boolean).join(' ')).map(plural))
    lookup.set(r.id,{r,c,keys,titles,words,tags})
    if(r.year)for(const title of new Set([normal(r.es.title),normal(r.gl.title)])){
      if(!porTitulo.has(title))porTitulo.set(title,[])
      porTitulo.get(title).push(r.id)
    }
  }
  function ficha(id,lang='es',now=hoxeMadrid(),hour=horaMadrid()){
    const found=lookup.get(String(id).toUpperCase())
    if(!found)return null
    const {r,c}=found, info=r[lang], gl=lang==='gl', guide=c?.[lang], official=!!r.year
    const url=official?'https://sede.xunta.gal/'+lang+'/detalle-procedemento?codtram='+r.id+'&ano='+r.year+'&numPubAno='+r.pub:
      (gl&&c.glUrl?c.glUrl:c.url)
    const {pasado:past,futuro:future,pendiente}=situacion(r,now,hour)
    const deadlineStatus=!official?'not_applicable':past?'closed':pendiente?'unconfirmed':
      future?'upcoming':!r.end?(r.start?'no_end_date':'unknown'):r.start?'published':'unknown'
    const startUrl=r.direct && !past && !future && !pendiente?'https://sede.xunta.gal/presenta/novo/'+r.id+'_'+r.year+'_'+r.pub:null
    const scope=(info.audience||[]).join(', ')
    const summary=guide?.summary || (scope?(gl?'Dirixido a ':'Dirigido a ')+scope+'. ':'')+
     (gl?'Consulta na ficha oficial que requisitos debes cumprir e que documentos precisas.':'Consulta en la ficha oficial los requisitos y documentos de este procedimiento.')
    const aviso=r.timeUnconfirmed?(gl?'Horario sen confirmar. Consulta a sede. ':'Horario sin confirmar. Consulta la sede. '):
      pendiente?(gl?'Convocatoria pendente de verificación. Consulta a sede. ':'Convocatoria pendiente de verificación. Consulta la sede. '):''
    const inicio=r.start&&dataConHora(r.start,r.timeUnconfirmed?'':r.startTime)
    const fin=r.end&&dataConHora(r.end,r.timeUnconfirmed?'':r.endTime)
    const period= !official?'':aviso+(r.end?
      (past?(gl?'Prazo pechado':'Plazo cerrado'):future?'Próxima apertura':(gl?'Prazo publicado':'Plazo publicado'))+' · '+(inicio?inicio+' – ':'')+fin:
      future?'Apertura prevista · '+inicio:
      (inicio?(gl?'Desde o ':'Desde el ')+inicio+' · ':'')+
      (gl?'Sen data de peche publicada. Confirma o prazo na ficha oficial.':'Sin fecha de cierre publicada. Confirma el plazo en la ficha oficial.'))
    return {id:r.id,official,title:guide?.title||info.title,officialTitle:official?info.title:'',category:info.topics?.[0]||(r.origin==='sede'?'Convocatoria':'Orientación'),
      deadlineStatus,atalloUrl:official?enlacePublico(r.id,lang):null,reviewedOn:c?.reviewedOn||null,
      ...(c?.canPrepareAhead?{canPrepareAhead:true}:{}),
      audience:info.audience||[],summary,steps:guide?.steps||base[lang],guided:!!guide,period,url,startUrl,lang,sourceDate:data.date}
  }
  function clasificar(full,lang){
    // La cita que conocemos es española. Ante un pasaporte sin jurisdicción
    // reconocible evitamos atribuir su expedición a la Policía Nacional.
    if (/\bpasaporte\b/.test(full) && !/\b(?:espanol[a]?|espanha|espana|dni)\b/.test(full)) {
      const known=new Set(['pasaporte','cita','previa','sacar','renovar','renovacion','renuevo','renovo','pido','consigo','cita','solicito','expedicion','caducado','extraviado','nuevo','novo','pedir','tramito'])
      if(terms(full).some(t=>!known.has(t)))return []
    }
    const query=[...new Set(terms(full).map(plural))]
    const all=!full
    const ranked=[]
    for (const [id,{r,c,keys,titles,words,tags}] of lookup){
      if(all){ if(r.year)ranked.push([id,0]);continue }
      if(['PE405A','MT806A'].includes(id)&&/\b(?:profesional|anguila|anguia|cou?tos?|embarcacions?|embarcaciones|devolucion|rexistro|registro|vixilante|vigilante)\b/.test(full))continue
      const phrases=[...keys,...titles].filter(k=>k&&(' '+full+' ').includes(' '+k+' '))
      let score=0, matched=0, specific=false, exact=0
      for(const token of query){
        if(words.has(token)){
          score+=14;matched++;exact++
          if(!xenericos.has(token))specific=true
        }
        else if(tags.has(token)){score+=3;matched++}
        else if(token.length>=5&&[...words].some(w=>w.startsWith(token.slice(0,Math.max(5,token.length-1))))){score+=7;matched++}
      }
      if(phrases.length)score+=100+Math.max(...phrases.map(k=>k.length))+(phrases.includes(full)?90:0)
      else if(!matched||matched<Math.ceil(query.length*.6)||(!specific&&matched<query.length))continue
      if(matched===query.length)score+=15
      if(c)score+=3
      ranked.push([id,score,phrases.length>0||specific&&exact===query.length])
    }
    const cmp=new Intl.Collator(lang)
    ranked.sort((a,b)=>b[1]-a[1]||cmp.compare(lookup.get(a[0]).r[lang].title,lookup.get(b[0]).r[lang].title))
    const now=hoxeMadrid(),hour=horaMadrid()
    return ranked.map(([id,score,strong],i)=>({...ficha(id,lang,now,hour),
      best:!!strong&&i===0&&(ranked.length===1||score>=100&&score!==ranked[1][1])}))
  }
  function consultar(q,lang='es'){
    const full=normal(q)
    const codes=[...new Set(full.match(/\b[a-z]{2}\d{3}[a-z]\b/g))]
    if(codes.length===1&&lookup.has('EMENDA')&&
      (lookup.has(codes[0].toUpperCase())||anterior?.(codes[0].toUpperCase(),lang))){
      const accion=accionExpediente(full,{conCodigo:true})
      if(accion)return consultaGuiada(full,lang,ficha,data.items,accion)
    }
    if(codes.length===1||lookup.has(full.toUpperCase())){
      const id=(codes[0]||full).toUpperCase()
      return {items:[ficha(id,lang)||anterior?.(id,lang)].filter(Boolean)}
    }
    if(codes.length>1){
      const items=codes.map(code=>ficha(code,lang)).filter(Boolean)
      return items.length===codes.length?{items,question:lang==='gl'?'Que código queres consultar?':'¿Qué código quieres consultar?'}:{items:[]}
    }
    // Un título oficial completo ten prioridade sobre as regras de linguaxe
    // cotiá. Varios procedementos poden ter exactamente o mesmo título.
    const ids=full&&porTitulo.get(full)
    if(ids){
      const items=ids.map(id=>({...ficha(id,lang),best:ids.length===1}))
      return ids.length===1?{items}:{items,question:lang==='gl'?'Que código queres consultar?':'¿Qué código quieres consultar?'}
    }
    const guiada=consultaGuiada(full,lang,ficha,data.items,undefined,anterior)
    if(guiada)return guiada
    const items=clasificar(full,lang)
    if(!full||!items.length||items[0].best)return {items}
    const gl=lang==='gl'
    const question=items.length===1?(gl?'Refíreste a este trámite?':'¿Te refieres a este trámite?'):
      (gl?'Que trámite precisas?':'¿Qué trámite necesitas?')
    return {items,question}
  }
  return {buscar:(q,lang)=>opcionesPublicas(consultar(q,lang)),consultar,ficha}
}

// Mentres falte elixir, a API e a CLI só deben ofrecer a ficha de consulta.
// Conservar os datos internos para resolver a canle tras a elección na web.
export function opcionesPublicas({items,question}){
  return question?items.map(f=>f.startUrl?{...f,startUrl:null}:f):items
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
