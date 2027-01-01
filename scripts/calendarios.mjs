// Vercel executa este xerador sen dependencias. Só usa as copias públicas.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {rutasPublicas,calendarioPublico} from '../web/subscricions.mjs'
const web=new URL('../web/',import.meta.url)
const ler=nome=>JSON.parse(readFileSync(new URL(nome+'.json',web),'utf8'))
const catalog=ler('catalogo'),history=ler('cambios')
mkdirSync(new URL('axenda/',web),{recursive:true})
for(const [path,{key,lang}] of rutasPublicas){
  const ics=calendarioPublico(catalog,history,key,lang)
  writeFileSync(new URL('.'+path,web),ics)
}
console.log(rutasPublicas.size,'calendarios ·',catalog.checkedAt)
