import * as T from 'three'
import {plush} from './pig.js'
import {V} from './rig.js'
const {PI,cos,sin}=Math

export async function toyModels(scene,yieldTask){
  const felt=new T.MeshStandardMaterial({color:0xc1db32,roughness:1})
  const ball=new T.Group(),ring=new T.Group()
  ball.add(new T.Mesh(new T.SphereGeometry(4.25,52,36),felt))
  const seam=[],filaments=[],tones=[]
  for(let i=0;i<200;i++){
    const a=i*2*PI/200,phi=.73*cos(2*a)
    seam.push(V(cos(a)*cos(phi),sin(phi),sin(a)*cos(phi)).multiplyScalar(4.225))
  }
  ball.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(seam,true),220,.155,8,true),
    new T.MeshStandardMaterial({color:0xfffee7,roughness:1})))
  for(let i=0;i<6400;i++){
    const p=V().randomDirection()
    filaments.push(...p.clone().multiplyScalar(4.23).toArray(),...p.multiplyScalar(4.27+Math.random()*.115).toArray())
    const c=new T.Color(0xcde73f).multiplyScalar(.58+.6*Math.random())
    tones.push(...c.toArray(),...c.toArray())
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(filaments,3))
  g.setAttribute('color',new T.Float32BufferAttribute(tones,3))
  ball.add(new T.LineSegments(g,new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.47})))
  ball.rotation.set(.38,.5,-.52)
  await yieldTask()
  for(let k=0;k<3;k++){
    const mat=new T.MeshStandardMaterial({color:[0x236eb2,0xf5e8cc,0x398ccc][k],roughness:1})
    const path=[]
    for(let i=0;i<640;i++){
      const a=2*PI*i/640,b=13*a+k*2*PI/3,r=6.68+.83*cos(b)
      path.push(V(r*cos(a),.83*sin(b),r*sin(a)))
    }
    const curve=new T.CatmullRomCurve3(path,true)
    ring.add(new T.Mesh(new T.TubeGeometry(curve,300,.946,8,true),mat))
    for(let j=0;j<4;j++){
      const line=path.map((v,i)=>{
        const a=i/640*2*PI,b=13*a+k*2*PI/3,d=b+(j-1.5)*.67+.12*sin(a*43)
        return v.clone().add(V(cos(a)*cos(d),sin(d),sin(a)*cos(d)).multiplyScalar(.937))
      })
      ring.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(line,true),240,.055,3,true),mat))
    }
  }
  await yieldTask()
  return [ball,ring,plush()].map((mesh,i)=>{
    scene.add(mesh)
    const radius=i===2?9.67:i?1.82:4.35
    return {mesh,radius,index:i,p:mesh.position,state:'rest'}
  })
}
