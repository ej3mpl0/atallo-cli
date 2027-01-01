// Proba opcional en Chromium. Usa datos de proba fixos e un porto temporal.
// Playwright só se precisa para executar este ficheiro.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFile} from 'node:fs/promises'
import {servir} from '../servidor.mjs'
import {claveRadar} from '../web/radar.mjs'

const {chromium}=createRequire(import.meta.url)('playwright')
const info=title=>({title,topics:[],audience:[]})
function ficha(id,title,datos={}){
  return {id,year:'2026',pub:'1',start:'2027-01-11',startTime:'09:00',end:'2027-02-11',endTime:'14:00',
    gl:info(title),es:info(title),direct:true,...datos}
}
const axuda=ficha('VI482E','Alquiler para la emancipación')
const items=[axuda,ficha('VI482H','Alquiler de vivienda'),ficha('BS423A','Familia numerosa',{year:'2015',start:'2015-08-24',end:''}),
  ficha('BS427A','Familia monoparental',{pub:'2'})]
const servizos=Object.fromEntries(items.map(r=>[r.id,{year:r.year,pub:r.pub,gl:{},es:{}}]))
const anexo={id:'1797204',title:'Anexo de proba',stage:'Inicio',format:'pdf'}
const edicion=annexes=>({year:'2026',pub:'1',checked:'2027-01-01',gl:{annexes},es:{annexes}})
const datos={catalogo:{date:'2027-01-01',checkedAt:'2027-01-01T10:00:00Z',items},servizos,
  documentos:{VI482E:edicion([anexo])},cambios:{version:1,since:'2026-12-01',entries:[]}}
const sincronizacion={iniciar(){},detener(){},estado:()=>({status:'idle'})}
const {server,url}=await servir({buscar:()=>[],sincronizacion,publicos:()=>datos})
let browser
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
  const ctx=await browser.newContext({viewport:{width:375,height:812},timezoneId:'America/New_York'})
  const errors=[]
  ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)))
  ctx.on('request',req=>{
    if(!req.url().startsWith(url)||req.postData()&&req.postData()!=='{}')errors.push(req.url())
  })
  const nova=async()=>{
    const page=await ctx.newPage()
    page.setDefaultTimeout(7500)
    await page.clock.setFixedTime(new Date('2027-01-03T11:00:00Z'))
    return page
  }
  const page=await nova()
  const abrir=async(path='#es')=>{
    await page.goto(url+path)
    await page.waitForFunction(()=>document.querySelector('#subtitle').textContent.length)
  }
  const l=s=>page.locator(s)
  const click=s=>l(s).first().click()
  const iconas=async selector=>l(selector+' svg:visible').evaluateAll(nodes=>nodes.map(svg=>svg.dataset.lunicon))
  const ancho=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  const cabeceira=async()=>{
    const inicial=page.viewportSize()
    for(const width of [320,390,970,971,1280,1320,1321,1366,1440,1650,1651,2048]){
      await page.setViewportSize({width,height:inicial.height})
      const {desvio,espazo}=await page.evaluate(async()=>{
        await document.fonts.ready
        const caixa=s=>document.querySelector(s).getBoundingClientRect()
        const busca=caixa('#form')
        const inicio=caixa('#sections button:first-of-type').left
        const fin=caixa('#sections button:last-of-type').right
        return {desvio:(inicio+fin-busca.left-busca.right)/2,
          espazo:Math.min(inicio-caixa('#home').right,caixa('#tools').left-fin)}
      })
      assert.ok(Math.abs(desvio)<=.5,`Menú desprazado ${desvio}px a ${width}px`)
      if(width>970)assert.ok(espazo>0,`Controis solapados a ${width}px`)
      await ancho()
    }
    await page.setViewportSize(inicial)
  }
  const registro=()=>page.evaluate(k=>localStorage.getItem(k),claveRadar)
  const descargar=async selector=>{
    const [download]=await Promise.all([page.waitForEvent('download'),click(selector)])
    return readFile(await download.path(),'utf8')
  }
  await abrir()
  assert.deepEqual(await iconas('.gitLink'),['brand-github'])
  assert.deepEqual(await iconas('#examples'),['fish','home','users','calendar'])
  assert.equal(await l('svg:not([data-lunicon][aria-hidden="true"])').count(),0)
  await cabeceira()
  await click('#gl')
  await cabeceira()
  await click('#es')
  assert.equal(await l('.gitLink svg').count(),1)
  await l('#q').fill('¿Qué ayudas abren en los próximos 30 días?')
  await l('#q').press('Enter')
  assert.ok(page.url().endsWith('?vista=aperturas-trinta-axudas#es'))
  await page.reload()
  await l('.calAxenda').waitFor()
  assert.ok(await l('.calPersonal input').last().isChecked())
  assert.equal(await l('.calBusca select').last().inputValue(),'trinta')
  assert.match(await l('.calTitulo').innerText(),/30 días/)
  await l('.calTema').selectOption('rural')
  await click('.calAxenda button:has-text("Limpiar filtros")')
  assert.ok(!await l('.calPersonal input').last().isChecked())
  assert.equal(await l('.calTema').inputValue(),'todo')
  assert.equal(await l('.calFicha').count(),3)
  assert.ok(page.url().endsWith('?vista=calendario#es'))
  await ancho()
  await click('#home')
  await click('#aids')
  await click('[value="vivenda"]')
  await click('#gl')
  assert.ok(await l('[value="vivenda"]').isChecked())
  await click('.planControls .primary')
  for(const key of ['alugueiro','nova','cuarto','18-35'])await click('[data-valor="'+key+'"]')
  await click('#es')
  await ancho()
  assert.equal(await l('[data-codigo="VI482H"]').count(),0)
  assert.ok(page.url().endsWith('?vista=axudas#es'))
  await click('#cli')
  assert.equal(await l('#dialog pre').textContent(),'node atallo.mjs ayudas --interactivo --es')
  await click('#close')
  await click('.planChecks summary')
  await click('.planChecks input')
  const txt=await descargar('.planPanel button:has-text(".txt")')
  assert.match(txt,/\[x\] /)
  assert.doesNotMatch(txt,/ALQUILER|cuarto|18-35|answers/)
  assert.equal(await registro(),null)
  await click('.planPanel .primary')
  assert.match(await l('#radar').getAttribute('aria-label'),/^Radar 1 /)
  await click('#home')
  await l('#radar .radarBadge').waitFor()
  await cabeceira()
  await click('#radar')
  assert.match(await l('#radar-VI482E .follow').getAttribute('aria-label'),/^Siguiendo · VI482E · Dejar de seguir$/)
  await click('#cli')
  assert.equal(await l('#dialog pre').textContent(),'node atallo.mjs radar --es')
  await click('#close')
  await click('#radar-VI482E summary')
  assert.deepEqual(await iconas('#radar-VI482E summary'),['chevron-down'])
  assert.ok(await l('.radarProgress .check input').first().isChecked())
  await l('#stage-VI482E').selectOption('presentada')
  assert.ok(await l('#radar-VI482E .radarActions a').first().getAttribute('href').then(v=>v.includes('a-mina-sede')))
  await l('#reminder-VI482E').fill('2027-01-10')
  assert.equal(await registro(),null)
  await click('.radarRemember input')
  assert.doesNotMatch(await registro(),/answers|18-35|obxectivo|xestion|contrato":/)
  await click('.radarAgenda button:last-child')
  await l('.calTema').selectOption('vivenda')
  assert.equal(await l('.calFicha').count(),3)
  await l('.calTema').selectOption('rural')
  await click('.calAxenda button:has-text("Limpiar filtros")')
  assert.ok(await l('.calPersonal input').first().isChecked())
  assert.equal(await l('.calFicha').count(),3)
  await l('.calAlarm select').selectOption('3')
  const ics=await descargar('.calTitulo button')
  assert.equal(ics.match(/TRIGGER:-P3D/g)?.length,3)
  assert.match(ics,/CLASS:PRIVATE/)
  assert.match(ics,/DTSTART:20270111T080000Z/)
  assert.deepEqual(await iconas('.calPublica summary'),['calendar','plus'])
  await click('.calPublica summary')
  assert.deepEqual(await iconas('.calPublica summary'),['calendar','minus'])
  await l('.calPublica select').selectOption('vivenda')
  const feed=await page.request.get(await l('.calSubscribe input').inputValue())
  assert.ok(feed.ok())
  assert.doesNotMatch(await feed.text(),/PRIVATE|VALARM|recordatorio|20270110/i)
  await ancho()
  await click('#history')
  await click('.calPublica summary')
  await l('.calPublica select').selectOption('vivenda')
  const novas=await page.request.get(await l('.calSubscribe input').inputValue())
  assert.ok(novas.ok())
  const atom=await novas.text()
  assert.doesNotMatch(atom,/2027-01-10|recordatorio|VI482E/)
  assert.ok(await page.evaluate(text=>!new DOMParser().parseFromString(text,'application/xml').querySelector('parsererror'),atom))
  await ancho()

  datos.catalogo.checkedAt='2027-01-02T10:00:00Z'
  datos.catalogo.date='2027-01-02'
  datos.documentos.VI482E=edicion([])
  axuda.endTime='12:30'
  await abrir('?vista=radar#es')
  await l('.radarDelta').waitFor()
  const aviso=await l('.radarDelta').innerText()
  assert.match(aviso,/1797204/)
  assert.match(aviso,/14:00.*12:30/)
  await click('.radarDelta button:has-text("Marcar como revisado")')
  await page.reload()
  await l('#radar-VI482E').waitFor()
  assert.equal(await l('.radarDelta').count(),0)

  const outra=await nova()
  await outra.goto(url+'?vista=radar')
  await outra.waitForSelector('#radar-VI482E')
  const conversa=await nova()
  await conversa.goto(url+'?chat=VI482E#es')
  await conversa.locator('.quickReplies button:has-text("¿Qué necesito?")').first().click()
  await click('#radar-VI482E summary')
  await click('#radar-VI482E .check input')
  await conversa.waitForFunction(()=>document.querySelector('.checklist input')?.checked===false)
  await conversa.locator('.checklist input').nth(1).click()
  await page.waitForFunction(()=>document.querySelectorAll('#radar-VI482E .check input')[1]?.checked)
  assert.ok(!await l('#radar-VI482E .check input').first().isChecked())
  await click('.radarNote button')
  await click('#dialog button.primary')
  await outra.waitForSelector('#radar-VI482E',{state:'detached'})
  await conversa.waitForFunction(()=>!document.querySelector('.checklist input:checked'))
  await conversa.close()
  assert.equal(await registro(),null)
  await outra.close()
  await page.setViewportSize({width:1280,height:840})
  await click('#home')
  await l('#q').fill('Recorrido de desempleo')
  await l('#q').press('Enter')
  await click('[data-valor="renovar"]')
  await click('[data-valor="non"]')
  assert.deepEqual(await l('.planItem').evaluateAll(nodes=>nodes.map(el=>el.dataset.codigo)),['RENOVARDEMANDA','SEPE'])
  await ancho()
  await abrir('?chat=BS423A#es')
  await l('.chatInput input').fill('Me llegó una notificación de BS427A')
  await click('.chatInput button')
  assert.ok(page.url().includes('chat=NOTIFICA'))
  await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}}))
  await abrir('?vista=radar#es')
  await click('.radarSamples .follow')
  assert.equal(await l('.radarCard').count(),1)
  await click('.radarRemember input')
  assert.ok(!await l('.radarRemember input').isChecked())
  assert.match(await l('.radarNote').innerText(),/No se guardaron/)
  assert.deepEqual(errors,[])
  console.log('OK · cabeceira, cuestionario, percorridos, prazos, cambios, seguimento e privacidade en Chromium')
}finally{
  await browser?.close()
  server.close()
}
