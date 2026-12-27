import { normal } from './lingua.mjs'

// Las reglas solo resuelven elecciones inequívocas. El usuario puede corregirlas antes del PDF.
export function esPesca(q) {
  const x=normal(q)
  const codes=x.match(/\b[a-z]{2}\d{3}[a-z]\b/g)||[]
  if(codes.length)return codes.length===1&&['pe405a','mt806a'].includes(codes[0])
  if(/\b(?:puertos?|portos?|portuari\w*)\b/.test(x))return false
  if(/\b(?:rexistro|registro|devolucion|vixilante|vigilante|coutos?|colaboradora|xenerico|generico|cursos?|matriculacion|reserva|patron)\b/.test(x))return false
  return /\b(pesca|pescar|pescando|pesque|pe405a|mt806a)\b/.test(x)
    && !/\b(profesiona\w*|comercial|anguil\w*|angui\w*|marisqueo|marisc\w*|axudas|ayudas|ayuda (?:economica|sector|a la pesca)|subvencion\w*|sancion\w*|coto\w*|vedas?|permisos? de coto|especies|piscicultura|duplicado|inscrici\w*|tarjeta|tarxeta|asociaci\w*|concurso\w*|campeonato\w*|campionato\w*|deportistas|declarar|capturas|cuotas?|paradas?|acuicultura|buque\w*|ordenacion|flota)\b/.test(x)
}
export function entender(q) {
  const x=normal(q), r={}
  if (/\b(no quiero|non quero|no es|non e|no se|non sei|no tengo claro)\b/.test(x)) return r
  const submarina=/\b(submarin\w*|subacuatica|buce\w*|mergull\w*|apnea|a pulmon)\b/.test(x)
  const especial=/\b(6a? lista|sexta lista|colectiva)\b/.test(x)
  const costa=/\b(costa|playa|praia|acantilado|peirao|muelle|espigon|porto de mar)\b/.test(x)
  const rio=/\b(mt806a|rio[s]?|fluvia\w*|continental\w*|embals\w*|encoro\w*|auga doce|agua dulce|lago\w*|truchas?|troitas?)\b/.test(x)
  const mar=costa||submarina||especial||/\b(pe405a|mar|maritim\w*|oceano|marin[ao]|salada|ria|superficie|maritima)\b/.test(x)
  if (rio!==mar) r.agua=rio?'rio':'mar'
  if (submarina) r.tipo='sub'
  else if (especial) r.tipo='especial'
  else if (costa||/\b(superficie|individual|clase a)\b/.test(x)) r.tipo='superficie'
  const edad=x.match(/\b(?:tengo|teno|teño|cumpli|fixen|son de) (\d{1,2}) (?:anos|anos de edad)\b/)
  if (edad) r.edad=Number(edad[1])
  if (/\b(menos de 16|menor de 16|menor de dieciseis|menor de dezaseis)\b/.test(x)) r.edad=15
  const ren=/\b(renov\w*|renuev\w*|caduc\w*|prorrog\w*|ya tengo|xa teno)\b/.test(x)
  const alta=/\b(primera|primeira|concesion|nueva|nova|sacarla|sacala|nunca|alta|no tengo|non teno)\b/.test(x)
  if (ren!==alta) r.renovacion=ren
  const mes=/\b(mensual|mes)\b/.test(x), ano=/\b(anual|ano)\b/.test(x)
  if (mes!==ano) r.mensual=mes
  if (/\b(15|quince) dias?\b/.test(x))r.duracion='15 días'
  else if (/\b(2|dos|dous) anos\b/.test(x))r.duracion='2 años'
  else if (ano&&!mes)r.duracion='1 año'
  const postal=/\b(postal|carta|papel|correo ordinario|por correo a casa)\b/.test(x)
  const digital=/\b((?:notificaciones?|notificacions?|via|forma|por|prefiro|prefiero) (?:electronic\w*|digital|dixital|online|internet|telematic\w*)|notifica|^electronica$)\b/.test(x)
  if (postal!==digital) r.postal=postal
  return r
}

export const ejemplo={
  nombre:'Xoán', apellido1:'Pérez', apellido2:'Fariña', tipoVia:'Rúa',
  via:'da Mostra', numero:'7', piso:'2', puerta:'A', cp:'15001', municipio:'A Coruña',
  provincia:'A Coruña', localidad:'A Coruña', email:'mostra@example.org'
}
export const grupos={
  nombre:['nombre'],
  apellidos:['apellido1','apellido2','nif'],
  domicilio:['tipoVia','via','numero','cp','municipio','provincia','localidad','bloque','piso','puerta','parroquia','lugar'],
  contacto:['email','telefono']
}
export function limpiarTexto(dato,s) {
  const v=s.trim().replace(/\s+/g,' ')
  if (dato==='nombre') return v.replace(/^(?:(?:mi nombre es|o meu nome é|me llamo|chámome|me chamo|soy|son)\s+)/i,'')
  if (dato==='nif') return v.toUpperCase().replace(/[- ]/g,'')
  return v
}
export function formato(k,s) {
  if(!s)return true
  if(k==='email')return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)
  if(k==='telefono')return /^\+?\d{7,15}$/.test(s.replace(/[ ().-]/g,''))
  if(k==='cp')return /^\d{5}$/.test(s)
  if(k==='nif')return /^[A-Z0-9]{5,15}$/.test(s)
  if(['nombre','apellido1','apellido2'].includes(k))return /^[\p{L}][\p{L}\p{M} .’'·-]*$/u.test(s)
  return true
}
