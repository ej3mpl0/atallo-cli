import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,statSync,readFileSync,writeFileSync,existsSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {motor} from '../web/motor.mjs'
import {lerInicial} from '../consultas.mjs'
import {actualizarMarca,datasRadar,estadoRadar,gardarRadar,lerRadar,memoriaRadar,revisar,seguir,resumenRadar} from '../web/radar.mjs'
import {icalendar} from '../web/calendario.mjs'
import {radarCLI,lerPrivado} from '../radar-cli.mjs'

// Usar un código ficticio para non depender dos pasos dunha guía editorial.
const rex={id:'VI900M',year:'2026',pub:'1',start:'2027-01-11',startTime:'09:00',end:'2027-03-11',endTime:'14:00',
  direct:true,es:{title:'Rehabilitación'},gl:{title:'Rehabilitación'}}
const anexo={id:'1797204',title:'Anexo V',format:'pdf',stage:'Inicio'}
const agora=new Date('2027-01-06T09:00:00Z')
const guias=lerInicial('guias')
function copia(reg=rex,{dia='2027-01-05',docs=[anexo],previas=[],entries=[]}={}){
  const items=reg?[reg]:[]
  const data={date:dia,checkedAt:dia+'T09:00:00Z',items}
  const index={annexes:docs}
  const servizo=reg?{year:reg.year,pub:reg.pub,gl:{},es:{},
    documentos:docs&&{year:reg.year,pub:reg.pub,gl:index,es:index,checked:dia}}:null
  return {data,registros:new Map(items.map(r=>[r.id,r])),engine:motor(data,guias),anteriores:()=>previas,
    servizos:{[rex.id]:servizo},publicos:{cambios:{since:'2026-12-01',entries}}}
}
const antes=copia()
const seguirUn=()=>seguir(antes,rex.id,[true,false,false,false],agora)
const estado=(actual,e)=>estadoRadar(actual,e,'es',agora)
test('O seguimento garda só datos públicos e marcas. A lectura non acepta datos de formulario',()=>{
  const base=seguirUn()
  const e=actualizarMarca(estado(antes,base),{stage:'presentada',reminder:'2027-01-06',datos:'dato sensible'})
  const raw=gardarRadar(new Map([[e.id,e]]))
  assert.ok(!raw.includes('dato sensible'))
  assert.deepEqual(lerRadar(raw).get(e.id),e)
  const gl=estadoRadar(antes,e,'gl',agora)
  assert.ok(gl.due&&gl.progress.flags[0])
  assert.equal(gl.reset,false)
  assert.equal(gl.alerts[0].tipo,'apertura')
  assert.equal(gl.documentChecked,'2027-01-05')
  assert.throws(()=>actualizarMarca(gl,{flags:[true]}))
  assert.throws(()=>actualizarMarca(gl,{stage:'concedida'}))
  assert.throws(()=>actualizarMarca(gl,{reminder:'2027-02-29'}))
  for(const entry of [{...e,answers:[]},{...e,base:{...e.base,dni:'12345678X'}},{...e,id:'SEPE'},
    {...e,progress:{...e.progress,flags:['yes']}}])assert.throws(()=>lerRadar(JSON.stringify({version:1,entries:[entry]})))
  for(const raw of ['<','{}','{"version":2,"entries":[]}'])assert.throws(()=>lerRadar(raw))
})
test('Revisar é explícito. Unha perda de datos non retira anexos nin substitúe a última copia fiable',()=>{
  const e=seguirUn()
  const sen=copia({...rex,endTime:'15:00'},{dia:'2027-01-06',docs:null})
  const s=estado(sen,e)
  assert.ok(s.incomplete)
  assert.deepEqual(s.changes,['deadline'])
  const marked=revisar(sen,s)
  assert.equal(s.entry.at,e.at)
  assert.equal(marked.at,sen.data.checkedAt)
  const nova=copia({...rex,endTime:'15:00'},{dia:'2027-01-07',docs:[]})
  const r=estado(nova,marked)
  assert.deepEqual(r.changes,['annexes'])
  assert.equal(r.diff.annexes.es[0].id,anexo.id)
  assert.deepEqual(estado(nova,revisar(nova,r)).changes,[])
  const obsoleta=estado(antes,marked)
  assert.equal(obsoleta.older,true)
  assert.equal(revisar(antes,obsoleta),marked)
})
test('O código mantense tras unha baixa ou reapertura. Unha edición nova non herda os pasos anteriores',()=>{
  const e=actualizarMarca(estado(antes,seguirUn()),{stage:'presentada',reminder:'2027-01-09'})
  const baixa=copia(null,{dia:'2027-01-06'})
  const ausente=estado(baixa,e)
  assert.deepEqual(ausente.changes,['removed'])
  assert.equal(ausente.events.length,0)
  assert.equal(ausente.ficha.archived,true)
  assert.equal(ausente.ficha.startUrl,undefined)
  const retorno=copia({...rex,pub:'2'},{dia:'2027-01-07'})
  const nova=estado(retorno,revisar(baixa,ausente))
  assert.deepEqual(nova.changes,['returned','edition'])
  assert.ok(nova.reset)
  assert.equal(nova.progress.stage,'preparando')
  assert.equal(nova.progress.reminder,'')
  assert.equal(nova.progress.flags.some(Boolean),false)
  const novoPaso=actualizarMarca(nova,{flags:[false,true,false,false]})
  const r=estado(retorno,novoPaso)
  assert.ok(!r.reset&&r.progress.flags[1]&&!r.progress.flags[0])
  assert.ok(r.changes.includes('edition'))
  assert.equal(estado(retorno,revisar(retorno,r)).changes.length,0)
  const transitoria=copia(rex,{dia:'2027-01-07',entries:[{at:'2027-01-06T14:00:00Z',removed:[rex]}]})
  assert.deepEqual(estado(transitoria,e).changes,['returned'])
  const arranque=copia(null,{previas:[{...rex,archived:true}]})
  const arquivada=seguir(arranque,rex.id)
  assert.equal(arquivada.base.archived,true)
  assert.deepEqual(estado(retorno,arquivada).changes,['returned','edition'])
})

test('Avisos en días de Madrid e recordatorios persoais, incluídos os atallos sen convocatoria',()=>{
  const e=actualizarMarca(estado(antes,seguirUn()),{days:3,reminder:'2027-01-09'})
  const acceso=seguir(antes,'SEPE',undefined,agora)
  const s=actualizarMarca(estado(antes,acceso),{reminder:'2027-01-10'})
  const {rows,alerts}=resumenRadar(antes,new Map([[rex.id,e],['SEPE',s]]),'es',agora)
  assert.equal(alerts.length,0)
  const datas=datasRadar(rows,'2027-01-06')
  assert.equal(datas.length,4)
  assert.equal(datas.filter(d=>d.tipo==='recordatorio').length,2)
  const ics=icalendar(datas,'es',agora,{alarm:3})
  assert.equal(ics.match(/CLASS:PRIVATE/g).length,2)
  assert.equal(ics.match(/TRIGGER:-P3D/g).length,4)
  assert.ok(!ics.includes('codtram=SEPE'))
  assert.equal(estadoRadar(antes,e,'gl',new Date('2027-01-08T23:05:00Z')).alerts.length,1)
  assert.equal(estadoRadar(antes,e,'gl',new Date('2027-01-11T08:01:00Z')).alerts.length,0)
  assert.equal(estado(antes,actualizarMarca(estado(antes,e),{stage:'resolta'})).due,false)
})

test('A memoria é voluntaria, tolera cotas e datos corruptos e non restaura un borrado noutra lapela',()=>{
  let raw=null
  const store={getItem:()=>raw,setItem:(k,v)=>{raw=v},removeItem:()=>{raw=null}}
  const a=memoriaRadar(()=>store)
  a.mapa.set(rex.id,seguirUn())
  assert.equal(a.gardar(),true)
  assert.equal(raw,null)
  assert.ok(a.permitir(true))
  const b=memoriaRadar(()=>store)
  assert.ok(b.recordar&&b.mapa.has(rex.id))
  assert.ok(a.permitir(false))
  assert.ok(!b.gardar())
  assert.equal(b.erro,'conflict')
  assert.equal(raw,null)
  assert.ok(a.mapa.has(rex.id))
  store.setItem=()=>{throw Error('quota')}
  assert.equal(a.permitir(true),false)
  assert.equal(a.erro,'write')
  raw='?'
  const c=memoriaRadar(()=>store)
  assert.equal(c.erro,'read')
  assert.ok(!c.recordar)
  assert.equal(raw,'?')
  const d=memoriaRadar(()=>{throw Error('blocked')})
  assert.ok(!d.recordar&&!d.permitir(true)&&!d.permitir(false))
  assert.equal(d.erro,'erase')
})

test('A CLI escribe só por petición explícita, con permisos privados e sen substituír unha copia danada',t=>{
  const root=mkdtempSync(join(tmpdir(),'atallo-radar-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const dir=pathToFileURL(root+'/')
  const file=join(root,'radar.json')
  const run=(...args)=>{
    let res
    radarCLI(antes,{positional:args.filter(a=>!a.startsWith('--')),args,lang:'es',json:true,t:s=>s,print:r=>{res=r},
      option:k=>args.find(a=>a.startsWith('--'+k+'='))?.split('=')[1]},dir)
    return res
  }
  assert.equal(run('radar').total,0)
  assert.ok(!existsSync(file))
  assert.throws(()=>run('seguir',rex.id,'ZZ999Z'))
  assert.ok(!existsSync(file))
  assert.equal(run('radar','seguir',rex.id,'SEPE').total,2)
  if(process.platform!=='win32')assert.equal(statSync(file).mode&0o777,0o600)
  const x=run('progreso',rex.id,'--paso=1','--estado=presentada','--fecha=2027-02-28').items[0]
  assert.ok(x.steps[0].done)
  assert.equal(x.stage,'presentada')
  assert.equal(lerPrivado(dir).get(rex.id).progress.reminder,'2027-02-28')
  for(const bad of ['--estado=error','--fecha=2027-02-30','--datos=texto','--paso=9','--aviso=8'])
    assert.throws(()=>run('progreso',rex.id,bad))
  assert.equal(run('deixar',rex.id).total,1)
  assert.throws(()=>run('radar','borrar'))
  assert.equal(run('radar','borrar','--confirmar').total,0)
  assert.ok(!existsSync(file))
  writeFileSync(file,'?')
  assert.throws(()=>run('seguir',rex.id))
  assert.equal(readFileSync(file,'utf8'),'?')
})
test('O seguinte paso dunha solicitude presentada leva ao expediente e unha emenda á resposta',()=>{
  const e=seguirUn()
  const ver=stage=>estado(antes,actualizarMarca(estado(antes,e),{stage})).next
  assert.equal(ver('presentada').id,'EXPEDIENTES')
  assert.equal(ver('resolta').id,'EXPEDIENTES')
  assert.equal(ver('emenda').id,'EMENDA')
  assert.equal(ver('preparando'),null)
  assert.equal(ver('lista'),null)
  const atallo=estado(antes,seguir(antes,'SEPE',undefined,agora))
  assert.equal(estado(antes,actualizarMarca(atallo,{stage:'presentada'})).next,null)
})

test('Unha baixa conserva a edición seguida e un título idéntico só suxire unha posible relación',()=>{
  const title='Rehabilitación de edificios de vivenda colectiva'
  const item={...rex,gl:{title},es:{title}}
  const e=seguir(copia(item),rex.id,undefined,agora)
  const outra={...item,id:'VI901M'}
  const nova=copia(outra,{dia:'2027-01-06',previas:[{...item,year:'2023'}]})
  const r=estado(nova,e)
  assert.equal(r.base.year,'2026')
  assert.equal(r.base.id,rex.id)
  assert.equal(r.base.archived,true)
  assert.equal(r.reset,false)
  assert.deepEqual(r.changes,['removed'])
  assert.deepEqual(r.related.map(x=>x.id),[outra.id])
  assert.equal(revisar(nova,r).id,rex.id)
  assert.equal(estado(antes,seguirUn()).related.length,0)
})

test('Modificar unha lista nun só idioma invalida as marcas e o aviso require revisión expresa',()=>{
  const e=seguir(antes,'SEPE',[true,false],agora)
  const changed=structuredClone(guias)
  changed.find(g=>g.id==='SEPE').es.steps[0]+=' Actualizado.'
  const nova={...antes,engine:motor(antes.data,changed)}
  const s=estadoRadar(nova,e,'gl',agora)
  assert.deepEqual(s.changes,['list'])
  assert.ok(s.reset)
  assert.ok(!s.progress.flags.some(Boolean))
  const editada=actualizarMarca(s,{flags:[false,true]})
  assert.deepEqual(estado(nova,editada).changes,['list'])
  const final=estado(nova,revisar(nova,estado(nova,editada)))
  assert.deepEqual(final.changes,[])
  assert.deepEqual(final.progress.flags,[false,true])
})

test('Se o navegador non deixa retirar o permiso de gardado, o radar deixa de escribir e avisa',()=>{
  let raw=null
  const store={getItem:()=>raw,setItem:(k,v)=>{raw=v},removeItem:()=>{throw Error('blocked')}}
  const r=memoriaRadar(()=>store)
  assert.ok(r.permitir(true))
  const old=raw
  assert.equal(r.permitir(false),false)
  assert.equal(r.recordar,false)
  r.mapa.set(rex.id,seguirUn())
  r.gardar()
  assert.equal(raw,old)
  assert.equal(r.erro,'erase')
})
