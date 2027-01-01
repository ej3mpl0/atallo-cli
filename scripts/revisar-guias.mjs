// Lista de revisión para quen mantén web/guias.json. Le só a edición
// pública, sen consultar a rede, os perfís nin o radar persoal.
import {pathToFileURL} from 'node:url'
import {lerInicial} from '../consultas.mjs'
import {hoxeMadrid} from '../web/motor.mjs'
import {edicion,inicioValido,motivos,nomeMotivo} from '../web/revision.mjs'

export function revisarGuias(ler=lerInicial){
  const catalog=ler('catalogo'),docs=ler('documentos'),historial=ler('cambios')
  const fichas=new Map(catalog.items.map(r=>[r.id,r]))
  const guias=ler('guias').filter(g=>/^[A-Z]{2}\d{3}[A-Z]$/.test(g.id))
  const items=[]
  for(const g of guias){
    const r=fichas.get(g.id)
    const changes=new Set()
    let reason
    if(!r)reason='removed'
    else if(!g.year||!g.pub)reason='unversioned'
    else if(edicion(r)!==edicion(g))reason='edition'
    else if(!inicioValido(g.reviewedOn)||g.reviewedOn>catalog.date)reason='date'
    else{
      for(const entry of historial.entries){
        if(hoxeMadrid(new Date(entry.at))<=g.reviewedOn)continue
        for(const par of entry.updated){
          if(par.after.id===g.id&&edicion(par.after)===edicion(g))for(const k of motivos(par))changes.add(k)
        }
        if(entry.removed.some(f=>f.id===g.id))changes.add('returned')
      }
      if(changes.size)reason='changed'
    }
    if(reason)items.push({id:g.id,reason,edition:edicion(g)||null,current:r?edicion(r):null,
      reviewedOn:g.reviewedOn||null,changes:[...changes]})
  }
  const prioridades=['edition','unversioned','date','changed','removed']
  items.sort((a,b)=>prioridades.indexOf(a.reason)-prioridades.indexOf(b.reason)||a.id.localeCompare(b.id))
  const anexos=catalog.items.map(r=>docs[r.id]).filter(d=>
    d&&['es','gl'].some(k=>d[k]?.annexes?.length))
  return {date:catalog.date,since:historial.since,total:catalog.items.length,guides:guias.length,
    withAnnexes:anexos.length,withoutCheckDate:anexos.filter(d=>!inicioValido(d.checked)).length,items}
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const r=revisarGuias()
  if(process.argv.includes('--json'))console.log(JSON.stringify(r,null,2))
  else{
    const lang=process.argv.includes('--es')?'es':'gl'
    const t=(es,gl)=>lang==='es'?es:gl
    const titulos={edition:t('Nueva edición','Nova edición'),unversioned:t('Sin edición','Sen edición'),
      date:t('Revisar fecha','Revisar data'),changed:'Cambios posteriores',
      removed:t('Fuera del catálogo','Fóra do catálogo')}
    console.log(r.date+' · '+r.total+' trámites · '+r.guides+' guías · '+r.items.length+' para revisar')
    for(const f of r.items)console.log([f.id,titulos[f.reason],f.edition===f.current?f.current:
      (f.edition||'—')+' → '+(f.current||'—'),...f.changes.map(k=>nomeMotivo(k,lang))].filter(Boolean).join(' · '))
    console.log(r.withAnnexes+' fichas con anexos · '+r.withoutCheckDate+
      t(' sin fecha de revisión documental',' sen data de revisión documental'))
  }
}
