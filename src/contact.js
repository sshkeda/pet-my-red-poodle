import {shape,floorHeight} from './drop.js'
import {V,bones} from './rig.js'
import {legs} from './decode.js'
import {confine} from './room.js'

export function dogContacts(){
  const parts=[]
  function add(bone,x,y,z,r){
    parts.push({bone,mouth:bone===3||bone===2&&z>=38,bind:V(x,y,z),r,prev:V(),now:V()})
  }
  for(const z of [21,12,4,-4])add(0,0,46,z,z>5?11:9.6)
  add(0,0,40,15,7)
  add(23,0,47,-12,9)
  add(23,0,47,-22,10.5)
  add(23,0,47,-27,8)
  add(1,0,54,24,8)
  add(1,0,60,28,8)
  add(2,0,66,32,8)
  add(2,0,65,38,6)
  add(2,0,63,43,4.7)
  add(2,0,63,48.5,3.7)
  add(3,0,59,40,3.3)
  add(3,0,59,46,2.6)
  add(4,-8,60,32,3.7)
  add(5,8,60,32,3.7)
  add(6,0,49,-35,3)
  for(let y=45;y>=33;y-=4)add(6,0,y,-36,3)
  legs.forEach((points,i)=>{
    const base=7+i*4
    const radii=i<2?[4.2,2.9,2.8]:[6.1,3.8,3]
    for(let j=0;j<3;j++){
      const a=V(...points[j]),b=V(...points[j+1])
      const count=Math.ceil(a.distanceTo(b)/4.5)
      for(let k=0;k<count;k++)add(base+j,...a.clone().lerp(b,k/count),radii[j])
    }
    const [x,y,z]=points[3]
    add(base+3,x,y,z,3.4)
    add(base+3,x,y,z+3,3.1)
  })
  let ready=false
  function update(world){
    for(const s of parts){
      s.prev.copy(s.now)
      s.now.copy(s.bind).applyMatrix4(bones[s.bone]).applyMatrix4(world)
      if(!ready)s.prev.copy(s.now)
    }
    ready=true
  }

  const models=[0,1,2].map(index=>shape(index).map(([x,y,z,r])=>({
    local:V(x,y,z),r,a:V(),b:V()
  })))
  const offset=V(),travel=V(),motion=V(),relative=V(),delta=V()
  // Each probe traces a segment relative to a moving bone over this substep.
  function sweep(item,from,rotation,start,end,gripping){
    const {p,mesh,index}=item,model=models[index]
    const extent=index===2?14:index?8.5:item.radius
    let first=Infinity,hit,prepared=false
    for(const part of parts){
      if(gripping===true&&part.mouth)continue
      motion.subVectors(part.now,part.prev)
      relative.subVectors(from,part.prev).addScaledVector(motion,-start)
      delta.subVectors(p,from).addScaledVector(motion,start-end)
      const t=Math.min(1,Math.max(0,-relative.dot(delta)/(delta.lengthSq()+1e-12)))
      if(offset.copy(relative).addScaledVector(delta,t).lengthSq()>(extent+part.r)**2)continue
      if(!prepared){
        for(const probe of model){
          probe.a.copy(probe.local).applyQuaternion(rotation)
          probe.b.copy(probe.local).applyQuaternion(mesh.quaternion)
        }
        prepared=true
      }
      for(const {a,b,r} of model){
        offset.copy(relative).add(a)
        travel.copy(delta).add(b).sub(a)
        const dot=offset.dot(travel),reach=part.r+r
        const gap=offset.lengthSq()-reach**2
        // Let a released grip clear its existing jaw contacts. New hits still count.
        if(part.mouth&&gripping==='release'&&gap<0)continue
        if(dot>=0&&gap>=-.02)continue
        const disc=dot*dot-gap*travel.lengthSq()
        if(disc<0)continue
        const time=gap<=0?0:gap/(Math.sqrt(disc)-dot)
        if(time>1||time>=first)continue
        const normal=offset.clone().addScaledVector(travel,time)
        if(normal.lengthSq()<1e-9)normal.copy(travel).negate()
        if(!normal.lengthSq())normal.set(1,0,0)
        normal.normalize()
        first=time
        hit={time,normal,part,b,r}
      }
    }
    return hit
  }

  function separate(item,hit,end){
    const {part,normal,b,r}=hit
    const floor=item.index?floorHeight(item.index,item.mesh.quaternion):item.radius
    const reach=part.r+r+.05
    const center=part.prev.clone().lerp(part.now,end)
    const diff=item.p.clone().add(b).sub(center)
    if(center.y+reach*normal.y-b.y<floor){
      normal.setY(0).normalize()
      if(!normal.lengthSq())normal.set(1,0,0)
      const h=floor+b.y-center.y
      const distance=Math.sqrt(Math.max(0,reach*reach-h*h))
      item.p.addScaledVector(normal,Math.max(0,distance-diff.dot(normal)))
    }else item.p.addScaledVector(normal,Math.max(0,reach-diff.dot(normal)))
    item.p.y=Math.max(floor,item.p.y)
    confine(item.p)
  }

  function constrain(item,gripping=false,end=1){
    for(let i=0;i<6;i++){
      const hit=sweep(item,item.p,item.mesh.quaternion,end,end,gripping)
      if(!hit)break
      separate(item,hit,end)
    }
  }
  function drag(camera,item){
    const hit=sweep(item,camera,item.mesh.quaternion,1,1,false)
    if(hit)item.p.lerp(camera,1-hit.time)
    confine(item.p)
    constrain(item)
  }
  function deflect(item,from,rotation,dt,start,end,gripping=false){
    const hit=sweep(item,from,rotation,start,end,gripping)
    if(!hit)return
    const {normal,part,b,r}=hit
    const surface=part.now.clone().sub(part.prev).multiplyScalar((end-start)/dt).clampLength(0,155)
    const velocity=item.p.clone().sub(from).divideScalar(dt)
    const q=item.mesh.quaternion.clone().multiply(rotation.clone().invert())
    const spin=item.index?V(q.x,q.y,q.z).multiplyScalar((q.w<0?-2:2)/dt):V()
    item.p.lerp(from,1-hit.time)
    separate(item,hit,end)
    constrain(item,gripping,end)
    const arm=b.clone().addScaledVector(normal,-r)
    const relative=V().crossVectors(spin,arm).add(velocity).sub(surface)
    const speed=Math.max(0,-relative.dot(normal))
    const invI=item.index===2?1/43:item.index?1/24:0
    const bounce=item.index===2?.07:item.index?.18:.37
    const j=(1+(speed>22?bounce:0))*speed/(1+V().crossVectors(arm,normal).lengthSq()*invI)
    const tangent=relative.addScaledVector(normal,speed)
    const friction=Math.min(.53*j/(tangent.length()+1e-8),.45/(1+arm.lengthSq()*invI))
    const impulse=tangent.multiplyScalar(-friction).addScaledVector(normal,j)
    velocity.add(impulse)
    spin.addScaledVector(V().crossVectors(arm,impulse),invI).clampLength(0,24)
    if(item.p.y<=item.radius&&velocity.y<0)velocity.y=0
    confine(item.p,velocity)
    return {velocity,spin,normal,speed}
  }
  return {update,drag,constrain,deflect}
}
