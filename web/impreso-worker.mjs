import {abrirImpreso,gardarImpreso,recuperarImpreso} from './impreso-core.mjs'

let base
self.onmessage=async({data})=>{
  try{
    if(data.op==='abrir'&&!base){
      base=await abrirImpreso(new Uint8Array(data.bytes),data.ref)
      const pdf=base.pdf.slice()
      self.postMessage({...base,pdf},[pdf.buffer])
    }else if(data.op==='retomar'&&!base){
      self.postMessage(await recuperarImpreso(data.modelo,new Uint8Array(data.bytes)))
    }else if(data.op==='gardar'&&base){
      const pdf=await gardarImpreso(base,data.valores,data.extras)
      self.postMessage({pdf},[pdf.buffer])
    }else throw Error('invalid')
  }catch(e){
    // Non trasladamos excepcións da biblioteca, que poden incluír respostas.
    const msg=['length','encoding','empty','size','signed','dynamic','layout'].includes(e.message)?e.message:'invalid'
    self.postMessage({error:msg,key:e.key})
  }
}
