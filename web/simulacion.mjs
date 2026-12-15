// Adaptación del impreso PE405A de la Xunta de Galicia con datos ficticios.
// https://sede.xunta.gal/doc-invia/rest/anexos/21214966/Documento%20de%20solicitud.pdf
// Copia de simulación, con marcas de agua, sin JavaScript ni XFA. El esquema
// solo sirve para esta plantilla. Se verifica antes de escribir en la copia.
const digest = '6f04a96e023a63688ca402c581708771ffcb6edc8766ddd1b9f480f4eff25fea'
const campos = {
  primera:[705035,705302], renovacion:[705893,706165],
  anual:[706756,707020], mensual:[707611,707877],
  email:694979, postal:696145, medio:694875
}
export async function generarPDF(plantilla, {renovacion, mensual, postal}) {
  if (!(plantilla instanceof Uint8Array) || [renovacion,mensual,postal].some(v=>typeof v!=='boolean')) {
    throw Error('Opciones incorrectas')
  }
  const bytes=new Uint8Array(plantilla)
  const hash=await globalThis.crypto.subtle.digest('SHA-256',bytes)
  if(Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')!==digest){
    throw Error('La plantilla ha cambiado')
  }
  // Se conservan el tamaño del archivo, la tabla xref y los campos sin marcar.
  const marcar=(pos,n)=>{
    if(String.fromCharCode(...bytes.subarray(pos,pos+4))!=='/Off')throw Error('Campo incorrecto')
    bytes.set([47,48+n,32,32],pos)
  }
  for(const pos of renovacion?campos.renovacion:campos.primera)marcar(pos,1)
  for(const pos of mensual?campos.mensual:campos.anual)marcar(pos,1)
  marcar(campos.medio,postal?1:0)
  marcar(postal?campos.postal:campos.email,postal?1:0)
  return bytes
}
