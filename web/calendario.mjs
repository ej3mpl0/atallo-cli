import {hoxeMadrid,horaMadrid,horaValida,situacion,dataConHora} from './motor.mjs'
import {filtroTitulo,tituloBuscable} from './lingua.mjs'
import {datasArquivo,fichaArquivo} from './arquivo.mjs'
export {hoxeMadrid}

// As datas da grella son días civís. A aritmética en UTC evita saltos nos
// cambios de hora. A apertura e o peche seguen a hora oficial de Madrid.
const utc = dia => new Date(dia+'T00:00:00Z')
const iso = data => data.toISOString().slice(0,10)
const curta = dia => dia.split('-').reverse().join('/')
const valida = dia => {
  if(typeof dia!=='string'||!/^\d{4}-\d\d-\d\d$/.test(dia)||dia.startsWith('0000'))return false
  const data=utc(dia)
  return Number.isFinite(+data)&&iso(data)===dia
}
export function moverDia(dia,n){
  const data=utc(dia)
  data.setUTCDate(data.getUTCDate()+n)
  return data.getUTCFullYear()>0&&data.getUTCFullYear()<10000?iso(data):dia
}
export function moverMes(mes,n){
  const data=utc(mes+'-01')
  data.setUTCMonth(data.getUTCMonth()+n)
  return data.getUTCFullYear()>0&&data.getUTCFullYear()<10000?iso(data).slice(0,7):mes
}
export function diasDoMes(mes){
  const data=utc(mes+'-01')
  const inicio=(data.getUTCDay()+6)%7
  data.setUTCMonth(data.getUTCMonth()+1,0)
  const fin=data.getUTCDate()
  return Array.from({length:Math.ceil((inicio+fin)/7)*7},(_,i)=>
    i<inicio||i>=inicio+fin?'':mes+'-'+String(i-inicio+1).padStart(2,'0'))
}
export function dataTecla(dia,tecla,shift=false){
  const columna=(utc(dia).getUTCDay()+6)%7
  const pasos={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7,Home:-columna,End:6-columna}
  if(Object.hasOwn(pasos,tecla))return moverDia(dia,pasos[tecla])
  if(tecla!=='PageUp'&&tecla!=='PageDown')return null
  const mes=moverMes(dia.slice(0,7),(tecla==='PageUp'?-1:1)*(shift?12:1))
  const ultimo=diasDoMes(mes).filter(Boolean).at(-1)
  const destino=mes+dia.slice(7)
  return destino>ultimo?ultimo:destino
}

const comparar = (a,b) => a<b?-1:a>b?1:0
export function prazos(items,hoxe=hoxeMadrid(),busca='',hora=horaMadrid()){
  const coincide=busca&&filtroTitulo(busca)
  const datas=[], abertos=[], senFin=[], senDatas=[]
  for(const reg of items){
    if(coincide&&!coincide(tituloBuscable(reg)))continue
    const {start,end}=reg
    if((!start&&!end)||(start&&!valida(start))||(end&&!valida(end))||(start&&end&&start>end)){
      senDatas.push(reg)
      continue
    }
    // Un inicio antigo sen fin publicado non acredita que aínda se admita
    // a solicitude. Non se repite por ano nin se inventa unha data de peche.
    if(start&&(end||start>=hoxe))datas.push({dia:start,tipo:'apertura',reg})
    if(end)datas.push({dia:end,tipo:'peche',reg})
    const {futuro,pasado,pendiente}=situacion(reg,hoxe,hora)
    if(start&&!futuro&&!pendiente){
      if(!end)senFin.push(reg)
      else if(!pasado)abertos.push(reg)
    }
  }
  datas.sort((a,b)=>comparar(a.dia,b.dia)||comparar(horaEvento(a),horaEvento(b))||comparar(a.tipo,b.tipo)||comparar(a.reg.id,b.reg.id))
  abertos.sort((a,b)=>comparar(a.end,b.end)||comparar(a.endTime||'',b.endTime||'')||comparar(a.id,b.id))
  senFin.sort((a,b)=>comparar(b.start,a.start)||comparar(a.id,b.id))
  return {datas,abertos,senFin,senDatas}
}

export function axendaDatas(datas,{mes,dia,tipo},hoxe=hoxeMadrid(),hora=horaMadrid()){
  const filtradas=datas.filter(d=>!tipo||d.tipo===tipo)
  const proximas=filtradas.filter(d=>d.dia>hoxe||(d.dia===hoxe&&(!horaEvento(d)||horaEvento(d)>=hora)))
  return {
    proximas,
    mes:filtradas.filter(d=>d.dia.startsWith(mes)),
    dia:filtradas.filter(d=>d.dia===dia),
    seguinte:proximas.find(d=>d.dia>(dia||mes))?.dia
  }
}

// Días civís de Madrid, incluído hoxe, mesmo ao cambiar de hora ou de ano.
export function proximosDias(proximas,hoxe,dias){
  const ata=moverDia(hoxe,dias-1)
  return proximas.filter(d=>d.dia<=ata)
}

// Todas as vistas relativas parten de datas futuras en horario de Madrid.
// Os enlaces só levan filtros públicos, nunca o texto da busca nin a selección.
export const intervalos={
  proximas:{},hoxe:{days:1},mana:{range:'tomorrow'},semana:{days:7},trinta:{days:30},resto:{range:'this_month'}
}
export function proximasFiltradas(proximas,hoxe,{days,range}){
  if(range==='tomorrow'){
    const data=moverDia(hoxe,1)
    return proximas.filter(e=>e.dia===data)
  }
  if(range==='this_month')return proximas.filter(e=>e.dia.startsWith(hoxe.slice(0,7)))
  return days?proximosDias(proximas,hoxe,days):proximas
}
export function eAxuda(r,servizos){
  const ficha=servizos?.[r.id]
  if(ficha&&ficha.year===r.year&&ficha.pub===r.pub&&ficha.es?.type)return ficha.es.type==='Ayudas/Subvenciones'
  return /\b(?:ayudas?|axudas?|subvenci[oó]n(?:es|s)?)\b/i.test([r.es?.title,r.gl?.title].join(' '))
}
export function filtroCalendario({type,days,range,aidsOnly}){
  const vista=Object.keys(intervalos).find(k=>intervalos[k].days===days&&intervalos[k].range===range)
  return {vista:vista||'proximas',tipo:type==='start'?'apertura':type==='end'?'peche':'',axudas:!!aidsOnly}
}
export function rutaPrazo({vista,tipo,axudas}){
  if(!Object.hasOwn(intervalos,vista)||!['peche','apertura'].includes(tipo))return 'calendario'
  return (tipo==='peche'?'peches':'aperturas')+(vista==='semana'?'':'-'+vista)+(axudas?'-axudas':'')
}
export function lerPrazo(ruta){
  const m=/^(peches|aperturas)(?:-(proximas|hoxe|mana|trinta|resto))?(-axudas)?$/.exec(ruta)
  return m&&{tipo:m[1]==='peches'?'peche':'apertura',vista:m[2]||'semana',axudas:!!m[3]}
}

export const nomeTipo = (tipo,lang) => tipo==='recordatorio'?'Recordatorio':tipo==='apertura'?'Apertura':lang==='es'?'Cierre':'Peche'
export function horaEvento({reg,tipo}){
  if(tipo==='recordatorio'||reg.timeUnconfirmed)return ''
  const hora=tipo==='apertura'?reg.startTime:reg.endTime
  return horaValida(hora)?hora:''
}
// Exportar instantes UTC, tamén para quen importa a axenda noutro fuso.
// Se a hora de Madrid é ambigua ou inexistente úsase só a data.
function instante(dia,hora){
  if(!hora)return ''
  const local=Date.parse(dia+'T'+hora+':00Z')
  const posibles=[1,2].map(n=>new Date(local-n*3600000))
    .filter(d=>hoxeMadrid(d)===dia&&horaMadrid(d)===hora)
  return posibles.length===1?posibles[0].toISOString().slice(0,19).replace(/[-:]/g,'')+'Z':''
}
const escapar = s => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'')
  .replace(/[\\,;]/g,'\\$&').replace(/\r\n?|\n/g,'\\n')
const utf8=new TextEncoder()
// RFC 5545 limita cada liña física a 75 octetos, incluído o espazo de continuación.
function dobrar(texto){
  let liña='',n=0
  for(const c of texto){
    const bytes=utf8.encode(c).length
    if(n+bytes>75){liña+='\r\n ';n=1}
    liña+=c
    n+=bytes
  }
  return liña
}
export function icalendar(datas,lang='gl',agora=new Date(),{alarm=0,name,feed=false}={}){
  const marca=agora.toISOString().slice(0,19).replace(/[-:]/g,'')+'Z'
  const hoxe=hoxeMadrid(agora),horaActual=horaMadrid(agora)
  const liñas=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Atallo//Calendario//'+lang.toUpperCase()]
  if(name)liñas.push('X-WR-CALNAME:'+escapar(name))
  if(feed)liñas.push('REFRESH-INTERVAL;VALUE=DURATION:PT6H','X-PUBLISHED-TTL:PT6H')
  for(const {dia,tipo,reg,cancelled=false} of datas){
    const {id,year,pub}=reg
    const url=new URL('https://sede.xunta.gal/'+lang+'/detalle-procedemento')
    url.search=new URLSearchParams({codtram:id,ano:year,numPubAno:pub})
    const seguinte=moverDia(dia,1)
    const hora=horaEvento({reg,tipo}),cando=instante(dia,hora)
    liñas.push('BEGIN:VEVENT','UID:'+encodeURIComponent([id,year,pub,tipo].join('-'))+'@atallo.local','DTSTAMP:'+marca)
    if(cando)liñas.push('DTSTART:'+cando,'DURATION:PT1M')
    else{
      liñas.push('DTSTART;VALUE=DATE:'+dia.replaceAll('-',''))
      if(seguinte!==dia)liñas.push('DTEND;VALUE=DATE:'+seguinte.replaceAll('-',''))
    }
    const persoal=tipo==='recordatorio'
    const aviso=cancelled?(lang==='es'?'Retirado de la agenda · ':'Retirado da axenda · '):
      persoal?(lang==='es'?'Personal · ':'Persoal · '):
      situacion(reg,hoxe,horaActual).pendiente?(lang==='es'?'Confirmar en la sede · ':'Confirmar na sede · '):''
    const texto=escapar(aviso+nomeTipo(tipo,lang)+' · '+id+' · '+reg[lang].title)
    liñas.push('SUMMARY:'+texto,persoal?'CLASS:PRIVATE':'URL:'+url.href,'TRANSP:TRANSPARENT')
    if(feed)liñas.push('LAST-MODIFIED:'+marca,'SEQUENCE:'+Math.floor(agora.getTime()/60000))
    if(cancelled)liñas.push('STATUS:CANCELLED')
    else if(!persoal&&situacion(reg,hoxe,horaActual).pendiente)liñas.push('STATUS:TENTATIVE')
    if(!feed&&!cancelled&&[1,3,7].includes(alarm)&&dia>=hoxe)liñas.push('BEGIN:VALARM','ACTION:DISPLAY',
      'TRIGGER:-P'+alarm+'D','DESCRIPTION:'+texto,'END:VALARM')
    liñas.push('END:VEVENT')
  }
  liñas.push('END:VCALENDAR','')
  return liñas.map(dobrar).join('\r\n')
}

export function descargarDatas(datas,lang,nome,alarm=0){
  const ficheiro=new Blob([icalendar(datas,lang,new Date(),{alarm})],{type:'text/calendar;charset=utf-8'})
  const a=document.createElement('a')
  a.download='Atallo-'+nome+'.ics'
  a.href=URL.createObjectURL(ficheiro)
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}

export function botonPrazos(reg,lang,button,t){
  if(!reg||(!reg.end&&(!reg.start||reg.start<hoxeMadrid())))return null
  const {datas}=prazos([reg])
  if(!datas.length)return null
  return button(t('Guardar fechas .ics','Gardar datas .ics'),()=>descargarDatas(datas,lang,reg.id),'textLink','calendar')
}

const porPaxina=10
export function calendario({catalog,actual,anteriores=[],lang='gl',el,button,link,icon,t,abrir,estado={},aoCambiar,
  radar,subscricion,seguir,verRadar,filtroTemas}){
  const hoxe=t('Hoy','Hoxe')
  // Non todos os navegadores inclúen datos de localización para «gl».
  const meses=t('enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre',
    'xaneiro febreiro marzo abril maio xuño xullo agosto setembro outubro novembro decembro').split(' ')
  const nomeMes=mes=>meses[Number(mes.slice(5,7))-1]+' de '+mes.slice(0,4)
  const numero=new Intl.NumberFormat('de-DE')
  const n=x=>numero.format(x)
  const rotulo=(b,s)=>{
    b.setAttribute('aria-label',s)
    b.title=s
    return b
  }
  const vistas={
    proximas:t('Próximas fechas','Próximas datas'),hoxe,mana:t('Mañana','Mañá'),
    semana:t('Próximos 7 días','Vindeiros 7 días'),trinta:t('Próximos 30 días','Vindeiros 30 días'),
    resto:t('Hasta fin de mes','Ata fin de mes'),mes:'Mes completo',
    dia:'Día seleccionado',abertos:t('En plazo hoy','En prazo hoxe'),
    senFin:t('Sin fecha de cierre','Sen data de peche'),senDatas:t('Sin fechas válidas','Sen datas válidas')
  }
  const admiteTipo=v=>Object.hasOwn(intervalos,v)||v==='mes'||v==='dia'
  let hoxeISO=hoxeMadrid()
  if(!valida(estado.mes+'-01'))estado.mes=hoxeISO.slice(0,7)
  if(!valida(estado.dia)||!estado.dia.startsWith(estado.mes))estado.dia=''
  if(!Object.hasOwn(vistas,estado.vista)||(estado.vista==='dia'&&!estado.dia))estado.vista='proximas'
  estado.busca??=''
  estado.tipo??=''
  estado.limite??=porPaxina

  const raiz=el('section','calendario')
  const busca=el('input')
  busca.type='search'
  busca.value=estado.busca
  busca.maxLength=200
  busca.placeholder=t('Filtrar por título o código','Filtrar por título ou código')
  busca.setAttribute('aria-label',busca.placeholder)
  busca.oninput=()=>{
    estado.busca=busca.value
    actualizar()
  }
  const vista=el('select')
  vista.setAttribute('aria-label',t('Ver en el calendario','Ver no calendario'))
  vista.onchange=()=>cambiar(vista.value)
  const datos=valida(catalog.date)?t('Guía del ','Guía do ')+curta(catalog.date)+' · Hora de Madrid. ':''
  const persoal=el('input')
  persoal.type='checkbox'
  persoal.checked=!!estado.radar
  persoal.onchange=()=>{
    estado.radar=persoal.checked
    if(!estado.radar&&estado.tipo==='recordatorio')estado.tipo=''
    actualizar()
  }
  const axudas=el('input')
  axudas.type='checkbox'
  axudas.checked=!!estado.axudas
  axudas.onchange=()=>{estado.axudas=axudas.checked;actualizar()}
  const alarma=el('select')
  for(const n of [0,1,3,7]){
    const texto=n===0?t('Sin alarma','Sen alarma'):n===1?t('1 día antes','1 día antes'):n+' días antes'
    alarma.add(new Option(texto,n,false,n===estado.alarma))
  }
  alarma.onchange=()=>{estado.alarma=Number(alarma.value)}
  const gardado=el('label','calAlarm',t('Aviso en la descarga .ics','Aviso na descarga .ics'),alarma)
  const tema=filtroTemas?.({el,t,lang,estado,actualizar})
  raiz.append(el('h2','',t('Calendario de plazos','Calendario de prazos')),
    el('p','small',datos+t('Confirma las fechas y la hora límite en la ficha oficial.',
      'Confirma as datas e a hora límite na ficha oficial.')),
    el('div','calBusca',el('label','',icon('search'),busca),tema?.control,vista),
    el('div','calControls',radar?el('label','calPersonal',persoal,t('Solo mi radar','Só o meu radar')):null,
      el('label','calPersonal',axudas,t('Solo ayudas y subvenciones','Só axudas e subvencións')),
      subscricion?.({el,t,button,lang,icon,estado})))

  const anterior=rotulo(button('',()=>mes(-1),'calFlecha','back'),'Mes anterior')
  const seguinte=rotulo(button('',()=>mes(1),'calFlecha','next'),t('Mes siguiente','Mes seguinte'))
  const mesActual=el('h3')
  const volver=button(hoxe,e=>escoller(hoxeMadrid(),e),'secondary')
  const taboa=el('table')
  taboa.setAttribute('aria-description',t(
    'Usa las flechas para cambiar de día, Re Pág y Av Pág para cambiar de mes y Mayús con esas teclas para cambiar de año.',
    'Usa as frechas para cambiar de día, Re Páx e Av Páx para cambiar de mes e Maiús con esas teclas para cambiar de ano.'))
  const semana=el('tr')
  const dias=t(['lunes','martes','miércoles','jueves','viernes','sábado','domingo'],
    ['luns','martes','mércores','xoves','venres','sábado','domingo'])
  for(const dia of dias){
    const th=el('th','',dia.slice(0,1).toUpperCase()+dia[1])
    th.setAttribute('aria-label',dia)
    th.scope='col'
    semana.append(th)
  }
  const corpo=el('tbody')
  taboa.append(el('thead','',semana),corpo)
  const tipos=el('div','calTipos')
  tipos.setAttribute('role','group')
  tipos.setAttribute('aria-label',t('Tipo de fecha','Tipo de data'))
  const filtros=[['','Todas'],['apertura','Aperturas'],['peche',t('Cierres','Peches')],['recordatorio','Recordatorios']]
  for(const [tipo,nome] of filtros){
    const b=button(nome,()=>{
      estado.tipo=tipo
      if(!admiteTipo(estado.vista))estado.vista='proximas'
      actualizar()
    },tipo)
    b.value=tipo
    tipos.append(b)
  }
  const salto=button('',e=>escoller(salto.value,e),'textLink','next')
  const todo=button(vistas.mes,()=>verLista('mes'),'textLink')
  const cadro=el('div','calCadro',
    el('div','calMes',anterior,mesActual,seguinte,volver),taboa,tipos,el('div','calSaltos',salto,todo))
  const titulo=el('span')
  titulo.setAttribute('role','status')
  const cabeceira=el('h3','',titulo)
  cabeceira.tabIndex=-1
  const descargar=button('',gardar,'textLink')
  const axuda=el('p','small')
  const lista=el('div','calLista')
  const axenda=el('section','calAxenda',el('div','calTitulo',cabeceira,descargar),axuda,gardado,lista)
  raiz.append(el('div','calPaneis',cadro,axenda))

  function cambiar(v){
    estado.vista=v
    if(v!=='dia')estado.dia=''
    if(!admiteTipo(v))estado.tipo=''
    actualizar()
  }
  function mes(n){
    estado.mes=moverMes(estado.mes,n)
    cambiar('mes')
  }
  function verLista(v){
    cambiar(v)
    cabeceira.focus()
  }
  function escoller(dia,e){
    estado.mes=dia.slice(0,7)
    estado.dia=dia
    cambiar('dia')
    corpo.querySelector('[tabindex="0"]').focus()
    // Ao tocar un día nunha pantalla estreita, deixa á vista a primeira fila.
    // Coas frechas mantemos o foco e o desprazamento na grella.
    if(e?.detail)lista.firstElementChild.scrollIntoView({block:'nearest'})
  }
  function teclado(e,dia){
    const novo=dataTecla(dia,e.key,e.shiftKey)
    if(!novo)return
    e.preventDefault()
    escoller(novo)
  }
  function debuxarMes(datas){
    const {mes,dia}=estado
    const nome=nomeMes(mes)
    mesActual.textContent=nome[0].toUpperCase()+nome.slice(1)
    anterior.disabled=mes==='0001-01'
    seguinte.disabled=mes==='9999-12'
    taboa.setAttribute('aria-label',nome)
    const foco=dia||(hoxeISO.startsWith(mes)?hoxeISO:mes+'-01')
    corpo.replaceChildren()
    let fila
    for(const [i,d] of diasDoMes(mes).entries()){
      if(i%7===0){fila=el('tr');corpo.append(fila)}
      const cell=el('td')
      fila.append(cell)
      if(!d)continue
      const b=button(String(Number(d.slice(-2))),e=>escoller(d,e),'calDia')
      b.tabIndex=d===foco?0:-1
      b.setAttribute('aria-pressed',String(d===dia))
      if(d===hoxeISO)b.setAttribute('aria-current','date')
      b.onkeydown=e=>teclado(e,d)
      const marcas=el('span','calMarcas')
      const etiqueta=[dias[i%7]+', '+Number(d.slice(-2))+' de '+nome]
      for(const [tipo,nome] of filtros.slice(1)){
        const total=datas.filter(x=>x.dia===d&&x.tipo===tipo).length
        if(!total)continue
        marcas.append(el('span',tipo))
        etiqueta.push(nome+' · '+total)
      }
      rotulo(b,etiqueta.join(', '))
      b.append(marcas)
      cell.append(b)
    }
    for(const b of tipos.children){
      b.hidden=b.value==='recordatorio'&&!estado.radar
      b.setAttribute('aria-pressed',String(b.value===estado.tipo))
    }
  }

  function fila({reg,tipo,dia}){
    const titulo=el('strong','',reg[lang].title)
    const persoal=tipo==='recordatorio'
    const b=reg.archived?link(titulo,fichaArquivo(reg,lang).url,'calFicha'):button(titulo,persoal?verRadar:()=>abrir(reg.id),'calFicha')
    const etiqueta=el('span','calMarca')
    if(dia){
      const hora=horaEvento({reg,tipo})
      const data=el('time','',dataConHora(dia,hora))
      data.dateTime=dia+(hora?'T'+hora:'')
      etiqueta.append(el('span',tipo,nomeTipo(tipo,lang)),data)
      if(dia<hoxeISO||(dia===hoxeISO&&hora&&hora<horaMadrid()))etiqueta.append(t('Fecha pasada','Data pasada'))
      else if(dia===hoxeISO)etiqueta.append(hoxe)
    }
    etiqueta.append(el('span','calCodigo',reg.id))
    if(reg.archived)etiqueta.append(t('Ficha histórica en la sede','Ficha histórica na sede'))
    if(situacion(reg).pendiente)etiqueta.append(t('Confirmar en la sede','Confirmar na sede'))
    b.prepend(etiqueta)
    if(persoal)b.append(el('span','small',t('Fecha personal · Ir al radar','Data persoal · Ir ao radar')))
    else if(estado.vista!=='senDatas'){
      const inicio=reg.start?dataConHora(reg.start,horaEvento({reg,tipo:'apertura'})):t('Inicio sin publicar','Inicio sen publicar')
      const fin=reg.end?dataConHora(reg.end,horaEvento({reg,tipo:'peche'})):vistas.senFin
      b.append(el('span','small',inicio+' – '+fin))
    }
    if(!seguir||persoal)return b
    return el('div','calEntry',b,seguir(reg.id,()=>{
      if(estado.radar){actualizar();cabeceira.focus()}
    }))
  }
  function amosarMais(filas){
    const anteriores=lista.childElementCount
    for(const f of filas.slice(anteriores,estado.limite))lista.append(fila(f))
    if(filas.length>estado.limite){
      const mais=button(t('Ver más','Ver máis'),()=>{
        mais.remove()
        const primeira=lista.childElementCount
        estado.limite+=porPaxina
        amosarMais(filas)
        const fila=lista.children[primeira]
        ;(fila.querySelector('.calFicha')||fila).focus()
      },'secondary center')
      lista.append(mais)
    }
  }
  let paraExportar=[]
  function gardar(){
    const periodo=estado.vista==='mes'?estado.mes:estado.dia||hoxeISO
    const nome=estado.vista==='abertos'?t('abiertos','abertos'):estado.vista
    descargarDatas(paraExportar,lang,nome+'-'+periodo,estado.alarma)
  }
  function actualizar(reiniciar=true){
    hoxeISO=hoxeMadrid()
    if(Object.hasOwn(intervalos,estado.vista))estado.mes=(estado.vista==='mana'?moverDia(hoxeISO,1):hoxeISO).slice(0,7)
    if(reiniciar)estado.limite=porPaxina
    const previas=datasArquivo(anteriores,estado.mes,hoxeISO)
    const visible=r=>(!tema||tema.acepta(r))&&(!estado.axudas||eAxuda(r,actual?.servizos))
    const items=[...catalog.items,...previas].filter(r=>visible(r)&&(!estado.radar||radar.mapa.has(r.id)))
    const {datas,abertos,senFin,senDatas}=prazos(items,hoxeISO,estado.busca)
    if(estado.radar){
      const coincide=filtroTitulo(estado.busca)
      datas.push(...radar.recordatorios().filter(e=>visible(e.reg)&&coincide(tituloBuscable(e.reg))))
      datas.sort((a,b)=>comparar(a.dia,b.dia)||comparar(horaEvento(a),horaEvento(b)))
    }
    const {seguinte:proxima,...seleccion}=axendaDatas(datas,estado,hoxeISO)
    const grupos={
      ...seleccion,
      abertos:abertos.map(reg=>({reg,dia:reg.end,tipo:'peche'})),
      senFin:senFin.map(reg=>({reg})),
      senDatas:senDatas.map(reg=>({reg}))
    }
    for(const [key,filtro] of Object.entries(intervalos))
      grupos[key]=proximasFiltradas(seleccion.proximas,hoxeISO,filtro)
    const v=estado.vista
    raiz.classList.toggle('semana',v==='semana')
    aoCambiar?.()
    vista.replaceChildren()
    for(const [k,nome] of Object.entries(vistas)){
      if(k==='dia'&&!estado.dia||k==='senDatas'&&!senDatas.length&&v!==k)continue
      const opcion=el('option','',nome+' ('+n(grupos[k].length)+')')
      opcion.value=k
      vista.append(opcion)
    }
    vista.value=v
    debuxarMes(grupos.mes)
    salto.hidden=!proxima
    if(proxima){
      salto.value=proxima
      salto.replaceChildren(t('Siguiente fecha','Seguinte data')+' · '+curta(proxima),icon('next',16))
    }
    todo.hidden=v==='mes'
    const filas=grupos[v]
    const nome=v==='dia'?curta(estado.dia):v==='mes'?mesActual.textContent:vistas[v]
    titulo.textContent=nome+' ('+n(filas.length)+')'
    paraExportar=filas.filter(f=>f.dia)
    descargar.hidden=!paraExportar.length
    gardado.hidden=descargar.hidden
    descargar.replaceChildren(icon('calendar',16),v==='abertos'?t('Cierres .ics','Peches .ics'):'Descargar .ics')
    descargar.title=v==='abertos'?t('Todos los cierres de esta lista','Todos os peches desta lista'):
      t('Todas las fechas de esta lista','Todas as datas desta lista')
    const notas={
      proximas:t('Desde hoy, ','Desde hoxe, ')+curta(hoxeISO)+'.',
      hoxe:curta(hoxeISO)+' · Desde este momento.',
      mana:curta(moverDia(hoxeISO,1)),
      resto:t('Desde hoy hasta el último día del mes.','Desde hoxe ata o último día do mes.'),
      semana:curta(hoxeISO)+' – '+curta(moverDia(hoxeISO,6))+' · '+t('Incluye hoy.','Inclúe hoxe.'),
      trinta:curta(hoxeISO)+' – '+curta(moverDia(hoxeISO,29))+' · '+t('Incluye hoy.','Inclúe hoxe.'),
      abertos:t('Plazos con inicio y fin conocidos, ambos incluidos.','Prazos con inicio e fin coñecidos, ambos incluídos.'),
      senFin:t('La guía solo indica el inicio. Comprueba si aún se admiten solicitudes.',
        'A guía só indica o inicio. Comproba se aínda se admiten solicitudes.'),
      senDatas:t('Consulta las fechas en la ficha oficial.','Consulta as datas na ficha oficial.')
    }
    axuda.textContent=notas[v]||''
    if(estado.radar)axuda.textContent+=' '+t('Solo las fechas de tu radar. La descarga puede revelar asuntos privados.',
      'Só as datas do teu radar. A descarga pode revelar asuntos privados.')
    lista.replaceChildren()
    if(filas.length)return amosarMais(filas)
    if(estado.radar&&!radar.mapa.size){
      lista.append(el('p','calBaleiro',t('Aún no sigues ningún trámite.','Aínda non segues ningún trámite.')),
        button(t('Abrir mi radar','Abrir o meu radar'),verRadar,'textLink','radar'))
      return
    }
    const baleiro={
      dia:t('No hay fechas para este día.','Non hai datas para este día.'),
      mes:t('No hay fechas para este mes.','Non hai datas para este mes.'),
      semana:t('No hay fechas para estos siete días.','Non hai datas para estes sete días.'),
      proximas:t('No hay próximas fechas publicadas.','Non hai próximas datas publicadas.')
    }
    lista.append(el('p','calBaleiro',baleiro[v]||t('No hay resultados.','Non hai resultados.')))
    for(const k of ['proximas','senFin','senDatas']){
      if(grupos[k].length)lista.append(button(vistas[k]+' ('+n(grupos[k].length)+')',()=>verLista(k),'textLink','list'))
    }
    // O calendario persoal segue sendo persoal ao limpar unha busca sen resultados.
    if(estado.busca||estado.tipo||estado.axudas||(tema&&tema.control.value!=='todo'))lista.append(button(t('Limpiar filtros','Limpar filtros'),()=>{
      estado.busca=busca.value=estado.tipo=''
      estado.axudas=axudas.checked=false
      if(tema)estado.area=tema.control.value='todo'
      actualizar()
      busca.focus()
    },'textLink','close'))
  }
  actualizar(false)
  return raiz
}
