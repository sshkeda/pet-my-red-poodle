import * as T from 'three'
import {V,bones,smooth,mix} from './rig.js'

export function tongue(scene,dog){
 const geom=new T.BufferGeometry(), rings=22, sides=16, index=[]
 const pos=new T.BufferAttribute(new Float32Array((rings+1)*sides*3),3)
 const tint=new T.BufferAttribute(new Float32Array((rings+1)*sides*3),3)
 for(let i=0;i<=rings;i++)for(let j=0;j<sides;j++){
   const a=i*sides+j,b=i*sides+(j+1)%sides
   if(i<rings)index.push(a,b,a+sides,b,b+sides,a+sides)
   const color=new T.Color(0xe68590).multiplyScalar((j===4?.79:1)*mix(.4,1,smooth(i/12)))
   tint.setXYZ(a,color.r,color.g,color.b)
 }
 geom.setAttribute('position',pos);geom.setAttribute('color',tint);geom.setIndex(index)
 const mesh=new T.Mesh(geom,new T.MeshStandardMaterial({vertexColors:true,roughness:.39,side:T.DoubleSide}))
 mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh)
 function at(b,x,y,z){return V(x,y,z).applyMatrix4(bones[b]).applyMatrix4(dog.matrixWorld)}
 return (extension,ray)=>{
   mesh.visible=extension>.004
   if(!mesh.visible)return
   const start=at(3,0,60,43),lip=at(3,0,60.2,49.96),nose=at(2,0,61,52.41)
   const right=at(2,1,61,52.41).sub(nose).normalize(),up=at(2,0,62,52.41).sub(nose).normalize()
   const out=right.clone().cross(up)
   const chin=lip.clone().addScaledVector(out,4.7).addScaledVector(up,-1.3)
   const target=ray.at(ray.origin.distanceTo(nose)-5,V())
   const offset=target.sub(nose).addScaledVector(up,1.5)
   const reach=nose.clone().addScaledVector(out,4.4)
    .addScaledVector(right,T.MathUtils.clamp(offset.dot(right),-4.8,4.8))
    .addScaledVector(up,T.MathUtils.clamp(offset.dot(up),-6,4.4))
   const end=lip.clone().lerp(chin,.42).lerp(reach,extension)
   const ctrl=chin.clone().addScaledVector(out,extension*1.6)
   const arc=new T.CubicBezierCurve3(start,lip,ctrl,end)
   for(let i=0;i<=rings;i++){
    const t=i/rings,mid=arc.getPoint(t),tangent=arc.getTangent(t)
    const normal=tangent.clone().cross(right).normalize(),across=normal.clone().cross(tangent)
    const cap=Math.sqrt(1-Math.pow(Math.max(0,(t-.78)/.22),2))
    for(let j=0;j<sides;j++){
     const a=Math.PI*2*j/sides
     const p=mid.clone().addScaledVector(across,Math.cos(a)*(1.89+.3*t)*cap)
       .addScaledVector(normal,(.65*Math.sin(a)-(j===4?.14:0))*cap)
     pos.setXYZ(i*sides+j,...p.toArray())
    }
   }
   pos.needsUpdate=true;geom.computeVertexNormals()
 }
}
