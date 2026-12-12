import {THREADED,startWorker} from './render-worker.js'
import {reveal,unavailable} from './poster.js'
import * as T from 'three'
import {bark,effect,unlock} from './voice.js'
import {loadCoat} from './load-coat.js'
import {playground} from './play.js'
import {toyModels} from './toys.js'
import {V,bones,feet,pose,smooth,mix,clip} from './rig.js'

import {materials,shade,features} from './light.js'
import {room} from './shadow.js'
import {frameScene} from './framing.js'
import {CameraMotion} from './camera.js'
import {floorHeight} from './drop.js'
import {advance,ballEvent} from './ball.js'
import {actionRules,fetchRules,carries,canRedirect,shouldWake,wantsNap,contactKind} from './motion.js'
import {Navigator,obstacles,toyFootprint,approach,seatHeading} from './navigation.js'
import {Footfalls} from './stride.js'
import {pointer} from './petting.js'
import {tongue} from './kiss.js'

const {max,min,sin,cos,atan2,abs,exp,random}=Math
const clamp=(v,r=1)=>min(r,max(-r,v)),wrap=x=>atan2(sin(x),cos(x))
const damp=(v,to,k,dt)=>mix(v,to,1-exp(-k*dt))
const pulse=(t,start,rise,hold,fall)=>smooth((t-start)/rise)*(1-smooth((t-start-rise-hold)/fall))
const rand=(a,b)=>mix(a,b,random()),sign=()=>random()>.5?1:-1
function yieldTask(){
 return globalThis.scheduler?.yield?.()??new Promise(resolve=>{setTimeout(resolve,0)})
}
async function create(view){
 const {canvas,reduced}=view
 let innerWidth,innerHeight,devicePixelRatio

 const mobile=view.mobile
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(28,1,8,3500),dog=new T.Group()
 await yieldTask()
 const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'high-performance'})
 renderer.setClearColor(0xffffff)
 scene.add(dog,new T.HemisphereLight(0xfffaf6,0xece3db,1.54))
 const sun=new T.DirectionalLight(0xfff8f1,2.21);sun.position.set(-3,6,4);scene.add(sun)
 await yieldTask()
 const ready=loadCoat(dog,materials,mobile?.50:.69,view.coat)
 const face=features(dog),floor=room(scene,dog),kiss=tongue(scene,dog)
 canvas.addEventListener('pointerdown',unlock,true)
 canvas.addEventListener('pointerup',unlock,true)
 if(!THREADED)canvas.addEventListener('touchend',unlock,{capture:true,passive:true})
 let lastStroke=-1
 let voiceAt=-10,voiceLength=.4,snapSound=false,wantSide=0
 function speak(){voiceAt=time;voiceLength=bark()}

 let aspect,scale,unit=.2,dist=0
 function resize(){
   ;({innerWidth,innerHeight,devicePixelRatio}=view.events)
   aspect=innerWidth/innerHeight;camera.aspect=aspect
   camera.zoom=min(1,aspect*263/178)
   camera.updateProjectionMatrix()
   scale=Math.min(devicePixelRatio,2,Math.sqrt((mobile?1700000:3200000)/(innerWidth*innerHeight)))
   renderer.setPixelRatio(scale);renderer.setSize(innerWidth,innerHeight,false)
   dist=0
 }
 resize();view.events.addEventListener('resize',resize)
 const project=p=>{
   const v=p.clone().project(camera)
   return {x:(v.x+1)*innerWidth/2,y:(1-v.y)*innerHeight/2}
 }
 const at=(x,y,z,b=2)=>V(x,y,z).applyMatrix4(bones[b]).applyMatrix4(dog.matrixWorld)

 const [fur,toys]=await Promise.all([ready,prepareToys()])
 async function prepareToys(){
   await yieldTask()
   const models=await toyModels(scene,yieldTask)
   await yieldTask()
   const geometry=new T.BufferGeometry()
   const previews=[materials.skin,materials.hair,materials.depth].map(m=>new T.Mesh(geometry,m))
   scene.add(...previews)
   const compiled=renderer.compileAsync(scene,camera)
   scene.remove(...previews)
   await compiled
   geometry.dispose()
   await yieldTask()
   return models
 }
 const hand=pointer(canvas,fur,camera,dog,view.events),gait=new Footfalls()
 let pawGame=null,pawAt=-10,offended=-10,fetch=null,distraction=null
 const play=playground(canvas,camera,dog,hand,project,toys,view.events,()=>fetch,claimToy)
 const {requests}=play
 const forward=a=>V(sin(a),0,cos(a))
 function interactFoot(h){
   if((time-pawAt<.16&&pawGame?.annoyed)||time-lastSnap<1.4)return
   if(time-offended<2.65){snap();offended=-10;return}
   energy=affection=0;lickStart=pawStart=-10
   const swatting=pawGame&&!pawGame.annoyed&&pawGame.leg===h.leg&&time-pawAt<1.12
   const from=swatting?pawPose(time-pawAt,pawGame):null
   pawAt=offended=time
   pawGame={from,leg:h.leg,dx:h.side*2.2,dz:h.leg<2?-7:4,annoyed:true}
   speak()
 }
 function swat(point){
   if(down||napping||!point||mode!=='rest'||time-pawAt<1.1||time-offended<2||time-pawStart<1.1||time-lastTouch<.32||time-lastKiss<1.2)return
   const local=dog.worldToLocal(point.clone())
   let leg=local.x<0?0:1
   const delta=local.sub(feet[leg]);delta.y=0
   if(delta.length()>26||delta.z< -14)return
   pawAt=time;lastTouch=time
   pawGame={leg,dx:clamp(delta.x,10),dz:max(-4,min(delta.z-2,14)),annoyed:false}
 }
 function claimToy(stolen){
   if(stolen){open=max(open,.46);affection=max(.5,affection)}
   progressFetch('cancel')
   fetch=distraction=null
   settle()
 }
 function progressFetch(event){
   fetch.phase=advance(fetchRules,fetch.phase,event)
   if(event!=='grip'&&event!=='release')fetch.since=time
 }
 function fetchStart(){
   const origin=play.origin.clone()
   const phase=advance(fetchRules,fetch?.phase??'idle',fetch?'redirect':'start')
   const item=requests.take(fetch?.item),end=item.destination
   fetch={item,origin,phase,since:time,end,
      get carry(){return carries[this.phase]},
      get stage(){return this.phase==='lift'?'pick':this.phase==='released'?'offer':this.phase}
   }
   goal.copy(approach(dog.position,end,obstacles(play),heading,toyFootprint(item,end)))
   sitting=false;lickStart=pawStart=shakeStart=-10;pawGame=null;energy=0
   begin('fetch',15)
 }
 function noticeThrow(){
   const toy=requests.notice()
   if(toy&&fetch){
     const distance=dog.position.distanceTo(fetch.origin)
     const giveUp=canRedirect(fetch.phase,distance<24,fetch.item.index===2,toy.index===2,distance>38)
     const side=Math.sign(wrap(atan2(toy.destination.x-dog.position.x,toy.destination.z-dog.position.z)-heading))||1
     distraction={toy,at:time,side,giveUp,delay:fetch.carry?.32:.18}
   }
   const d=distraction
   if(!d)return
   if(!fetch||!requests.waiting.includes(d.toy)||time-d.at>1.08){distraction=null;return}
   if(!d.giveUp||time-d.at<d.delay)return
   distraction=null
   if(!fetchRules[fetch.phase].redirect)return
   if(fetch.carry){
     const velocity=forward(heading).multiplyScalar(speed*.63+9)
       .addScaledVector(forward(heading+Math.PI*.5),-d.side*14)
     play.letGo(fetch.item,velocity)
   }
   fetchStart()
 }
 const releaseTime=.46
 function mouthToy(dt){
   if(!fetch||!play.active)return
   const item=play.active,t=time-fetch.since
   if(fetch.stage==='pick'&&fetch.end!==item.destination&&!fetch.carry)return
   if(fetch.stage==='pick'&&t>.52&&!fetch.carry&&!distraction?.giveUp){
     progressFetch('grip')
     fetch.pickRotation=item.mesh.quaternion.clone()
     if(!item.index)ballEvent(item,'bite')
     if(item.index===2)play.pigNoise(true)
   }
   if(!fetch.carry)return
   const grip=at(0,55.58,49.02)
   const k=fetch.stage==='pick'?smooth((t-.52)/.21):1
   const prev=item.p.clone(),before=item.mesh.quaternion.clone()
   if(item.index){
     const orient=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(bones[2])).premultiply(dog.quaternion)
     if(item.index===2){
       orient.multiply(new T.Quaternion().setFromAxisAngle(V(1,0,0),-1.02))
         .multiply(new T.Quaternion().setFromAxisAngle(V(0,0,1),1.52+.095*sin(time*8)))
     }else{
       orient.multiply(new T.Quaternion().setFromAxisAngle(V(1,0,0),1.36))
       grip.add(V(0,0,6.38).applyQuaternion(orient))
     }
     item.mesh.quaternion.slerpQuaternions(fetch.pickRotation,orient,k)
   }
   item.p.lerpVectors(fetch.end,grip,k)
   item.p.y=max(item.index?floorHeight(item.index,item.mesh.quaternion):item.radius,item.p.y)
   play.grip(item)
   if(fetch.stage!=='offer'||dt<=0)return
   const velocity=item.p.clone().sub(prev).multiplyScalar(1/dt)
   const change=item.mesh.quaternion.clone().multiply(before.invert())
   const spin=V(change.x,change.y,change.z).multiplyScalar((change.w<0?-2:2)/dt)
   const gain=1-exp(-dt*24)
   ;(fetch.velocity??=V()).lerp(velocity,gain)
   ;(fetch.spin??=V()).lerp(spin,gain)
   if(t>=releaseTime){
     progressFetch('release')
     play.letGo(item,fetch.velocity,fetch.spin)
   }
 }
 let time=1.2,heading=-.88,sit=1,sitting=true,speed=0,turn=0,walk=0
 let mode='rest',start=time,until=time+rand(7,10),dir=1,nextBlink=3.5,blinkStart=-2
 let down=0,restRate=0,napping=false,comfort=0,wakeAt=0,napPending=false
 let yaw=.68,pitch=-.06,roll=-.02,open=.02,lag=0,lower=0,sniff=0,shift=0
 let earRub=0,affection=0,rub=0,energy=0,side=0,focus=0,part='',lastTouch=-10,lastMove=-10
 let muzzleTime=0,lastKiss=-10,lickStart=-10,lickDuration=0,lickCount=0
 let aim={x:0,y:0},look=0,lookUntil=0,tilt=0
 let pawStart=-10,shakeStart=-10,lastSnap=-8,blink=0,wag=0,lick=0
 const nav=new Navigator()
 let steering=0,brake=0,drive=0
 let goal=V(),destHeading=heading,queue=['walk','chase']
 let pan=V(-7,34.4,6),close=0,frames=0
 const actions=['walk','paw','chase','stretch','shake','walk','peek']
 function begin(name,duration){
   nav.reset()
   mode=advance(actionRules,mode,name);start=time;until=time+duration;dir=sign()
 }
 function rest(delay=rand(4.2,8)){
   begin('rest',delay);destHeading=heading
 }
 function settle(){
   destHeading=seatHeading(dog.position,-.88,obstacles(play));begin('settle',3.7)
 }
 function perform(name){
   if(name==='walk'){
     sitting=false;begin('walk',4.6)
     const side=dog.position.x>8?-1:dog.position.x< -8?1:sin(heading)>0?1:-1
     goal.set(side*rand(34,54),0,rand(-33,2))
   }else if(name==='chase'){
     sitting=false;begin('chase',4.65)
   }else if(name==='sit'){
     if(sit>.95){sitting=true;rest()}else settle()
   }else if(name==='paw'){
     if(sit>.98){pawStart=time;rest()}else settle()
   }else if(name==='stretch'){
     sitting=false;begin('stretch',3.15)
   }else if(name==='shake'){
     shakeStart=time;rest()
   }else{
     tilt=rand(.22,.37)*sign();look=rand(.12,.29)*-Math.sign(tilt)
     lookUntil=time+rand(1.2,2.1);rest()
   }
 }
 function nap(requested=false){
   if(!sitting||sit<1)return
   if(!requested&&(time-pawAt<1.2||time-pawStart<1.4||time-lastKiss<1.6||
      obstacles(play).some(o=>Math.hypot(o.x-dog.position.x,o.z-dog.position.z)<o.radius+32)))return
   napPending=false;lickStart=pawStart=shakeStart=-10
   napping=true;wakeAt=time+rand(12,20);comfort=0
 }
 function choose(){
    if(sitting&&random()<.48){nap();if(napping)return}
    if(!sitting&&random()<.64){settle();return}
    if(!queue.length){
      queue=actions.slice()
      for(let i=queue.length-1;i>0;i--){
        const j=Math.floor(random()*(i+1))
        ;[queue[j],queue[i]]=[queue[i],queue[j]]
      }
    }
    perform(queue.shift())
 }
 function lickAt(x,y){
    if(time-lastKiss<1.48)return
    aim={x,y};lastKiss=lickStart=time
    lickDuration=rand(.46,.59);lickCount=random()<.58?2:1
    affection=max(.64,affection)
 }
 function snap(){
   if(time-lastSnap<2.4)return
   lastSnap=time;lickStart=pawStart=shakeStart=-10
   const screen=project(dog.position)
   const s=hand.x>screen.x?1:-1
   begin('snap',2.26);snapSound=false;dir=s;destHeading=wrap(play.az+clamp((hand.x-screen.x)*unit/50,.68));sitting=false
   aim={x:hand.x,y:hand.y};energy=0;affection=.08
 }
 function react(dt){
   let {contact:h,travel,action,dx,dy,released,scratching}=hand.tick(dt,unit)
   const ground=play.update(dt)
   const squeak=play.squeezed
   if(squeak){
     play.squeezed=false;tilt=sign()*.38;look=.32;lookUntil=time+1.57;lastTouch=time
     affection=max(.37,affection)
   }
   if(play.tap){
     action=null
     if(pawGame&&time-pawAt<1.12){
       const leg=pawGame.leg
       const p=V((leg%2?1:-1)*(leg<2?8.66:12.9),3.1,leg<2?30.35:-.3).applyMatrix4(dog.matrixWorld)
       const q=project(p)
       if(Math.hypot(q.x-play.tap.x,q.y-play.tap.y)*unit<6.5){
          action={part:'paw',leg,side:leg%2?1:-1,pos:p}
          hand.x=play.tap.x;hand.y=play.tap.y
       }
     }
     const ray=hand.pointRay(play.tap.x,play.tap.y)
     if(!action&&ray.direction.y<-.02)swat(ray.at(-ray.origin.y/ray.direction.y,V()))
     play.tap=null
   }
   if(requests.waiting.length&&!fetch)fetchStart()
   noticeThrow()
   if(napping&&shouldWake(!!(squeak||play.held||fetch),mode,time>=wakeAt,!!action?.pos)){
     until=time+6
     napping=false
   }
   if(play.orbit||play.held||fetch){
     comfort=0;napPending=false
     lastTouch=time;until=mode==='rest'?time+7:until
     rub=damp(rub,0,9,dt);energy=0;return
   }
   if(napping||down){
     rub=damp(rub,0,5,dt);energy=0
     return
   }
   if(action){comfort=0;napPending=false}
   if(!action&&!hand.held)swat(ground)
   const tap=action&&action.pos
   if(dx||dy||action)lastMove=time
   const hit=tap?action:h
   const zone=hit?.part
   const kind=contactKind(zone,!!(hand.held||tap),travel>.045)
   const isPet=kind!=='none'
   const nose=project(at(0,60.97,52.10))
   const near=Math.hypot(hand.x-nose.x,hand.y-nose.y)*unit
   if(mode!=='snap'&&isPet){
     lastTouch=time
     if(mode!=='rest'){sitting=sit>.54;rest()}
     until=time+rand(5,8)
     if(kind==='paw'){
        if(tap||time-offended>2.7)interactFoot(hit)
        else if(hand.held&&time-offended>.52&&time-offended<1.7)snap()
     }else{
        if(!hand.held||tap||zone!=='head'||part!=='head')wantSide=hit?.side||-1
        part=zone
        energy=clip(energy+travel*(hand.held?.13:.069)+(tap?.58:0))

        if(tap&&(near<5.7||kind==='nose'))lickAt(hand.x,hand.y)
     }
   }
   if(mode==='rest'&&comfort<.2&&h&&near<6.2&&hand.present&&time-lastMove<1.2){
     muzzleTime+=dt
     if(muzzleTime>.29){lickAt(hand.x,hand.y);muzzleTime=-1}
   }else muzzleTime=0
   energy=max(0,energy-dt*1.36)
   const pressure=mode!=='snap'&&h&&hand.held&&h.part!=='paw'?.36:0
   rub=damp(rub,max(pressure,energy),energy>rub?15:5,dt)
   if(isPet&&travel>.22&&rub>.35&&time-lastStroke>.21){
     effect('rub',min(.038,.011*travel)*rub)
     lastStroke=time
   }
   affection=clip(affection+dt*(rub*1.66-(time-lastTouch>1.3?.2:.024)))
   if(mode==='rest'&&hand.held){
     if(kind==='paw')comfort=0
     else if(scratching)comfort+=dt
   }
   if(released!=null){
     if(wantsNap(mode,released,comfort)){
       napPending=true;sitting=true
     }
     comfort=0
   }
   if(napPending){
     nap(true)
     return
   }
   if(!hand.held&&!comfort&&rub>.6&&affection>.9&&sit>.99&&time-pawStart>5&&time-lastKiss>2.1)pawStart=time
   if(!napping&&!comfort&&time-lastTouch>.32&&time-lastTouch<.7&&affection>.55&&time-lastKiss>3&&mode==='rest'&&near<14&&hand.present)lickAt(hand.x,hand.y)
   if(!hand.held&&!napping&&mode==='rest'&&time>until&&time-lastTouch>4&&!reduced.matches)choose()
 }
 function move(dt){
    if(napping||down){
      restRate=damp(restRate,napping?1/2.8:-1/1.55,12,dt)
      down=clip(down+dt*restRate)
      if(down===0||down===1)restRate=0
      if(down)return
    }
    let t=time-start,desiredTurn=0,desiredSpeed=0
    const seek=(angle,rate)=>clamp(wrap(angle-heading)*5,rate)
    const stand=1-smooth(sit/.034)
    const toys=obstacles(play)
    const target=fetch&&!fetch.carry&&fetch.phase!=='released'?toyFootprint(play.active,play.active.destination):null
    const path=target?[...toys,target]:toys
    let direction=heading
    const toward=()=>{
      const {delta,corner}=nav.next(dog.position,goal,path)
      const length=delta.length()
      direction=length>1.5?atan2(delta.x,delta.z):heading
      return {length,corner}
    }
    if(mode==='fetch'&&fetch){
      const elapsed=time-fetch.since
      if((fetch.phase==='out'||fetch.phase==='pick')&&fetch.end!==fetch.item.destination){
        progressFetch('redirect')
        fetch.end=fetch.item.destination
        goal.copy(approach(dog.position,fetch.end,toys,heading,target))
        nav.reset()
      }
      if(fetch.stage==='out'||fetch.stage==='back'){
        const {length,corner}=toward()
        const angle=length>1.6?direction:fetch.angle
        fetch.angle=angle??heading
        desiredTurn=seek(fetch.angle,2.88)
        const pace=fetch.carry?124:158
        const closing=corner?min(97,26+length*3.25):min(pace,Math.sqrt(2*405*length),length*4.25)
        desiredSpeed=closing*smooth((cos(fetch.angle-heading)-.45)/.52)*(1-.28*smooth((abs(turn)-1)/1.8))
        const aimAt=fetch.stage==='out'?atan2(fetch.end.x-dog.position.x,fetch.end.z-dog.position.z):fetch.delivery
        const align=!corner&&length<3.1&&(abs(wrap(aimAt-heading))>.12||abs(turn)>.68)
        if(align){direction=aimAt;desiredTurn=seek(aimAt,2.88);desiredSpeed=0}
        if(!play.flights.has(play.active)&&(!corner&&length<3.1&&!align&&speed<13)){
          desiredSpeed=desiredTurn=0
          progressFetch('arrive')
        }
      }else if(fetch.phase==='lift'&&elapsed>1.08){
        fetch.delivery=play.offerAngle(play.active)
        goal.copy(fetch.origin)
        progressFetch('rise')
      }else if(fetch.phase==='released'&&elapsed>1.15&&!play.flights.has(play.active)){
        progressFetch('finish')
        fetch=distraction=null;affection=.74
        if(requests.waiting.length)fetchStart()
        else settle()
      }
    }else if(mode==='walk'){
      const {length,corner}=toward()
      const bearing=direction
      desiredTurn=seek(bearing,2.45)
      desiredSpeed=min(54,length*2.9+(corner?18:0))*smooth((cos(bearing-heading)-.22)/.74)
      if((!corner&&length<4)||time>until){begin('sniff',rand(1.65,2.5));desiredSpeed=desiredTurn=0}
    }else if(mode==='sniff'||mode==='stretch'){
      if(time>until)settle()
    }else if(mode==='settle'){
      direction=destHeading
      desiredTurn=seek(destHeading,2.12)
      if(abs(wrap(destHeading-heading))<.081&&abs(turn)<.51||time>until){
        sitting=true;rest()
      }else sitting=false
    }else if(mode==='chase'){
      const play=t-.69
      const hustle=pulse(play,.03,.55,2.28,.64)
      desiredTurn=dir*hustle*(3.08+.33*sin(4.7*play))
      desiredSpeed=abs(desiredTurn)*10.8
      for(const o of toys){
        const x=o.x-dog.position.x,z=o.z-dog.position.z
        const gap=Math.hypot(x,z)-o.clear
        if(x*sin(heading)+z*cos(heading)>0)desiredSpeed*=smooth((gap-1.5)/13)
      }

      if(time>until)settle()
    }else if(mode==='snap'){
      desiredTurn=seek(destHeading,3.86)
      if(time>until)settle()
    }
    if(distraction){
      const age=time-distraction.at
      desiredSpeed*=1-(distraction.giveUp?.87:.48)*pulse(age,0,.15,.14,.31)
      if(distraction.giveUp)desiredTurn=mix(desiredTurn,distraction.side*1.12,smooth((age-.06)/.15))
    }
    const readyToSit=sitting&&(sit>0||(!gait.active&&!gait.settling&&walk<.02))
    sit=clip(sit+clamp((readyToSit?1:0)-sit,dt*(sitting?1.05:mode==='snap'?2.26:1.34)))
    const oldSpeed=speed,oldHeading=heading
    steering=damp(steering,clamp(wrap(direction-heading),1.02),7.5,dt)
    turn=damp(turn,desiredTurn*stand,9.6,dt)
    speed=damp(speed,desiredSpeed*stand,desiredSpeed>speed?6.7:10,dt)
    if(speed<.05)speed=0
    const step=(oldSpeed+speed)*.5*dt
    const rotation=gait.turnStep(turn*dt,step,dt)
    heading=wrap(heading+rotation)
    const mid=oldHeading+rotation*.5
    dog.position.addScaledVector(forward(mid),step)
    const accel=(speed-oldSpeed)/max(dt,.001)
    brake=damp(brake,clip(-accel/330),8,dt)
    drive=damp(drive,clip(accel/385),8,dt)
    dog.rotation.y=heading;dog.updateMatrixWorld(true)
    walk=damp(walk,clip(speed/49+abs(turn)*.23)*stand,14,dt)
    if(walk<.002)walk=0
    const contacts=fetch&&!fetch.carry&&!play.flights.has(play.active)
      ? [...toys,toyFootprint(play.active)] : toys
    gait.update(dt,dog.position,heading,speed,turn,sit>.001,contacts)
    if(sit<.001)for(let leg=0;leg<4;leg++)if(gait.landings&(1<<leg)){
      const paw=gait.paws[leg]
      const stride=clip(paw.start.distanceTo(paw.world)/15)
      const weight=(leg<2?1:.56)*(.35+.65*stride)*(.6+.4*paw.strength)
      effect('step',weight*(.017+.029*clip(speed/145)),leg)
    }
 }
 function pawPose(t,{leg,dx,dz,annoyed,from}){
   let reach=annoyed?pulse(t,0,.23,.31,.59):pulse(t,.05,.24,.2,.34)
   let raise=annoyed?(leg<2?12:5)*pulse(t,0,.21,.29,.54):
     8*pulse(t,0,.15,.015,.161)+4.8*pulse(t,.42,.16,0,.25)
   let watch=annoyed?pulse(t,.035,.32,.19,.79):pulse(t,0,.28,.26,.58)
   if(from){
     const f=smooth(t/.33)
     watch=mix(from.watch,watch,f)
     raise=mix(from.raise,raise,f)
     reach=mix(from.reach,reach,f)
     dx=mix(from.dx,dx,f);dz=mix(from.dz,dz,f)
   }
   return {leg,dx,dz,reach,raise,watch}
 }
 function poseDog(dt){
   const t=time-start,s=smooth(sit)
   side=damp(side,wantSide,hand.held?4.2:7,dt)
   const away=mode==='snap',crazy=mode==='chase',free=mode==='rest'
   const peeking=smooth((lookUntil-time)*3)
   const shaking=pulse(time-shakeStart,0,.15,.57,.29)
   const pt=time-pawAt,annoyed=pawGame?.annoyed
   const playPaw=pawGame&&pt<1.42?pawPose(pt,pawGame):null
   const watchPaw=playPaw?.watch??0,reach=playPaw?.reach??0
   const toyTime=fetch?time-fetch.since:0
   const picking=fetch?.stage==='pick'||fetch?.stage==='offer'
   const delivering=fetch?.stage==='offer'
   const pick=delivering?(play.active.index===1?.62:.69)*pulse(toyTime,0,.43,.055,.43):
     picking?pulse(toyTime,0,.4,.29,.36):0
   const offer=pulse(time-pawStart,0,.36,.52,.44)*smooth((s-.98)/.02)
   const pet=away?0:rub,content=affection
   earRub=damp(earRub,part==='ear'?1:0,7,dt)
   const scratch=pet*mix(.78,1,earRub)
   const kissTime=time-lickStart
   const kissing=pulse(kissTime,0,.2,lickDuration*lickCount-.07,.31)
   const phase=(kissTime-.16)/lickDuration
   const previousLick=lick
   lick=phase>=0&&phase<lickCount?pulse(phase%1,0,.44,.08,.46):0
   if(previousLick<.68&&lick>=.68)effect('lick',.131)
   if(mode==='sniff'){
     for(const beat of [.66,.96])if(t-dt<beat&&t>=beat)effect('sniff',.128)
   }
   const startle=away?pulse(t,.02,.16,.25,.36):0
   const catchTime=away?pulse(t,.58,.32,.26,.46):0
   if(away&&t>.83&&!snapSound){bark();snapSound=true}
   const woof=pulse((time-voiceAt)/voiceLength,0,.16,.16,.51)
   const recoil=pulse(time-voiceAt,0,.19,.04,.38)
   const chomp=away?pulse(t,.79,.18,.085,.072):0
   const chase=crazy?pulse(t,.21,.46,3.18,.58):0
   const bow=mode==='stretch'?pulse(t,.59,.63,.79,.74):0
   const noseDown=mode==='sniff'?pulse(t,.12,.64,until-start-1.55,.72):0
   const nose=at(0,60.97,52.10)
   const screen=project(nose)
   let dx=(hand.x-screen.x)*unit,dy=(hand.y-screen.y)*unit
   const attention=hand.present&&time-lastMove<3.7&&free?1:0
   focus=damp(focus,attention,attention?6:2.1,dt)
   const curious=focus*(1-pet*.7)
   const base=clamp(-heading,1.18)
   let y=base-.18*s+.06*sin(time*1.27)+.05*cos(time*2.11)
   let p=-.09+.035*sin(time*1.6),r=-.052+.04*sin(time*1.81)
   if(free){
     if(hand.present){
       y=mix(y,clamp(wrap(play.az-heading),1.43)+.66*Math.tanh(dx/41),curious)
       p=mix(p,-.078-.46*(play.el-.188)+.46*Math.tanh(dy/42),curious)
     }
     y+=look*peeking+.04*sin(time*5)*content
     r+=tilt*peeking+.095*curious*clamp(dx/32)
   }else{
     const lead=mode==='walk'||mode==='settle'
     y=mix(y,lead?clamp(.75*steering+.083*turn,.91):clamp(turn*.18,.5),
       lead?smooth(t/.29):mode==='sniff'?1:walk)
     p+=.16*walk+.075*brake
     r-=clamp(turn*.029,.105)*walk
   }
   y+=side*pet*.18+.46*shaking*sin(time*28)
   p-=pet*mix(.26,.34,earRub)+.05*content
   r-=side*pet*mix(.25,.37,earRub)+.37*shaking*cos(time*28)
   if(crazy){y=mix(y,dir*(1.89+sin(6*t)*.12),chase);p+=.34*chase;r-=.15*dir*chase}
   if(watchPaw){
     const direction=pawGame.leg%2?1:-1
     const guard=annoyed?(pawGame.from?smooth(pt/.48):1):0
     y=mix(y,direction*mix(.36,.45,guard),watchPaw*(1-.22*guard))
     p=mix(p,mix(.59,.39,guard),watchPaw)
     r+=direction*watchPaw*mix(.17,.22,guard)
   }
   if(play.held||fetch){
     const toy=play.held||play.active
     const rel=toy.p.clone().sub(dog.position)
     y=fetch?.carry||picking?turn*.075+.27*steering:clamp(wrap(atan2(rel.x,rel.z)-heading),1.21)
     if(fetch&&!picking&&!fetch.carry)y=mix(y,steering,.35*walk)
     p=fetch?.carry||picking?.025:clamp(atan2(60-rel.y,max(32,rel.length()-22)),.46)
     r=0
   }
   if(delivering)p-=.32*pulse(toyTime,.26,.24,.015,.28)
   if(distraction){
     const {toy,at,side,giveUp}=distraction,age=time-at
     const glance=pulse(age,0,.105,.27,.44)
     const rel=toy.p.clone().lerp(toy.destination,.32).sub(dog.position)
     let bearing=wrap(atan2(rel.x,rel.z)-heading)
     if(abs(bearing)>2.6)bearing=side*abs(bearing)
     y=mix(y,clamp(bearing,giveUp?1.42:.91),glance)
     p=mix(p,-.12+clamp((35-rel.y)*.006,.24),glance)
     r+=side*.17*glance
   }
   if(away){
     y=mix(y,dir*1.62,startle)
     const correction=clamp((aim.x-screen.x)*unit/27,.53)
     y=mix(y,yaw+correction,catchTime)
     p+=startle*.32+.34*catchTime;r-=dir*.22*startle
   }
   if(kissing){
     if(hand.present&&Math.hypot(dx,dy)<16)aim={x:hand.x,y:hand.y}
     const ax=clamp((aim.x-screen.x)*unit/28,.32),ay=clamp((aim.y-screen.y)*unit/26,.34)
     y=mix(y,yaw+ax,kissing)
     p=mix(p,pitch+ay-.034,kissing)
     r=mix(r,.035*sin(time*8),kissing)
   }
   const oldPitch=pitch
   const aimYaw=damp(yaw,clamp(y,2.04),away?13:shaking?26:watchPaw?6:8.4,dt)
   yaw+=clamp(aimYaw-yaw,dt*(away||shaking?22:watchPaw?3.1:5.3))
   pitch=damp(pitch,clamp(p,.68),away?14:10,dt)
   roll=damp(roll,r,shaking?30:9,dt)
   lag=damp(lag,(pitch-oldPitch)/max(dt,.001)*.24+shaking*.22*sin(time*29),10,dt)
   shift=damp(shift,(playPaw?(playPaw.leg%2?-1:1)*reach*1.76:0)+offer*1.35+side*pet*.76+sin(time*1.8)*.1,6,dt)
   lower=damp(lower,watchPaw*.38+.1*walk+.31*chase+.41*catchTime+.17*bow,10,dt)
   const dip=clip(.28+(aim.y/innerHeight-.5)*1.63)
   sniff=damp(sniff,max(pick*.972,noseDown*.91,bow*.67,catchTime*min(.72,dip)),picking?25:14,dt)
   const pant=.153+.017*sin(time*10.4)+.012*sin(time*2.4)
   const smile=clip(content*1.4+pet*.8+chase+bow+.35*walk)
   open=damp(open,away?.015:max(mix(.006,pant,smile),kissing*.206),14,dt)
   const bite=fetch?.carry?(play.active.index===1?.31:.46):0
   const release=delivering?.59*pulse(toyTime,releaseTime-.1,.11,.045,.21):0
   const mouth=max(open+chomp*.442,.44*woof,bite,release,delivering?0:pick*.43)
   wag=damp(wag,away||annoyed&&watchPaw?.015:clip((fetch||play.held ? .78:.082)+.96*pet+.68*content+.54*chase+.34*walk+.27*offer),6,dt)
   if(time>nextBlink){blinkStart=time;nextBlink=time+rand(2.2,5.7)}
   blink=max(pulse(time-blinkStart,0,.069,.011,.116),.9*scratch,.87*lick,.89*shaking,.7*chomp)
   blink=max(blink,smooth((down-.65)/.31))
   pose({time,down,sit:s,sitProgress:sit,walk,phase:gait.phase,paws:sit<=.001?gait.paws:null,trot:gait.trot,run:gait.run,
      yaw,pitch,roll,bark:max(catchTime*.87,recoil),open:mouth,wag,lean:pet*.96+kissing*.6,scratch,spot:0,
      drive,brake,side,earLag:clamp(lag),lower,sniff,shift,playPaw,liftPaw:playPaw?0:offer*2.5,turn,curl:chase*dir})
   face(blink,mouth,time,down>.12||lick>.004||away||woof>.1||!!fetch)

   close=damp(close,reduced.matches?0:free?clip(content*.63+pet*.45+kissing*.43):0,2.9,dt)
 }
 const motion=new CameraMotion()
 function frameCamera(dt){
   const {center,desired,view}=frameScene({
     sit,down,aspect,play,close,heading,dog,fetch,camera,feet,face:at(0,62,36)
   })
   if(!dist)motion.range=0
   motion.update(dt,center,desired,!!fetch,!!play.held&&!down&&mode==='rest'&&abs(speed)<.1,play.zoom)
   pan.copy(motion.pan);dist=motion.range
   const range=dist*1.0179*camera.zoom
   camera.position.copy(pan).addScaledVector(view,range);camera.lookAt(pan);camera.updateMatrixWorld()
   play.followHands()
   unit=.497*dist/innerHeight
 }
 function frame(dt){
   time+=dt
   if(frames)react(dt)
   move(dt);poseDog(dt);play.physics(dt);mouthToy(dt);frameCamera(dt)
   floor(smooth(sit),play.toys,down)
   if(lick>0)kiss(lick,hand.pointRay(aim.x,aim.y));else kiss(0)
   shade(renderer,dog,fur,.48*unit/(.497*scale));renderer.render(scene,camera)
   frames++
 }
 let previousTime=0,nextFrame=0
 function update(ms){
   if(!view.visibility.hidden&&ms+.45>=nextFrame){
     const interval=1000/(reduced.matches&&time-lastTouch>2&&mode==='rest'?24:120)
     const dt=previousTime?min(.065,(ms-previousTime)*.001):0
     if(dt>0)frame(dt)
     previousTime=ms
     nextFrame=ms-nextFrame>interval ? ms+interval : nextFrame+interval
   }
   requestAnimationFrame(update)
 }
 view.visibility.addEventListener('visibilitychange',()=>{previousTime=nextFrame=0})
 frame(0)
 if(THREADED){
   const gl=renderer.getContext(),sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
   gl.flush()
   if(sync){
     const start=performance.now()
     while(gl.clientWaitSync(sync,0,0)===gl.TIMEOUT_EXPIRED&&performance.now()-start<2500)
       await new Promise(resolve=>{setTimeout(resolve,8)})
     gl.deleteSync(sync)
   }
   view.ready(play)
 }else{
   const initial=window.firstTouch?.()
   if(initial){unlock();play.initial(initial)}
   reveal()
 }
 requestAnimationFrame(update)
}
if(!THREADED){
 const canvas=document.querySelector('canvas')
 create({canvas,events:window,visibility:document,mobile:matchMedia('(pointer:coarse)').matches,
   reduced:matchMedia('(prefers-reduced-motion: reduce)'),coat:window.sunnyCoat})
   .catch(err=>{unavailable();console.error(err);canvas.remove()})
 delete window.sunnyCoat
}else startWorker(create)
