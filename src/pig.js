import * as T from 'three'
import {V} from './rig.js'
const {abs}=Math
export function plush(){
 const pig=new T.Group(),head=new T.Group()
 head.scale.setScalar(1.13);head.position.set(0,6.1,.72);head.rotation.x=.09;pig.add(head)
 let seed=827
 const rng=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const pink=0xe2668a,panel=0xf698af,ink=0x29181f
 const fabric=color=>new T.MeshStandardMaterial({color,roughness:1})
 const velvet=fabric(panel),base=fabric(pink),black=fabric(ink)
 function oval(group,mat,x,y,z,a,b,c,power=1){
   const shape=new T.SphereGeometry(1,24,18),v=shape.attributes.position
   const round=q=>Math.sign(q)*Math.pow(abs(q),power)
   if(power!==1)for(let i=0;i<v.count;i++)v.setXYZ(i,round(v.getX(i)),round(v.getY(i)),round(v.getZ(i)))
   shape.computeVertexNormals()
   const m=new T.Mesh(shape,mat);m.position.set(x,y,z);m.scale.set(a,b,c);group.add(m)
   return m
 }
 function stitch(group,mat,points,thick){
   const curve=new T.CatmullRomCurve3(points)
   group.add(new T.Mesh(new T.TubeGeometry(curve,30,thick,7,false),mat))
 }
 function nap(group,areas,n){
   const geo=new T.CapsuleGeometry(.099,1,1,3),temp=new T.Object3D()
   const tufts=new T.InstancedMesh(geo,fabric(0xffffff),n)
   const up=V(0,1,0)
   let index=0
   for(const [surface,count,len,skip,color] of areas){
     surface.updateMatrix()
     const attr=surface.geometry.attributes.position
     const norm=surface.geometry.attributes.normal,ix=surface.geometry.index
     const normalMatrix=new T.Matrix3().getNormalMatrix(surface.matrix)
     for(let i=0;i<count;i++){
       const j=Math.floor(rng()*ix.count/3)*3
       let u=rng(),v=rng()
       if(u+v>1){u=1-u;v=1-v}
       const point=a=>V().fromBufferAttribute(a,ix.getX(j)).multiplyScalar(u)
        .addScaledVector(V().fromBufferAttribute(a,ix.getX(j+1)),v)
        .addScaledVector(V().fromBufferAttribute(a,ix.getX(j+2)),1-u-v)
       const p=point(attr).applyMatrix4(surface.matrix)
       if(skip(p))continue
       const normal=point(norm).applyNormalMatrix(normalMatrix)
       const dir=normal.clone().add(V(rng()-.5,rng()-.75,rng()-.5).multiplyScalar(.96)).normalize()
       const h=len*(.48+rng()*.69),thick=.81+rng()*.44
       temp.position.copy(p).addScaledVector(dir,.39*h)
       temp.scale.set(thick,h,thick);temp.quaternion.setFromUnitVectors(up,dir);temp.updateMatrix()
       tufts.setMatrixAt(index,temp.matrix)
       tufts.setColorAt(index++,new T.Color(color).multiplyScalar(.78+rng()*.34))
     }
   }
   tufts.count=index;group.add(tufts)
 }
 const body=oval(pig,base,0,-2.54,0,5.37,6.54,4.6,.95)
 oval(pig,velvet,0,-2.67,3.58,3.83,4.59,1.29,.95)
 const skull=oval(head,base,0,0,0,4.91,4.62,4.13,.87)
 oval(head,velvet,0,-.5,3.91,2.88,2.21,1.79,.88)
 for(const side of [-1,1]){
   oval(head,black,side*1.1,-.37,5.58,.25,.48,.16).rotation.z=.17*side
   stitch(head,black,[V(side*1.52,1.93,3.73),V(side*1.99,2.17,3.56),V(side*2.43,1.92,3.39)],.21)
   const ear=oval(head,velvet,side*4.64,2.74,.04,1.81,2.32,.92,.85)
   ear.rotation.z=-side*.85
   const fold=oval(head,fabric(0xde6184),side*4.94,2.86,.75,1.12,1.55,.51)
   fold.rotation.z=-side*.8
   const flap=oval(head,velvet,side*5.37,3.49,1.16,1.73,.84,.63)
   flap.rotation.z=side*.39
   const arm=oval(pig,velvet,side*5.25,-.56,1.74,1.77,1.92,1.58)
   arm.rotation.z=-side*.21
   oval(pig,velvet,side*3.52,-7.66,2.37,2.21,1.89,2.18).rotation.z=side*.43
 }
 stitch(head,black,[V(-.28,4.25,-.13),V(.35,5.31,-.24),V(1.71,5.74,-.22),V(1.03,5.02,-.21),V(.36,4.38,0)],.087)
 nap(pig,[[body,2500,.79,p=>p.z>2.9&&((p.x/3.47)**2+((p.y+2.67)/4.2)**2)<1,0xef789b]],2500)
 nap(head,[[skull,2100,.77,p=>p.z>2.35&&((p.y>1.38&&p.y<2.63&&abs(p.x)>1.1&&abs(p.x)<2.82)||(abs(p.x)<2.68&&abs(p.y+.5)<2.09)),0xf47da0]],2100)
 const root=new T.Group()
 root.add(pig)
 root.userData.head=head
 pig.matrixAutoUpdate=false
 root.userData.compress=(normal,depth,amount)=>{
   const m=pig.matrix
   if(!amount)m.identity()
   else{
     const n=normal.clone().applyQuaternion(root.quaternion.clone().invert())
     const stretch=1+.34*amount
     m.makeScale(stretch,stretch,stretch)
     const v=n.toArray()
     for(let i=0;i<3;i++)for(let j=0;j<3;j++)m.elements[4*i+j]-=1.34*amount*v[i]*v[j]
     m.setPosition(n.multiplyScalar(-depth*amount))
   }
   pig.matrixWorldNeedsUpdate=true
 }
 return root
}
