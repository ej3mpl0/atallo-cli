/**
 * Servidor de Atallo de uso local. Una instancia vincula a lo sumo una lista.
 * El enlace inicial y la sesión sólo pertenecen a Atallo. No se conectan a la
 * sede ni otorgan permisos para leer expedientes, presentar o firmar solicitudes.
 */
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto'
import { rutasPublicas, calendarioPublico, rutasNovas, novasPublicas } from './web/subscricions.mjs'
import { lerPrazo } from './web/calendario.mjs'

// Lista pechada de recursos públicos do navegador, compartida co empaquetador.
const tipos = {
  'text/html; charset=utf-8': ['index.html'],
  'text/javascript; charset=utf-8': [
    'app.js', 'lunicons.mjs', 'motor.mjs', 'lingua.mjs', 'orientacion.mjs', 'chat.mjs', 'itinerario.mjs', 'folla.mjs', 'perfil.mjs',
    'pesca.mjs', 'pesca-pdf.mjs', 'rio-pdf.mjs', 'gl-pesca-pdf.mjs', 'gl-rio-pdf.mjs',
    'simulacion.mjs', 'modelo.mjs', 'modelo-core.mjs', 'modelo-worker.mjs', 'pdf-lib.mjs',
    'documentos.mjs','calendario.mjs','cambios.mjs','arquivo.mjs','publicacion.mjs','impresos.mjs','impreso-editor.mjs',
    'impreso-worker.mjs','impreso-core.mjs','impreso-campos.mjs','impreso-paxina.mjs',
    'pdf.min.mjs','pdf.worker.min.mjs','revision.mjs','radar.mjs','radar-vista.mjs','subscricions.mjs',
    'preguntas.mjs','plans.mjs','plans-vista.mjs'
  ],
  'text/css; charset=utf-8': ['estilo.css', 'conversa.css', 'perfil.css','calendario.css','cambios.css','catalogo.css','impreso.css','radar.css','plans.css'],
  'application/json; charset=utf-8': ['catalogo.json', 'guias.json', 'servizos.json','cambios.json','documentos.json','arquivo.json'],
  'application/octet-stream': [
    'pesca-base.bin', 'rio-base.bin', 'gl-pesca-base.bin', 'gl-rio-base.bin', 'pe405a-demo.bin'
  ],
  'image/png': ['costa.png','portada.png'],
  'image/svg+xml': ['marca.svg'],
  'font/woff2': ['dm.woff2', 'source.woff2', 'italic.woff2'],
  'text/plain; charset=utf-8': ['OFL-DMSans.txt', 'OFL-SourceSerif.txt', 'pdf-lib-licenses.txt','pdfjs-LICENSE.txt']
}
export const recursos = Object.freeze(Object.values(tipos).flat())
const files = new Map(Object.entries(tipos).flatMap(([mime,names])=>names.map(name=>['/'+name,mime])))
const entrada = /^\/(?:index\.html)?(?:\?(?:chat=(?:pesca|[A-Z]{2}\d{3}[A-Z]|[A-Z]{3,30})|simular=PE405A|vista=(?:calendario|cambios|peches|aperturas|alugueiro|agentes|radar|axudas|ayudas|percorridos|recorridos|vivenda|vivienda|nacemento|nacimiento|desemprego|desempleo|dependencia)))?$/
const routes = new Set(['/api/buscar', '/api/vincular', '/api/estado', '/api/progreso', '/api/cerrar',
  '/api/sincronizacion','/api/actualizar','/api/modelo','/api/requisitos'])
const languages = new Set(['es', 'gl'])
const fresh = () => randomBytes(32).toString('base64url')
const digest = value => createHash('sha256').update(value).digest()
const valid = (value, hash) => hash && typeof value === 'string' && timingSafeEqual(digest(value), hash)
const fields = (obj, ...keys) => Object.keys(obj).length === keys.length && keys.every(k => Object.hasOwn(obj,k))

function json(res, status, value) {
  res.writeHead(status, {'Content-Type':'application/json; charset=utf-8'})
  res.end(JSON.stringify(value))
}

async function parseBody(req) {
  const buffers = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 16384) return null
    buffers.push(chunk)
  }
  const value = JSON.parse(Buffer.concat(buffers).toString('utf8'))
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null
}

export async function servir({buscar, caso=null, lang='gl', port=0, log=console.log, sincronizacion, modelo, requisitos, publicos}) {
  const t=(es,gl)=>lang==='gl'?gl:es
  if (typeof buscar !== 'function' || !languages.has(lang) || !Number.isInteger(port) || port < 0 || port > 65535)
    throw new TypeError('Configuración local incorrecta')
  if (caso && (typeof caso.id !== 'string' || !caso.id || !Array.isArray(caso.steps)))
    throw new TypeError(t('Faltan el código o la lista de pasos del trámite','Falta o código ou a lista de pasos do trámite'))

  const state = caso ? {id:caso.id, lang, checks: Array(caso.steps.length).fill(false)} : null
  let host, origin, cookieName, linkHash, sessionHash, timer
  let expires = 0
  let ultimaManual=0
  function revoke() {
    clearTimeout(timer)
    linkHash = sessionHash = null
    if (state) state.checks.fill(false)
  }
  function setExpiry(seconds) {
    clearTimeout(timer)
    expires = Date.now() + seconds * 1000
    timer = setTimeout(revoke, seconds * 1000)
    timer.unref()
  }

  async function handle(req, res) {
    const fail = (status, error) => json(res, status, {error})
    const path = req.url
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; worker-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
    if (req.headers.host !== host || req.headersDistinct.host?.length !== 1)
      return fail(403, 'Host incorrecto')
    if (req.method === 'GET' || req.method === 'HEAD') {
      const rango=/^\/(?:index\.html)?\?vista=([a-z-]+)$/.exec(path)
      const file = entrada.test(path)||rango&&lerPrazo(rango[1]) ? '/index.html' : path
      if(rutasPublicas.has(file)||rutasNovas.has(file)){
        const novas=rutasNovas.has(file)
        const {key,lang:idioma}=novas?rutasNovas.get(file):rutasPublicas.get(file)
        const ler=async nome=>JSON.parse(await readFile(new URL('./web/'+nome+'.json',import.meta.url),'utf8'))
        const {catalogo,cambios}=publicos?publicos():{catalogo:await ler('catalogo'),cambios:await ler('cambios')}
        if(novas&&!cambios)return fail(503,t('Historial no disponible','Historial non dispoñible'))
        const data=Buffer.from((novas?novasPublicas:calendarioPublico)(catalogo,cambios,key,idioma))
        const tipo=novas?'application/atom+xml':'text/calendar'
        res.writeHead(200,{'Content-Type':tipo+'; charset=utf-8','Content-Length':data.length})
        return res.end(req.method==='HEAD'?undefined:data)
      }
      if (!files.has(file)) return fail(404, t('Recurso desconocido','Recurso descoñecido'))
      const dato=/^\/(catalogo|servizos|documentos|cambios)\.json$/.exec(file)?.[1]
      let data = dato&&publicos ? Buffer.from(JSON.stringify(publicos()[dato])) :
        await readFile(new URL('./web'+file,import.meta.url))
      if(file==='/index.html'){
        const meta='<meta name="atallo-local" content="1">'+(sessionHash?'<meta name="atallo-sesion" content="1">':'')
        data=Buffer.from(data.toString('utf8').replace('<head>','<head>'+meta))
      }
      res.writeHead(200, {'Content-Type':files.get(file),'Content-Length':data.length})
      return res.end(req.method === 'HEAD' ? undefined : data)
    }
    if (req.method !== 'POST') return fail(405,t('Método no admitido','Método non admitido'))
    if (req.headers.origin !== origin || req.headersDistinct.origin?.length !== 1)
      return fail(403,t('Origen incorrecto','Orixe incorrecta'))
    if (!routes.has(path)) return fail(404,t('Recurso desconocido','Recurso descoñecido'))
    if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers['content-type'] || ''))
      return fail(415,t('Se requiere JSON','Requírese JSON'))
    if (Number(req.headers['content-length']) > 16384) return fail(413,t('Solicitud demasiado grande','Solicitude demasiado grande'))
    const body = await parseBody(req).catch(() => null)
    if (!body) return fail(400,'JSON incorrecto')

    if (path === '/api/buscar') {
      if (!fields(body,'q','lang') || typeof body.q !== 'string' || body.q.length > 1000 || !languages.has(body.lang))
        return fail(400,'Consulta incorrecta')
      return json(res,200,buscar(body.q,body.lang))
    }

    if(path==='/api/sincronizacion'||path==='/api/actualizar'){
      if(!sincronizacion)return fail(404,'API')
      if(!fields(body))return fail(400,'JSON')
      if(path==='/api/actualizar'&&Date.now()-ultimaManual>=60000){
        ultimaManual=Date.now()
        void sincronizacion.comprobar({forzar:true})
      }
      const manualAt=Math.max(ultimaManual+60000,sincronizacion.reintento?.()||0)
      return json(res,200,{...sincronizacion.estado(),manualAt:manualAt>Date.now()?manualAt:null})
    }
    if(path==='/api/requisitos'){
      if(!requisitos)return fail(404,'API')
      if(!fields(body,'id','lang','year','pub'))return fail(400,'JSON')
      const {status,data}=await requisitos(body)
      if(status!==200)return fail(status,'Ficha')
      return json(res,200,data)
    }
    if(path==='/api/modelo'){
      if(!modelo)return fail(404,'API')
      if(!fields(body,'id','lang','year','pub','number'))return fail(400,'JSON')
      const {status,bytes}=await modelo(body)
      if(status!==200)return fail(status,'PDF')
      res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':bytes.length,
        'Content-Disposition':'attachment; filename="modelo.pdf"'})
      return res.end(bytes)
    }

    // Desde la validación hasta la rotación no hay una operación asíncrona
    // que permita que dos peticiones canjeen el mismo enlace.
    if (Date.now() >= expires) revoke()
    const cookie = (value, seconds) => res.setHeader('Set-Cookie',
      cookieName+'='+value+'; Path=/api/; Max-Age='+seconds+'; HttpOnly; SameSite=Strict')
    if (path === '/api/vincular') {
      if (!fields(body,'code') || !valid(body.code,linkHash)) return fail(401,t('Enlace inválido o caducado','Ligazón non válida ou caducada'))
      linkHash = null
      const token = fresh()
      sessionHash = digest(token)
      setExpiry(1200)
      cookie(token,1200)
      return json(res,200,state)
    }
    const token = (req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(cookieName+'='))?.slice(cookieName.length+1)
    if (!valid(token,sessionHash)) return fail(401,t('Sesión local no disponible','Sesión local non dispoñible'))
    if (path === '/api/progreso') {
      if (!fields(body,'id','checks') || body.id !== state.id || !Array.isArray(body.checks)
          || body.checks.length !== state.checks.length || !body.checks.every(v => typeof v === 'boolean'))
        return fail(400,'Lista incorrecta')
      state.checks = body.checks
      log((lang==='gl'?'Preparación local, pasos sinalados ':'Preparación local, pasos marcados ')
        +state.checks.filter(Boolean).length+'/'+state.checks.length)
      return json(res,200,state)
    }
    if (!fields(body)) return fail(400,t('Se esperaba un objeto vacío','Agardábase un obxecto baleiro'))
    if (path === '/api/cerrar') {
      revoke()
      cookie('',0)
      return json(res,200,{ok:true})
    }
    return json(res,200,state)
  }
  const server = createServer({requestTimeout:10000,headersTimeout:8000},(req,res) => {
    handle(req,res).catch(err => {
      if (res.headersSent) return res.destroy()
      json(res,err.code === 'ENOENT' ? 404 : 500,{error:t('No se pudo completar la operación local','Non se puido completar a operación local')})
    })
  })
  server.once('close',()=>{revoke();sincronizacion?.detener()})
  await new Promise((resolve,reject) => {
    server.once('error',reject)
    server.listen(port,'127.0.0.1',() => {
      server.off('error',reject)
      resolve()
    })
  })
  host = '127.0.0.1:'+server.address().port
  sincronizacion?.iniciar()
  origin = 'http://'+host
  cookieName = 'atallo_'+server.address().port
  let url = origin+'/' + (!state && lang==='es'?'#es':'')
  if (state) {
    const code = fresh()
    linkHash = digest(code)
    setExpiry(120)
    url += '#enlace='+code
  }
  return {server,url}
}
