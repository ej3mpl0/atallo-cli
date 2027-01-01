import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync,spawn,spawnSync} from 'node:child_process'
import {once} from 'node:events'
import {createHash} from 'node:crypto'
import {copyFileSync,mkdirSync,mkdtempSync,readFileSync,renameSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {dirname,join} from 'node:path'
import {createInterface} from 'node:readline'
import {fileURLToPath} from 'node:url'

const server=fileURLToPath(new URL('../mcp.mjs',import.meta.url))
const names=['atallo_search','atallo_procedure','atallo_prepare','atallo_calendar','atallo_changes','atallo_archive',
  'atallo_guide','atallo_compare','atallo_aids','atallo_journey','atallo_radar']
const rpc=(id,method,params)=>({jsonrpc:'2.0',id,method,params})
const initialize=(protocolVersion='2025-11-25')=>rpc(0,'initialize',{
  protocolVersion,capabilities:{},clientInfo:{name:'Atallo test',version:'1'}
})
const initialized=rpc(undefined,'notifications/initialized')
const meta=version=>({'io.modelcontextprotocol/protocolVersion':version,
  'io.modelcontextprotocol/clientCapabilities':{}})
const modern=(id,method,params={})=>rpc(id,method,{_meta:meta('2026-07-28'),...params})
const call=(id,name,args)=>modern(id,'tools/call',{name:'atallo_'+name,arguments:args})
const encode=m=>typeof m==='string'?m:JSON.stringify(m)
const cli=(...args)=>JSON.parse(execFileSync(process.execPath,[join(dirname(server),'atallo.mjs'),...args,'--json'],{
  env:{...process.env,ATALLO_OFFLINE:'1'},windowsHide:true,encoding:'utf8'
}))

// Use a foreign working directory. Deny writes and child processes even with
// ATALLO_OFFLINE unset/false, and fail immediately on a network or server call.
const noNetwork="import net from 'node:net';globalThis.fetch=net.Socket.prototype.connect=net.Server.prototype.listen=()=>process.exit(91)"
const flags=process.allowedNodeEnvironmentFlags.has('--permission')?['--permission']:['--experimental-permission','--disable-warning=ExperimentalWarning']
const launch=path=>[...flags,'--allow-fs-read='+dirname(path),'--import=data:text/javascript,'+encodeURIComponent(noNetwork),path]
const options={cwd:tmpdir(),env:{...process.env,ATALLO_OFFLINE:'0'},windowsHide:true,timeout:15000}
function run(messages,path=server){
  const input=messages.map(encode).join('\r\n')+'\r\n'
  const r=spawnSync(process.execPath,launch(path),{...options,input,encoding:'utf8',maxBuffer:2**21})
  assert.equal(r.status,0,r.error?.message||r.stderr)
  assert.equal(r.stderr,'')
  if(!r.stdout)return []
  assert.ok(r.stdout.endsWith('\n'))
  return r.stdout.slice(0,-1).split('\n').map(line=>{
    const reply=JSON.parse(line)
    assert.equal(reply.jsonrpc,'2.0')
    assert.notEqual('result' in reply,'error' in reply)
    return reply
  })
}
function data({result,error}){
  assert.equal(error,undefined)
  assert.equal(result.isError,false,result.content[0]?.text)
  assert.equal(result.content.length,1)
  const [{type,text}]=result.content
  assert.equal(type,'text')
  assert.ok(Buffer.byteLength(text)<=32*1024)
  assert.deepEqual(result.structuredContent,JSON.parse(text))
  return result.structuredContent
}

test('Legacy negotiation, readiness, notifications and ID correlation over stdio',()=>{
  for(const version of ['2025-06-18','2025-11-25','2099-01-01']){
    const replies=run([initialize(version),rpc('early','tools/list'),initialized,rpc(2,'ping'),
      rpc(undefined,'notifications/cancelled',{requestId:2}),rpc(undefined,'notifications/unknown'),
      rpc(3,'tools/list'),rpc('search','tools/call',{name:'atallo_search',arguments:{query:'BS423A'}})])
    assert.deepEqual(replies.map(r=>r.id),[0,'early',2,3,'search'])
    const [init,early,ping,list,search]=replies
    assert.equal(init.result.protocolVersion,version==='2099-01-01'?'2025-11-25':version)
    assert.deepEqual(init.result.capabilities,{tools:{},prompts:{}})
    assert.equal(init.result.serverInfo.name,'atallo')
    assert.equal(early.error.code,-32602)
    assert.deepEqual(ping.result,{})
    assert.deepEqual(list.result.tools.map(t=>t.name),names)
    assert.equal(data(search).items[0].id,'BS423A')
  }
})

test('Modern requests negotiate independently and support discovery without a handshake',()=>{
  const replies=run([call(1,'search',{query:'BS423A'}),modern(2,'server/discover'),
    modern(3,'tools/list',{_meta:meta('2099-01-01')}),rpc(4,'tools/list'),
    modern(5,'tools/list',{_meta:{'io.modelcontextprotocol/protocolVersion':'2026-07-28'}}),
    modern(6,'tools/list'),modern(7,'ping')])
  assert.equal(data(replies[0]).lang,'gl')
  const discovery=replies[1].result
  assert.deepEqual(discovery.supportedVersions,['2026-07-28','2025-11-25','2025-06-18'])
  assert.deepEqual(discovery.capabilities,{tools:{},prompts:{}})
  assert.equal(replies[2].error.code,-32022)
  assert.deepEqual(replies[2].error.data,{requested:'2099-01-01',supported:discovery.supportedVersions})
  assert.equal(replies[3].error.code,-32602)
  assert.equal(replies[4].error.code,-32602)
  assert.equal(replies[6].error.code,-32601)
  for(const result of [discovery,replies[5].result]){
    assert.ok(Number.isInteger(result.ttlMs)&&result.ttlMs>=0)
    assert.equal(result.cacheScope,'private')
  }
  for(const i of [0,1,5]){
    assert.equal(replies[i].result.resultType,'complete')
    assert.equal(replies[i].result._meta['io.modelcontextprotocol/serverInfo'].name,'atallo')
  }
})

test('Desktop bundle advertises the same eleven tools and version as stdio',()=>{
  const manifest=JSON.parse(readFileSync(new URL('../.agents/skills/atallo/assets/atallo-mcpb.json',import.meta.url),'utf8'))
  const [discovery,listing]=run([modern(0,'server/discover'),modern(1,'tools/list')])
  const info=discovery.result._meta['io.modelcontextprotocol/serverInfo']
  assert.equal(manifest.name,info.name)
  assert.equal(manifest.version,info.version)
  assert.equal(manifest.prompts_generated,true)
  assert.deepEqual(manifest.tools.map(t=>t.name).sort(),listing.result.tools.map(t=>t.name).sort())
})

test('Web and both editions of the README link to the same release as the MCP bundle',()=>{
  const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8')
  const {version,homepage}=JSON.parse(read('.agents/skills/atallo/assets/atallo-mcpb.json'))
  assert.equal(homepage,'https://atallo.jairoms.dev/')
  assert.ok(read('web/index.html').includes('property="og:image" content="'+homepage+'portada.png"'))
  const web=read('web/app.js')
  assert.equal(web.match(/const version\s*=\s*['"]([^'"]+)['"]/)?.[1],version)
  const folder='web/descargas/v'+version+'/'
  const checks=read(folder+'SHA256SUMS.txt').trim().split(/\r?\n/)
  assert.equal(checks.length,3)
  for(const name of ['atallo-skill.zip','atallo.mcpb','atallo-demo.html']){
    const bytes=readFileSync(new URL('../'+folder+name,import.meta.url))
    const hash=createHash('sha256').update(bytes).digest('hex')
    assert.ok(checks.includes(hash+'  '+name),name)
  }
  assert.ok(web.includes("download+'SHA256SUMS.txt'"))
  for(const path of ['README.md','docs/README.gl.md']){
    const readme=read(path)
    assert.ok(readme.includes('/archive/refs/tags/v'+version+'.zip'),path)
    for(const name of ['atallo-skill.zip','atallo.mcpb','atallo-demo.html','SHA256SUMS.txt']){
      assert.ok(readme.includes(homepage+'descargas/v'+version+'/'+name),path+' · '+name)
    }
  }
})

test('Clients can explicitly choose three bilingual prompts without sending personal data or calling a tool',()=>{
  const names=['atallo_alugueiro','atallo_peches','atallo_nacemento']
  const tasks=[/atallo_aids.*atallo_compare.*atallo_radar/,/atallo_calendar.*days 7.*type end/,/atallo_journey.*nacemento/]
  for(const send of [modern,rpc]){
    const handshake=send===rpc?[initialize(),initialized]:[]
    const [list,...replies]=run([...handshake,send(1,'prompts/list'),
      ...names.flatMap((name,i)=>[send(2+2*i,'prompts/get',{name}),
        send(3+2*i,'prompts/get',{name,arguments:{lang:'es'}})])]).slice(send===rpc?1:0)
    assert.deepEqual(list.result.prompts.map(p=>p.name),names)
    assert.ok(list.result.prompts.every(p=>p.arguments.length===1&&p.arguments[0].name==='lang'&&!p.arguments[0].required))
    if(send===modern)assert.ok(list.result.ttlMs>=0&&list.result.cacheScope==='private')
    for(const [i,{result}] of replies.entries()){
      assert.equal(result.messages.length,1)
      const [{role,content}]=result.messages
      assert.equal(role,'user')
      assert.equal(content.type,'text')
      assert.match(content.text,tasks[Math.floor(i/2)])
      assert.match(content.text,i%2?/en castellano/:/en galego/)
      assert.match(content.text,/Madrid/)
      assert.match(content.text,/oficia(?:is|les)/)
      assert.ok(!result.structuredContent)
    }
  }
})

test('Prompts reject unknown names, free text, invalid language and cursors without echoing input',()=>{
  const name='atallo_peches'
  const replies=run([modern(0,'prompts/list',{cursor:'secret'}),
    ...[{name:'secret'},{name:'constructor'},{},{name,arguments:[]},{name,arguments:null},
      ...[{query:'secret'},{lang:null},{lang:'secret'},{lang:['es']}].map(args=>({name,arguments:args}))]
      .map((args,i)=>modern(i+1,'prompts/get',args))])
  assert.equal(replies.length,10)
  assert.ok(replies.every(r=>r.error.code===-32602))
  assert.doesNotMatch(JSON.stringify(replies),/secret/)
})

test('Protocol failures stay separate from tool errors and do not echo private input',()=>{
  const invalid=run(['{','null','[]',rpc(null,'ping'),rpc(5,'initialize',{}),modern(6,'missing'),
    modern(7,'tools/call',{name:'atallo_submit'}),modern(8,'tools/call',{name:'atallo_search',arguments:[]}),
    modern(9,'tools/list',{cursor:'invalid'}),'x'.repeat(70_000),modern(10,'server/discover')])
  assert.deepEqual(invalid.slice(0,-1).map(r=>r.error.code),
    [-32700,-32600,-32600,-32600,-32602,-32601,-32602,-32602,-32602,-32600])
  assert.equal(invalid.at(-1).result.resultType,'complete')
  const bad=[['procedure',{}],['procedure',{code:'ZZ999Z'}],['procedure',{code:'../secret'}],
    ['prepare',{code:'PR004A',fields:['secret']}],['prepare',{code:'PR004A',submit:true}],
    ['calendar',{month:'0000-01'}],['calendar',{month:'2026-13'}],['calendar',{month:202601}],
    ['calendar',{days:7,month:'2027-01'}],['calendar',{days:0}],['calendar',{days:367}],['calendar',{days:1.5}],
    ['calendar',{days:7,range:'tomorrow'}],['calendar',{month:'2027-01',range:'this_month'}],
    ['calendar',{aidsOnly:'true'}],['calendar',{range:'invalid'}],
    ['calendar',{type:'other'}],['guide',{}],['guide',{query:'12345678X'}],['guide',{query:'foo',submit:true}],
    ['compare',{}],['compare',{codes:[]}],['compare',{codes:'PR212A PR212D'}],['compare',{codes:['PR212A']}],
    ['compare',{codes:['PE405A','pe405a']}],['compare',{codes:['ALQUILER','VI482E']}],
    ['compare',{codes:['PE405A',12345678]}],['compare',{codes:['PE405A','secret@example.org']}],
    ['compare',{codes:['PR212A','PR212B','PR212C','PR212D','PR212E']}],['compare',{codes:['PR212A','ZZ999Z']}],
    ['changes',{lang:'en'}],['changes',{offset:-1}],['archive',{limit:'1'}],
    ['changes',{codes:[]}],['changes',{codes:['VI482E','vi482e']}],['changes',{codes:['secret']}],
    ['changes',{since:'2026-02-29'}],['changes',{since:'01-01-2027'}],['changes',{codes:'BS423A'}],
    ['calendar',{radar:true}],['calendar',{type:'reminder'}],['guide',{query:'Radar',profile:'secret'}],
    ['calendar',{codes:['BS423A','bs423a']}],['calendar',{topic:'secret'}],['changes',{topic:'constructor'}],
    ['aids',{answers:['secret']}],['aids',{answers:null}],['aids',{answers:{idade:'18-35'}}],
    ['aids',{answers:{areas:[]}}],['aids',{answers:{areas:['vivenda','vivenda']}}],
    ['aids',{answers:{areas:['vivenda'],obxectivo:'compra',contrato:'cuarto'}}],
    ['aids',{answers:{areas:['vivenda'],obxectivo:'alugueiro',xestion:'fianza'}}],
    ['aids',{answers:{areas:['vivenda'],obxectivo:'secret@example.org'}}],
    ['aids',{answers:{areas:['familia'],familia:'numerosa',dni:'12345678X'}}],
    ['aids',{answers:{['__proto__']:'secret'}}],['aids',{answers:{constructor:'secret'}}],
    ['journey',{answers:{}}],['journey',{route:'../secret'}],['journey',{route:'vivenda',answers:{areas:['vivenda']}}],
    ['journey',{route:'nacemento',answers:{demanda:'alta'}}],['journey',{route:'desemprego',answers:{demanda:3}}],
    ['radar',{}],['radar',{codes:['12345678X']}],['radar',{codes:['BS423A','bs423a']}],
    ['radar',{codes:['BS423A'],since:'2026-02-29'}],['radar',{codes:['BS423A'],days:0}],
    ['radar',{codes:['BS423A'],reminder:'secret'}],['radar',{codes:['BS423A'],path:'../secret'}],
    ['search',{limit:0}],['search',{limit:21}],['search',{limit:1.5}],['search',{query:null}],
    ['search',{query:'a'.repeat(201)}],['archive',{url:'https://example.org/secret'}],
    ...['','   ','???','12345678X','secret@example.org','https://example.org','C:\\secret','/tmp/secret',
      'clave:secret','BS423A\nsecret','foo; echo secret'].map(query=>['search',{query}])]
  const replies=run(bad.map(([name,args],i)=>call(i,name,args)))
  assert.equal(replies.length,bad.length)
  for(const {result,id} of replies){
    assert.equal(result.isError,true,JSON.stringify(bad[id]))
    assert.equal(result.content[0].type,'text')
    assert.ok(!result.structuredContent)
  }
  assert.doesNotMatch(JSON.stringify(replies),/secret|12345678X|example\.org/i)
})

test('Valid UTF-8 across chunks and replies before stdin closes', {timeout:20000},async t=>{
  const proc=spawn(process.execPath,launch(server),options)
  t.after(()=>proc.kill())
  const closed=once(proc,'close')
  const lines=createInterface({input:proc.stdout})[Symbol.asyncIterator]()
  const bytes=Buffer.from(encode(call('á','search',{query:'¿Cómo renuevo el título de familia numerosa?',lang:'es'}))+'\n')
  const split=bytes.indexOf('á')+1
  proc.stdin.write(bytes.subarray(0,split))
  proc.stdin.write(bytes.subarray(split))
  const first=JSON.parse((await lines.next()).value)
  assert.equal(first.id,'á')
  assert.equal(data(first).items[0].id,'BS423A')
  proc.stdin.end(encode(modern(2,'tools/list'))+'\n')
  assert.equal(JSON.parse((await lines.next()).value).id,2)
  assert.equal((await lines.next()).done,true)
  assert.equal((await closed)[0],0)
})

test('Advertised schemas, annotations, bilingual results and CLI parity for all eleven tools',()=>{
  const [discovery,...results]=run([modern(0,'tools/list'),
    call(1,'search',{query:'Quero pescar',limit:2}),
    call(2,'procedure',{code:'pe405a',lang:'es'}),
    call(3,'prepare',{code:'PR004A'}),
    call(4,'calendar',{month:'2026-12',lang:'es'}),
    call(5,'changes',{limit:1}),
    call(6,'archive',{query:'formación',lang:'es',limit:3}),
    call(7,'guide',{query:'Quero pescar nun encoro'}),
    call(8,'compare',{codes:['pr212d','PR212A'],lang:'es'}),
    call(9,'aids',{answers:{areas:['familia'],familia:'numerosa'},lang:'es'}),
    call(10,'journey',{route:'desemprego',answers:{demanda:'renovar',formacion:'non'}}),
    call(11,'radar',{codes:['BS423A']})])
  const {tools}=discovery.result
  assert.deepEqual(tools.map(t=>t.name),names)
  const values=results.map(data)
  for(const [i,{inputSchema:input,outputSchema:output,annotations}] of tools.entries()){
    assert.deepEqual(annotations,{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false})
    assert.equal(input.type,'object')
    assert.equal(input.additionalProperties,false)
    assert.deepEqual(input.properties.lang.enum,['gl','es'])
    assert.equal(input.properties.lang.default,'gl')
    const required={atallo_procedure:['code'],atallo_prepare:['code'],atallo_guide:['query'],atallo_compare:['codes'],atallo_radar:['codes']}
    assert.deepEqual(input.required,required[tools[i].name]||[])
    for(const spec of Object.values(input.properties)){
      if(spec.pattern)new RegExp(spec.pattern,'u')
    }
    assert.equal(output.type,'object')
    for(const field of output.required)assert.ok(Object.hasOwn(values[i],field),field)
    if(values[i].items){
      if(tools[i].name==='atallo_compare'){
        assert.equal(input.properties.codes.minItems,2)
        assert.equal(input.properties.codes.maxItems,4)
        assert.equal(output.properties.items.maxItems,4)
      }else{
        const max=['atallo_aids','atallo_journey'].includes(tools[i].name)?10:20
        assert.equal(input.properties.limit.maximum,max)
        assert.equal(output.properties.items.maxItems,max)
      }
      const schema=output.properties.items.items
      const item=schema.oneOf?.[values[i].kind==='journeys'?0:1]||schema
      for(const row of values[i].items)for(const key of item.required)
        assert.ok(Object.hasOwn(row,key),key)
    }
    assert.equal(values[i].timeZone,'Europe/Madrid')
    assert.equal(typeof values[i].refreshDue,'boolean')
    assert.match(values[i].sourceDate,/^\d{4}-\d\d-\d\d$/)
    assert.match(values[i].notice,values[i].lang==='gl'?/Non se presentou/:/No se ha presentado/)
  }
  const [search,sea,prep,calendar,changes,archive,guide,comparison]=values
  assert.equal(guide.kind,'procedure')
  assert.equal(guide.id,'MT806A')
  assert.deepEqual(guide,cli('orientar','Quero pescar nun encoro'))
  assert.deepEqual(comparison,cli('comparar','pr212d','PR212A','--es'))
  assert.deepEqual(comparison.items.map(i=>i.id),['PR212D','PR212A'])
  assert.ok(comparison.items.every(i=>!('startUrl' in i)&&i.requirementsUrl===i.url+'#DS005'))
  assert.deepEqual(search.items.map(r=>r.id).sort(),['MT806A','PE405A'])
  assert.ok(search.items.every(r=>!r.best&&!r.startUrl))
  assert.equal(new URL(sea.startUrl).hostname,'sipmar.xunta.gal')
  assert.equal(sea.paperListed,true)
  assert.ok(sea.agency)
  assert.equal(sea.end,null)
  const expected=cli('ficha','PE405A','--es')
  for(const key of ['url','startUrl','printUrl','formUrl','steps','finishSteps'])assert.deepEqual(sea[key],expected[key])
  assert.equal(prep.text,cli('preparar','PR004A').text)
  assert.match(prep.text,/Sen presentar/)
  assert.match(prep.text,/Expoño\n_+/)
  assert.deepEqual(calendar.items,cli('calendario','2026-12','--es','--limite=5').items)
  assert.ok(changes.items.length<=1)
  assert.deepEqual(archive.items,cli('archivo','formación','--es','--limite=3').items)
})

test('Guide links keep private plans in the app and dates agree with the public calendar',()=>{
  const [aids,route,radar,guide,calendar]=run([
    call(1,'guide',{query:'¿Qué ayudas puedo solicitar?',lang:'es'}),
    call(2,'guide',{query:'Percorrido de nacemento'}),
    call(3,'guide',{query:'Mi radar',lang:'es'}),
    call(4,'guide',{query:'Que prazos pechan nos vindeiros 7 días?'}),
    call(5,'calendar',{type:'end',days:7,limit:10})
  ]).map(data)
  for(const [r,view] of [[aids,'axudas'],[route,'percorridos'],[radar,'radar']]){
    assert.equal(r.kind,'explore')
    assert.equal(r.view,view)
    assert.equal(new URL(r.url).searchParams.get('vista'),r.route||view)
    assert.ok(!('items' in r)&&!('startUrl' in r)&&!('answers' in r))
  }
  assert.equal(route.route,'nacemento')
  assert.equal(guide.kind,'calendar')
  assert.equal(guide.type,'end')
  assert.equal(guide.days,7)
  assert.equal(guide.total,calendar.total)
  assert.deepEqual(guide.events,calendar.items)
})

test('Question schemas only advertise choices available in that mode',()=>{
  const [{result:{tools}}]=run([modern(0,'tools/list')])
  const fields=name=>tools.find(t=>t.name===name).inputSchema.properties.answers.properties
  const aids=fields('atallo_aids'),routes=fields('atallo_journey')
  assert.equal(aids.areas.type,'array')
  assert.equal(aids.areas.items.enum.length,6)
  for(const name of ['momento','demanda','formacion','fianza']){
    assert.ok(!Object.hasOwn(aids,name))
    assert.ok(Object.hasOwn(routes,name))
  }
  assert.ok(!Object.hasOwn(routes,'areas'))
  for(const [id,value] of [['xestion','fianza'],['apoio','seguimento']]){
    assert.ok(!aids[id].enum.includes(value))
    assert.ok(routes[id].enum.includes(value))
  }
})

test('Aid questions and journeys follow the CLI across branches, languages and pages',()=>{
  const answers={areas:['vivenda'],obxectivo:'alugueiro',xestion:'nova',contrato:'cuarto',idade:'18-35'}
  const [start,area,options,room,gl,again,routes,journey,first,second,skip]=run([
    call(1,'aids',{lang:'es'}),call(2,'aids',{answers:{areas:['vivenda']}}),
    call(3,'aids',{answers:{areas:['vivenda'],obxectivo:'alugueiro'},lang:'es'}),
    call(4,'aids',{answers,lang:'es'}),call(5,'aids',{answers}),call(6,'aids',{lang:'es'}),
    call(7,'journey'),call(8,'journey',{route:'desemprego',answers:{demanda:'renovar',formacion:'non'}}),
    call(9,'journey',{route:'desemprego',answers:{demanda:'renovar',formacion:'non'},limit:1}),
    call(10,'journey',{route:'desemprego',answers:{demanda:'renovar',formacion:'non'},limit:1,offset:1}),
    call(11,'journey',{route:'vivenda',answers:{obxectivo:'alugueiro',xestion:'fianza',fianza:'?'}})
  ]).map(data)
  assert.equal(start.kind,'aids')
  assert.equal(start.questions[0].multiple,true)
  assert.equal(start.questions[0].options.length,6)
  assert.deepEqual(start,again)
  assert.equal(area.questions[0].id,'obxectivo')
  assert.equal(options.questions[0].id,'xestion')
  assert.ok(!options.questions[0].options.some(o=>o.value==='fianza'))
  assert.deepEqual(room.questions,[])
  assert.equal(room.url,'https://atallo.jairoms.dev/?vista=axudas#es')
  assert.ok(!('answers' in room)&&!('answers' in gl))
  assert.deepEqual(room.items,cli('ayudas','--areas=vivienda','--objetivo=alquiler','--gestion=nueva',
    '--contrato=habitacion','--edad=18-35','--es').items.slice(0,5))
  assert.deepEqual(gl.items.map(i=>i.id),room.items.map(i=>i.id))
  assert.notEqual(gl.guidance,room.guidance)
  assert.ok(room.items.every(i=>i.why&&i.verify&&(!i.reference||i.steps.length===0)))
  assert.equal(routes.kind,'journeys')
  assert.deepEqual(routes.items,cli('percorridos').items)
  assert.equal(routes.total,4)
  assert.equal(journey.kind,'journey')
  assert.deepEqual(journey.items,cli('percorrido','desemprego','--demanda=renovar','--formacion=non').items)
  assert.deepEqual(first.items.concat(second.items),journey.items)
  assert.equal(first.total,journey.total)
  assert.deepEqual(skip.questions,[])
  assert.equal(new URL(skip.url).search,'?vista=vivenda')
})

test('Public Radar shares date and change filters but never embeds the selection in subscriptions',()=>{
  const codes=['vi482e','BS423A'],days=366,lang='es',topic='vivenda'
  const [radar,calendar,changes,housing,feed,page]=run([
    call(1,'radar',{codes,days,lang,since:'2000-01-01'}),call(2,'calendar',{codes,days,lang}),
    call(3,'changes',{codes,lang,limit:20}),call(4,'calendar',{codes,days,lang,topic}),
    call(5,'changes',{codes,lang,topic}),call(6,'radar',{codes,days,lang,offset:1,limit:1})
  ]).map(data)
  assert.equal(radar.partial,true)
  assert.equal(radar.total,2)
  assert.equal(radar.since,changes.since)
  assert.deepEqual(radar.items.map(i=>i.id),['VI482E','BS423A'])
  assert.deepEqual(page.items,radar.items.slice(1))
  assert.equal(radar.url,'https://atallo.jairoms.dev/?vista=radar#es')
  for(const item of radar.items){
    const expected=calendar.items.filter(e=>e.id===item.id)
    assert.deepEqual(item.events,expected.map(({date,time,type,unconfirmed=false})=>({date,time,type,unconfirmed})))
    if(changes.total<=20)assert.equal(item.changeCount,changes.items.filter(r=>r.id===item.id).length)
  }
  assert.ok(housing.items.every(e=>e.id==='VI482E'))
  assert.ok(feed.items.every(e=>e.id==='VI482E'))
  assert.equal(housing.topicCalendarUrl,'https://atallo.jairoms.dev/axenda/vivenda-es.ics')
  assert.equal(feed.topicFeedUrl,'https://atallo.jairoms.dev/novas/vivenda-es.atom')
})

test('The guide, CLI and calendar expose the same grants and relative dates',()=>{
  for(const [query,range,valor] of [['Qué ayudas abren mañana','tomorrow','manana'],['Qué subvenciones abren este mes','this_month','este-mes']]){
    const [guide,calendar]=run([call(1,'guide',{query,lang:'es'}),
      call(2,'calendar',{range,aidsOnly:true,lang:'es',type:'start',limit:10})]).map(data)
    assert.equal(guide.range,range)
    assert.equal(guide.aidsOnly,true)
    assert.equal(guide.total,calendar.total)
    assert.deepEqual(guide.events,calendar.items)
    assert.deepEqual(calendar.items,cli('calendario','--tipo=apertura','--periodo='+valor,'--ayudas','--es').items)
  }
})

test('Change filters are inclusive and signal a gap before the available history',()=>{
  const {since,entries}=cli('cambios','--limite=10')
  const code=entries.flatMap(e=>[...e.added,...e.removed,...e.updated.map(p=>p.after)])[0].id
  const [partial,current,future]=run([
    call(1,'changes',{since:'2000-01-01',codes:[code.toLowerCase()]}),
    call(2,'changes',{since,codes:[code]}),
    call(3,'changes',{since:'9999-12-31',codes:[code]})
  ]).map(data)
  assert.equal(partial.partial,true)
  assert.ok(current.total>0&&current.items.every(r=>r.id===code))
  assert.deepEqual(partial.items,current.items)
  assert.equal(current.partial,false)
  assert.equal(future.total,0)
})

test('Rental calendar, archive and change filters agree across languages and with the CLI',()=>{
  const month='2027-01', options={month,type:'start'}
  const asks=[
    ['calendar',options],['archive',{}],['changes',{}]
  ].flatMap(([name,args],i)=>[
    call(2*i+1,name,{...args,query:'Axudas ao alugueiro'}),
    call(2*i+2,name,{...args,query:'Ayudas al alquiler',lang:'es'})
  ])
  const results=run(asks).map(data)
  const ids=r=>r.items.map(i=>i.id)
  for(let i=0;i<results.length;i+=2){
    assert.equal(results[i].total,results[i+1].total)
    assert.deepEqual(ids(results[i]),ids(results[i+1]))
  }
  assert.deepEqual(results[0].items,cli('calendario',month,'--tipo=apertura','--buscar=axudas ao aluguer','--limite=5').items)
})

test('Paging, shortcuts, archive-only codes and the difference between forms and online filing',()=>{
  const first=cli('arquivo','--limite=1').items[0]
  const [all,next,shortcut,river,paper,old,blocked,missing]=run([
    call(1,'search'),call(2,'search',{offset:1,limit:2}),call(3,'procedure',{code:'PADRON'}),
    call(4,'procedure',{code:'MT806A'}),call(5,'procedure',{code:'BS401F'}),
    call(6,'procedure',{code:first.id}),call(7,'prepare',{code:first.id}),
    call(8,'search',{query:'ZZ999Z familia numerosa'})])
  assert.equal(data(all).items.length,5)
  assert.equal(data(all).total,data(next).total)
  assert.deepEqual(data(next).items,data(all).items.slice(1,3))
  assert.equal(data(shortcut).official,false)
  assert.equal(data(shortcut).startUrl,null)
  assert.equal(data(river).formUrl,null)
  assert.match(data(river).printUrl,/^https:\/\/sede\.xunta\.gal\/presenta\/anonimo\//)
  assert.equal(data(paper).startUrl,null)
  assert.match(data(paper).formUrl,/^https:\/\/sede\.xunta\.gal\/doc-invia\//)
  assert.equal(data(old).archived,true)
  assert.equal(data(old).url,first.url)
  assert.ok(!('startUrl' in data(old)))
  assert.equal(blocked.result.isError,true)
  assert.equal(data(missing).total,0)
})

test('All project search examples keep their ranking and ambiguities through MCP',()=>{
  const examples=JSON.parse(readFileSync(new URL('../consultas.json',import.meta.url),'utf8'))
  const answers=run(examples.map(({q,lang,expected},i)=>call(i,'search',{query:q,lang,limit:Math.max(2,expected.length)})))
  assert.equal(answers.length,examples.length)
  for(const [i,{q,expected}] of examples.entries()){
    const {items}=data(answers[i])
    assert.deepEqual(items.slice(0,Math.max(1,expected.length)).map(r=>r.id).sort(),[...expected].sort(),q)
    if(expected.length>1)assert.equal(items[0].best,false,q)
  }
})

test('Guide exposes only the next decision and handles all five response shapes over stdio',()=>{
  const past=cli('arquivo','--limite=1').items[0]
  const replies=run([
    call(1,'guide',{query:'¿Puedo pescar en Galicia?',lang:'es'}),
    call(2,'guide',{query:'PE405A',lang:'es'}),
    call(3,'guide',{query:'Me piden subsanar la solicitud BS423A',lang:'es'}),
    call(4,'guide',{query:past.id}),
    call(5,'guide',{query:'ZZ999Z familia numerosa'}),
    call(6,'guide',{query:'Me he quedado en paro',lang:'es'}),
    call(7,'guide',{query:'SMS 1234'}),
    call(8,'guide',{query:'600 123 456'})
  ])
  const [ask,route,link,archive,missing,employment]=replies.slice(0,6).map(data)
  assert.equal(ask.kind,'clarify')
  assert.match(ask.question,/pescar/)
  assert.equal(ask.total,2)
  assert.ok(ask.items.every(r=>!('startUrl' in r)&&!('steps' in r)))
  assert.equal(route.kind,'procedure')
  assert.equal(route.id,'PE405A')
  assert.equal(route.atalloUrl,'https://atallo.jairoms.dev/?chat=PE405A#es')
  assert.equal(route.requirementsUrl,route.url+'#DS005')
  assert.equal(link.kind,'shortcut')
  assert.equal(link.id,'EMENDA')
  assert.equal(link.official,false)
  assert.equal(link.startUrl,null)
  assert.equal(archive.kind,'archived')
  assert.equal(archive.archived,true)
  assert.equal(archive.url,past.url)
  assert.ok(!('startUrl' in archive))
  assert.equal(missing.kind,'not_found')
  assert.match(missing.url,/guia-de-procedementos-e-servizos/)
  assert.equal(employment.kind,'clarify')
  assert.deepEqual(employment.items.map(r=>r.id),['CITAEMPREGO','RENOVARDEMANDA','SEPE'])
  for(const entry of replies.slice(6)){
    assert.equal(entry.result.isError,true)
    assert.doesNotMatch(JSON.stringify(entry),/600 123|1234/)
  }
})

test('Public multi-sentence requests work over MCP and CLI with first-step explanations and no filing instructions',()=>{
  const query='Alquilo una habitación. ¿Qué ayuda miro y cuándo abre?'
  const [a,b]=run([call(1,'guide',{query,lang:'es'}),call(2,'guide',{query:'Acabo de ser pai. Preciso a partida de nacemento.'})]).map(data)
  assert.deepEqual(a,cli('orientar',query,'--es'))
  assert.equal(b.id,'CERTNACEMENTO')
  if(a.kind==='clarify'){
    for(const i of a.items){
      assert.ok(i.summary===null||typeof i.summary==='string')
      assert.ok(!('startUrl' in i)&&!('steps' in i))
    }
  }else assert.equal(a.id,'ALQUILER')
})

test('Guide handles missing documents and public housing plan names without disclosing private identifiers',()=>{
  const examples=[
    ['es','La Xunta me pide un documento'],
    ['gl','A Xunta pídeme un documento'],
    ['es','Me piden corregir mi solicitud BS423A'],
    ['gl','Requirimento da Axencia Tributaria'],
    ['es','Renovar la ayuda al alquiler del Plan estatal para el acceso a la vivienda 2022-2025'],
    ['gl','Renovar a axuda ao alugueiro do Plan estatal para o acceso á vivenda 2022–2025']
  ]
  const replies=run(examples.map(([lang,query],i)=>call(i+1,'guide',{lang,query}))).map(data)
  for(const [i,r] of replies.entries()){
    assert.equal(r.lang,examples[i][0])
    assert.ok(!JSON.stringify(r).includes(examples[i][1]))
  }
  for(const r of replies.slice(0,2)){
    assert.equal(r.kind,'clarify')
    assert.deepEqual(r.items.map(i=>i.id),['EMENDA','XUSTIFICAR','EXPEDIENTES'])
  }
  assert.equal(replies[2].id,'EMENDA')
  assert.equal(replies[3].kind,'not_found')
  for(const r of replies.slice(4)){
    if(r.kind==='procedure')assert.match(r.officialTitle,/2022[-–]2025/)
    else assert.ok(r.kind==='clarify'||r.id==='ALQUILER')
  }
  const privateInputs=['teléfono 600–123–456','expediente 2022-2025','610 (222) 333',
    'Plan 2022-2025 teléfono 666 111 222','DNI 2022-2025X','Plan 2099-2025','Plan 2000-2099','Plan 2022-2025-123']
  const invalid=run(privateInputs.map((query,i)=>call(i+1,'guide',{lang:'es',query})))
  for(const {result} of invalid){
    assert.ok(result.isError)
    assert.doesNotMatch(JSON.stringify(result),/\d{3}/)
  }
})

test('Calendar windows, type and query use the same selection in MCP, CLI and iCalendar',()=>{
  const [week,openings,filtered]=run([
    call(1,'calendar',{lang:'es',days:7,type:'end',limit:20}),
    call(2,'calendar',{days:30,type:'start'}),
    call(3,'calendar',{lang:'es',month:'2027-01',type:'start',query:'alquiler',limit:20})
  ]).map(data)
  const closings=cli('calendario','--dias=7','--tipo=cierre','--es','--limite=20')
  assert.equal(week.total,closings.total)
  assert.deepEqual(week.items,closings.items)
  assert.ok(week.items.every(i=>i.type==='end'))
  assert.deepEqual(openings.items,cli('calendario','--dias=30','--tipo=apertura','--limite=5').items)
  assert.deepEqual(filtered.items,cli('calendario','2027-01','--tipo=apertura','--buscar=alquiler','--es','--limite=20').items)
  const ics=execFileSync(process.execPath,[join(dirname(server),'atallo.mjs'),'calendario','--dias=7','--tipo=peche','--ics'],{
    env:{...process.env,ATALLO_OFFLINE:'1'},encoding:'utf8'
  })
  assert.equal((ics.match(/BEGIN:VEVENT/g)||[]).length,week.total)
  assert.doesNotMatch(ics,/-apertura@atallo/)
  for(const row of week.items)assert.ok(ics.includes('UID:'+row.id+'-'))
})

test('CLI validates public guide and calendar inputs without echoing them',()=>{
  for(const args of [['orientar','12345678X'],['orientar'],['calendario','2026-01','--dias=1'],
    ['calendario','--dias=0'],['calendario','--dias=367'],['calendario','--dias=1.5'],
    ['calendario','--tipo=otro'],['calendario','--buscar=600 123 456'],
    ['comparar','PE405A','12345678X'],['comparar','PE405A','pe405a'],['comparar','PR212A','ZZ999Z']]){
    const r=spawnSync(process.execPath,[join(dirname(server),'atallo.mjs'),...args,'--json'],{
      env:{...process.env,ATALLO_OFFLINE:'1'},encoding:'utf8'
    })
    assert.equal(r.status,1,args[0])
    assert.doesNotMatch(r.stdout+r.stderr,/12345678X|600 123|at file:/)
  }
})

function fixture(t){
  const dir=mkdtempSync(join(tmpdir(),'atallo-mcp-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  for(const sub of ['web','.atallo'])mkdirSync(join(dir,sub))
  for(const name of ['mcp','mcp-tools','mcp-prompts','consultas','actualidade','web/motor','web/lingua','web/orientacion','web/pesca','web/itinerario','web/documentos','web/calendario','web/arquivo','web/revision',
    'web/preguntas','web/plans','web/radar','web/subscricions'])
    copyFileSync(new URL('../'+name+'.mjs',import.meta.url),join(dir,name+'.mjs'))
  return dir
}

test('A running client switches snapshots only after the local writer finishes', {timeout:20000},async t=>{
  const dir=fixture(t)
  const item={id:'AA111A',year:'2001',pub:'1',gl:{title:'Proba'},es:{title:'Prueba'}}
  for(const name of ['web','.atallo']){
    writeFileSync(join(dir,name,'servizos.json'),JSON.stringify({[item.id]:item}))
  }
  writeFileSync(join(dir,'web','guias.json'),'[]')
  const publish=(name,date)=>writeFileSync(join(dir,name,'catalogo.json'),JSON.stringify({date,items:[item]}))
  publish('web','2001-02-01')
  const proc=spawn(process.execPath,launch(join(dir,'mcp.mjs')),options)
  t.after(()=>proc.kill())
  const closed=once(proc,'close')
  const responses=createInterface({input:proc.stdout})[Symbol.asyncIterator]()
  async function ask(id){
    proc.stdin.write(encode(call(id,'search',{query:item.id}))+'\n')
    return data(JSON.parse((await responses.next()).value)).sourceDate
  }
  assert.equal(await ask(1),'2001-02-01')
  publish('.atallo','2001-03-01')
  assert.equal(await ask(2),'2001-03-01')
  const stage=join(dir,'.atallo','.actualizar.tmp')
  mkdirSync(stage)
  writeFileSync(join(stage,'pendente'),'')
  publish('.atallo/.actualizar.tmp','2001-04-01')
  renameSync(join(stage,'catalogo.json'),join(dir,'.atallo','catalogo.json'))
  assert.equal(await ask(3),'2001-03-01')
  rmSync(join(stage,'pendente'))
  assert.equal(await ask(4),'2001-04-01')
  proc.stdin.end()
  assert.equal((await closed)[0],0)
})

test('Only local data is read, including pending, closed, changed and removed editions and cache fallback',t=>{
  const dir=fixture(t)
  const path=join(dir,'mcp.mjs')
  const info=title=>({title,topics:[],audience:[]})
  const base={id:'AA111A',year:'2001',pub:'1',start:'2001-02-01',end:'2001-02-28',
    direct:true,gl:info('Convocatoria anterior'),es:info('Edición anterior')}
  const closed={...base,id:'BB111B'}
  const removed={...base,id:'CC111C'}
  const current={...base,pub:'2',end:'',pendingReview:true,gl:info('Edición nova'),es:info('Nueva edición')}
  const history={version:1,since:'2001-02-01',entries:[{at:'2001-03-01T10:00:00Z',
    added:[closed],removed:[removed],updated:[{before:base,after:current}]}]}
  const put=(name,value)=>writeFileSync(join(dir,name+'.json'),JSON.stringify(value))
  put('web/guias',[])
  put('web/arquivo',{items:[base,removed]})
  put('web/catalogo',{date:'2001-02-01',items:[base]})
  put('web/servizos',{[base.id]:base})
  put('.atallo/catalogo',{date:'2001-03-01',items:[current,closed]})
  put('.atallo/servizos',{[current.id]:current,[closed.id]:closed})
  put('.atallo/cambios',history)
  const hidden={id:'XX123X',secret:'private reminder'}
  put('.atallo/radar',hidden)
  const [overview,later]=run([
    call(8,'radar',{codes:[current.id,closed.id,removed.id,'ZZ999Z']}),
    call(9,'radar',{codes:[current.id],since:'2001-03-02'})
  ],path).map(data)
  assert.deepEqual(overview.items.map(i=>i.status),['unconfirmed','closed','archived','not_found'])
  assert.deepEqual(overview.items.map(i=>i.lastChange?.type??null),['updated','added','removed',null])
  assert.equal(overview.items[0].edition,'2001/2')
  assert.ok(overview.items[0].lastChange.reasons.includes('edition'))
  assert.equal(overview.items[3].url,null)
  assert.equal(later.items[0].changeCount,0)
  assert.doesNotMatch(JSON.stringify(overview),/XX123X|private reminder/)
  assert.deepEqual(JSON.parse(readFileSync(join(dir,'.atallo','radar.json'))),hidden)
  const [pending,past,dates,changed,archive,deleted,all]=run([
    call(1,'procedure',{code:current.id}),call(2,'procedure',{code:closed.id}),
    call(3,'calendar',{month:'2001-02',query:current.id}),
    call(4,'changes',{lang:'es',query:'anterior',offset:2}),
    call(5,'archive'),call(6,'archive',{query:removed.id,lang:'es'}),call(7,'changes')
  ],path).map(data)
  assert.equal(pending.bundledFallback,false)
  assert.equal(pending.sourceDate,'2001-03-01')
  assert.equal(pending.refreshDue,true)
  assert.equal(pending.deadlineStatus,'unconfirmed')
  assert.ok(pending.unconfirmed)
  assert.equal(pending.startUrl,null)
  assert.equal(pending.paperListed,false)
  assert.equal(past.startUrl,null)
  assert.equal(past.deadlineStatus,'closed')
  assert.equal(past.end,closed.end)
  assert.match(past.period,/Prazo pechado/)
  assert.equal(dates.total,0) // An old opening without a known end is not a recurring event.
  assert.deepEqual(all.items.map(r=>r.type),['added','removed','updated'])
  assert.equal(changed.items[0].before.title,base.es.title)
  assert.equal(changed.items[0].title,current.es.title)
  assert.equal(changed.items[0].pub,'2')
  assert.equal(archive.total,1)
  assert.equal(deleted.items[0].status,'Baja en la guía local')
  const broken=join(dir,'.atallo','catalogo.json')
  writeFileSync(broken,'{')
  const [fallback,noHistory]=run([call(1,'procedure',{code:base.id}),call(2,'changes')],path)
  assert.equal(data(fallback).bundledFallback,true)
  assert.equal(data(fallback).sourceDate,'2001-02-01')
  assert.equal(noHistory.result.isError,true)
  const missing=data(run([call(3,'radar',{codes:[base.id]})],path)[0])
  assert.equal(missing.partial,true)
  assert.equal(missing.since,null)
  assert.equal(missing.items[0].changeCount,null)
  assert.equal(readFileSync(broken,'utf8'),'{')
  writeFileSync(join(dir,'web','catalogo.json'),'{')
  const [error]=run([call(1,'search')],path)
  assert.equal(error.result.isError,true)
  assert.ok(!JSON.stringify(error).includes(dir))
})
