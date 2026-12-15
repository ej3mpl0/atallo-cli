// Publish only the public snapshot. The local .atallo directory is never a source.
import {execFileSync} from 'node:child_process'
import {lerInicial,precisaActualizar} from '../sincronizacion.mjs'
import {validarPublicacion} from '../web/publicacion.mjs'

const anterior=lerInicial('catalogo')
if(process.argv.includes('--force')||precisaActualizar(anterior)){
  execFileSync(process.platform==='win32'?'python':'python3',['-B','actualizar.py'],{
    cwd:new URL('../',import.meta.url),stdio:'inherit',windowsHide:true
  })
  const catalog=lerInicial('catalogo')
  validarPublicacion({catalog,guides:lerInicial('guias'),extras:lerInicial('servizos'),
    docs:lerInicial('documentos'),log:lerInicial('cambios'),indice:lerInicial('arquivo')})
  if(Date.parse(catalog.checkedAt)<=Date.parse(anterior.checkedAt))
    throw Error('The catalogue check did not advance')
  console.log('Validated',catalog.items.length,'procedures at',catalog.checkedAt)
}else{
  console.log('No catalogue refresh due. Last check',anterior.checkedAt)
}
