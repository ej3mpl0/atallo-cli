// Só se propoñen datos da persoa solicitante nos campos identificados.
// O resto (representación, consentimentos, anexos…) queda sempre a man.
const enderezo={
  cmbTipoVia:'tipoVia',txtDireccion:'via',txtNumero:'numero',txtBloque:'bloque',txtPiso:'piso',
  txtPuerta:'puerta',txtParroquia:'parroquia',txtLugar:'lugar',txtCodigoPostal:'cp',
  cmbProvincia:'provincia',cmbAyuntamiento:'municipio',txtLocalidad:'localidad'
}
const persoa={txtNombre:'nombre',txtApel1:'apellido1',txtApel2:'apellido2',txtNifCif:'nif',
  ...enderezo,txtTelefono1:'telefono',txtEmail:'email'}
const normal=s=>s.trim().normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
export const pescaVixente=(reg,number)=>reg?.id==='PE405A'&&reg.year==='2009'&&reg.pub==='1'
  &&['11214966','13214966'].includes(number)

export function datosPropostos(lista,reg,number,datos={},pesca){
  const campos=new Map()
  const prefix='ProcedimientoXunta[0].'+reg.id+'[0].'
  for(const f of lista){
    if(!f.name.startsWith(prefix)||f.widgets.some(w=>w.page!==0))continue
    const name=f.name.slice(prefix.length)
    campos.set(name,campos.has(name)?null:f)
  }
  const campo=(grupo,nome)=>campos.get(grupo+'[0].'+nome+'[0]')
  const res={}
  function grupo(claves,grupo,valores){
    for(const [nome,key] of Object.entries(claves)){
      const f=campo(grupo,nome)
      const valor=valores[key]?.trim()
      if(!valor||!f||f.initial||!['choice','text'].includes(f.kind))continue
      const opciones=f.options||[]
      const v=opciones.find(s=>normal(s)===normal(valor))
      // Permite escribir o concello cando o orixinal depende de JavaScript.
      res[f.key]=v||valor
    }
  }
  // Nos impresos para persoas xurídicas txtNombre pode ser a razón social.
  if(!campo('Entidad','txtNombre')||!campo('Entidad','txtApel1'))return res
  grupo(persoa,'Entidad',datos)
  // As edicións galegas de PE405A e BS423A chaman txtTelefono ao primeiro.
  if(!campo('Entidad','txtTelefono1'))grupo({txtTelefono:'telefono'},'Entidad',datos)
  if(!pesca||!pescaVixente(reg,number))return res
  const telefono=datos.telefono?.replace(/[\s().-]/g,'').replace(/^(?:\+34|0034)/,'')
  grupo({txtTelefono:'telefono',txtEmail:'email'},'Notificacion',{
    telefono:/^[67]\d{8}$/.test(telefono)?telefono:'',email:datos.email
  })
  // No PE405A só se escribe outro enderezo postal se é diferente.
  const radio=campo('Notificacion','rblModalidad')
  if(radio?.kind==='radio'&&radio.options.length===2&&typeof pesca.postal==='boolean')
    res[radio.key]=pesca.postal?1:0
  function marcar(n){
    const c=campo('OtrosDatos','cvCasilla'+n)
    if(c?.kind==='check')res[c.key]=true
  }
  if(pesca.tipo==='especial'){
    marcar(9)
    if(typeof pesca.mensual==='boolean')marcar(pesca.mensual?11:10)
  }else if(['superficie','sub'].includes(pesca.tipo)){
    const offset=pesca.tipo==='sub'?4:0
    if(typeof pesca.renovacion==='boolean')marcar(offset+(pesca.renovacion?2:1))
    if(typeof pesca.mensual==='boolean')marcar(offset+(pesca.mensual?4:3))
  }
  return res
}

// Cada modalidade do PE405A ten a súa parella de tipo e duración.
export function alternativas(lista,field){
  const grupo=f=>Number(f.name.match(/^ProcedimientoXunta\[0\]\.PE405A\[0\]\.OtrosDatos\[0\]\.cvCasilla(\d+)\[0\]$/)?.[1])
  const par=[[1,2],[3,4],[5,6],[7,8],[10,11]].find(ns=>ns.includes(grupo(field)))
  return par?lista.filter(c=>c.key!==field.key&&c.kind==='check'&&par.includes(grupo(c))):[]
}
