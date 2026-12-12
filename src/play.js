import {dogContacts} from './contact.js'
import {advanceFlights} from './air.js'
import {confine,boundary} from './room.js'
import * as T from 'three'
import {launchBall,stepBall,gesture,ballEvent} from './ball.js'
import {planDrop,stepDrop,floorHeight} from './drop.js'
import {FetchQueue,releaseKind} from './motion.js'
import {effect} from './voice.js'
import {V,smooth,clip} from './rig.js'
const {cos,sin,max,min,exp}=Math
const bound=(x,a,b)=>min(b,max(a,x))
const up=V(0,1,0)
export function playground(canvas,camera,dog,hand,project,toys,view,currentFetch,claimToy){
 let az=0,el=.188,zoom=1,targetAz=0,targetEl=el,targetZoom=1
 let azRate=0,elRate=0
 let drag=null,pinch=0,ignoreUntil=0,lastGround=null
 const fingers=new Map(),holds=new Map(),flights=new Map(),requests=new FetchQueue()
 const heldBy=item=>item.pointer!=null
 const resting=item=>!heldBy(item)&&!flights.has(item)&&!(item===play.active&&currentFetch().carry)
 const busy=item=>heldBy(item)||flights.has(item)||item===play.active||requests.waiting.includes(item)
 const contacts=dogContacts()
 let squeeze=-8,clock=0,lastHit=-1
 function pigNoise(bite=false){
   if(clock-squeeze<.32)return
   squeeze=clock
   effect(bite?'bite':'squeak',bite?.085:.111)
 }
 function releaseToy(item,velocity,spin=V()){
   item.placed=true
   const neighbors=toys.filter(t=>t!==item&&resting(t))
   if(!item.index){
     const obstacles=neighbors.map(t=>({p:t.p,width:t.index===2?(t.placed?10:6):8.5,height:t.index===2?t.p.y+10:3.4}))
     launchBall(item,velocity,play.origin??dog.position,flights,item.state==='flight'?'bounce':item.state==='mouth'?'drop':'toss',obstacles)
     return
   }
   const shot=planDrop(item,velocity,spin,neighbors)
   item.support=shot.support
   item.destination=shot.end
   flights.set(item,shot)
 }
 function letGo(item,velocity,spin){
   releaseToy(item,velocity,spin)
   flights.get(item).leavingMouth=true
 }
 function offerAngle(item){
   const preferred=[-.99,-.11,.81][item.index]
   const headings=[preferred,-.58,.02,.48,-1.02,.95,-.29,.27]
   for(const offset of headings){
     const angle=az+offset
     const spot=play.origin.clone().add(V(sin(angle)*50,0,cos(angle)*50))
     if(Math.hypot(spot.x,spot.z)>boundary-14)continue
     if(!toys.some(t=>t!==item&&Math.hypot(t.p.x-spot.x,t.p.z-spot.z)<24))return angle
   }
   return Math.atan2(-play.origin.x,-play.origin.z)
 }
 const play={releaseToy,letGo,offerAngle,pigNoise,toys,az,el,zoom,flights,requests,holds,held:null,orbit:false,hover:null,tap:null,
   get active(){return currentFetch()?.item??null}
 }
 function magnify(factor){
   targetZoom=bound(targetZoom*factor,.38,1.65)
 }
 const distance=()=>{const [a,b]=Array.from(fingers.values());return Math.hypot(a.x-b.x,a.y-b.y)}
 function find(x,y){
   let found=null,score=Infinity
   for(const item of toys){
     const inMouth=item===play.active&&currentFetch().carry
     if((inMouth&&item.index!==0)||heldBy(item))continue
     let v=project(item.p)
     if(item.index===2){
       const a=project(item.mesh.localToWorld(V(0,-6,0))),b=project(item.mesh.localToWorld(V(0,7,0)))
       const dx=b.x-a.x,dy=b.y-a.y
       const t=clip(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy+.01))
       v={x:a.x+dx*t,y:a.y+dy*t}
     }
     const r=max(24,(item.index?9:5.2)*view.innerHeight*2*camera.zoom/camera.position.distanceTo(item.p))
     const d=Math.hypot(x-v.x,y-v.y)/r
     if(d>1||d>=score)continue
     const h=hand.hit(x,y)
     if(h&&!(inMouth&&['head','ear','nose'].includes(h.part))&&camera.position.distanceTo(h.pos)<camera.position.distanceTo(item.p)-4)continue
     found=item;score=d
   }
   return found
 }
 function home(item){
   const aspect=view.innerWidth/view.innerHeight
   const [x,z]=(aspect<.88?[[-32,56],[-9,65],[20.6,59]]:aspect<1.27?[[-43,37],[-7,57],[29,49]]:[[-54,23],[-26,52],[49,30]])[item.index]
   return dog.position.clone().add(V(x,item.radius,z))
 }
 function restore(item){
   if(!item.index)ballEvent(item,'reset')
   item.placed=false
   item.p.copy(home(item))
   if(item.index)item.mesh.rotation.set(item.index===2?-.17:0,item.index===2?-.36:0,0,'YXZ')
 }
 function resetItems(){
   for(const item of toys)if(!busy(item))restore(item)
 }
 resetItems()
 view.addEventListener('resize',()=>{for(const item of toys)if(!busy(item)&&!item.placed)restore(item)})
 function dragToy(hold,e){
   hold.clientX=e.clientX;hold.clientY=e.clientY
   const ray=hand.pointRay(e.clientX,e.clientY)
   const p=ray.at(hold.depth,V()).add(hold.offset)
   confine(p)
   p.y=min(p.y,130)
   hold.dx=e.clientX-hold.x;hold.dy=e.clientY-hold.y
   const {item}=hold
   const amount=smooth(Math.hypot(hold.dx,hold.dy)/65)
   if(item.index){
     const target=new T.Quaternion().setFromEuler(item.index===1
       ?new T.Euler(-smooth((p.y-2)/12)*1.1,hold.dx*.017,0)
       :new T.Euler(-.17+smooth((p.y-9.67)/13)*.15,-.36+(az+.36)*smooth((p.y-9.67)/13),-.1,'YXZ'))
     item.mesh.quaternion.slerpQuaternions(hold.rotation,target,amount)
   }
   p.y=max(p.y,item.index?floorHeight(item.index,item.mesh.quaternion):item.radius)
   item.p.copy(p)
   if(hold.dx||hold.dy)contacts.drag(camera.position,item)
   else contacts.constrain(item)
   if(e!==hold){
     hold.samples.push({x:e.clientX,y:e.clientY,t:e.timeStamp})
     while(hold.samples.length>2&&e.timeStamp-hold.samples[0].t>150)hold.samples.shift()
   }
 }
 function toss(item,release){
   if(!play.active&&!requests.waiting.length)play.origin=dog.position.clone().clampLength(0,105)
   const velocity=V()
   if(release.tap){
     const right=V(cos(az),0,-sin(az))
     const side=item.p.clone().sub(play.origin).dot(right)>0?-1:1
     velocity.set(side*167,196,item.index?-85:52)
   }else if(!release.drop){
     velocity.set(release.x,0,release.y*.81).normalize().multiplyScalar(release.speed)
     velocity.y=release.lift
   }
   velocity.applyAxisAngle(up,az)
   const spin=V().crossVectors(up,velocity).multiplyScalar(1/18)
   releaseToy(item,velocity,spin)
   requests.add(item)
 }
 function cancelHold(item){
   item.pointer=null
   releaseToy(item,V())
 }
 let crush
 function compress(normal,speed,depth){
   crush={normal,speed,depth,at:clock}
 }
 function inAir(a,b,n,speed){
   if(a.index===2||b.index===2)compress(a.index===2?n:n.negate(),speed,4)
   if(speed>22)effect(a.index===2||b.index===2?'plush':'rope',min(.105,speed*.00047))
 }
 function rebound(item,hit){
   if(!item.index&&item.state==='roll')ballEvent(item,'stop')
   releaseToy(item,hit.velocity,hit.spin)
   if(hit.speed>45&&clock-lastHit>.12){
     lastHit=clock
     if(item.index===2)compress(hit.normal,hit.speed,4)
     effect(item.index===1?'rope':'plush',min(.085,hit.speed*.00038))
   }
 }
 function fly(shot,dt,start,end,from=shot.item.p.clone(),rotation=shot.item.mesh.quaternion.clone()){
   const {item}=shot
   const before=shot.plan?shot.index:shot.age
   const done=shot.plan?stepBall(shot,dt):stepDrop(shot,dt)
   const exiting=shot.leavingMouth&&shot.age<.16
   const hit=dt&&contacts.deflect(item,from,rotation,dt,start,end,exiting?'release':false)
   if(hit){
     rebound(item,hit)
     return hit
   }
   if(done)flights.delete(item)
   if(shot.plan){
     const arc=shot.plan.arcs[before]
     if(before!==shot.index&&arc){
       const impact=981*arc.t-arc.vy
       if(impact>23)effect('ball',min(.31,impact*.00125))
     }
   }else if(before<shot.impact&&shot.age>=shot.impact){
     const pig=item.index===2
     if(pig)compress(shot.impactNormal,shot.impactSpeed,min(10,item.p.y))
     effect(pig?'plush':'rope',min(pig?.085:.195,shot.impactSpeed*(pig?.00047:.00085)))
   }
 }
 function consume(e){e.preventDefault();e.stopImmediatePropagation()}
 function track(e){fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})}
 function press(e,replay=false){
   if(e.button!==0&&e.button!==2)return
   const item=e.button===0&&!pinch&&find(e.clientX,e.clientY)
   const start={x:e.clientX,y:e.clientY,id:e.pointerId,dx:0,dy:0}
   if(item){
     hand.cancel();if(!replay)canvas.setPointerCapture(e.pointerId)
     const stolen=item.state==='mouth'
     if(!item.index)ballEvent(item,stolen?'steal':'grab')
     if(item===play.active)claimToy(stolen)
     item.support=null
     flights.delete(item);requests.remove(item)
     const ray=hand.pointRay(start.x,start.y),depth=camera.position.distanceTo(item.p)
     const contact={...start,item,stolen,clientX:start.x,clientY:start.y,down:e.timeStamp,samples:[{...start,t:e.timeStamp}],anchor:item.p.clone(),rotation:item.mesh.quaternion.clone(),depth,offset:item.p.clone().sub(ray.at(depth,V()))}
     track(e)
     holds.set(e.pointerId,contact);item.pointer=e.pointerId
     play.held=item;play.hover=null
     if(item.index===2)pigNoise()
     else effect(item.index?'rope':'ball',.09)
     consume(e);return
   }
   if(holds.size>1){consume(e);return}
   track(e)
   if(fingers.size===2){
     for(const hold of holds.values())hold.pinched=true
     hand.cancel();drag=null;pinch=distance();play.orbit=true
     canvas.setPointerCapture(e.pointerId);consume(e);return
   }
   if(!e.isPrimary)return
   if(e.button!==2&&hand.hit(e.clientX,e.clientY))return 'pet'
   hand.cancel();if(!replay)canvas.setPointerCapture(e.pointerId)
   drag={...start,az:targetAz,el:targetEl};play.orbit=true
   consume(e)
 }
 canvas.addEventListener('pointerdown',press,true)
 function move(e){
   const hold=holds.get(e.pointerId)
   if(fingers.has(e.pointerId))track(e)
   if(hold){
     if(hold.pinched&&!pinch&&Math.hypot(e.clientX-hold.clientX,e.clientY-hold.clientY)>0){
       hold.pinched=false;hold.samples.length=0;hold.afterPinch=true
     }
     dragToy(hold,e)
     if(!pinch){consume(e);return}
   }
   if(pinch&&fingers.size>=2){
     const d=distance();magnify(pinch/max(1,d));pinch=d;consume(e)
   }
   else if(drag&&drag.id===e.pointerId){
     drag.dx=e.clientX-drag.x;drag.dy=e.clientY-drag.y
     targetAz=drag.az-drag.dx*5.9/min(view.innerWidth,view.innerHeight)
     targetEl=bound(drag.el+drag.dy*2.3/view.innerHeight,.035,1.38)
     consume(e)
   }else if(!e.buttons&&e.isPrimary){
     play.hover=find(e.clientX,e.clientY)
     if(play.hover){hand.cancel();consume(e)}
   }
 }
 canvas.addEventListener('pointermove',move,true)
 function stopOrbit(){
   targetAz=az;targetEl=el;azRate=elRate=0
 }
 function finish(e){
   fingers.delete(e.pointerId)
   const done=e.type==='pointerup'
   const hold=holds.get(e.pointerId)
   if(hold){
     // A coalesced swipe can arrive entirely on pointerup.
     if(done&&(e.clientX!==(hold.clientX??hold.x)||e.clientY!==(hold.clientY??hold.y)))dragToy(hold,e)
     const {item,dx,dy}=hold
     holds.delete(e.pointerId);item.pointer=null
     play.held=holds.values().next().value?.item||null
     play.hover=null
     const kind=releaseKind(done&&!pinch&&!hold.pinched,item.index===2,Math.hypot(dx,dy))
     if(pinch){pinch=0;play.orbit=false}
     if(kind==='squeeze'){
       item.mesh.quaternion.copy(hold.rotation)
       item.p.copy(hold.anchor)
       contacts.constrain(item)
       if(item.p.y>floorHeight(item.index,item.mesh.quaternion)+.5)releaseToy(item,V())
       play.squeezed=true
     }else if(kind==='throw'){
       const release=gesture(hold,e.timeStamp,view.innerHeight)
       if((hold.stolen||hold.afterPinch)&&(release.tap||release.drop))releaseToy(item,V())
       else toss(item,release)
     }else cancelHold(item)
     consume(e);return
   }
   if(pinch){
     if(fingers.size<2){pinch=0;play.orbit=false}
     hand.cancel();consume(e);return
   }
   if(drag?.id===e.pointerId){
     if(!done)stopOrbit()
     if(done&&e.button===0&&Math.hypot(drag.dx,drag.dy)<5)play.tap={x:e.clientX,y:e.clientY}
     else ignoreUntil=performance.now()+180
     drag=null;play.orbit=false;consume(e)
   }
 }
 for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,finish,true)
 canvas.addEventListener('wheel',e=>{
   e.preventDefault()
   const unit=e.deltaMode===1?16:e.deltaMode===2?view.innerHeight:1
   magnify(Math.exp(bound(e.deltaY*unit*(e.ctrlKey?.008:.0018),-.36,.36)))
 },{passive:false})
 view.addEventListener('blur',()=>{
   stopOrbit()
   drag=null;play.orbit=false;pinch=0;fingers.clear();play.hover=null
   for(const {item} of holds.values())cancelHold(item)
   holds.clear();play.held=null
 })
 canvas.addEventListener('pointerleave',()=>{play.hover=null})
 return Object.assign(play,{initial(gesture){
    const {start,moves,end}=gesture
    if(press(start,true)==='pet')hand.initial(gesture)
    else for(const e of moves)move(e)
    if(end)finish(end)
 },grip(item){
    contacts.constrain(item,true)
 },physics(dt){
    contacts.update(dog.matrixWorld)
    if(!dt)return
    advanceFlights(flights,dt,fly,releaseToy,inAir)
    for(const item of toys)if(resting(item)){
      const grip=item===play.active&&currentFetch().phase==='pick'
      const hit=contacts.deflect(item,item.p,item.mesh.quaternion,dt,0,1,grip)
      if(hit)rebound(item,hit)
    }
 },followHands(){
    for(const hold of holds.values())dragToy(hold,hold)
 },update(dt){
    clock+=dt
    const pig=toys[2].mesh
    const elapsed=clock-squeeze
    const squash=max(heldBy(toys[2]) ? .42 : 0,exp(-elapsed*6.1)*Math.abs(sin(elapsed*17)))
    pig.scale.set(1+(.13*squash),1-.29*squash,1-.15*squash)
    if(!busy(toys[2])&&!toys[2].placed)pig.position.y=toys[2].radius*pig.scale.y
    pig.userData.head.rotation.x= .08+.06*smooth((pig.position.y-10)/12)
    pig.userData.head.rotation.z=.25*squash+.1*sin(elapsed*25)*exp(-elapsed*5)
    const k=1-exp(-dt*17)
    const gain=drag?30:19,decay=exp(-gain*dt)
    const yawImpulse=azRate+gain*(az-targetAz),pitchImpulse=elRate+gain*(el-targetEl)
    az=targetAz+(az-targetAz+yawImpulse*dt)*decay
    el=bound(targetEl+(el-targetEl+pitchImpulse*dt)*decay,.035,1.38)
    azRate=(azRate-gain*yawImpulse*dt)*decay;elRate=(elRate-gain*pitchImpulse*dt)*decay
    zoom+=(targetZoom-zoom)*k
    Object.assign(play,{az,el,zoom})
    if(crush){
      const t=clock-crush.at
      const amt=t<.39?.27*clip(crush.speed/270)*exp(-t*14)*sin(t*30):0
      pig.userData.compress(crush.normal,crush.depth,amt)
      if(t>=.39)crush=null
    }
    for(const item of toys){
      const s=item.support
      if(s&&resting(item)&&(!resting(s.item)||s.center.distanceToSquared(s.item.p)>.01))releaseToy(item,V())
    }
    if(holds.size||drag||pinch||play.hover||performance.now()<ignoreUntil){
      canvas.dataset.hand=holds.size||drag||pinch?'drag':play.hover?'toy':''
      lastGround=null
      return null
    }
    if(!hand.present||hand.held||(hand.contact&&hand.contact.part!=='paw')){lastGround=null;return null}
    const ray=hand.pointRay(hand.x,hand.y)
    if(ray.direction.y>-.02)return null
    const p=ray.at(((hand.contact?3:0)-ray.origin.y)/ray.direction.y,V())
    const moved=!lastGround||lastGround.distanceTo(p)>.14
    lastGround=p
    return moved?p:null
 }})
}
