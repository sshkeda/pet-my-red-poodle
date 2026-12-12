import {Vector3} from 'three/src/math/Vector3.js'
import {fromRoots} from './detail.js'

export function expandMobile(buffer){
 const n=new DataView(buffer).getUint32(0,true)
 const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,n)))
 const bytes=new Uint8Array(buffer,4+n),half=bytes.length/2
 let k=0
 function channel(count,write){
   let last=0
   for(let i=0;i<count;i++){
     const code=bytes[k]|bytes[k+half]<<8
     last=(last+((code>>>1)^-(code&1)))<<16>>16
     write(i,last);k++
   }
 }
 const body=[],fibers=[]
 for(const [name,n,hits,count,nRoots,state] of meta){
   // Decode directly into the order used for petting.
   const attrs={},remap=new Uint16Array(n)
   let sampled=0,rest=hits
   channel(n,(i,hit)=>remap[i]=hit?sampled++:rest++)
   for(const [key,scale] of [['position',320],['normal',127],['binds',1],['tint',256]]){
     const a=new Float32Array(n*3)
     for(let j=0;j<3;j++){
       const q=key==='binds'&&j===2?1024:scale
       channel(n,(i,value)=>a[remap[i]*3+j]=value/q)
     }
     attrs[key]=[a,3,false]
   }
   const index=new Uint16Array(count)
   for(let j=0;j<3;j++)channel(count/3,(i,value)=>index[3*i+j]=remap[value])
   body.push({name,attrs,hits,index:[index,1,false]})
   const roots=Array.from({length:nRoots},()=>({p:new Vector3(),n:new Vector3(),bind:new Vector3()}))
   for(const key of ['p','n','bind'])for(const axis of ['x','y','z']){
     const scale=key==='p'?512:key==='n'?512:axis==='z'?1024:1
     const offset=key==='p'&&axis==='y'?40:0
     channel(nRoots,(i,value)=>roots[i][key][axis]=value/scale+offset)
   }
   for(const root of roots)root.n.normalize()
   fibers.push(fromRoots(name,.50,roots,state))
 }
 if(k!==half)throw Error('Invalid phone mesh')
 return {body,fibers}
}
