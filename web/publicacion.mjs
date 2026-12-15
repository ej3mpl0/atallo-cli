import {hoxeMadrid} from './motor.mjs'

// O actualizador publica as catro pezas variables nun único commit. Rexeitar
// edicións mesturadas antes de substituír a copia que está a usar a persoa.
export function validarPublicacion({catalog,extras,docs,log,guides,indice}){
  const at=Date.parse(catalog?.checkedAt)
  if(!Number.isFinite(at)||hoxeMadrid(at)!==catalog.date||
    !Array.isArray(catalog.items)||!catalog.items.length||
    !Array.isArray(guides)||!Array.isArray(indice?.items)||
    !docs||typeof docs!=='object'||Array.isArray(docs)||
    log?.version!==1||!Array.isArray(log.entries)||
    log.entries.some(e=>!(Date.parse(e.at)<=at)||!['added','removed','updated'].every(k=>Array.isArray(e[k]))))
    throw Error('Publicación incompleta')
  const ids=new Set()
  for(const r of catalog.items){
    const service=extras?.[r.id]
    if(!service||ids.has(r.id)||!r.gl?.title||!r.es?.title||
      service.year!==r.year||service.pub!==r.pub)throw Error('Edición incorrecta')
    ids.add(r.id)
  }
}

const etiqueta=r=>r.headers.get('etag')?.replace(/^W\//,'')||r.headers.get('last-modified')

// Vercel serve o mesmo ETag en GET e HEAD. Nos servidores sen validador
// HTTP usamos a marca de comprobación que publica actualizar.py.
export async function cargarCatalogo({local=false,anterior,peticion=fetch}={}){
  const pedir=async (nome,method='GET')=>{
    const res=await peticion('./'+nome+'.json',{method,cache:'no-store',mode:'same-origin',
      credentials:'omit',redirect:'error',signal:AbortSignal.timeout(20000)})
    if(method==='HEAD'&&(res.status===405||res.status===501))return pedir(nome)
    if(!res.ok)throw Error(String(res.status))
    return res
  }
  const json=async nome=>(await pedir(nome)).json()
  const recurso=(nome,reserva)=>local?json(nome).catch(()=>reserva):json(nome)
  const version=async()=>etiqueta(await pedir('catalogo','HEAD'))
  if(!local&&anterior?.version&&await version()===anterior.version)return null
  for(let intento=0;intento<2;intento++){
    const res=await pedir('catalogo')
    const marca=local?null:etiqueta(res)
    const catalog=await res.json()
    if(!local&&anterior&&!marca&&catalog.checkedAt===anterior.catalog.checkedAt)return null
    const [guides,extras,docs,log,indice]=await Promise.all([
      json('guias'),recurso('servizos',{}),recurso('documentos',{}),
      recurso('cambios',null),recurso('arquivo',null)
    ])
    const copia={catalog,guides,extras,docs,log,indice,version:marca}
    if(local)return copia
    // Se cambiou o despregamento entre as lecturas, repetir o conxunto.
    if(marca?await version()!==marca:(await json('catalogo')).checkedAt!==catalog.checkedAt)continue
    validarPublicacion(copia)
    if(anterior&&Date.parse(catalog.checkedAt)<Date.parse(anterior.catalog.checkedAt))
      throw Error('Publicación anterior')
    return copia
  }
  throw Error('Publicación en curso')
}
