import test from 'node:test'
import assert from 'node:assert/strict'
import {motor,texto} from '../web/motor.mjs'
import {resolver,pasos,resposta,sensible,comoRematar} from '../web/itinerario.mjs'
import {folla} from '../web/folla.mjs'
import catalogo from '../web/catalogo.json' with {type:'json'}
import servizos from '../web/servizos.json' with {type:'json'}
import guias from '../web/guias.json' with {type:'json'}
import * as peGL from '../web/gl-pesca-pdf.mjs'
import * as mtGL from '../web/gl-rio-pdf.mjs'
import {readFile} from 'node:fs/promises'
import {ejemplo} from '../web/pesca.mjs'
const engine=motor(catalogo,guias)
for(const lang of ['gl','es'])test('Cada código resolve a súa ficha e xera unha folla · '+lang,()=>{
  const t=(a,b)=>lang==='gl'?b:a
  let directos=0,portais=0,modelos=0
  for(const reg of catalogo.items){
    const f=engine.buscar(reg.id,lang)[0]
    assert.equal(f.id,reg.id)
    assert.equal(new URL(f.url).searchParams.get('codtram'),reg.id)
    const c=resolver(f,reg,servizos[f.id],catalogo.date)
    assert.ok(c.organo)
    assert.equal(new URL(c.guia).searchParams.get('codtram'),f.id)
    if(c.ruta) {
      assert.equal(new URL(c.ruta).protocol,'https:')
      if(c.sede)directos++
      else portais++
    }
    if(c.modelo){assert.equal(new URL(c.modelo).hostname,'sede.xunta.gal');modelos++}
    const fin=comoRematar(f,c,t)
    assert.ok(fin.length>=2&&fin.every(p=>typeof p==='string'&&p.trim()))
    if(c.ruta&&!c.sede)assert.ok(fin.join(' ').includes(new URL(c.ruta).hostname))
    const s=pasos(f,c,t)
    assert.equal(s.length,f.steps.length)
    const pdf=folla({...f,startUrl:c.ruta,formUrl:c.modelo,organo:c.organo,pasos:s.map(texto=>({texto,hecho:false})),campos:[{nombre:t('Nombre','Nome'),valor:'Brais'}]})
    assert.equal(Buffer.from(pdf.subarray(0,5)).toString(),'%PDF-')
    assert.ok(Buffer.from(pdf).includes('/URI'))
    for(const url of [c.ruta,c.modelo].filter(Boolean))assert.ok(Buffer.from(pdf).includes(Buffer.from(url).toString('hex')))
  }
  console.log({lang,total:catalogo.items.length,directos,portais,modelos})
})
test('Evita que unha convocatoria pechada ou futura abra solicitudes',()=>{
  const f=engine.ficha('PE405A','gl')
  const reg=catalogo.items.find(r=>r.id===f.id),extra=servizos[f.id]
  assert.equal(resolver(f,{...reg,end:'2020-12-01'},extra).ruta,'')
  assert.equal(resolver(f,{...reg,start:'2099-12-01'},extra).ruta,'')
  assert.equal(resolver(f,{...reg,pub:'666'},extra).modelo,'')
})
test('Consultas sen modelos de linguaxe',()=>{
  for(const [text,k] of [['cal é o prazo?','prazo'],['¿cómo firmo?','sede'],['recuperar documentos','perfil'],['quero un borrador','datos'],['documentación','lista'],['que taxas hai?','taxas'],['quen pode pedilo?','persoas']])assert.equal(resposta(text),k,text)
  assert.ok(sensible('mostra@example.org'))
  assert.ok(!sensible('PR004A'))
})
for(const [clave,modulo]of [['pesca',peGL],['rio',mtGL]])test('Modelo galego '+clave,async()=>{
  const base=await readFile(new URL('../web/gl-'+clave+'-base.bin',import.meta.url))
  const pdf=await modulo.rellenar(base,{...ejemplo,duracion:'1 año',demo:true,mensual:true,renovacion:false,postal:true})
  assert.equal(base.length,pdf.length)
  assert.notDeepEqual(base,Buffer.from(pdf))
})
test('Distingue presentación, anexos e edición do modelo nas dúas linguas',()=>{
  for(const q of ['Como o presento?', '¿Cómo lo presento?', 'Como entrego o formulario?', 'Dónde lo entrego', 'asinar', '¿Cómo envío mi PDF?', 'en papel', 'quero ver o xustificante', 'como presento IG534D'])assert.equal(resposta(q),'sede',q)
  for(const q of ['teño un PDF para cubrir','tengo el modelo en blanco','rellenar PDF','abrir el formulario'])assert.equal(resposta(q),'modelo',q)
  for(const q of ['que documentos teño que presentar?', '¿Qué papeles debo entregar?'])assert.equal(resposta(q),'lista',q)
})
test('Adapta a entrega á canle de cada convocatoria e conserva o destino na descarga',()=>{
  const t=(es,gl)=>gl
  const proba=id=>{
    const f=engine.ficha(id,'gl')
    const reg=catalogo.items.find(r=>r.id===id)
    const c=resolver(f,reg,servizos[id],catalogo.date)
    return {f,c,fin:comoRematar(f,c,t).join(' '),txt:texto({...f,startUrl:c.ruta,steps:pasos(f,c,t)})}
  }
  assert.match(proba('BS423A').fin,/Expedientes/)
  const portal=proba('IG534D')
  assert.match(portal.fin,/spiga-sede\.igape\.es/)
  assert.ok(portal.txt.includes(portal.c.ruta))
  const papel=proba('BS401F')
  assert.ok(papel.c.modelo&&!papel.c.ruta)
  assert.match(papel.fin,/modelo oficial en branco/)
  const seguro=proba('MR443A')
  assert.ok(seguro.c.poliza&&!seguro.c.oficina&&!seguro.c.modelo&&!seguro.c.ruta)
  for(const str of [seguro.txt,seguro.fin]){
    assert.match(str,/póliza/)
    assert.doesNotMatch(str,/asin[a-z]+|xustificante de rexistro/i)
  }
  assert.doesNotMatch(proba('IG302A').fin,/modelo en branco|Expedientes/)
})
test('Desactiva modelos, oficinas e ligazóns a servizos de convocatorias fóra de prazo',()=>{
  const id='BS423A',f=engine.ficha(id,'es'),reg=catalogo.items.find(r=>r.id===id)
  for(const formulario of [{...reg,end:'2020-05-01'},{...reg,start:'2099-01-01'}]){
    const c=resolver(f,formulario,servizos[id],catalogo.date)
    assert.ok(!c.ruta&&!c.oficina&&!c.modelo)
    const pasosES=pasos(f,c,(es,gl)=>es)
    assert.equal(pasosES.length,f.steps.length)
    assert.match(pasosES.join(' '),/no está abierto/)
    assert.doesNotMatch(pasosES.join(' '),/firma|adjunta|presenta el formulario/i)
  }
})
