import {dataConHora,situacion} from './motor.mjs'
import {normal,filtroTitulo,tituloBuscable} from './lingua.mjs'

// A guía actual sempre ten prioridade. Unha baixa detectada por Atallo
// non implica que o organismo confirmase o peche do prazo.
export function arquivo(catalog,historial,indice){
  const vistos=new Set(catalog.items.map(r=>r.id))
  const rows=[]
  function engadir(r,retirada){
    if(!r||vistos.has(r.id)||!/^[A-Z]{2}\d{3}[A-Z]$/.test(r.id)||
      !/^[1-9]\d{3}$/.test(r.year)||!/^[1-9]\d*$/.test(r.pub)||
      !['es','gl'].every(k=>typeof r[k]?.title==='string'&&r[k].title)||
      ![r.start,r.end].every(d=>d===''||typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)))return
    vistos.add(r.id)
    const {id,year,pub,start,end,startTime,endTime,gl,es,timeUnconfirmed}=r
    rows.push({id,year,pub,start,end,gl,es,archived:true,retirada,
      ...(timeUnconfirmed?{timeUnconfirmed:true}:{startTime,endTime})})
  }
  if(Array.isArray(historial?.entries))for(const e of historial.entries){
    if(Array.isArray(e?.removed))for(const r of e.removed)engadir(r,true)
  }
  if(Array.isArray(indice?.items))for(const r of indice.items)engadir(r,false)
  return rows.sort((a,b)=>b.end.localeCompare(a.end)||a.id.localeCompare(b.id))
}

export function buscarArquivo(rows,q=''){
  const text=normal(q), code=text.match(/\b[a-z]{2}\d{3}[a-z]\b/)?.[0]
  if(code)return rows.filter(r=>r.id===code.toUpperCase())
  if(!text)return rows
  const coincide=filtroTitulo(text,3)
  return rows.filter(r=>coincide(tituloBuscable(r)))
}

export function fichaArquivo(r,lang){
  const gl=lang==='gl'
  const {id,year,pub}=r
  const url='https://sede.xunta.gal/'+lang+'/detalle-procedemento?codtram='+id+'&ano='+year+'&numPubAno='+pub
  const period=[r.start&&dataConHora(r.start,!r.timeUnconfirmed&&r.startTime),
    r.end&&dataConHora(r.end,!r.timeUnconfirmed&&r.endTime)].filter(Boolean).join(' – ')
  const status=r.retirada?(gl?'Baixa na guía local':'Baja en la guía local'):
    situacion(r).pasado?(gl?'Prazo pechado':'Plazo cerrado'):'Referencia anterior'
  return {id,year,pub,title:r[lang].title,period,status,url,archived:true}
}

// Unha alternativa histórica pode aparecer xunto a fichas vixentes nunha
// aclaración. Non lle damos pasos, canle de presentación nin ligazón ao chat.
export function referencia(rows,id,lang){
  const r=rows.find(item=>item.id===id)
  if(!r)return null
  const f=fichaArquivo(r,lang)
  const category=lang==='gl'?'Só consulta':'Solo consulta'
  return {...f,lang,official:true,category,audience:[],guided:false,reviewedOn:null,
    deadlineStatus:situacion(r).pasado?'closed':'unknown',
    period:[category,f.status,f.period||f.year].join(' · ')}
}

// Unha retirada sen datas confirmadas non debe aparecer como prazo vixente.
export const datasArquivo=(rows,mes,hoxe,hora)=>rows.filter(r=>r.end&&
  (r.start.startsWith(mes)||r.end.startsWith(mes))&&situacion(r,hoxe,hora).pasado)
