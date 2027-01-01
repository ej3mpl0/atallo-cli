// Vercel executa este xerador sen dependencias. Só usa as copias públicas.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {rutasPublicas,calendarioPublico,rutasNovas,novasPublicas} from '../web/subscricions.mjs'
const web=new URL('../web/',import.meta.url)
const ler=nome=>JSON.parse(readFileSync(new URL(nome+'.json',web),'utf8'))
const catalog=ler('catalogo'),history=ler('cambios')
mkdirSync(new URL('axenda/',web),{recursive:true})
for(const [path,{key,lang}] of rutasPublicas){
  const ics=calendarioPublico(catalog,history,key,lang)
  writeFileSync(new URL('.'+path,web),ics)
}
mkdirSync(new URL('novas/',web),{recursive:true})
for(const [path,{key,lang}] of rutasNovas){
  writeFileSync(new URL('.'+path,web),novasPublicas(catalog,history,key,lang))
}
console.log(rutasPublicas.size,'calendarios ·',rutasNovas.size,'fontes Atom ·',catalog.checkedAt)
