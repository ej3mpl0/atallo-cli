import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {lerInicial,orientar} from '../consultas.mjs'
import {motor} from '../web/motor.mjs'
import {referencia} from '../web/arquivo.mjs'
import {percorridos,ambitos,rutas} from '../web/preguntas.mjs'
import {plan,preguntasPlan,validarRespostas,follaPlan,datasPlan} from '../web/plans.mjs'

const guias=lerInicial('guias')
const agora=new Date('2027-01-03T15:00:00Z')
const rex=(id,props={})=>({id,year:'2026',pub:'1',start:'2026-03-17',end:'2027-03-12',direct:true,
  gl:{title:id},es:{title:id},...props})
function contexto(cambios={},previas=[rex('ED330B',{end:'2026-06-30'})]){
  const items=guias.filter(g=>/^[A-Z]{2}\d{3}[A-Z]$/.test(g.id)&&cambios[g.id]!==null&&g.id!=='ED330B')
    .map(g=>rex(g.id,{year:g.year||'2026',pub:g.pub||'1',
      gl:{title:g.gl.title},es:{title:g.es.title},...cambios[g.id]}))
  const data={date:'2027-01-03',items}
  return {data,registros:new Map(items.map(r=>[r.id,r])),anteriores:()=>previas,servizos:{},
    engine:motor(data,guias,(id,lang)=>referencia(previas,id,lang))}
}
const copia=contexto()
const ids=r=>r.items.map(i=>i.id)
const facer=(a,ruta='',actual=copia)=>plan(actual,a,'es',ruta,agora)
const vivenda=a=>facer({areas:['vivenda'],obxectivo:'alugueiro',...a})
const preguntas=(a,ruta,actual=copia)=>preguntasPlan(actual,a,'es',ruta).map(c=>c.id)

test('As preguntas seguen a rama elixida, aceptan omisións e non admiten campos libres',()=>{
  assert.deepEqual(preguntas({}),['areas'])
  assert.deepEqual(preguntas({areas:['familia','estudos'],familia:'escola',estudos:'permiso'}),['areas','familia','rede','estudos','permiso'])
  assert.deepEqual(preguntas({obxectivo:'alugueiro',xestion:'emenda'},'vivenda'),['obxectivo','xestion'])
  assert.deepEqual(preguntas({obxectivo:'alugueiro',xestion:'renovar',plan:'ningunha'},'vivenda'),
    ['obxectivo','xestion','plan','contrato','idade'])
  assert.ok(validarRespostas({areas:['coidados'],apoio:'?'}))
  assert.ok(validarRespostas({momento:'adopcion'},'nacemento'))
  assert.ok(!validarRespostas({areas:['familia']},'nacemento'))
  assert.ok(!validarRespostas({},'inclusion'))
  for(const a of [null,1,[],{areas:1},{areas:{}},{areas:[]},{areas:['?']},{areas:['familia','familia']},
    {areas:['nome']},{dni:'12345678X'},{obxectivo:'compra'},{areas:['estudos'],estudos:'?' ,permiso:'idade'},
    {areas:['vivenda'],obxectivo:'alugueiro',xestion:'emenda',idade:'18-35'}]){
    assert.equal(validarRespostas(a),false)
    assert.throws(()=>plan(copia,a),/opcións/)
  }
})

test('Unha habitación, a idade e a renovación só filtran as regras comprobadas da súa edición',()=>{
  const base={contrato:'cuarto',xestion:'nova'}
  assert.deepEqual(ids(vivenda({...base,idade:'18-35'})),['VI482E','ALQUILER'])
  assert.deepEqual(ids(vivenda({...base,idade:'36+'})),['ALQUILER'])
  assert.deepEqual(ids(vivenda({contrato:'vivenda',idade:'36+'})),['VI482H','ALQUILER'])
  assert.deepEqual(ids(vivenda({idade:'menor'})),['ALQUILER'])
  assert.deepEqual(ids(vivenda({idade:'?',contrato:'?'})),['VI482E','VI482H','ALQUILER'])
  assert.deepEqual(ids(vivenda({xestion:'renovar',plan:'estatal'})),['VI483B','ALQUILER'])
  assert.deepEqual(ids(vivenda({xestion:'renovar',plan:'outra'})),['ALQUILER'])
  assert.ok(!ids(vivenda({xestion:'renovar',plan:'ningunha'})).includes('VI483B'))
  const nova=contexto({VI482E:{pub:'3'},VI482H:{year:'2027'}})
  const r=facer({obxectivo:'alugueiro',...base,idade:'36+'},'vivenda',nova)
  assert.deepEqual(ids(r).slice(0,2),['VI482E','VI482H'])
  assert.ok(!r.notes.length)
  assert.ok(r.items.slice(0,2).every(i=>!i.reviewedOn&&!/36 años|menores de/.test(i.why+i.verify)))
})

test('Un requirimento, unha xustificación e unha fianza non reabren o formulario da axuda',()=>{
  const ruta=a=>facer({obxectivo:'alugueiro',...a},'vivenda')
  assert.deepEqual(ids(ruta({xestion:'emenda'})),['NOTIFICA','EMENDA','EXPEDIENTES'])
  assert.deepEqual(ids(ruta({xestion:'xustificar'})),['XUSTIFICAR','EXPEDIENTES','NOTIFICA'])
  for(const [fianza,id] of [['depositar','VI436A'],['cancelar','VI436B'],['devolucion','FIANZAINQUILINO']]){
    const r=ruta({xestion:'fianza',fianza})
    assert.equal(r.items[0].id,id)
    assert.ok(r.items.every(i=>i.role==='management'))
  }
  assert.equal(facer({obxectivo:'rehabilitar',obras:'piso'},'vivenda').items[0].id,'VI406M')
})

test('Benvida distingue o ano, o prazo de embarazo e os trámites que se complementan',()=>{
  const prenatal=facer({momento:'antes',periodo:'2026'},'nacemento')
  assert.ok(prenatal.items[0].reference)
  assert.match(prenatal.notes[0],/embarazo terminó/)
  const despois=facer({momento:'despois',periodo:'2026'},'nacemento')
  assert.deepEqual(ids(despois),['BS403B','CERTNACEMENTO','COIDADOMENOR','TARXETASERGAS','PADRON'])
  assert.equal(despois.items[0].reference,false)
  assert.match(despois.items[0].verify,/dos meses/)
  const outro=facer({momento:'adopcion',periodo:'outro'},'nacemento')
  assert.ok(!ids(outro).includes('CERTNACEMENTO'))
  assert.equal(outro.items[0].steps.length,0)
  assert.ok(outro.items[0].reference)
  assert.equal(datasPlan(copia,outro,new Set(ids(outro)),agora).length,0)
  const nova=contexto({BS403B:{pub:'2'}})
  assert.deepEqual(preguntas({},'nacemento',nova),['momento'])
  assert.ok(!validarRespostas({periodo:'2026'},'nacemento',nova))
  const benvida=facer({momento:'antes'},'nacemento',nova).items[0]
  assert.doesNotMatch(benvida.verify,/dos meses|2026/)
  assert.equal(benvida.reviewedOn,null)
})

test('Os ámbitos combínanse sen confundir xestións con prestacións nin o prazo excepcional co ordinario',()=>{
  const a={areas:['inclusion','familia','emprego','estudos'],familia:'escola',rede:'persoal',
    inclusion:'periodico',emprego:'paro',estudos:'permiso',permiso:'idade'}
  const r=facer(a)
  assert.deepEqual(ids(r),['BS402B','SEPE','BS321A','BS626F','IMV'])
  assert.equal(r.items[0].role,'management')
  assert.match(r.items[0].verify,/Vigo/)
  assert.equal(r.items[1].role,'directory')
  assert.ok(r.items[2].reference)
  assert.ok(r.items.slice(-2).every(i=>i.role==='aid'))
  assert.deepEqual(ids(facer({demanda:'renovar',formacion:'non'},'desemprego')),['RENOVARDEMANDA','SEPE'])
  assert.deepEqual(ids(facer({demanda:'alta',formacion:'si'},'desemprego')),['CITAEMPREGO','SEPE','RENOVARDEMANDA','TR301V'])
  assert.deepEqual(ids(facer({apoio:'seguimento'},'dependencia')),['EXPEDIENTES','NOTIFICA','EMENDA'])
  assert.equal(facer({apoio:'valoracion'},'dependencia').items[0].id,'BS210A')
})

test('As referencias históricas, as baixas e os peches non ofrecen preparación nin eventos novos',()=>{
  const a={areas:['estudos'],estudos:'libros'}
  const old=facer(a)
  assert.deepEqual(ids(old),['ED330B'])
  assert.equal(old.items[0].status,'archived')
  assert.equal(facer(a,'',contexto({},[])).items.length,0)
  const pechado=contexto({VI406M:{end:'2026-12-30'}})
  const cerrado=facer({areas:['vivenda'],obxectivo:'rehabilitar',obras:'piso'},'',pechado)
  assert.equal(cerrado.items[0].status,'closed')
  for(const r of [old,cerrado]){
    assert.ok(r.items[0].reference)
    assert.deepEqual(r.items[0].steps,[])
    assert.deepEqual(datasPlan(copia,r,new Set(ids(r)),agora),[])
    assert.doesNotMatch(follaPlan(r,new Set(ids(r)),new Map(),'es'),/\[ \]|presenta\/novo/)
  }
})

test('A lista exportada e o calendario conteñen só a selección, sen as respostas nin os motivos',()=>{
  const r=facer({momento:'adopcion',periodo:'2026'},'nacemento')
  const s=new Set(['BS403B','COIDADOMENOR'])
  const flags=new Map([['BS403B',[true,false]],['campo',['privado']]])
  const txt=follaPlan(r,s,flags,'es')
  assert.match(txt,/\[x\] /)
  assert.match(txt,/\[ \] /)
  assert.match(txt,/BS403B.*2026\/1/)
  assert.match(txt,/COIDADOMENOR/)
  assert.doesNotMatch(txt,/PADRON|TARXETASERGAS|Con la resolución|\bmomento\b|\bperiodo\b|privado/)
  const outra=facer({momento:'despois',periodo:'?'},'nacemento')
  assert.equal(txt,follaPlan(outra,s,flags,'es'))
  assert.ok(!txt.includes(r.items[0].why))
  assert.deepEqual(datasPlan(copia,r,s,agora).map(e=>[e.reg.id,e.tipo]),[['BS403B','peche']])
})

test('Cada rama individual chega a unha resposta bilingüe con fonte e sen ligazón directa de presentación',()=>{
  const vistos=new Set()
  function visitar(a,ruta){
    const c=preguntasPlan(copia,a,'gl',ruta).find(q=>a[q.id]===undefined)
    if(c){
      for(const value of [...c.options.map(o=>o.value),'?'])visitar({...a,[c.id]:value},ruta)
      return
    }
    const gl=plan(copia,a,'gl',ruta,agora)
    const es=plan(copia,a,'es',ruta,agora)
    assert.deepEqual(ids(gl),ids(es))
    assert.ok(gl.items.length||gl.notes.length)
    assert.equal(gl.items.length,new Set(ids(gl)).size)
    for(const i of [...es.items,...gl.items]){
      vistos.add(i.id)
      assert.ok(i.title&&i.why&&i.verify&&i.agency)
      assert.match(i.url,/^https:\/\//)
      assert.ok(!i.url.includes('/presenta/novo/')&&!('startUrl' in i))
      if(i.reference)assert.ok(!i.steps.length)
    }
  }
  for(const area of ambitos)visitar({areas:[area]},'')
  for(const ruta of percorridos)visitar({},ruta)
  assert.ok(vistos.size>=35)
  assert.deepEqual(rutas('gl').map(r=>r.key),percorridos)
})

test('O buscador abre o percorrido correspondente e respecta o código do arquivo no seguimento',()=>{
  for(const [q,route] of [['recorrido de nacimiento','nacemento'],['Percorrido de vivenda','vivenda'],
    ['itinerario de dependencia','dependencia'],['recorrido guiado de desempleo','desemprego']]){
    const r=orientar(copia,q,'es')
    assert.equal(r.route,route)
    assert.equal(new URL(r.url).search,'?vista='+route)
  }
  assert.equal(orientar(copia,'Consultar mi expediente ED330B','es').id,'EXPEDIENTES')
  assert.equal(orientar(copia,'ED330B','es').kind,'archived')
  assert.equal(orientar(copia,'Consultar mi expediente ZZ999Z','es').kind,'not_found')
})

const cli=(args,input)=>spawnSync(process.execPath,[fileURLToPath(new URL('../atallo.mjs',import.meta.url)),...args],
  {input,encoding:'utf8',env:{...process.env,ATALLO_OFFLINE:'1'}})
test('CLI · saída estruturada, opcións en dous idiomas, lista e entrada interactiva por números',()=>{
  const run=(args,input)=>{
    const p=cli(args,input)
    assert.equal(p.status,0,p.stderr)
    return p.stdout
  }
  const opts=JSON.parse(run(['ayudas','--es','--json']))
  assert.equal(opts.questions[0].id,'areas')
  assert.deepEqual(opts.questions[0].options.map(x=>x.value),ambitos)
  assert.deepEqual(JSON.parse(run(['percorridos','--json'])).items,rutas('gl'))
  const es=JSON.parse(run(['recorrido','desempleo','--demanda=renovar','--formacion=no','--es','--json']))
  assert.deepEqual(ids(es),['RENOVARDEMANDA','SEPE'])
  const gl=JSON.parse(run(['percorrido','desemprego','--interactivo','--json'],'3\n2\n'))
  assert.deepEqual(ids(es),ids(gl))
  const txt=run(['recorrido','desempleo','--demanda=renovar','--formacion=no','--codigos=SEPE','--txt'])
  assert.match(txt,/SEPE/)
  assert.doesNotMatch(txt,/RENOVARDEMANDA/)
  assert.match(run(['axudas','vivenda','--obxectivo=alugueiro','--ics']),/^BEGIN:VCALENDAR/)
  for(const args of [['ayudas','persona'],['axudas','familia','--edad=36+'],['ayudas','--dni=12345678X'],
    ['recorrido','inclusion'],['ayudas','familia','--familia=otra'],['axudas','vivenda','--ics','--txt']]){
    const p=cli([...args,'--json'])
    assert.notEqual(p.status,0)
    assert.ok(JSON.parse(p.stderr).error)
    assert.doesNotMatch(p.stderr,/12345678X/)
    assert.equal(p.stdout,'')
  }
})
