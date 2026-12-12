// Positions in centimetres, time in seconds.
import {Vector3} from 'three'
import {confine,wallHit} from './room.js'
import {rebound,ballRules} from './motion.js'
const gravity=981, rollingDrag=101
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
export function advance(table,state,event){
  const next=table[state]?.[event]
  if(!next)throw Error('Invalid motion transition: '+state+' / '+event)
  return next
}
export function ballEvent(item,event){
  item.state=advance(ballRules,item.state,event)
}

export function gesture(hold,now,height){
  if(!hold)return {tap:true}
  const {samples,dx,dy}=hold
  if(Math.hypot(dx,dy)<9&&now-hold.down<320)return {tap:true}
  const last=samples.at(-1)
  if(!last||now-last.t>165)return {drop:true}
  let i=samples.length-1
  while(i>0&&last.t-samples[i-1].t<=115)i--
  const first=samples[i===samples.length-1&&i>0?i-1:i]
  const movement=Math.max(28,last.t-first.t)
  const travel=Math.hypot(last.x-first.x,last.y-first.y)
  if(now-last.t>115&&travel<height*movement*.001)return {drop:true}
  const elapsed=Math.max(28,Math.min(180,now-first.t))/1000
  const x=(last.x-first.x)/height/elapsed,y=(last.y-first.y)/height/elapsed
  const magnitude=Math.hypot(x,y)
  if(magnitude<.07)return {drop:true}
  return {x,y,speed:clamp(27+104*magnitude,25,215),lift:clamp(26+65*magnitude-35*y,-35,245)}
}

export function planBall(position,radius,velocity,origin,obstacles=[]){
  const start=position.clone()
  confine(start)
  start.y=Math.max(start.y,radius)
  const direction=velocity.clone().setY(0)
  let speed=direction.length()
  if(speed>0)direction.normalize()
  const vertical=clamp(velocity.y,-280,260)
  const arcs=[]
  let y=start.y-radius,vy=vertical,ratio=1,linear=0,duration=0
  for(let i=0;i<6;i++){
    const impact=Math.sqrt(vy*vy+2*gravity*y)
    const t=(vy+impact)/gravity
    const mm=Math.min(6500,i?Math.round(impact*10):Math.floor(impact*10))
    const next=rebound(mm)/10
    arcs.push({start:duration,t,y,vy,ratio,offset:linear})
    duration+=t;linear+=ratio*t
    ratio*=clamp(.86-impact*.00064,.65,.84)
    if(!next)break
    y=0;vy=next
  }
  speed=Math.min(speed,215)
  const rollSpeed=speed*ratio,rollTime=rollSpeed/rollingDrag
  const distance=speed*linear+.5*rollSpeed*rollTime
  const end=start.clone().addScaledVector(direction,distance).setY(radius)
  const plan={start,end,direction,radius,arcs,speed,linear,rollSpeed,rollTime,duration:duration+rollTime,land:duration}
  let hit=null
  for(const other of obstacles){
    const diff=other.p.clone().sub(start).setY(0)
    const reach=radius+other.width,along=diff.dot(direction)
    const disc=reach*reach-diff.lengthSq()+along*along
    if(disc<=0)continue
    const entry=along-Math.sqrt(disc)
    if(entry<=0||entry>=distance||hit&&entry>=hit.entry)continue
    let lo=0,hi=plan.duration
    for(let i=0;i<18;i++){
      const t=(lo+hi)/2
      const point=sampleBall(plan,t).p.sub(start)
      if(point.dot(direction)<entry)lo=t
      else hi=t
    }
    if(sampleBall(plan,hi).p.y>other.height+radius)continue
    const normal=direction.clone().multiplyScalar(entry).sub(diff).normalize()
    const reflected=direction.clone().addScaledVector(normal,-1.49*normal.dot(direction)).multiplyScalar(.76)
    const contact=start.clone().addScaledVector(direction,entry).setY(radius)
    hit={entry,contact,reflected}
  }
  plan.hit=hit??undefined
  const path=hit?.reflected??direction,offset=hit?.entry??0,from=hit?.contact??start
  const wall=wallHit(from,path,distance-offset)
  if(wall){wall.entry+=offset;plan.wall=wall}
  plan.end.copy(sampleBall(plan,plan.duration).p)
  return plan
}

export function sampleBall(plan,age){
  const {arcs,speed,land,radius,start,direction,rollSpeed,rollTime}=plan
  const time=clamp(age,0,plan.duration)
  let distance=0,height=0,index=0,angle=0
  for(const a of arcs){
    const t=clamp(time-a.start,0,a.t)
    distance=(a.offset+a.ratio*t)*speed
    angle+=speed*a.ratio*t/radius*(.28+.72*index/arcs.length)
    if(time<a.start+a.t){
      height=Math.max(0,a.y+a.vy*t-.5*gravity*t*t)
      break
    }
    index++
  }
  if(time>=land){
    const t=Math.min(rollTime,time-land)
    const rolled=t*(rollSpeed-.5*rollingDrag*t)
    distance+=rolled;angle+=rolled/radius
  }
  const p=start.clone().addScaledVector(direction,distance).setY(radius+height)
  const hit=plan.wall&&distance>=plan.wall.entry?plan.wall:plan.hit
  if(hit&&distance>=hit.entry){
    const {contact,reflected,entry}=hit
    p.copy(contact).addScaledVector(reflected,distance-entry).setY(radius+height)
  }
  confine(p)
  return {p,angle,index,done:time>=plan.duration}
}
export function launchBall(item,velocity,origin,flights,event,obstacles=[]){
  ballEvent(item,event)
  const plan=planBall(item.p,item.radius,velocity,origin,obstacles)
  item.destination=plan.end
  const axis=new Vector3(0,1,0).cross(plan.direction).normalize()
  flights.set(item,{item,plan,axis,age:0,index:0,initial:item.mesh.quaternion.clone()})
}
export function stepBall(shot,dt){
  const {item,plan,axis}=shot
  const sample=sampleBall(plan,shot.age+=dt)
  while(shot.index<sample.index){
    ++shot.index
    ballEvent(item,shot.index===plan.arcs.length?'ground':'bounce')
  }
  item.p.copy(sample.p)
  if(axis.lengthSq()>.5)item.mesh.quaternion.copy(shot.initial).premultiply(
    item.mesh.quaternion.clone().setFromAxisAngle(axis,sample.angle))
  if(sample.done)ballEvent(item,'stop')
  return sample.done
}
