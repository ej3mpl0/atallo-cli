import {baseAnexos,permiteModelo} from './web/documentos.mjs'
import {resolver} from './web/itinerario.mjs'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {fileURLToPath} from 'node:url'

const limite=10*1024*1024
const pdf=Buffer.from('%PDF-')
const ejecutar=promisify(execFile)
const script=fileURLToPath(new URL('./scripts/requisitos.py',import.meta.url))
function validarFicha({id,year,pub,lang},registros){
  if(![id,lang,year,pub].every(v=>typeof v==='string')||!['es','gl'].includes(lang)
    ||!/^[A-Z]{2}\d{3}[A-Z]$/.test(id)||!/^[1-9]\d{3}$/.test(year)||!/^[1-9]\d{0,5}$/.test(pub))return 400
  const reg=registros.get(id)
  return reg&&reg.year===year&&reg.pub===pub?200:409
}

async function consultar({id,year,pub,lang}){
  const args=['-B',script,id,year,pub,lang]
  const options={encoding:'utf8',timeout:16000,maxBuffer:512*1024,windowsHide:true,shell:false}
  const result=await ejecutar(process.platform==='win32'?'python':'python3',args,options)
    .catch(e=>{
      if(e.code==='ENOENT'&&process.platform!=='win32')return ejecutar('python',args,options)
      throw e
    })
  return JSON.parse(result.stdout)
}

export function crearAccesoRequisitos({catalogo,leer=consultar,offline=false}){
  const recentes=new Map(), activos=new Map()
  return async function acceder({id,year,pub,lang}){
    if(offline)return {status:503}
    const ref={id,year,pub,lang},status=validarFicha(ref,catalogo().registros)
    if(status!==200)return {status}
    const key=[id,year,pub,lang].join('-')
    const previo=recentes.get(key)
    if(previo&&Date.now()-previo.at<300000)return {status:200,data:previo.data}
    if(!activos.has(key)){
      if(activos.size>=3)return {status:429}
      const request=Promise.resolve().then(()=>leer(ref)).then(data=>{
        if(recentes.size>=10)recentes.delete(recentes.keys().next().value)
        recentes.set(key,{at:Date.now(),data})
        return data
      }).finally(()=>activos.delete(key))
      activos.set(key,request)
    }
    try {return {status:200,data:await activos.get(key)}}
    catch {return {status:502}}
  }
}

// Descarga de formularios públicos, sen cookies, redireccións nin datos do
// formulario. Non se ofrece un proxy de URL nin se gardan ficheiros en disco.
export function crearAccesoModelos({catalogo,fetchImpl=fetch,offline=false}){
  let ocupados=0
  const pendientes=new Map()

  async function descargar(numero){
    const url=baseAnexos+numero
    const r=await fetchImpl(url,{
      redirect:'error',credentials:'omit',signal:AbortSignal.timeout(18000),
      headers:{Accept:'application/pdf, application/octet-stream'}
    })
    if(r.status!==200||(r.url&&r.url!==url)||!r.body||
       !/^application\/(pdf|octet-stream)(;|$)/i.test(r.headers.get('content-type')||'')||
       Number(r.headers.get('content-length'))>limite){
      await r.body?.cancel()
      throw Error('modelo')
    }
    let size=0
    const chunks=[]
    for await(const chunk of r.body){
      size+=chunk.length
      if(size>limite)throw Error('size')
      chunks.push(chunk)
    }
    const bytes=Buffer.concat(chunks,size)
    if(!bytes.subarray(0,pdf.length).equals(pdf)||(!r.headers.has('content-encoding')&&
       r.headers.has('content-length')&&Number(r.headers.get('content-length'))!==size))throw Error('modelo')
    return bytes
  }

  return async function acceder({id,lang,year,pub,number}){
    if(offline)return {status:503}
    if(typeof number!=='string'||!/^\d{1,14}$/.test(number))return {status:400}
    const {engine,registros,servizos}=catalogo()
    const status=validarFicha({id,year,pub,lang},registros)
    if(status!==200)return {status}
    const reg=registros.get(id)
    const canal=resolver(engine.ficha(id,lang),reg,servizos[id])
    if(!permiteModelo(canal,number))return {status:404}
    if(!pendientes.has(number)){
      if(ocupados>=3)return {status:429}
      ocupados++
      pendientes.set(number,descargar(number).finally(()=>{
        ocupados--
        pendientes.delete(number)
      }))
    }
    try {return {status:200,bytes:await pendientes.get(number)}}
    catch {return {status:502}}
  }
}
