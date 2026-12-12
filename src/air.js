import {collider} from './drop.js'
import {impactKick} from './motion.js'

function contact(a,b){
  if(a.p.distanceToSquared(b.p)>28**2)return
  const A=collider(a),B=collider(b)
  let depth=0,normal
  for(const s of A.spheres)for(const t of B.spheres){
    const d=s.center.distanceTo(t.center)
    if(d>1e-6&&s.r+t.r-d>depth){
      depth=s.r+t.r-d
      normal=s.center.clone().sub(t.center).divideScalar(d)
    }
  }
  return normal
}

function advance(shot,fly,h,start,end){
  const {item}=shot
  const p=item.p.clone(),q=item.mesh.quaternion.clone()
  const hit=fly(shot,h,start,end,p,q)
  if(hit?.velocity)return {item,velocity:hit.velocity,spin:hit.spin}
  const velocity=item.p.clone().sub(p).divideScalar(h)
  const delta=item.mesh.quaternion.clone().multiply(q.invert())
  const spin=p.set(delta.x,delta.y,delta.z).multiplyScalar((delta.w<0?-2:2)/h)
  return {item,velocity,spin}
}

export function advanceFlights(flights,dt,fly,release,impact){
  if(flights.size<2||!dt){
    const first=flights.values().next().value
    if(!first)return
    const steps=Math.max(1,Math.ceil(dt*120))
    for(let k=0;k<steps&&flights.has(first.item);k++){
      fly(flights.get(first.item),dt/steps,k/steps,(k+1)/steps)
    }
    return
  }
  const steps=Math.ceil(dt*360),h=dt/steps
  for(let k=0;k<steps;k++){
    const air=[]
    for(const shot of flights.values()){
      const body=advance(shot,fly,h,k/steps,(k+1)/steps)
      if(shot.plan?shot.item.state==='flight':shot.age<shot.impact)air.push(body)
    }
    const changed=new Set()
    for(let i=0;i<air.length;i++)for(let j=i+1;j<air.length;j++){
      const a=air[i],b=air[j]
      const n=contact(a.item,b.item)
      if(!n)continue
      const speed=Math.min(12000,Math.floor(10*(b.velocity.dot(n)-a.velocity.dot(n))))
      if(speed<5)continue
      const kick=impactKick(speed)/10
      a.velocity.addScaledVector(n,kick)
      b.velocity.addScaledVector(n,-kick)
      changed.add(a);changed.add(b)
      impact(a.item,b.item,n,speed/10)
    }
    for(const body of changed)release(body.item,body.velocity,body.spin)
  }
}
