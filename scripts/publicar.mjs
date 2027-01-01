// Só os recursos públicos poden saír do repositorio. Non copiar web/ en bloque.
import {copyFileSync,mkdirSync,readdirSync,rmSync} from 'node:fs'
import {recursos} from '../servidor.mjs'
import {rutasPublicas,rutasNovas} from '../web/subscricions.mjs'
import './calendarios.mjs'

const web=new URL('../web/',import.meta.url)
const destino=new URL('../.wrangler/atallo-web/',import.meta.url)
rmSync(destino,{recursive:true,force:true})
function copiar(nome,base=web){
  const ficheiro=new URL(nome,destino)
  mkdirSync(new URL('.',ficheiro),{recursive:true})
  copyFileSync(new URL(nome,base),ficheiro)
}
for(const nome of recursos)copiar(nome)
for(const ruta of [...rutasPublicas.keys(),...rutasNovas.keys()])copiar(ruta.slice(1))
for(const version of readdirSync(new URL('descargas/',web))){
  if(!/^v\d+\.\d+\.\d+$/.test(version))continue
  for(const nome of ['atallo.mcpb','atallo-skill.zip','atallo-demo.html','SHA256SUMS.txt'])
    copiar('descargas/'+version+'/'+nome)
}
for(const nome of ['_headers','_redirects'])copiar(nome,new URL('../cloudflare/',import.meta.url))
