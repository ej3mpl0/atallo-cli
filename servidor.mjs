/**
 * Servidor de Atallo de uso local. Una instancia vincula a lo sumo una lista.
 * El enlace inicial y la sesión sólo pertenecen a Atallo. No se conectan a la
 * sede ni otorgan permisos para leer expedientes, presentar o firmar solicitudes.
 */
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto'

const files = new Map([
  ['/index.html', 'text/html; charset=utf-8'],
  ['/app.js', 'text/javascript; charset=utf-8'],
  ['/motor.mjs', 'text/javascript; charset=utf-8'],
  ['/estilo.css', 'text/css; charset=utf-8'],
  ['/catalogo.json', 'application/json; charset=utf-8'],
  ['/guias.json', 'application/json; charset=utf-8'],
  ['/costa.png', 'image/png'],
  ['/dm.woff2', 'font/woff2'],
  ['/source.woff2', 'font/woff2'],
  ['/italic.woff2', 'font/woff2'],
  ['/marca.svg', 'image/svg+xml'],
  ['/OFL-DMSans.txt', 'text/plain; charset=utf-8'],
  ['/OFL-SourceSerif.txt', 'text/plain; charset=utf-8']
])
const routes = new Set(['/api/buscar', '/api/vincular', '/api/estado', '/api/progreso', '/api/cerrar'])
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

export async function servir({buscar, caso=null, lang='es', port=0, log=console.log}) {
  if (typeof buscar !== 'function' || !languages.has(lang) || !Number.isInteger(port) || port < 0 || port > 65535)
    throw new TypeError('Configuración local incorrecta')
  if (caso && (typeof caso.id !== 'string' || !caso.id || !Array.isArray(caso.steps)))
    throw new TypeError('Faltan el código o la lista de pasos del trámite')

  const state = caso ? {id:caso.id, lang, checks: Array(caso.steps.length).fill(false)} : null
  let host, origin, cookieName, linkHash, sessionHash, timer
  let expires = 0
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
    res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
    if (req.headers.host !== host || req.headersDistinct.host?.length !== 1)
      return fail(403, 'Host incorrecto')
    if (req.method === 'GET' || req.method === 'HEAD') {
      const file = path === '/' ? '/index.html' : path
      if (!files.has(file)) return fail(404, 'Recurso desconocido')
      let data = await readFile(new URL('./web'+file,import.meta.url))
      if(file==='/index.html')data=Buffer.from(data.toString('utf8').replace('<head>','<head><meta name="atallo-local" content="1">'))
      res.writeHead(200, {'Content-Type':files.get(file),'Content-Length':data.length})
      return res.end(req.method === 'HEAD' ? undefined : data)
    }
    if (req.method !== 'POST') return fail(405,'Método no admitido')
    if (req.headers.origin !== origin || req.headersDistinct.origin?.length !== 1)
      return fail(403,'Origen incorrecto')
    if (!routes.has(path)) return fail(404,'Recurso desconocido')
    if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers['content-type'] || ''))
      return fail(415,'Se requiere JSON')
    if (Number(req.headers['content-length']) > 16384) return fail(413,'Solicitud demasiado grande')
    const body = await parseBody(req).catch(() => null)
    if (!body) return fail(400,'JSON incorrecto')

    if (path === '/api/buscar') {
      if (!fields(body,'q','lang') || typeof body.q !== 'string' || body.q.length > 1000 || !languages.has(body.lang))
        return fail(400,'Consulta incorrecta')
      return json(res,200,buscar(body.q,body.lang))
    }

    // Desde la validación hasta la rotación no hay una operación asíncrona
    // que permita que dos peticiones canjeen el mismo enlace.
    if (Date.now() >= expires) revoke()
    const cookie = (value, seconds) => res.setHeader('Set-Cookie',
      cookieName+'='+value+'; Path=/api/; Max-Age='+seconds+'; HttpOnly; SameSite=Strict')
    if (path === '/api/vincular') {
      if (!fields(body,'code') || !valid(body.code,linkHash)) return fail(401,'Enlace inválido o caducado')
      linkHash = null
      const token = fresh()
      sessionHash = digest(token)
      setExpiry(1200)
      cookie(token,1200)
      return json(res,200,state)
    }
    const token = (req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(cookieName+'='))?.slice(cookieName.length+1)
    if (!valid(token,sessionHash)) return fail(401,'Sesión local no disponible')
    if (path === '/api/progreso') {
      if (!fields(body,'id','checks') || body.id !== state.id || !Array.isArray(body.checks)
          || body.checks.length !== state.checks.length || !body.checks.every(v => typeof v === 'boolean'))
        return fail(400,'Lista incorrecta')
      state.checks = body.checks
      log('Preparación local, pasos marcados '
        +state.checks.filter(Boolean).length+'/'+state.checks.length)
      return json(res,200,state)
    }
    if (!fields(body)) return fail(400,'Se esperaba un objeto vacío')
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
      json(res,err.code === 'ENOENT' ? 404 : 500,{error:'No se pudo completar la operación local'})
    })
  })
  server.once('close',revoke)
  await new Promise((resolve,reject) => {
    server.once('error',reject)
    server.listen(port,'127.0.0.1',() => {
      server.off('error',reject)
      resolve()
    })
  })
  host = '127.0.0.1:'+server.address().port
  origin = 'http://'+host
  cookieName = 'atallo_'+server.address().port
  let url = origin+'/'
  if (state) {
    const code = fresh()
    linkHash = digest(code)
    setExpiry(120)
    url += '#enlace='+code
  }
  return {server,url}
}
