import test from 'node:test'
import assert from 'node:assert/strict'
import {crearAccesoModelos,crearAccesoRequisitos} from '../modelos.mjs'
import {resolver} from '../web/itinerario.mjs'
import {motor} from '../web/motor.mjs'
import {prazos,icalendar} from '../web/calendario.mjs'
import {baseAnexos,conDocumentos,documentos,idModelo,permiteModelo} from '../web/documentos.mjs'
import catalogo from '../web/catalogo.json' with {type:'json'}
import servizos from '../web/servizos.json' with {type:'json'}
import indice from '../web/documentos.json' with {type:'json'}

const version={year:'2026',pub:'3'},id='AA010A',lang='es'
const reg={id,...version}
const ficha={id,lang,official:true}
const request={id,lang,...version,number:'11101'}
const annex=(id,title='Anexo',format='pdf')=>({id,title,format,stage:'Inicio'})
const info={print:true,annexes:[annex('21101'),annex('21200','Solicitud (Anexo I)'),annex('21201','Datos','web'),
  {...annex('21203','Importes','ods'),filename:'Importes públicos.ods'},annex('../333'),annex('200','F','html')],
  model:{id:request.number,sha256:'f'.repeat(64)}}
const extra={...version,paper:true,es:{formUrl:baseAnexos+request.number},gl:{formUrl:baseAnexos+'13101'},
  documentos:{...version,es:info,gl:{}}}

test('As fichas, os modelos e os anexos non se mesturan entre convocatorias ou idiomas',()=>{
  const c=resolver(ficha,reg,extra)
  assert.equal(c.impreso,'https://sede.xunta.gal/presenta/anonimo/AA010A_2026_3')
  assert.equal(c.hash,info.model.sha256)
  assert.equal(c.modelo,extra.es.formUrl)
  assert.equal(idModelo('https://externo.invalid/11234'),'')
  assert.equal(idModelo(baseAnexos+'11101?file=x'),'')
  assert.deepEqual(c.anexos.map(a=>a.url),[baseAnexos+'21200','https://sede.xunta.gal/presenta/anonimo-documento/21201',baseAnexos+'21203/Importes%20p%C3%BAblicos.ods'])
  assert.equal(permiteModelo(c,'11101'),true)
  assert.equal(permiteModelo(c,'21200'),true)
  for(const n of ['21201','21203','13101','21101','../333'])assert.equal(permiteModelo(c,n),false)
  for(const mod of [{year:'2025'},{pub:'4'},{end:'2021-01-02'},{start:'2099-01-02'}]){
    const stale=resolver(ficha,{...reg,...mod},extra,'2026-01-01')
    assert.equal(stale.impreso,'')
    assert.equal(stale.modelo,'')
    assert.deepEqual(stale.anexos,[])
  }
  assert.equal(documentos(reg,extra,'gl').hash,'')
  assert.equal(documentos(reg,{...extra,paper:false},'es').impreso,'')
  assert.deepEqual(documentos(reg,{...extra,documentos:{...extra.documentos,pub:'2'}},lang).anexos,[])
})

test('Unha copia informativa non se trata como solicitude presencial',()=>{
  const sin={...extra,paper:false,es:{formUrl:''}}
  const como=annexes=>resolver(ficha,reg,{...sin,documentos:{...version,es:{annexes}}})
  const a=annex('555','Solicitude (Anexo II)')
  assert.equal(como([a]).copia.id,a.id)
  assert.equal(como([a]).modelo,'')
  assert.equal(como([a]).oficina,false)
  assert.equal(como([{...a,later:true}]).copia,null)
  assert.equal(como([a,annex('777','Solicitud')]).copia,null)
  assert.equal(como([annex('124','Solicitud de pago de la subvención')]).copia,null)
  for(const title of ['Solicitud (anexo )','Solicitude (Anexo I-B)','Anexo I (Solicitud)'])
    assert.equal(como([annex('556',title)]).copia.id,'556')
  assert.equal(como([annex('124','Solicitud (Anexo X-hoja 1)')]).copia,null)
})

test('Antes de abrir só se preparan anexos iniciais verificados para as datas anunciadas',()=>{
  const schedule={start:'2027-01-02',end:'2027-02-02',startTime:'09:00',endTime:'14:00'}
  const docs={...version,schedule,es:{...info,annexes:[...info.annexes,{...annex('777'),later:true}]}}
  const servicio={...extra,paper:false,es:{formUrl:''},documentos:docs}
  const consultar=(mod={})=>resolver(ficha,{...reg,...schedule,...mod},servicio,'2026-12-15')
  const c=consultar()
  assert.equal(c.futuro,true)
  assert.equal(c.ruta,'')
  assert.equal(c.impreso,'')
  assert.equal(c.modelo,'')
  assert.equal(c.copia.id,'21200')
  assert.equal(permiteModelo(c,'21200'),true)
  for(const n of ['21201','777'])assert.ok(!c.anexos.some(a=>a.id===n))
  for(const delta of [{start:'2027-01-15'},{timeUnconfirmed:true},{pendingReview:true}]){
    assert.deepEqual(consultar(delta).anexos,[])
  }
})

test('Un anuncio pendente de confirmar non inicia solicitudes nin figura en prazo hoxe',()=>{
  const dia='2026-12-24'
  const row={...reg,es:{title:'Ayudas'},gl:{title:'Axudas'},start:'2026-12-12',end:'2026-12-31',
    direct:true,pendingReview:true}
  const f=motor({items:[row]},[]).ficha(id,lang,dia)
  assert.match(f.period,/pendiente de verificación/)
  assert.equal(f.startUrl,null)
  const canal=resolver(f,row,extra,dia)
  assert.equal(canal.ruta,'')
  assert.equal(canal.modelo,'')
  assert.equal(canal.impreso,'')
  assert.equal(permiteModelo(canal,request.number),false)
  const {abertos,datas}=prazos([row],dia)
  assert.deepEqual(abertos,[])
  assert.match(icalendar(datas,lang),/SUMMARY:Confirmar en la sede/)
  const timings={...row,pendingReview:false,timeUnconfirmed:true}
  const revisable=motor({items:[timings]},[]).ficha(id,'gl',dia)
  assert.match(revisable.period,/Horario sen confirmar/)
  assert.match(revisable.url,/detalle-procedemento/)
  assert.equal(revisable.startUrl,null)
  assert.equal(revisable.deadlineStatus,'unconfirmed')
  assert.equal(resolver(revisable,timings,extra,dia).ruta,'')
  assert.deepEqual(prazos([timings],dia).abertos,[])
  assert.match(icalendar(prazos([timings],dia).datas,'gl'),/SUMMARY:Confirmar na sede/)
  const atrasada={...row,pendingReview:false,openingPending:true}
  assert.equal(resolver(f,atrasada,extra,dia).pendiente,true)
  assert.equal(resolver(f,atrasada,extra,'2026-12-11').pendiente,false)
  const anterior={...row,pendingReview:false,origin:'sede',verified:dia,verifiedTime:'08:59',start:dia,startTime:'09:00'}
  assert.equal(motor({items:[anterior]},[]).ficha(id,lang,dia,'09:01').startUrl,null)
  assert.deepEqual(prazos([anterior],dia,'','09:01').abertos,[])
  anterior.verifiedTime='09:01'
  assert.equal(prazos([anterior],dia,'','09:01').abertos.length,1)
})

function acceso(fetchImpl,opts={}){
  const catalogo=()=>({registros:new Map([[id,reg]]),servizos:{[id]:extra},engine:{ficha:(id,lang)=>({id,lang})}})
  return crearAccesoModelos({fetchImpl,catalogo,...opts})
}
const res=(body='%PDF-1.6',headers={},status=200)=>new Response(body,{status,headers:{'Content-Type':'application/pdf',...headers}})

test('A lectura da ficha é voluntaria, acoutada á convocatoria e independente das respostas',async()=>{
  const catalogo=()=>({registros:new Map([[id,reg]])})
  const peticions=[]
  const leer=async ref=>{peticions.push(ref);return {documents:['Anexo']}}
  const leerFicha=crearAccesoRequisitos({catalogo,leer})
  const datos={id,lang,...version}
  for(const [delta,estado] of [[{pub:'2'},409],[{year:'--'},400],[{id:'http://example.org'},400],[{lang:'de'},400]]){
    assert.deepEqual(await leerFicha({...datos,...delta}),{status:estado})
  }
  assert.equal(peticions.length,0)
  const a=leerFicha(datos), b=leerFicha(datos)
  assert.deepEqual(await a,await b)
  assert.deepEqual(await leerFicha(datos),{status:200,data:{documents:['Anexo']}})
  assert.deepEqual(peticions,[datos])
  const senRede=crearAccesoRequisitos({catalogo,leer,offline:true})
  assert.equal((await senRede(datos)).status,503)
  assert.equal(peticions.length,1)
  const fallo=crearAccesoRequisitos({catalogo,leer:async()=>{throw Error('interno')}})
  assert.deepEqual(await fallo(datos),{status:502})
})

test('Descarga limitada ao PDF escollido no catálogo, sen datos persoais nin cookies',async()=>{
  const calls=[]
  const obtener=acceso(async(...args)=>{calls.push(args);return res()})
  for(const [delta,codigo] of [[{id:'00'},400],[{lang:'xx'},400],[{year:'2027'},409],[{pub:'1'},409],
    [{id:'AA111X'},409],[{number:'21201'},404],[{number:'13101'},404],[{number:5},400],[{number:'../14'},400]]){
    assert.equal((await obtener({...request,...delta})).status,codigo)
  }
  assert.equal(calls.length,0)
  const {status,bytes}=await obtener(request)
  assert.equal(status,200)
  assert.equal(bytes.toString(),'%PDF-1.6')
  assert.equal(calls.length,1)
  const [[href,options]]=calls
  assert.equal(href,baseAnexos+request.number)
  assert.equal(options.credentials,'omit')
  assert.equal(options.redirect,'error')
  assert.equal(options.body,undefined)
  assert.equal(options.signal instanceof AbortSignal,true)
  assert.equal((await acceso(()=>{throw Error()},{offline:true})(request)).status,503)
  assert.equal((await obtener({...request,number:'21200'})).status,200)
})

test('Descarta documentos demasiado grandes, páxinas de erro e redireccións',async()=>{
  for(const resposta of [
    ()=>res('%PDF-x',{'content-type':'text/html'}),()=>res('<html>'),()=>res('%PDF-1.4',{},206),
    ()=>res('%PDF-1.4',{'content-length':'10485761'}),()=>res(new Uint8Array(10485761)),
    ()=>Object.defineProperty(res(),'url',{value:'https://example.org/1'}),
    ()=>{throw Error('dato interno')}
  ])assert.deepEqual(await acceso(resposta)(request),{status:502})
})

test('Non repite unha descarga en curso nin conserva a copia tras servila',async()=>{
  let n=0
  const {promise,resolve}=Promise.withResolvers()
  const obtener=acceso(async()=>{n++;await promise;return res()})
  const a=obtener(request),b=obtener(request)
  resolve()
  assert.equal((await a).status,200)
  assert.deepEqual(await b,await a)
  assert.equal(n,1)
  await obtener(request)
  assert.equal(n,2)
})

test('Índice bilingüe incluído, ligazóns acoutadas e modelos verificados',()=>{
  const extras=conDocumentos(servizos,indice)
  for(const lang of ['es','gl']){
    let modelos=0, formularios=0, anexos=0
    for(const r of catalogo.items){
      const ext=extras[r.id],info=documentos(r,ext,lang)
      if(info.impreso){
        formularios++
        assert.equal(info.impreso,'https://sede.xunta.gal/presenta/anonimo/'+[r.id,r.year,r.pub].join('_'))
      }
      if(info.hash){
        modelos++
        assert.equal(info.hash.length,64)
        assert.equal(ext.documentos[lang].model.id,idModelo(ext[lang].formUrl))
      }
      for(const a of info.anexos){
        anexos++
        assert.equal(new URL(a.url).origin,'https://sede.xunta.gal')
        assert.match(a.url,/\/(doc-invia\/rest\/anexos|presenta\/anonimo-documento)\/\d+/)
      }
    }
    assert.ok(modelos>0&&formularios>0&&anexos>0)
  }
})
