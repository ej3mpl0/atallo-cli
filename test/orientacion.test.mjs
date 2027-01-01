import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {enlacePublico,motor,normal} from '../web/motor.mjs'
import {buscarArquivo,referencia} from '../web/arquivo.mjs'
import {lerPrazo,filtroCalendario,rutaPrazo} from '../web/calendario.mjs'
import {calendario,comparar,consultaPublica,detalle,lerCatalogo,lerInicial,orientar} from '../consultas.mjs'

const bundled=lerCatalogo(lerInicial)
const guias=lerInicial('guias')
const info=title=>({title,topics:[],audience:[]})
function convocatoria(id,title,datos={}){
  return {id,year:'2026',pub:'1',start:'2098-01-11',startTime:'09:00',end:'2098-02-11',endTime:'14:00',
    gl:info(title),es:info(title),direct:true,...datos}
}
function copia(items){
  const data={date:'2026-12-26',items}
  const registros=new Map(items.map(r=>[r.id,r]))
  return {data,registros,engine:motor(data,guias),anteriores:()=>[],servizos:{}}
}
const h=convocatoria('VI482H','Ayudas para el alquiler de vivienda')
const e=convocatoria('VI482E','Ayudas para el alquiler para la emancipación de las personas jóvenes')
const f=convocatoria('VI482F','Programa del bono de alquiler social')
const b=convocatoria('VI483B','Renovación de la ayuda al alquiler de vivienda',{year:'2023'})
const vivenda=copia([e,h,b,f])
const ids=items=>items.map(i=>i.id)

test('Cada código conserva a intención de consultar un expediente ou unha notificación',()=>{
  for(const r of bundled.data.items)for(const [q,lang,id] of [
    ['Quiero consultar mi expediente','es','EXPEDIENTES'],
    ['Consultar unha notificación da Xunta','gl','NOTIFICA']
  ]){
    const f=orientar(bundled,q+' '+r.id,lang)
    assert.equal(f.kind,'shortcut',r.id)
    assert.equal(f.id,id,r.id)
    assert.equal(f.startUrl,null,r.id)
  }
})

test('Unha hora non confirmada non pasa ás fichas nin á comparación',()=>{
  const actual=copia([h,{...e,timeUnconfirmed:true}])
  for(const item of [orientar(actual,e.id,'gl'),comparar(actual,[e.id,h.id],'es').items[0]]){
    assert.equal(item.unconfirmed,true)
    assert.equal(item.startTime,null)
    assert.equal(item.endTime,null)
    assert.doesNotMatch(item.period,/\d\d:\d\d/)
  }
})

test('Unha familia non acaba no rexistro de librarías aínda que se retire a convocatoria',()=>{
  const libros=convocatoria('ED330B','Fondo de libros',{start:'2026-05-19',end:'2026-06-19'})
  const alta=convocatoria('ED330H','Registro de librerías')
  const anterior=copia([alta])
  anterior.anteriores=()=>[libros]
  anterior.engine=motor(anterior.data,guias,(id,lang)=>referencia(anterior.anteriores(),id,lang))
  const actual=copia([alta,{...libros,year:'2098',pub:'2',start:'2098-01-01',end:'2098-01-31'}])
  for(const [lang,pregunta,tenda] of [
    ['es','Soy una familia y quiero pedir ayuda para libros de texto','Quiero registrar mi librería para las ayudas de libros de texto'],
    ['gl','Son unha familia e quero pedir a axuda para libros de texto','Quero rexistrar a miña libraría para as axudas de libros de texto']
  ]){
    const r=orientar(anterior,pregunta,lang)
    assert.equal(r.kind,'archived')
    assert.equal(r.id,'ED330B')
    assert.ok(!('startUrl' in r)&&!('steps' in r))
    assert.equal(orientar(copia([alta]),pregunta,lang).kind,'not_found')
    assert.equal(orientar(anterior,tenda,lang).id,'ED330H')
    const opciones=orientar(anterior,'Libros de texto',lang)
    assert.equal(opciones.kind,'clarify')
    assert.deepEqual(ids(opciones.items),['ED330B','ED330H'])
    assert.equal(opciones.items[0].archived,true)
    assert.ok(opciones.items.every(i=>!i.startUrl))
    const nova=orientar(actual,pregunta,lang)
    assert.equal(nova.kind,'procedure')
    assert.equal(nova.pub,'2')
  }
})

test('Alugueiro inicial, renovación e fianza distinguen intención e papel',()=>{
  for(const q of ['No quiero renovar la ayuda al alquiler, es la primera vez',
    'Non quero renovar a axuda ao alugueiro, é a miña primeira solicitude',
    'Necesito una nueva ayuda al alquiler','Axuda para pagar o alugueiro sen renovar']){
    const r=orientar(vivenda,q,'gl')
    assert.equal(r.kind,'clarify',q)
    assert.ok(ids(r.items).includes('VI482H')&&!ids(r.items).includes('VI483B'),q)
  }
  for(const q of ['Renovar la ayuda al alquiler por primera vez','Non é a primeira vez, quero renovar a axuda ao alugueiro'])
    assert.equal(orientar(vivenda,q,'gl').id,'VI483B')
  const fianzas=copia([convocatoria('VI436A','Depósito'),convocatoria('VI436B','Cancelación')])
  for(const [q,id] of [
    ['Quiero depositar la fianza del alquiler','VI436A'],['Quero depositar a fianza do alugueiro','VI436A'],
    ['Quiero cancelar la fianza del alquiler','VI436B'],['Quero cancelar a fianza do alugueiro','VI436B'],
    ['Mi casero no me devuelve la fianza','FIANZAINQUILINO'],['Son inquilina. Como reclamo a fianza do piso?','FIANZAINQUILINO']
  ])assert.equal(orientar(fianzas,q,'es').id,id,q)
  const opciones=orientar(fianzas,'Fianza del alquiler','es')
  assert.equal(opciones.kind,'clarify')
  assert.deepEqual(ids(opciones.items),['VI436A','VI436B','FIANZAINQUILINO'])
  assert.equal(orientar(fianzas,'Fianza alquiler de vehículo','es').kind,'not_found')
})

test('Unha residencia precisa contexto e un futuro nacemento non implica unha solicitude concreta',()=>{
  const familia=copia(['MR207A','BS605A','BS210A','BS403B'].map(id=>convocatoria(id,id)))
  for(const q of ['¿Cómo pido una plaza en una residencia?','Quero unha praza nunha residencia']){
    const r=orientar(familia,q,'gl')
    assert.equal(r.kind,'clarify')
    assert.deepEqual(ids(r.items),['BS210A','BS605A','MR207A'])
  }
  assert.equal(orientar(familia,'Plaza en residencia agraria','es').id,'MR207A')
  assert.equal(orientar(familia,'Estancia temporal nunha residencia de maiores','gl').id,'BS605A')
  for(const q of ['Vou ser nai','Voy a ser padre','Imos ser pais','Esperamos un bebé']){
    const r=orientar(familia,q,'gl')
    assert.equal(r.kind,'clarify',q)
    assert.deepEqual(ids(r.items),['BS403B','COIDADOMENOR','CERTNACEMENTO'])
  }
  assert.equal(orientar(familia,'Vou ser nai. Prestación por nacemento','gl').id,'COIDADOMENOR')
})

test('Os filtros de calendario e arquivo recoñecen os nomes do alugueiro e conservan os matices',()=>{
  const rows=[
    {...h,gl:info('Axudas para o alugamento de vivenda')},
    {...e,gl:info('Axudas para o alugamento para a emancipación das persoas mozas')},
    {...b,gl:info('Renovación da axuda ao alugueiro de vivenda')},
    {...f,gl:info('Bono alugueiro social')},
    convocatoria('VI123C','Cambio de régimen de alquiler a compraventa'),
    convocatoria('VI333A','Ayuda para la compra de vivienda')
  ]
  const actual=copia(rows)
  const calendarioIds=q=>calendario(actual,'2098-01',q,{type:'start'}).map(e=>e.reg.id).sort()
  const arquivoIds=q=>ids(buscarArquivo(rows,q)).sort()
  for(const filtro of [calendarioIds,arquivoIds]){
    const todos=[e.id,f.id,h.id,b.id]
    for(const q of ['alquiler','alugueiro','alugamento','aluguer'])
      assert.deepEqual(filtro(q),['VI123C',...todos],q)
    for(const q of ['ayudas al alquiler','axuda ao alugueiro','axudas ao aluguer','axudas para o alugamento'])
      assert.deepEqual(filtro(q),todos,q)
    assert.deepEqual(filtro('alugamento social'),[f.id])
    assert.deepEqual(filtro('renovación da axuda ao aluguer'),[b.id])
    assert.deepEqual(filtro('VI482E'),[e.id])
  }
})

test('Cada título oficial completo conserva a ficha, tamén cando dous códigos comparten título',()=>{
  for(const lang of ['gl','es'])for(const reg of bundled.data.items){
    const q=reg[lang].title
    const {items,question}=bundled.engine.consultar(q,lang)
    assert.ok(items.some(r=>r.id===reg.id),reg.id+' · '+q)
    if(items.length>1){
      assert.ok(question)
      for(const row of items){
        const outro=bundled.registros.get(row.id)
        assert.ok(!row.best&&['gl','es'].some(k=>normal(outro[k].title)===normal(q)))
      }
    }
  }
})

test('Unha pregunta antes de recomendar axudas, opcións ligadas ao catálogo e sen URL de inicio',()=>{
  for(const [lang,q] of [['gl','Axudas ao alugueiro'],['es','Necesito ayuda para pagar el alquiler']]){
    const r=orientar(vivenda,q,lang)
    assert.equal(r.kind,'clarify')
    assert.match(r.question,lang==='gl'?/alugueiro/:/alquiler/)
    assert.equal(r.total,5)
    assert.deepEqual(ids(r.items),['VI482H','VI482E','VI482F','VI483B','ALQUILER'])
    assert.ok(r.items.every(f=>!('startUrl' in f)&&!('steps' in f)))
    assert.equal(r.items.at(-1).official,false)
    assert.equal(r.items[0].deadlineStatus,'upcoming')
  }
  for(const [q,id] of [['Alquiler para emancipación','VI482E'],['Renovar a axuda ao alugueiro','VI483B'],
    ['Bono social de alquiler','VI482F']]){
    const r=orientar(vivenda,q,'es')
    assert.equal(r.kind,'procedure',q)
    assert.equal(r.id,id)
    assert.equal(r.startUrl,null)
    assert.match(r.reviewedOn,/^\d{4}-\d\d-\d\d$/)
    assert.match(r.finishSteps.join(' '),/no está abierto/)
    assert.deepEqual(r.steps,guias.find(g=>g.id===id).es.steps)
    assert.equal(r.requirementsUrl,r.url+'#DS005')
    assert.equal(r.audienceUrl,r.url+'#DS002')
    assert.equal(r.deadlineUrl,r.url+'#DS003')
  }
  const alternativa=convocatoria('VI123X','Axudas ao alugueiro no rural')
  assert.deepEqual(ids(orientar(copia([alternativa]),'Axudas ao alugueiro','gl').items),['VI123X','ALQUILER'])
  assert.equal(orientar(copia([]),'Axudas ao alugueiro','gl').id,'ALQUILER')
  assert.equal(orientar(copia([e,{...e,id:'VI777A'}]),'Alquiler para emancipación','es').kind,'clarify')
})

test('Unha habitación merece unha comparación, incluso sen a palabra axuda',()=>{
  for(const q of ['Quero alugar un cuarto','Quiero alquilar una habitación','Alquiler de una habitación']){
    const r=orientar(vivenda,q,'gl')
    assert.equal(r.kind,'clarify',q)
    assert.equal(r.items[0].id,'VI482E')
    assert.match(r.question,/habitación/)
    assert.match(r.items[0].summary,/habitación/)
    assert.equal(r.items[0].reviewedOn,guias.find(g=>g.id===e.id).reviewedOn)
    assert.equal(vivenda.engine.consultar(q,'gl').comparando,true)
    assert.ok(r.items.every(i=>!i.startUrl))
  }
  const nova=orientar(copia([{...e,pub:'2'},h]),'Alquilo una habitación. ¿Qué miro?','es')
  assert.equal(nova.items[0].summary,null)
  assert.equal(nova.items[0].reviewedOn,null)
  for(const q of ['Axudas para alugar unha vivenda','Axudas ao aluguer','¿Qué documentos debo aportar para solicitar la ayuda al alquiler?']){
    const r=orientar(vivenda,q,'es')
    assert.equal(r.kind,'clarify',q)
    assert.equal(r.items[0].id,'VI482H')
  }
  assert.equal(orientar(vivenda,'Ayuda para alquilar un local comercial','es').kind,'not_found')
})

test('As tarefas de vivenda do piloto admiten outras formas de dicir alugar e compartir',()=>{
  for(const [q,lang] of [
    ['Tes 28 anos e alugas unha habitación. Busca unha axuda, o seu prazo e a ficha oficial.','gl'],
    ['Teño un cuarto alugado, como pido a axuda?','gl'],
    ['Tengo una habitación alquilada. ¿Dónde pido ayuda?','es'],
    ['Alquilamos dos habitaciones. ¿Qué opciones hay?','es']
  ]){
    const r=orientar(vivenda,q,lang)
    assert.equal(r.kind,'clarify',q)
    assert.equal(r.items[0].id,e.id,q)
    assert.equal(vivenda.engine.consultar(q,lang).comparando,true)
  }
  for(const q of ['Axudas para compartir piso','Comparto un piso. ¿Hay ayudas?',
    'Ayudas para renovar el contrato de alquiler','Vivo de alquiler y necesito ayuda para pagarlo']){
    const r=orientar(vivenda,q,'es')
    assert.equal(r.kind,'clarify',q)
    assert.ok(r.items.some(i=>i.id===h.id),q)
  }
  for(const q of ['Alquilo una habitación a turistas','Axuda para alugar unha praza de garaxe','Alquilar una habitación de hotel'])
    assert.equal(orientar(vivenda,q,'es').kind,'not_found',q)
})

test('Un plan identificado non herda os prazos doutra convocatoria de alugueiro',()=>{
  const plan=convocatoria(b.id,'Renovación da axuda ao alugueiro do Plan estatal para o acceso á vivenda 2022-2025',{year:'2023'})
  const actual=copia([e,h,f,plan])
  for(const q of ['Renovación plan alquiler 2022-2025','Como renovar o plan 2022-2025 do alugueiro',
    'Me concedieron una ayuda de alquiler del plan 2022-2025. ¿Cómo la renuevo?']){
    assert.ok(consultaPublica(q),q)
    const r=orientar(actual,q,'es')
    assert.equal(r.id,b.id,q)
  }
  for(const q of ['Renovación de la ayuda al alquiler del plan 2018-2021','Bono alquiler joven','Bono alugueiro mocidade']){
    const r=orientar(actual,q,'es')
    assert.equal(r.id,'ALQUILER',q)
    assert.equal(new URL(r.url).hostname,'igvs.xunta.gal')
    assert.equal(r.period,'')
  }
  const bono=convocatoria('VI321Z','Programa de subvencións do Bono Alugueiro Mocidade')
  const outra=orientar(copia([bono,e,h,f,plan]),'Bono alquiler joven','gl')
  assert.deepEqual(ids(outra.items),[bono.id,'ALQUILER'])
})

test('Un nacemento non identifica por si só a axuda, a prestación ou o certificado',()=>{
  for(const [q,lang] of [['Acabo de ser nai','gl'],['Acabo de tener una hija. ¿Qué trámites hay?','es']]){
    const r=orientar(bundled,q,lang)
    assert.equal(r.kind,'clarify')
    assert.ok(r.items.some(i=>i.id==='COIDADOMENOR'))
    assert.ok(r.items.some(i=>i.id==='CERTNACEMENTO'))
    assert.ok(r.items.every(i=>!('startUrl' in i)))
  }
  const senEdicion=orientar(copia([]),'Acabo de ter unha filla','gl')
  assert.deepEqual(ids(senEdicion.items),['COIDADOMENOR','CERTNACEMENTO'])
  assert.doesNotMatch(senEdicion.question,/Xunta/)
  for(const [q,id,host] of [
    ['He tenido una hija. Quiero el certificado de nacimiento','CERTNACEMENTO','sede.mjusticia.gob.es'],
    ['Preciso a partida de nacemento','CERTNACEMENTO','sede.mjusticia.gob.es'],
    ['Mi hijo acaba de nacer. ¿Dónde pido la baja de paternidad?','COIDADOMENOR','www.seg-social.es'],
    ['Prestación por nacemento e coidado de menor','COIDADOMENOR','www.seg-social.es']
  ])for(const lang of ['es','gl']){
    const r=orientar(bundled,q,lang)
    assert.equal(r.id,id,q)
    assert.equal(r.kind,'shortcut')
    assert.equal(new URL(r.url).hostname,host)
    assert.equal(r.startUrl,null)
    assert.ok(host==='www.seg-social.es'?r.url.endsWith('='+lang):r.url.includes('/'+lang+'/'))
  }
})

test('As citas, as perdas de emprego e os recibos domésticos non se confunden con outras xestións',()=>{
  const cita=orientar(bundled,'Pedir cita previa','es')
  assert.equal(cita.kind,'clarify')
  assert.deepEqual(ids(cita.items),['CITAXUNTA','CITASERGAS','CITAEMPREGO','CITAINSS','IDENTIDAD'])
  for(const [q,id] of [
    ['Cita previa en la Xunta','CITAXUNTA'],['Cita no 012 para Chave365','CITAXUNTA'],
    ['Cita con la Seguridad Social','CITAINSS'],['Cita no INSS','CITAINSS'],
    ['Cita en el Sergas','CITASERGAS'],['Cita previa para DNI','IDENTIDAD'],
    ['Perdín o traballo. Como pido a prestación?','SEPE'],
    ['Quiero empezar a trabajar por mi cuenta','ALTAUTONOMO']
  ])assert.equal(orientar(bundled,q,'gl').id,id,q)
  for(const q of ['He perdido mi empleo','Perdín o traballo','Me acabo de quedar sin empleo'])
    assert.deepEqual(ids(orientar(bundled,q,'es').items),['CITAEMPREGO','RENOVARDEMANDA','SEPE'])
  assert.equal(orientar(bundled,'Busco ayudas para pagar la luz','es').kind,'not_found')
})

test('Recuperar accesos, completar unha solicitude e xustificar unha subvención requiren vías diferentes',()=>{
  for(const [q,id] of [['Olvidé la contraseña de Chave365','RECUPERARCHAVE'],['Esquecín a miña clave de Chave365','RECUPERARCHAVE'],
    ['Dar de alta Chave365','PR001A'],['Darme de alta como autónoma','ALTAUTONOMO'],['Subsanar una solicitud','EMENDA'],
    ['Como xustificar unha subvención?','XUSTIFICAR'],['Aportar documentación justificativa','XUSTIFICAR']]){
    const r=orientar(bundled,q,'gl')
    assert.equal(r.id,id,q)
  }
  const acceso=orientar(bundled,'No puedo entrar con Chave365','es')
  assert.deepEqual(ids(acceso.items),['RECUPERARCHAVE','PR001A'])
  const documentos=orientar(bundled,'Preciso achegar documentación','gl')
  assert.deepEqual(ids(documentos.items),['EMENDA','XUSTIFICAR','EXPEDIENTES'])
  for(const q of ['Una notificación de Hacienda','Subsanar un expediente del SEPE','Requirimento da Seguridade Social'])
    assert.equal(orientar(bundled,q,'gl').kind,'not_found',q)
  assert.equal(orientar(bundled,'Notificación da Xunta','gl').id,'NOTIFICA')
})

test('A linguaxe cotiá dun requirimento conserva o expediente e o prazo individual',()=>{
  for(const q of ['La Xunta me pide un documento','La Xunta me solicita un documento que falta',
    'A Xunta pídeme un documento','Pedíronme máis documentación','Me han pedido más documentación',
    'Me falta un papel de la solicitud','Como entrego un documento que me falta?',
    'Adjuntar unos documentos que faltaban a una solicitud de la Xunta','Como adxunto un documento ao expediente?',
    'Me piden documentos para la solicitud BS423A']){
    const r=orientar(bundled,q,'es')
    assert.equal(r.kind,'clarify',q)
    assert.deepEqual(ids(r.items),['EMENDA','XUSTIFICAR','EXPEDIENTES'],q)
    assert.match(r.items[0].summary,/plazo.*notificación/)
    assert.equal(bundled.engine.consultar(q,'es').comparando,true)
    assert.ok(r.items.every(i=>!i.official&&!i.startUrl))
  }
  for(const q of ['Me piden corregir mi solicitud BS423A','Pedíronme corrixir a solicitude BS423A',
    'Me piden que corrija el formulario de la Xunta']){
    const r=orientar(bundled,q,'gl')
    assert.equal(r.id,'EMENDA',q)
    assert.equal(r.deadlineStatus,'not_applicable')
  }
  const resposta=orientar(bundled,'Como respondo a unha notificación da Xunta?','gl')
  assert.deepEqual(ids(resposta.items),['NOTIFICA','EMENDA'])
  for(const q of ['Qué documentos debo adjuntar a la solicitud BS423A','Achegar documentación inicial BS423A',
    'Corregir un borrador de mi solicitud BS423A antes de presentar'])
    assert.equal(orientar(bundled,q,'es').id,'BS423A',q)
  for(const q of ['Me han pedido subsanar un expediente de la Agencia Tributaria','Subsanación de la beca MEC',
    'O concello pediume un documento','Requerimiento del INSS','Adjuntar documentos al expediente del SEPE'])
    assert.equal(orientar(bundled,q,'es').kind,'not_found',q)
})

// Exemplos fixos para que unha baixa no catálogo diario non mude a proba.
const seguimento=copia([
  convocatoria('BS423A','Título de familia numerosa',{start:'2015-08-24',end:''}),
  convocatoria('BS403B','Tarxeta Benvida'),e
])

test('Un código non converte o seguimento ou a lectura dun aviso nunha solicitude nova',()=>{
  for(const [q,lang,id] of [
    ['Seguimiento BS423A','es','EXPEDIENTES'],
    ['Estado BS423A','es','EXPEDIENTES'],
    ['Xa presentei BS423A, agora que?','gl','EXPEDIENTES'],
    ['He presentado la solicitud BS423A','es','EXPEDIENTES'],
    ['Ya solicité el título de familia numerosa, ¿cómo va?','es','EXPEDIENTES'],
    ['Quero facer seguimento da Tarxeta Benvida','gl','EXPEDIENTES'],
    ['Ya presenté BS423A y me llegó una notificación','es','NOTIFICA'],
    ['Tengo que justificar VI482E','es','XUSTIFICAR'],
    ['Quiero consultar mi expediente BS423A','es','EXPEDIENTES'],
    ['Ya presenté la solicitud BS423A. ¿Cómo va mi expediente?','es','EXPEDIENTES'],
    ['Ya he solicitado la ayuda VI482E. ¿Cómo consulto su estado?','es','EXPEDIENTES'],
    ['Como vai a solicitude BS423A?','gl','EXPEDIENTES'],
    ['Xa presentei a solicitude BS423A e quero ver o estado do expediente','gl','EXPEDIENTES'],
    ['Me ha llegado una notificación de BS423A','es','NOTIFICA'],
    ['Quiero abrir la notificación de BS423A','es','NOTIFICA'],
    ['Consultar unha notificación da Xunta BS423A','gl','NOTIFICA'],
    ['Recibín unha notificación de BS423A','gl','NOTIFICA'],
    ['A Xunta envioume unha notificación por BS423A','gl','NOTIFICA']
  ]){
    const r=orientar(seguimento,q,lang)
    assert.equal(r.kind,'shortcut',q)
    assert.equal(r.id,id,q)
    assert.equal(r.url,seguimento.engine.ficha(id,lang).url,q)
    assert.equal(r.startUrl,null,q)
    assert.equal(r.formUrl,null,q)
    assert.equal(r.deadlineStatus,'not_applicable',q)
  }
})

test('O seguimento con código respecta a fase, o organismo e as preguntas ambiguas',()=>{
  for(const [q,lang,id] of [
    ['Aún no he presentado BS423A','es','BS423A'],
    ['Non solicitei BS423A','gl','BS423A'],
    ['Consultar los requisitos de BS423A','es','BS423A'],
    ['¿Dónde indico el domicilio de notificación en BS423A?','es','BS423A'],
    ['¿Tengo que indicar la dirección de notificación en BS423A?','es','BS423A'],
    ['Como indico o estado civil na solicitude BS423A?','gl','BS423A'],
    ['Ver as opcións de notificación na solicitude inicial BS423A','gl','BS423A'],
    ['Que documentos preciso para pedir BS423A?','gl','BS423A'],
    ['Me llegó una notificación para subsanar BS423A','es','EMENDA'],
    ['Recibín unha notificación para xustificar a axuda VI482E','gl','XUSTIFICAR']
  ])assert.equal(orientar(seguimento,q,lang).id,id,q)
  for(const q of ['Consultar el estado de mi solicitud BS423A del INSS',
    'Recibín unha notificación do concello BS423A','Consultar mi expediente ZZ999Z'])
    assert.equal(orientar(seguimento,q,'gl').kind,'not_found',q)
  for(const [q,lang,expected] of [
    ['Me llegó una notificación y quiero responder a BS423A','es',['NOTIFICA','EMENDA']],
    ['Quero ver o expediente e as notificacións de BS423A','gl',['EXPEDIENTES','NOTIFICA']],
    ['Quiero ver la notificación y el expediente de BS423A','es',['EXPEDIENTES','NOTIFICA']],
    ['Consultar mi expediente BS423A o BS403B','es',['BS423A','BS403B']]
  ]){
    const r=orientar(seguimento,q,lang)
    assert.equal(r.kind,'clarify',q)
    assert.deepEqual(ids(r.items),expected,q)
    assert.ok(r.items.every(i=>!i.startUrl),q)
  }
})

test('Citas, nacemento e certificado familiar distinguen a necesidade e o organismo',()=>{
  for(const [q,id] of [['Cita co pediatra','CITASERGAS'],['Cita en mi centro de salud','CITASERGAS'],
    ['Cita en oficina de empleo','CITAEMPREGO'],['Cita na oficina de emprego','CITAEMPREGO']])
    assert.equal(orientar(bundled,q,'es').id,id,q)
  const nace=orientar(bundled,'Acabo de dar a luz','es')
  assert.equal(nace.kind,'clarify')
  assert.ok(nace.items.some(i=>i.id==='COIDADOMENOR'))
  for(const q of ['Axuda para nai solteira','Ayudas para madres solteras']){
    const r=orientar(bundled,q,'gl')
    if(bundled.registros.has('BS427A')){
      assert.equal(r.kind,'clarify')
      assert.deepEqual(ids(r.items),['BS427A'])
    }else assert.equal(r.kind,'not_found')
  }
})

test('A comparación conserva a orde, fontes e diferenzas, sen escoller nin iniciar unha axuda',()=>{
  const r=comparar(vivenda,['VI482E','vi482h','VI483B','VI482F'],'es')
  assert.deepEqual(ids(r.items),['VI482E','VI482H','VI483B','VI482F'])
  assert.match(r.items[0].summary,/habitación/)
  assert.match(r.items[1].summary,/vivienda habitual/)
  assert.match(r.items[2].summary,/renovación/)
  assert.ok(r.items.every(i=>!('startUrl' in i)&&!('best' in i)&&i.url&&i.period&&i.steps.length))
  for(const key of ['start','startTime','end','endTime'])assert.equal(r.items[0][key],e[key])
  const senFin=comparar(copia([h,{...e,startTime:'',end:'',endTime:''}]),[h.id,e.id],'es').items[1]
  assert.equal(senFin.startTime,null)
  assert.equal(senFin.end,null)
  assert.equal(senFin.endTime,null)
  const nova=comparar(copia([h,{...e,pub:'2'}]),[e.id,h.id],'gl')
  assert.equal(nova.items[0].summary,null)
  assert.deepEqual(nova.items[0].steps,[])
  assert.ok(comparar(vivenda,['VI482E','ZZ999Z'],'gl').error)
})

test('Outra edición non herda requisitos nin preparación anticipada, e unha pechada non inicia a solicitude',()=>{
  for(const cambio of [{year:'2098'},{pub:'2'}]){
    const r=orientar(copia([{...e,...cambio}]),'VI482E','es')
    assert.equal(r.guided,false)
    assert.equal(r.reviewedOn,null)
    assert.equal(r.canPrepareAhead,undefined)
    assert.ok(!r.steps.some(s=>s.includes('al menos un año')))
    assert.equal(r.startUrl,null)
  }
  const pechado=orientar(copia([{...e,start:'2000-01-01',end:'2000-01-31'}]),e.id,'gl')
  assert.equal(pechado.deadlineStatus,'closed')
  assert.equal(pechado.startUrl,null)
  assert.match(pechado.steps[0],/non está aberto/)
  const pendente=orientar(copia([{...e,start:'2000-01-01',openingPending:true}]),e.id,'gl')
  assert.equal(pendente.deadlineStatus,'unconfirmed')
  assert.equal(pendente.startUrl,null)
})

test('Os portais de axudas inclúen novas convocatorias sen elixir unha por defecto',()=>{
  for(const [q,portal,reg] of [
    ['Ayudas para comprar una vivienda','COMPRAVIVENDA',convocatoria('VI111A','Ayudas para la adquisición de viviendas')],
    ['Axudas para autónomos','AUTONOMOS',convocatoria('TR222B','Axudas para a promoción do emprego autónomo')]
  ]){
    const r=orientar(vivenda,q,'es')
    assert.equal(r.kind,'shortcut')
    assert.equal(r.id,portal)
    const nova=orientar(copia([h,reg]),q,'es')
    assert.equal(nova.kind,'clarify')
    assert.deepEqual(ids(nova.items),[reg.id,portal])
  }
})

test('As ligazóns compartibles só levan un código público e o idioma',()=>{
  assert.equal(enlacePublico('BS423A','gl'),'https://atallo-cli.vercel.app/?chat=BS423A')
  assert.equal(enlacePublico('BS423A','es'),'https://atallo-cli.vercel.app/?chat=BS423A#es')
  for(const id of ['PADRON','BS423A&token=privado','BS423A#privado','https://example.com',''])assert.equal(enlacePublico(id,'es'),null)
  for(const g of guias){
    const f=bundled.engine.ficha(g.id,'gl')
    if(!f)continue
    for(const lang of ['gl','es']){
      const r=detalle(bundled,bundled.engine.ficha(g.id,lang))
      assert.equal(new URL(r.url).protocol,'https:')
      if(!r.official){
        assert.equal(r.atalloUrl,null)
        assert.equal(r.startUrl,null)
        assert.equal(r.requirementsUrl,null)
        assert.equal(r.deadlineStatus,'not_applicable')
      }
    }
  }
})

test('As consultas públicas limítanse ao texto da xestión e admiten acentos e preguntas',()=>{
  for(const q of ['¿Cómo me apunto a Chave365?', 'Axuda ao alugueiro', 'BS423A','renovar o DNI','enero 2027',
    'Alquilo una habitación. ¿Qué ayuda miro?','Perdín o emprego. Que fago agora?'])assert.ok(consultaPublica(q),q)
  for(const q of ['','..','ficha 12345678X','600 123 456','123-456-789','secret@example.org','https://example.org','clave:abc','www.example.org','expediente.pdf',
    'mi contraseña es secreta','código SMS 4123','PIN 1234','x'.repeat(201)])assert.ok(!consultaPublica(q),q)
  assert.equal(orientar(bundled,'BS423A e BS403B','gl').kind,'clarify')
  assert.equal(orientar(bundled,'BS423A y ZZ999Z','es').kind,'not_found')
  assert.equal(orientar(bundled,'ZZ999Z familia numerosa','es').kind,'not_found')
})

test('Sete días civís en Madrid inclúen hoxe, filtran horas pasadas, tipo e título ao cambiar de ano e horario',()=>{
  for(const [instante,hoxe,ata,fora] of [
    ['2026-12-26T23:15:00Z','2026-12-27','2027-01-02','2027-01-03'],
    ['2026-03-28T23:15:00Z','2026-03-29','2026-04-04','2026-04-05'],
    ['2026-10-24T22:15:00Z','2026-10-25','2026-10-31','2026-11-01']
  ]){
    const actual=copia([
      convocatoria('AA111A','Axuda',{start:hoxe,startTime:'00:14',end:hoxe,endTime:'00:15'}),
      convocatoria('BB222B','Axuda',{start:hoxe,startTime:'00:16',end:ata,endTime:'23:59'}),
      convocatoria('CC333C','Axuda',{start:hoxe,startTime:'00:01',end:fora}),
      convocatoria('DD444D','Outra',{start:hoxe,startTime:'00:00',end:hoxe,endTime:'00:14'})
    ])
    const axenda=(days,type,query='')=>calendario(actual,'',query,{days,type},new Date(instante)).map(e=>e.reg.id)
    assert.deepEqual(axenda(7,'end'),['AA111A','BB222B'])
    assert.deepEqual(axenda(7,'start'),['BB222B'])
    assert.deepEqual(axenda(1,'end'),['AA111A'])
    assert.deepEqual(axenda(7,'end','BB222B'),['BB222B'])
    assert.deepEqual(axenda(7,'end','outra'),[])
    assert.deepEqual(axenda(8,'end'),['AA111A','BB222B','CC333C'])
  }
})

test('A orientación conserva todas as ambigüidades e os casos sen resposta da mostra bilingüe',()=>{
  const questions=JSON.parse(readFileSync(new URL('../consultas.json',import.meta.url)))
  for(const {q,lang,expected} of questions){
    const r=orientar(bundled,q,lang)
    if(!expected.length)assert.equal(r.kind,'not_found',q)
    else if(expected.length>1)assert.equal(r.kind,'clarify',q)
    else{
      assert.ok(['procedure','shortcut'].includes(r.kind),q+' · '+r.kind)
      assert.equal(r.id,expected[0],q)
    }
  }
})

test('As preguntas de calendario abren exactamente o intervalo de Madrid e non ocultan trámites',()=>{
  for(const [q,type] of [
    ['Cierres en 7 días','end'],['Que prazos pechan nos vindeiros 7 días?','end'],
    ['¿Qué plazos cierran esta semana?','end'],['Aperturas en sete días','start']
  ]){
    const r=orientar(bundled,q,'gl')
    const eventos=calendario(bundled,'','',{days:7,type})
    assert.equal(r.kind,'calendar')
    assert.equal(r.type,type)
    assert.equal(r.total,eventos.length)
    assert.deepEqual(ids(r.events),eventos.slice(0,10).map(e=>e.reg.id))
  }
  for(const q of ['¿Qué ayudas puedo solicitar?','A que axudas podo optar?','Que axudas podo pedir en Galicia?'])
    assert.equal(orientar(bundled,q,'es').view,'axudas',q)
  for(const q of ['Plazos del alquiler','¿Qué ayudas puedo solicitar para el alquiler?', 'Plazo VI482H', 'Mi expediente BS423A'])
    assert.equal(orientar(vivenda,q,'es').view,undefined,q)
})
test('Preguntas sobre axudas distinguen o día, a semana e o mes e conservan o filtro ao abrir a ligazón',()=>{
  const preguntas=[
    ['Qué ayudas cierran esta semana','peches-axudas','end',7],
    ['Que axudas pechan en 7 días','peches-axudas','end',7],
    ['Qué subvenciones abren hoy','aperturas-hoxe-axudas','start',1],
    ['Que abre mañá','aperturas-mana','start','tomorrow'],
    ['Qué vence mañana','peches-mana','end','tomorrow'],
    ['Qué plazos vencen este mes','peches-resto','end','this_month'],
    ['Que convocatorias abren en trinta días','aperturas-trinta','start',30],
    ['Qué trámites cierran en los próximos treinta días','peches-trinta','end',30]
  ]
  for(const [q,path,type,tempo] of preguntas){
    const r=orientar(bundled,q,'es')
    assert.equal(r.kind,'calendar',q)
    assert.equal(r.type,type)
    assert.equal(r.days||r.range,tempo,q)
    assert.equal(new URL(r.url).searchParams.get('vista'),path,q)
    const filtro=filtroCalendario(r)
    assert.equal(rutaPrazo(filtro),path)
    assert.deepEqual(lerPrazo(path),filtro)
    assert.equal(filtro.axudas,path.endsWith('-axudas'))
  }
  for(const path of ['peches-persoal','peches-axudas&id=VI482E','peches-semana-abc','radar'])assert.equal(lerPrazo(path),null)
  for(const q of ['Qué ayudas puedo solicitar para la vivienda','Plazos para solicitar alquiler','Cuándo cierra VI482E'])
    assert.notEqual(orientar(vivenda,q,'es').kind,'calendar',q)
})
test('Mañá comeza no seguinte día civil e só se inclúen as axudas cando se pide ese filtro',()=>{
  const agora=new Date('2026-12-30T23:15:00Z')
  const actual=copia([
    convocatoria('AA111A','Convocatoria de bolsas',{start:'2026-12-31',startTime:'00:14',end:'2026-12-31'}),
    convocatoria('BB222B','Premios',{start:'2027-01-01',end:'2027-01-10'}),
    convocatoria('CC333C','Subvención para vivenda',{start:'2027-01-01',end:'2027-01-11'}),
    convocatoria('DD444D','Axudas para familias',{start:'2027-01-02',end:'2027-01-11'})
  ])
  for(const [id,type] of [['AA111A','Ayudas/Subvenciones'],['BB222B','Carnés']])
    actual.servizos[id]={year:'2026',pub:'1',es:{type}}
  const listar=args=>calendario(actual,'','',args,agora).map(e=>e.reg.id)
  assert.deepEqual(listar({range:'tomorrow'}),['BB222B','CC333C'])
  assert.deepEqual(listar({range:'tomorrow',aidsOnly:true}),['CC333C'])
  assert.deepEqual(listar({range:'this_month',aidsOnly:true}),['AA111A'])
  assert.deepEqual(listar({days:1,type:'start'}),[])
  assert.deepEqual(listar({days:3,type:'start',aidsOnly:true}),['CC333C','DD444D'])
})
test('Consultas cotiás abren o Radar, o cuestionario ou a orientación de desemprego axeitados',()=>{
  for(const q of ['Quiero saber qué ayudas puedo pedir','A qué ayudas puedo acceder','¿A qué ayudas tengo derecho?',
    'Non sei que axuda pedir','A que axudas teño dereito?'])assert.equal(orientar(bundled,q,'es').view,'axudas',q)
  for(const q of ['Quiero seguir un trámite','Quero seguir unha axuda','Mis recordatorios','Os meus recordatorios',
    'Quiero añadir una ayuda a mi radar'])assert.equal(orientar(bundled,q,'es').view,'radar',q)
  for(const q of ['No tengo trabajo','Non teño traballo','Se me ha acabado el contrato de trabajo','Rematoume o contrato de traballo'])
    assert.deepEqual(ids(orientar(bundled,q,'es').items),['CITAEMPREGO','RENOVARDEMANDA','SEPE'],q)
  assert.equal(orientar(bundled,'Qué trámites hay que hacer cuando nace un bebé','es').route,'nacemento')
  assert.equal(orientar(bundled,'Quiero seguir mi expediente BS423A','es').id,'EXPEDIENTES')
})
test('O buscador filtra os requisitos de idade e contrato só nas edicións comprobadas',()=>{
  for(const [q,lang] of [['Tengo 38 años y alquilo una habitación','es'],['Teño 16 anos e quero alugar un cuarto','gl']]){
    const r=orientar(vivenda,q,lang)
    assert.deepEqual(ids(r.items),['ALQUILER'])
    assert.match(r.question,/18 a 35/)
    const nova=orientar(copia([{...e,pub:'2'},{...h,year:'2027'}]),q,lang)
    assert.ok(nova.items.some(i=>i.id==='VI482E'))
    assert.ok(nova.items.some(i=>i.id==='VI482H'))
  }
  assert.ok(!ids(orientar(vivenda,'Tengo una habitación alquilada','es').items).includes('VI482H'))
  assert.ok(ids(orientar(vivenda,'Tengo 35 años y quiero una ayuda al alquiler','es').items).includes('VI482E'))
  assert.ok(!ids(orientar(vivenda,'Tengo 36 años y quiero una ayuda al alquiler','es').items).includes('VI482E'))
})

test('Unha gardaría, unha prestación e unha consulta xeral de axudas non abren unha opción ao azar',()=>{
  const situacions=copia(['BS402A','BS402B','BS404A','BS613A','BS611B','BS210A'].map(id=>convocatoria(id,id)))
  for(const q of ['guardería','Quero praza nunha escola infantil','Praza en gardaría']){
    const r=orientar(situacions,q,'es')
    assert.deepEqual(ids(r.items),['BS402A','BS404A','BS402B'])
    assert.ok(r.items.every(i=>i.summary.includes('2026')))
  }
  assert.equal(orientar(situacions,'Escuela infantil A Galiña Azul','es').id,'BS404A')
  assert.equal(orientar(situacions,'Quiero pedir el paro','es').id,'SEPE')
  assert.deepEqual(ids(orientar(situacions,'Axudas por discapacidade','gl').items),['BS613A','BS210A','BS611B'])
  for(const q of ['¿Hay ayudas para mí?','Que axudas hai?','¿A qué ayudas puedo optar en Galicia?'])
    assert.equal(orientar(situacions,q,'gl').view,'axudas',q)
  for(const q of ['Seguimiento','Quero facer seguimento de trámites'])
    assert.equal(orientar(situacions,q,'es').view,'radar',q)
})
