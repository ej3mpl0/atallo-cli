// Mesma regra para a CLI, o publicador e o MCP de só lectura.
import {hoxeMadrid,horaMadrid,horaValida} from './web/motor.mjs'

const isoUTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|\+00:00)$/
const minuto = 60_000

export function marcaValida(marca,ahora){
  if(typeof marca!=='string'||!isoUTC.test(marca))return false
  const fecha=Date.parse(marca)
  return fecha<=ahora&&new Date(fecha).toISOString().slice(0,19)===marca.slice(0,19)
}

export function fresca(marca,ahora) {
  if (!marca) return false
  const fecha = Date.parse(marca)
  return fecha <= ahora && ahora-fecha < 6*60*minuto && hoxeMadrid(fecha) === hoxeMadrid(ahora)
}

// Nun mesmo día unha convocatoria pode pasar de anunciada a aberta ou
// pechar antes da seguinte comprobación ordinaria de seis horas.
function cambioDePrazo(marca,ahora,items){
  if(!Array.isArray(items))return false
  const dia=hoxeMadrid(ahora),antes=horaMadrid(new Date(marca)),hora=horaMadrid(ahora)
  return items.some(r=>
    (r.start===dia&&horaValida(r.startTime)&&antes<r.startTime&&r.startTime<=hora)||
    (r.end===dia&&horaValida(r.endTime)&&antes<=r.endTime&&r.endTime<hora))
}

// O servidor local e a publicación da web usan os mesmos límites de Madrid.
export function precisaActualizar({checkedAt,items},agora=Date.now()){
  return !marcaValida(checkedAt,agora)||!fresca(checkedAt,agora)||cambioDePrazo(checkedAt,agora,items)
}
