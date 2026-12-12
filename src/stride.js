import {canLift} from './motion.js'
import {clearStep} from './navigation.js'
import {legs} from './decode.js'
import {smooth,V} from './rig.js'
import {beat,span,height,liftAt} from './patterns.js'
const {sin,cos,max,min,abs,atan2}=Math
const yaw=(v,a)=>V(cos(a)*v.x+sin(a)*v.z,v.y,cos(a)*v.z-sin(a)*v.x)
const wrap=a=>atan2(sin(a),cos(a))
export class Footfalls{
 constructor(){
  this.paws=legs.map((leg,i)=>{
   const rest=V(...leg[3]);rest.z+=i%2?.85:-.85
   return {rest,local:rest.clone(),world:V(),lift:0,swing:0,angle:0,progress:1}
  })
  this.reset()
 }
 reset(){this.yawRate=0;this.ready=false;this.active=false;this.settling=false;this.phase=0;this.trot=0;this.run=0;this.prev=V();this.heading=0}
 turnStep(requested,forwardStep,dt){
   if(!this.ready||!requested||!dt){this.yawRate=0;return requested}
   const sign=Math.sign(requested),accel=17
   let rate=min(abs(requested)/dt,max(0,sign*this.yawRate)+accel*dt)
   for(let i=0;i<4;i++){
     const paw=this.paws[i]
     if(paw.progress<1)continue
     const side=i%2?1:-1,x=paw.local.x*side
     const lever=side*(forwardStep*.5-paw.local.z)*sign
     if(abs(lever)<.001)continue
     const room=max(0,lever>0?19.9-x:x-3.5)/abs(lever)
     const halfStep=accel*dt*.5
     rate=min(rate,Math.sqrt(2*accel*room+halfStep**2)-halfStep)
   }
   this.yawRate=sign*rate
   return this.yawRate*dt
 }
 update(dt,root,heading,speed,turn,resting,objects=[]){
  this.landings=0
  this.objects=objects
  let steps=max(1,Math.ceil(dt*120)),delta=wrap(heading-this.heading)
  if(!this.ready){this.prev.copy(root);this.heading=heading;delta=0}
  for(let j=1;j<=steps;j++)this.advance(dt/steps,this.prev.clone().lerp(root,j/steps),this.heading+delta*j/steps,speed,turn,resting)
  this.prev.copy(root);this.heading=heading
  return this.paws
 }
 advance(dt,root,heading,speed,turn,resting){
  const pivot=smooth((abs(turn)-.38)/2.16)
  const active=!resting&&(speed>1.5||abs(turn)>.12)
  const starting=active&&!this.active
  this.active=active
  const braking=speed<(this.speed||0)-dt*55
  this.speed=speed
  const wanted=active&&braking&&speed>54?this.trot:smooth((speed-54)/39)*(1-pivot*.88)
  const runTarget=smooth((speed-84)/39)*(1-pivot*.86)
  this.run+=max(-dt*3.7,min(dt*4.1,runTarget-this.run))
  this.trot+=max(-dt*3.2,min(dt*3.2,wanted-this.trot))
  this.age=starting?0:(this.age||0)+dt
  const base=max(1.12+.77*this.trot,speed/span(this.trot,this.run),abs(turn)*.96,1.92*(1-smooth((this.age-.10)/.27)))
  this.tempo=max(base,(this.tempo||0)-dt*5.1)
  const cadence=min(3.85,this.tempo)
  if(starting){
   this.phase=beat(0,0,this.trot,this.run,pivot).stance-(turn>0?.5:0)-.0001
   for(const a of this.paws)a.pending=false
  }
  if(active)this.phase=(this.phase+cadence*dt)%1
  let returnFoot=-1,largest=.46
  if(!resting&&!active&&!this.paws.some(a=>a.progress<1)){
   this.paws.forEach((a,i)=>{
    const error=clearStep(yaw(a.rest,heading).add(root),root,this.objects).distanceTo(a.world)
    if(error>largest){returnFoot=i;largest=error}
   })
  }
  for(let i=0;i<4;i++){
   const a=this.paws[i],opposite=this.paws[i^1],side=i%2?1:-1,rear=i>=2
   const neutral=yaw(a.rest,heading).add(root)
   const {f,stance}=beat(i,this.phase,this.trot,this.run,pivot)
   if(!this.ready||resting){
    a.world.copy(neutral);a.heading=heading;a.progress=1;a.lift=a.angle=a.swing=0;a.local.copy(a.rest);a.pending=false;a.last=f-stance
    continue
   }
   const phase=f-stance
   if(starting)a.last=phase-cadence*dt
   if(active&&phase>=0&&a.last<0)a.pending=true
   if(!active||phase<0)a.pending=false
   const crossing=-side*a.local.z*turn
   const limit=crossing>0?19.9-a.local.x*side:a.local.x*side-3.5
   if(active&&abs(turn)>.7&&limit<1.25&&a.progress>=1&&opposite.progress>=1)a.pending=true
   a.last=phase
   if(canLift(a.progress>=1,opposite.progress>=1,a.pending,returnFoot===i)){
    a.start=a.world.clone();a.startHeading=a.heading;a.progress=0
    a.goal=a.world.clone();a.gHeading=a.heading;a.recenter=!active;a.pending=false
    a.duration=active?(1-stance)/cadence:.18
    a.strength=active?min(1,.24+max(speed,abs(turn)*16)/81):min(.62,.17+largest*.04)
   }
   if(a.progress<1){
    const old=a.progress
    const duration=active&&!a.recenter?max(.122,(1-stance)/cadence):min(a.duration,.18)
    const planned=phase>=0?phase/(1-stance):old>.58?1:0
    const catchUp=active&&!a.recenter&&this.trot>.05&&!pivot
      ?min(2.1*dt,max(0,planned-old)):0
    const u=a.progress=min(1,old+dt/duration+catchUp)
    const remain=(1-u)*duration
    let future=remain+stance*.49/cadence
    let angle=heading+max(-.71,min(.71,turn*future))
    const arc=wrap(angle-heading)
    let target=yaw(a.rest.clone().add(V(side*pivot*3.38,0,0)),angle).add(root)
    target.addScaledVector(yaw(V(0,0,1),heading+arc*.5),speed*future)
    if(!active||a.recenter){target=neutral;angle=heading}
    clearStep(target,root,this.objects)
    let follow=1-smooth((u-.56)/.44)
    if(!old)a.goal.copy(target)
    else{
      let adjust=target.clone().sub(a.goal)
      a.goal.addScaledVector(adjust,follow*min(1,dt*(310-200*u)/max(.0001,adjust.length())))
    }
    a.gHeading+=wrap(angle-a.gHeading)*follow
    a.swing=u;a.lift=liftAt(u,rear)*a.strength

    a.world.lerpVectors(a.start,a.goal,smooth(u))
    a.world.y=3.1+height(rear,this.trot,this.run)*a.lift
    let reach=yaw(a.world.clone().sub(root),-heading)
    reach.x=side*max(3.4,min(18.2,reach.x*side))+side*a.lift*.56
    let z=reach.z-a.rest.z
    if(rear?z>14:z< -14)z=(rear?1:-1)*(14+4.3*Math.tanh((abs(z)-14)/4.3))
    reach.z=a.rest.z+max(-22,min(21.6,z))
    a.world.copy(yaw(reach,heading)).add(root)
    clearStep(a.world,root,this.objects)
    a.heading=a.startHeading+wrap(a.gHeading-a.startHeading)*smooth(u)
    if(u===1){a.swing=a.lift=0;this.landings|=1<<i}
   }
   a.local.copy(yaw(a.world.clone().sub(root),-heading))
   if(a.local.x*side<3.1||a.local.x*side>20.4){
    a.local.x=side*max(3.1,min(20.4,a.local.x*side))
    a.world.copy(yaw(a.local,heading)).add(root)
   }
   a.angle=max(-.36,min(.36,wrap(a.heading-heading)))
  }
  this.settling=this.paws.some(a=>a.progress<1)
  this.ready=true
 }
}
