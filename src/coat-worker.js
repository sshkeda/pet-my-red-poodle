import {expandMobile} from './mobile-coat.js'
import {coat} from './detail.js'
import {unpack} from './decode.js'
import {geometryBuffers,packGeometry,readGeometry} from './geometry-cache.js'

async function localFile(){
  const root=await navigator.storage.getDirectory()
  const file=await root.getFileHandle('sunny-coat.bin',{create:true})
  return file.createSyncAccessHandle()
}
self.onmessage=async ({data:{level}})=>{
  let handle,save
  try{
    const key=location.pathname+':'+level
    let data
    try{
      handle=await localFile()
      data=readGeometry(key,handle)
    }catch{}
    if(!data){
      if(level===.50){
        const response=await fetch(MOBILE_MODEL)
        if(!response.ok)throw Error('Mobile coat unavailable')
        const stream=response.body.pipeThrough(new DecompressionStream('gzip'))
        data=expandMobile(await new Response(stream).arrayBuffer())
      }else data=coat(level,await unpack())
      if(handle)try{save=packGeometry(key,data)}catch{}
    }
    self.postMessage(data,geometryBuffers(data))
    if(save)try{
      // Write the header last so interrupted writes cannot validate a partial cache.
      handle.truncate(0)
      if(handle.write(save.subarray(4),{at:4})===save.length-4){
        handle.write(save.subarray(0,4),{at:0})
      }
    }catch{}
  }catch(error){self.postMessage({error:String(error)})}
  finally{handle?.close();self.close()}
}
