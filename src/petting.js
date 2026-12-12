import * as T from 'three'
import {V,bones,clip} from './rig.js'
import {stroke,touch} from './light.js'

export function pointer(canvas,fur,camera,dog,view){
 const ray=new T.Raycaster(),p=V(),q=V(),uv=new T.Vector2()
 let x=-999,y=-999,down=null,pressure=0,action,kind='mouse',scratchStart=null,released=null
 const input={x,y,dx:0,dy:0,travel:0,held:false,present:false,contact:null,ray:ray.ray}
 const pointRay=(x,y)=>{
    uv.set(2*x/view.innerWidth-1,1-2*y/view.innerHeight)
    ray.setFromCamera(uv,camera)
    return ray.ray
 }
 function hit(x,y){
    pointRay(x,y)
    let best=null,depth=Infinity
    for(const mesh of fur.body){
     const {position:a,binds:b}=mesh.geometry.attributes
     const hits=mesh.userData.hits
     for(let i=0;i<(hits||a.count);i+=hits?1:13){
       p.fromBufferAttribute(a,i);q.copy(p).applyMatrix4(bones[b.getY(i)])
       p.applyMatrix4(bones[b.getX(i)]).lerp(q,b.getZ(i)).applyMatrix4(dog.matrixWorld)
       const d=ray.ray.distanceSqToPoint(p)
       if(d>(kind==='touch'?25:13))continue
       const z=p.distanceTo(camera.position)+.46*d
       if(z>=depth)continue
       depth=z
       const X=a.getX(i),Y=a.getY(i),Z=a.getZ(i)
       let part=mesh.name
       if(part==='head'&&Z>47.7)part='nose'
       const leg=mesh.name==='hind'?(X<0?2:3):X<0?0:1
       if((part==='front'||part==='hind')&&Y<11.5)part='paw'
       best={part,leg,side:Math.sign(X),pos:p.clone()}
     }
    }
    return best
 }
 function move(e){
   if(!e.isPrimary||down!==null&&e.pointerId!==down)return
   kind=e.pointerType
   if(input.present){
     const dx=e.clientX-x,dy=e.clientY-y
     input.dx+=dx;input.dy+=dy;input.travel+=Math.hypot(dx,dy)
   }
   input.present=true;input.x=x=e.clientX;input.y=y=e.clientY
   pressure=e.pressure
 }
 canvas.addEventListener('pointermove',move)
 function press(e,replay=false){
   if(!e.isPrimary||e.button!==0)return
   move(e);input.held=true;down=e.pointerId;if(!replay)canvas.setPointerCapture(down)
   input.travel=0;input.dx=input.dy=0;action=hit(x,y)||{part:'outside'}
   scratchStart=['head','ear'].includes(action.part)?e.timeStamp:null
   released=null
 }
 canvas.addEventListener('pointerdown',press)
 function release(e){
   if(e&&e.pointerId!==down)return
   if(down!==null)released=e?.type==='pointerup'&&scratchStart!=null?(e.timeStamp-scratchStart)/1000:0
   scratchStart=null;down=null;input.held=false
   if(kind!=='mouse'||!e)input.present=false
 }
 canvas.addEventListener('pointerup',release)
 canvas.addEventListener('pointercancel',release)
 canvas.addEventListener('lostpointercapture',release)
 canvas.addEventListener('pointerleave',()=>{if(!input.held)input.present=false})
 view.addEventListener('blur',()=>release())
 canvas.addEventListener('contextmenu',e=>e.preventDefault())
 return Object.assign(input,{pointRay,hit,initial({start,moves,end}){
    press(start,true)
    for(const e of moves)move(e)
    if(end)release(end)
 },cancel(){release();action=null;input.dx=input.dy=input.travel=0},tick(dt,unit){
    const h=input.present?hit(x,y):null
    const travel=Math.min(7,input.travel*unit)
    if(h||action?.pos){
      const v=h?.pos||action.pos
      const next=V(input.dx,-input.dy,0).normalize().applyQuaternion(camera.quaternion)
      if(travel>0)stroke.lerp(next,.68)
      touch.set(v.x,v.y,v.z,touch.w)
    }
    const strength=h?clip((input.held?.6+pressure*.28:0)+travel*.47):0
    touch.w+=(strength-touch.w)*(1-Math.exp(-dt*(strength>touch.w?32:9)))
    const hand=h?(input.held?'rub':'open'):''
    if(canvas.dataset.hand!==hand)canvas.dataset.hand=hand
    input.contact=h
    const result={contact:h,action,travel,dx:input.dx,dy:input.dy,released,scratching:scratchStart!=null}
    released=null
    input.dx=input.dy=input.travel=0;action=null
    return result
 }})
}
