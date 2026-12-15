// PDF 1.4 local. Las fuentes estándar del lector permiten texto seleccionable
// e impresión sin descargar fuentes, enviar respuestas ni usar un servidor.
// Los anchos son los de las fuentes PDF estándar en WinAnsi, a partir de 0x20.
const anchos = [
[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,350,556,350,222,556,333,1000,556,556,333,1000,667,333,1000,350,611,350,350,222,222,333,333,350,556,1000,333,1000,500,333,944,350,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500],
[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,350,556,350,278,556,500,1000,556,556,333,1000,667,333,1000,350,611,350,350,278,278,500,500,350,556,1000,333,1000,556,333,944,350,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556],
[250,333,408,500,500,833,778,180,333,333,500,564,250,333,250,278,500,500,500,500,500,500,500,500,500,500,278,278,564,564,564,444,921,722,667,667,722,611,556,722,722,333,389,722,611,889,722,722,556,722,667,556,611,722,722,944,722,722,611,333,278,333,469,500,333,444,500,444,500,444,333,500,500,278,278,500,278,778,500,500,500,500,333,389,278,500,500,722,500,500,444,480,200,480,541,350,500,350,333,500,444,1000,500,500,333,1000,556,333,889,350,611,350,350,333,333,444,444,350,500,1000,333,980,389,333,722,350,444,722,250,333,500,500,500,500,200,500,333,760,276,500,564,333,760,333,400,564,300,300,333,500,453,250,333,300,310,500,750,750,750,444,722,722,722,722,722,722,889,667,611,611,611,611,333,333,333,333,722,722,722,722,722,722,722,564,722,722,722,722,722,722,556,500,444,444,444,444,444,444,667,444,444,444,444,444,278,278,278,278,500,500,500,500,500,500,500,564,500,500,500,500,500,500,500,500]
]
const especiales='€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ'
const byte = c => {
  const n=c.charCodeAt(0)
  return (n>=32&&n<=126)||(n>=160&&n<=255) ? n : n>255&&especiales.includes(c) ? especiales.indexOf(c)+128 : -1
}
const hex = s => '<'+Array.from(s,c=>byte(c).toString(16).padStart(2,'0')).join('')+'>'
const ancho=(s,tipo,tam)=>Array.from(s).reduce((a,c)=>a+anchos[tipo][byte(c)-32],0)*tam/1000
const num=n=>String(Math.round(n*100)/100)
const tinta='.065 .14 .27', azul='.115 .285 .79', gris='.275 .355 .48', linea='.84 .88 .94'
const A4=[595,842], x=39, fin=A4[0]-x, anchoCaja=fin-x, arriba=143, abajo=743
const y=n=>num(A4[1]-n)
const rect=(a,b,w,h,c)=>c+' rg '+num(a)+' '+y(b+h)+' '+num(w)+' '+num(h)+' re f'
const trazo=(a,b,d,e,color=linea,w=.65)=>color+' RG '+num(w)+' w '+num(a)+' '+y(b)+' m '+num(d)+' '+y(e)+' l S'
const escribir=(a,b,s,tipo=0,tam=11,c=tinta)=>
  'BT /F'+tipo+' '+tam+' Tf '+c+' rg '+num(a)+' '+y(b)+' Td '+hex(s)+' Tj ET'

function enlace(raw) {
  if(!raw)return null
  try {
    const u=new URL(raw)
    if(u.protocol==='https:'&&!u.username&&!u.password)return u.href
  }catch{}
  return null
}

// Respeta párrafos y parte una palabra larga sin añadir guiones al texto.
function partir(s,anchoMax,tipo,tam) {
  const filas=[]
  for(const p of s.split('\n')){
    let actual='',w=0
    const espacio=ancho(' ',tipo,tam)
    for(const palabra of p.trim().split(/ +/)){
      const n=ancho(palabra,tipo,tam)
      if(actual&&w+n+espacio>anchoMax){filas.push(actual); actual=''; w=0}
      if(actual){actual+=' ';w+=espacio}
      if(n<=anchoMax){actual+=palabra;w+=n;continue}
      for(const c of palabra){
        const avance=ancho(c,tipo,tam)
        if(w+avance>anchoMax){filas.push(actual);actual='';w=0}
        actual+=c
        w+=avance
      }
    }
    filas.push(actual)
  }
  return filas
}

function marca(){
  const trazos=[]
  for(let i=-4;i<=4;i++){
    const t=i*.323, a=Math.cos(t), b=Math.sin(t), h=18.8-.35*i*i
    trazos.push('q '+azul+' rg '+[a,b,-b,a,x+13,791.5].map(num).join(' ')+' cm 0 0 m -1.65 '+num(h-2)+' l -2 '+num(h+.8)+' 2 '+num(h+.8)+' 1.65 '+num(h-2)+' c h f Q')
  }
  trazos.push(rect(x+9,50,8,1.9,azul),escribir(x+36,51,'Atallo',1,21))
  return trazos
}

// Los objetos y los streams son exclusivamente ASCII. Los datos variables se
// insertan en cadenas hexadecimales para que no sean instrucciones del PDF.
function documento(paginas,idioma){
  const objetos=['','<< /Type /Catalog /Pages 2 0 R /Lang ('+idioma+'-ES) >>','']
  const add=texto=>{objetos.push(texto);return (objetos.length-1)+' 0 R'}
  const fuentes=['Helvetica','Helvetica-Bold','Times-Roman'].map((f,i)=>'/F'+i+' '+add('<< /Type /Font /Subtype /Type1 /BaseFont /'+f+' /Encoding /WinAnsiEncoding >>')).join(' ')
  const refs=[]
  for(const {ops,links} of paginas){
    const flujo=ops.join('\n')+'\n'
    const contenido=add('<< /Length '+flujo.length+' >>\nstream\n'+flujo+'endstream')
    const anotaciones=links.map(({a,b,w,h,uri,label})=>add(
      '<< /Type /Annot /Subtype /Link /Rect ['+num(a)+' '+y(b+h)+' '+num(a+w)+' '+y(b)+'] /Contents '+hex(label)+
      ' /Border [0 0 0] /A << /S /URI /URI '+hex(uri)+' >> >>'))
    refs.push(add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+A4.join(' ')+'] /Resources << /Font << '+fuentes+
      ' >> >> /Annots ['+anotaciones.join(' ')+'] /Contents '+contenido+' >>'))
  }
  objetos[2]='<< /Type /Pages /Count '+refs.length+' /Kids ['+refs.join(' ')+'] >>'
  let salida='%PDF-1.4\n% Atallo\n',indice='xref\n0 '+objetos.length+'\n0000000000 65535 f \n'
  for(let i=1;i<objetos.length;i++){
    indice+=String(salida.length).padStart(10,'0')+' 00000 n \n'
    salida+=i+' 0 obj\n'+objetos[i]+'\nendobj\n'
  }
  return new TextEncoder().encode(salida+indice+'trailer\n<< /Size '+objetos.length+' /Root 1 0 R >>\nstartxref\n'+salida.length+'\n%%EOF\n')
}

export function folla(datos={}){
  const gl=datos.lang!=='es', t=(g,e)=>gl?g:e
  let marcado=false
  function limpiar(raw){
    let s=''
    for(const c of String(raw??'').normalize('NFC').replace(/\r\n?/g,'\n').replace(/[\t\u00a0\u202f]/g,' ')){
      if(c==='\n'||byte(c)>=0)s+=c
      else {marcado=true;s+='[U+'+c.codePointAt(0).toString(16).toUpperCase().padStart(4,'0')+']'}
    }
    return s.trim()
  }
  const id=limpiar(datos.id).replace(/\n/g,' '), ficha=enlace(datos.url), tramite=enlace(datos.startUrl), modelo=enlace(datos.formUrl)
  const campos=(datos.campos||[]).map(c=>({nombre:limpiar(c.nombre),valor:limpiar(c.valor)}))
  const pasos=(datos.pasos||[]).map(p=>({texto:limpiar(p.texto),hecho:p.hecho===true})).filter(p=>p.texto)
  const notas=limpiar(datos.notas), organo=limpiar(datos.organo), periodo=limpiar(datos.period)
  const titulo=limpiar(datos.title)||'Trámite'
  const paginas=[]
  let pagina,cursor
  function nueva(){
    pagina={ops:[],links:[]}
    paginas.push(pagina)
    cursor=arriba
  }
  const hay=n=>cursor+n<=abajo
  function reservar(h){if(!hay(h))nueva()}
  const dibujar=(...ops)=>pagina.ops.push(...ops)
  nueva()

  // Los bloques cortos permanecen juntos. Los bloques altos pueden abarcar
  // cualquier número de páginas sin recortar contenido.
  function parrafo(filas,a,tipo,tam,salto,color=tinta){
    if(filas.length<5)reservar(filas.length*salto)
    for(const linea of filas){
      reservar(salto)
      if(linea)dibujar(escribir(a,cursor+tam,linea,tipo,tam,color))
      cursor+=salto
    }
  }
  const tamTitulo=titulo.length>120?20:23
  parrafo(partir(titulo,anchoCaja,2,tamTitulo),x,2,tamTitulo,tamTitulo+3)
  cursor+=8
  if(organo||periodo){
    if(organo)parrafo(partir(organo,anchoCaja,1,10.8),x,1,10.8,15.2,gris)
    if(periodo)parrafo(partir(periodo,anchoCaja,0,10.8),x,0,10.8,15.2,gris)
    cursor+=5
  }
  function cabecera(titulo,detalle='',reserva=40){
    reservar(37+reserva)
    cursor+=12
    dibujar(escribir(x,cursor+13,titulo,1,13.2,azul))
    if(detalle)dibujar(escribir(fin-ancho(detalle,0,10),cursor+13,detalle,0,10,gris))
    cursor+=24
  }
  if(campos.length){
    const filas=campos.map(({nombre,valor})=>({
      izquierda:partir(nombre,150,1,10.3),
      derecha:partir(valor||t('Pendente','Pendiente'),anchoCaja-169,0,11),
      vacio:!valor
    }))
    const alto=f=>Math.max(f.izquierda.length,f.derecha.length)
    cabecera(t('Os teus datos','Tus datos'),'',Math.min(210,alto(filas[0])*15+12))
    for(const f of filas){
      let i=0
      reservar(Math.min(210,alto(f)*15+12))
      while(i<alto(f)){
        reservar(27)
        dibujar(trazo(x,cursor,fin,cursor))
        cursor+=6
        while(i<alto(f)&&hay(21)){
          if(f.izquierda[i])dibujar(escribir(x,cursor+11,f.izquierda[i],1,10.3,gris))
          if(f.derecha[i])dibujar(escribir(x+169,cursor+11,f.derecha[i],0,11,f.vacio?gris:tinta))
          cursor+=15
          i++
        }
        cursor+=6
      }
    }
    dibujar(trazo(x,cursor,fin,cursor))
    cursor+=6
  }
  if(pasos.length){
    const cuenta=pasos.filter(p=>p.hecho).length+' / '+pasos.length
    const bloques=pasos.map(p=>({...p,filas:partir(p.texto,anchoCaja-23,0,11)}))
    cabecera('Lista de comprobación',cuenta,Math.min(200,bloques[0].filas.length*15.3+6))
    for(const p of bloques){
      reservar(Math.min(200,p.filas.length*15.3+6))
      if(p.hecho){
        dibujar(rect(x,cursor+1.5,11,11,azul),
          trazo(x+2,cursor+7,x+4.5,cursor+9.5,'1 1 1',1.25),trazo(x+4.5,cursor+9.5,x+9,cursor+4,'1 1 1',1.25))
      }else dibujar('.42 .52 .67 RG .9 w '+x+' '+y(cursor+12.5)+' 11 11 re S')
      parrafo(p.filas,x+23,0,11,15.3)
      cursor+=7
    }
  }
  if(notas){
    const r=partir(notas,anchoCaja,0,11)
    cabecera(t('As túas notas','Tus notas'),'',Math.min(80,r.length*15.5))
    parrafo(r,x,0,11,15.5)
  }

  for(const [i,p] of paginas.entries()){
    const cab=t('FOLLA DE PREPARACIÓN','HOJA DE PREPARACIÓN')+(id?'   /   '+id:'')
    const letra=Math.min(10,(anchoCaja-112)/ancho(cab,1,1))
    p.ops.push(...marca(),escribir(fin-ancho(cab,1,letra),49,cab,1,letra,azul),
      rect(x,69,anchoCaja,55,'.937 .959 1'),rect(x,69,3,55,azul),
      escribir(x+15,91,t('Revisa que o PDF estea ben','Revisa que el PDF esté bien'),1,12.5),
      escribir(x+15,109,t('Sen presentar e sen validez administrativa. Non o achegues como formulario.',
        'Sin presentar y sin validez administrativa. No lo adjuntes como formulario.'),0,10.5,gris))
    if(marcado)p.ops.push(escribir(x,759,t('Revisa as marcas [U+…]. Indican caracteres que o PDF non pode amosar.',
      'Revisa las marcas [U+…]. Indican caracteres que el PDF no puede mostrar.'),1,9.3,'.57 .19 .025'))
    p.ops.push(trazo(x,771,fin,771))
    let a=x
    function boton(uri,label){
      const w=ancho(label,1,10.7)
      p.ops.push(escribir(a,792,label,1,10.7,azul),trazo(a,795,a+w,795,azul,.6))
      p.links.push({a:a-4,b:779,w:w+8,h:22,uri,label})
      a+=w+28
    }
    if(ficha)boton(ficha,t('Abrir a ficha oficial','Abrir la ficha oficial'))
    if(tramite&&tramite!==ficha)boton(tramite,t('Ir ao trámite oficial','Ir al trámite oficial'))
    if(modelo&&modelo!==ficha&&modelo!==tramite)boton(modelo,t('Modelo en branco','Modelo en blanco'))
    const n=(i+1)+' / '+paginas.length
    p.ops.push(escribir(fin-ancho(n,1,10.5),792,n,1,10.5,gris))
    if(ficha){
      const host=new URL(ficha).host
      if(ancho(host,0,9)<anchoCaja)p.ops.push(escribir(x,811,host,0,9,gris))
    }
  }
  return documento(paginas,gl?'gl':'es')
}
