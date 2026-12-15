import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {entender, esPesca, ejemplo, formato, limpiarTexto} from '../web/pesca.mjs'
import * as mar from '../web/pesca-pdf.mjs'
import * as rio from '../web/rio-pdf.mjs'

test('El chat reconoce la consulta informal en castellano y gallego',()=>{
  for(const frase of ['Pues quiero para pesca','Licencia de pesca','Quero pescar','Como podo pescar no mar?'])assert.ok(esPesca(frase))
  for(const frase of ['ayudas a la pesca','pesca profesional de anguila','otras licencias','solicitud PE555A pesca','subvención pesca'])assert.ok(!esPesca(frase))
})
test('Agrupa respuestas y conserva las decisiones negativas',()=>{
  const r=entender('Quiero pescar por primera vez desde la costa por un año')
  assert.equal(r.agua,'mar')
  assert.equal(r.tipo,'superficie')
  assert.equal(r.renovacion,false)
  assert.equal(r.mensual,false)
  assert.equal(entender('Renovar pesca marítima mensual por correo postal').postal,true)
  assert.equal(entender('Por vía electrónica').postal,false)
  assert.equal(entender('Quiero renovar la pesca submarina').tipo,'sub')
  assert.equal(entender('En el río o en el mar').agua,undefined)
  assert.equal(entender('No sé si quiero renovación').renovacion,undefined)
  assert.equal(entender('Teño 15 anos e quero pescar na costa').edad,15)
})
test('Pesca fluvial y períodos',()=>{
  assert.equal(entender('Quero pescar nun encoro').agua,'rio')
  assert.equal(entender('15 días').duracion,'15 días')
  assert.equal(entender('dous anos').duracion,'2 años')
})
test('No presupone un DNI y avisa de datos incompletos',()=>{
  assert.equal(limpiarTexto('nombre','  Me llamo   Xosé María  '),'Xosé María')
  assert.ok(formato('nif',''))
  assert.ok(formato('nombre','Xoán'))
  for (const [k,v] of [['cp','15'],['nombre','123456'],['telefono','1'],['email','@']])assert.ok(!formato(k,v))
})
for (const [clave,pdf] of [['pesca',mar],['rio',rio]]) {
  test(clave+' permite campos vacíos, verifica la plantilla y no mezcla borradores',async()=>{
    const base=await readFile(new URL('../web/'+clave+'-base.bin',import.meta.url))
    assert.deepEqual(pdf.validarDatos(ejemplo),[])
    assert.equal(pdf.validarDatos({nombre:'🐙'})[0].campo,'nombre')
    await assert.rejects(pdf.rellenar(new Uint8Array(4),ejemplo))
    const vacio=await pdf.rellenar(base,{})
    assert.deepEqual(vacio,new Uint8Array(base))
    for(const renovacion of [false,true])for(const mensual of [false,true])for(const postal of [false,true]){
      const datos={...ejemplo,renovacion,mensual,postal,duracion:mensual?'15 días':'1 año',demo:true}
      const salida=await pdf.rellenar(base,datos)
      assert.equal(salida.length,base.length)
      assert.ok(Buffer.from(salida).includes('0058006f00e1006e'))
      assert.ok(!base.includes('0058006f00e1006e'))
      for(const token of ['/JavaScript','/XFA ','/OpenAction','/SubmitForm'])assert.ok(!Buffer.from(salida).includes(token))
    }
  })
}
