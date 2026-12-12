import {BufferGeometry,BufferAttribute,Mesh} from 'three'
import {coat} from './detail.js'
import {unpack} from './decode.js'

export async function loadCoat(dog,materials,level,source){
  let data=await source
  if(!data)data=coat(level,await unpack())
  const layers={}
  for(const [key,objects] of Object.entries(data)){
    layers[key]=objects.map(({attrs,index,name,hits})=>{
      const g=new BufferGeometry()
      g.setIndex(new BufferAttribute(...index))
      for(const [k,args] of Object.entries(attrs))g.setAttribute(k,new BufferAttribute(...args))
      const mesh=new Mesh(g,key==='body'?materials.skin:materials.hair)
      mesh.userData.hits=hits;mesh.name=name;mesh.frustumCulled=false;dog.add(mesh)
      return mesh
    })
  }
  return layers
}
