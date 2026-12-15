import {leer,cubrir} from './modelo-core.mjs'
let original
self.onmessage=async({data})=>{
  try{
    if(data.file){
      original=new Uint8Array(data.file)
      const {lista}=await leer(original)
      self.postMessage({lista})
    }else if(data.campos&&original){
      // Empezar cada borrador desde el original, sin acumular cambios ni marcas.
      const pdf=await cubrir(await leer(original),data.campos,data.lang)
      self.postMessage({pdf},[pdf.buffer])
    }
  }catch(e){
    self.postMessage({error:e.message,key:e.key})
  }
}
