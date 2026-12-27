import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {marcaValida,fresca,precisaActualizar} from './actualidade.mjs'
export {precisaActualizar}
import {lerDatos} from './consultas.mjs'
export {lerDatos,lerInicial} from './consultas.mjs'

const script = fileURLToPath(new URL('./actualizar.py',import.meta.url))
const minuto = 60_000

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
      if(marcaValida(marca,ahora()))return marca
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
    if (manual || precisaActualizar({checkedAt:anterior,items},ahora())) {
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
