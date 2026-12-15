import {spawn} from 'node:child_process'
import {existsSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {horaMadrid,horaValida} from './web/motor.mjs'

const script = fileURLToPath(new URL('./actualizar.py',import.meta.url))
const datos = new Set(['catalogo','servizos','documentos','cambios'])
const madrid = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'})
const isoUTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|\+00:00)$/
const minuto = 60_000

export function lerInicial(nome,base=import.meta.url) {
  if(!datos.has(nome)&&!['guias','arquivo'].includes(nome))throw Error('Datos')
  return JSON.parse(readFileSync(new URL('./web/'+nome+'.json',base),'utf8'))
}

export function lerDatos(nome,base=import.meta.url) {
  let file
  if(datos.has(nome)&&existsSync(new URL('./.atallo/catalogo.json',base))){
    const local=new URL('./.atallo/'+nome+'.json',base)
    if(existsSync(new URL('./.actualizar.tmp/pendente',local))){
      // Durante a curta substitución do conxunto, ler só a versión anterior.
      const copia=new URL('./.actualizar.tmp/'+nome+'.json.bak',local)
      if(existsSync(copia))file=copia
    }else if(nome!=='documentos'||existsSync(local))file=local
  }
  return file?JSON.parse(readFileSync(file,'utf8')):lerInicial(nome,base)
}

function fresca(marca,ahora) {
  if (!marca) return false
  const fecha = Date.parse(marca)
  return fecha <= ahora && ahora-fecha < 6*60*minuto && madrid.format(fecha) === madrid.format(ahora)
}

// Nun mesmo día unha convocatoria pode pasar de anunciada a aberta ou
// pechar antes da seguinte comprobación ordinaria de seis horas.
function cambioDePrazo(marca,ahora,items){
  if(!Array.isArray(items))return false
  const dia=madrid.format(ahora),antes=horaMadrid(new Date(marca)),hora=horaMadrid(ahora)
  return items.some(r=>
    (r.start===dia&&horaValida(r.startTime)&&antes<r.startTime&&r.startTime<=hora)||
    (r.end===dia&&horaValida(r.endTime)&&antes<=r.endTime&&r.endTime<hora))
}

function ejecutar(programa,timeout,lanzar,segundoPlano) {
  return new Promise((resolve,reject) => {
    const hijo = lanzar(programa,[script,'--local'],{
      shell:false, windowsHide:true, stdio:'ignore',
      ...(segundoPlano?{detached:true}:{timeout,killSignal:'SIGKILL'})
    })
    hijo.once('error',reject)
    hijo.once('close',codigo => codigo === 0 ? resolve() : reject(new Error()))
    // A orde breve pode saír mentres Python, co seu propio límite, remata
    // a actualización. Non se herdan a consola nin os datos da consulta.
    if(segundoPlano)hijo.unref()
  })
}

export function crearSincronizacion({
  leerCatalogo=()=>lerDatos('catalogo'), ahora=Date.now, lanzar=spawn, plataforma=process.platform,
  offline=process.env.ATALLO_OFFLINE==='1', intervaloMs=minuto, reintentoMs=2*minuto, timeoutMs=120_000,
  segundoPlano=false
}={}) {
  let status = 'idle', checkedAt = null, pendiente = null, timer = null
  let items
  let reintentar = 0, manual = false
  const estado = () => ({status,checkedAt})

  async function leerMarca() {
    try {
      const datos=await leerCatalogo()
      items=datos?.items
      const marca = datos?.checkedAt
      if (typeof marca !== 'string' || !isoUTC.test(marca)) return null
      const fecha = Date.parse(marca)
      if (fecha <= ahora() && new Date(fecha).toISOString().slice(0,19) === marca.slice(0,19)) return marca
    } catch {
      // Un catálogo ausente ou ilexible tamén precisa unha comprobación.
    }
    return null
  }

  async function actualizar() {
    const correr = programa => ejecutar(programa,timeoutMs,lanzar,segundoPlano && !manual && !timer)
    if (plataforma === 'win32') return correr('python')
    try {
      await correr('python3')
    } catch (error) {
      if (error?.code !== 'ENOENT') throw error
      await correr('python')
    }
  }

  async function revisar() {
    const anterior = await leerMarca()
    if (anterior) checkedAt = anterior
    if (offline) {
      status = 'idle'
      return estado()
    }
    const momento=ahora()
    if (manual || !fresca(anterior,momento) || cambioDePrazo(anterior,momento,items)) {
      await actualizar()
      const nova = await leerMarca()
      if (!fresca(nova,ahora())) throw new Error()
      checkedAt = nova
    }
    status = 'ok'
    return estado()
  }

  // Se a petición manual chega durante a lectura local, tamén forza a descarga.
  function comprobar({forzar=false}={}) {
    if (pendiente) {
      if (forzar) manual = true
      return pendiente
    }
    if (ahora() < reintentar) return Promise.resolve(estado())
    status = 'checking'
    manual = forzar
    pendiente = revisar().catch(() => {
      status = 'error'
      reintentar = ahora()+reintentoMs
      return estado()
    }).finally(() => { pendiente = null })
    return pendiente
  }

  function iniciar() {
    if (timer) return pendiente ?? Promise.resolve(estado())
    timer = setInterval(comprobar,intervaloMs)
    timer.unref()
    return comprobar()
  }

  function detener() {
    clearInterval(timer)
    timer = null
  }

  return {iniciar,detener,comprobar,estado,reintento:()=>reintentar}
}
