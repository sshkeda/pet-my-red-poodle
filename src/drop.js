import {confine} from './room.js'
import {Vector3,Quaternion} from 'three'
const V=(...a)=>new Vector3(...a)
const ring=Array.from({length:24},(_,i)=>{
  const a=i*Math.PI/12
  return [6.68*Math.cos(a),0,6.68*Math.sin(a),1.82]
})
const pig=[[0,-2.54,0,5.12],[0,-5.2,0,4.35],[0,6.1,.72,5.32],[0,5.1,5.2,2.25]]
for(const s of [-1,1]){
  pig.push([s*5.24,-.56,1.74,1.77],[s*3.52,-7.66,2.37,1.89],
    [s*5.6,9.7,1.2,1.94])
}
const ball=[[0,0,0,4.35]]
export const shape=index=>index===1?ring:index===2?pig:ball
const up=V(0,1,0)

export function collider(item){
  if(!item.index)return {item,center:item.p.clone(),extent:item.radius,spheres:[{center:item.p,r:item.radius}]}
  const spheres=shape(item.index).map(([x,y,z,r])=>({
    center:V(x,y,z).applyQuaternion(item.mesh.quaternion).add(item.p),r
  }))
  return {item,center:item.p.clone(),extent:item.index===1?8.5:14,spheres}
}
export function floorHeight(index,q){
  const v=V()
  let h=0
  for(const [x,y,z,r] of shape(index))h=Math.max(h,r-v.set(x,y,z).applyQuaternion(q).y)
  return h
}

const step=1/180
export function planDrop(item,velocity,spin,obstacles=[]){
  const p=item.p.clone(),q=item.mesh.quaternion.clone(),v=velocity.clone(),w=spin.clone()
  const rope=item.index===1,invI=1/(rope?24:43),bounce=rope?.19:.095
  const points=shape(item.index).map(([x,y,z,r])=>({local:V(x,y,z),r,arm:V()}))
  const axis=V(),u=V(),torque=V(),impulse=V(),dq=new Quaternion()
  const neighbors=obstacles.map(collider)
  const normal=V(),contact=V()
  const frames=[]
  function record(){
    confine(p,v)
    frames.push({p:p.clone(),q:q.clone()})
  }
  let impact,impactNormal,support,impactSpeed=0
  function collide(arm,n,restitution,i){
    u.crossVectors(w,arm).add(v)
    const closing=-u.dot(n)
    if(closing<=0)return
    if(impact===undefined){impact=i*step;impactSpeed=closing;impactNormal=n.clone()}
    const j=(1+(closing>32?restitution:0))*closing/(1+torque.crossVectors(arm,n).lengthSq()*invI)
    u.addScaledVector(n,closing)
    const friction=Math.min(.64*j/(u.length()+1e-8),1/(1+arm.lengthSq()*invI))
    impulse.copy(u).multiplyScalar(-friction).addScaledVector(n,j)
    v.add(impulse);w.addScaledVector(torque.crossVectors(arm,impulse),invI)
  }
  confine(p,v)
  p.y=Math.max(p.y,floorHeight(item.index,q))
  record()
  for(let i=1;i<=3/step;i++){
    p.addScaledVector(v,step);p.y-=.5*981*step*step;v.y-=981*step
    const speed=w.length()
    if(speed>1e-6)q.premultiply(dq.setFromAxisAngle(axis.copy(w).normalize(),speed*step)).normalize()
    let floor=0
    for(const {arm,local,r} of points){
      arm.copy(local).applyQuaternion(q);arm.y-=r
      floor=Math.max(floor,-arm.y)
    }
    support=null
    for(const other of neighbors){
      if(p.distanceToSquared(other.center)>(other.extent+14)**2)continue
      for(const {arm,r} of points)for(const sphere of other.spheres){
        normal.copy(p).add(arm).sub(sphere.center)
        normal.y+=r
        const reach=r+sphere.r
        if(normal.lengthSq()>=reach*reach)continue
        support=other
        const distance=normal.length()
        if(distance)normal.divideScalar(distance)
        else normal.copy(up)
        contact.copy(arm).addScaledVector(up,r).addScaledVector(normal,-r)
        p.addScaledVector(normal,Math.min(.9,reach-distance))
        collide(contact,normal,bounce,i)
      }
    }
    if(p.y<=floor){
      p.y=floor
      for(let pass=0;pass<3;pass++)for(const {arm} of points){
        if(p.y+arm.y<=.043)collide(arm,up,pass?0:bounce,i)
      }
    }
    if(support||p.y===floor){
      const drag=Math.exp(-(rope?5.8:12)*step)
      w.multiplyScalar(drag);v.x*=drag;v.z*=drag
    }
    record()
    if(rope&&!support&&p.y===floor&&floor<2.28&&v.length()<26&&w.length()<4){
      const normal=axis.set(0,1,0).applyQuaternion(q)
      const flat=dq.setFromUnitVectors(normal,V(0,Math.sign(normal.y),0)).multiply(q)
      const from=q.clone()
      for(let j=1;j<=24;j++){
        const f=j/24
        q.slerpQuaternions(from,flat,1-(1-f)**3)
        p.addScaledVector(v,step*(1-f)**2)
        p.y=floorHeight(item.index,q)
        record()
      }
      break
    }
    if((support||p.y===floor)&&i>=18&&i*step-impact>.1){
      const earlier=frames[i-18]
      if(p.distanceToSquared(earlier.p)<.045&&q.angleTo(earlier.q)<.045&&
         (!rope||support||floor<2.14)&&v.lengthSq()<100&&w.lengthSq()<2)break
    }
  }
  const end=frames.at(-1).p
  return {item,frames,age:0,impact,impactNormal,impactSpeed,support,end,duration:(frames.length-1)*step}
}

export function stepDrop(shot,dt){
  const {frames,item,duration}=shot
  shot.age=Math.min(duration,shot.age+dt)
  const t=shot.age/step,i=Math.min(frames.length-2,Math.floor(t))
  const a=frames[i],b=frames[i+1],f=Math.min(1,t-i)
  item.p.lerpVectors(a.p,b.p,f)
  item.mesh.quaternion.slerpQuaternions(a.q,b.q,f)
  item.p.y=Math.max(item.p.y,floorHeight(item.index,item.mesh.quaternion))
  return shot.age>=duration
}
