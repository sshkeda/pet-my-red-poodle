export function geometryBuffers(layers){
  const buffers=new Set()
  for(const list of Object.values(layers))for(const {attrs,index} of list){
    buffers.add(index[0].buffer)
    for(const [a] of Object.values(attrs))buffers.add(a.buffer)
  }
  return [...buffers]
}

const headerBytes=16384
const types={Float32Array,Uint16Array,Uint32Array,Int8Array,Uint8Array}
const align=n=>(n+3)&~3
export function packGeometry(key,data){
  let end=headerBytes
  const blocks=[]
  const header=JSON.stringify({key,data},(_,value)=>{
    if(!ArrayBuffer.isView(value))return value
    const at=end
    blocks.push([at,value])
    end+=align(value.byteLength)
    return {at,type:value.constructor.name,count:value.length}
  })
  const text=new TextEncoder().encode(header)
  if(text.length>headerBytes-4)throw Error('Geometry header too large')
  const result=new Uint8Array(end)
  new DataView(result.buffer).setUint32(0,text.length,true)
  result.set(text,4)
  for(const [at,a] of blocks)result.set(new Uint8Array(a.buffer,a.byteOffset,a.byteLength),at)
  return result
}
export function readGeometry(key,handle){
  const n=handle.getSize()
  if(n<headerBytes||n>40*1024*1024)return
  const header=new Uint8Array(headerBytes)
  if(handle.read(header,{at:0})!==headerBytes)return
  const length=new DataView(header.buffer).getUint32(0,true)
  if(length>headerBytes-4)return
  const {key:stored,data}=JSON.parse(new TextDecoder().decode(header.subarray(4,4+length)))
  if(stored!==key)return
  const bytes=new ArrayBuffer(n)
  if(handle.read(new Uint8Array(bytes,headerBytes),{at:headerBytes})!==n-headerBytes)return
  for(const layer of [data.body,data.fibers]){
    if(layer.length!==10)return
    for(const {attrs,index} of layer)for(const binding of [index,...Object.values(attrs)]){
      const {at,type,count}=binding[0]
      binding[0]=new types[type](bytes,at,count)
    }
  }
  return data
}
