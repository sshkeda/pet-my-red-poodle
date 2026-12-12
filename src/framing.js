import {V,smooth,mix} from './rig.js'
const {abs,sin,cos,max,min}=Math

export function frameScene({sit,down=0,aspect,play,close,heading,dog,fetch,camera,feet,face}){
   const s=smooth(sit)
   const portrait=1-smooth((aspect-.73)/.62)
   const scale=play.zoom
   const rest=smooth((down-.09)/.77)
   const elevation=play.el+.24*rest*smooth((play.el-.035)/.15)*(1-smooth((play.el-.19)/.87))
   const tilt=abs(sin(play.az))*.42+max(0,elevation-.23)
   let desired=Math.max(mix(295,263,s)+tilt*38,mix(286,178,s)/aspect)*(1-.055*close)
   const right=V(cos(play.az),0,-sin(play.az))
   const view=V(sin(play.az)*cos(elevation),sin(elevation),cos(play.az)*cos(elevation))
   const vertical=V(-sin(play.az)*sin(elevation),cos(elevation),-cos(play.az)*sin(elevation))
   const follow=1-.31*(1-portrait)*(1-s)
   const center=dog.position.clone()
   center.x*=follow;center.z*=.95
   center.add(V(sin(heading)*7.1*s,34.4+close*3.15,6))
   if(down){
     const bed=dog.position.clone().add(V(0,13,6))
     const radius=max(216+tilt*22,183/aspect)
     center.lerp(bed,rest)
     desired=mix(desired,radius,rest)
   }
   if(fetch){
     center.copy(fetch.origin).add(V(0,35,5))
     let left=-47,rightEdge=47
     const subjects=[]
     const include=(point,r)=>{
       const x=point.clone().sub(center).dot(right)
       left=min(left,x-r);rightEdge=max(rightEdge,x+r)
       subjects.push([point,r])
     }
     include(fetch.end,15)
     for(const item of play.toys){
       if(item===play.active)continue
       const hold=play.holds.get(item.pointer)
       if(hold)include(hold.anchor,10)
       else if(play.flights.has(item))include(item.destination,11)
       else include(item.p,item.index===2?12:9)
     }
     include(dog.position,42)
     center.addScaledVector(right,(left+rightEdge)*.5)
     desired=max(desired,(rightEdge-left)/(.438*aspect),310)
     for(const [point,r] of subjects){
       const delta=point.clone().sub(center)
       const horizontal=(abs(delta.dot(right))+r)/(.231*aspect)
       const verticalFit=(abs(delta.dot(vertical))+min(r,13))/.21
       desired=max(desired,delta.dot(view)/camera.zoom+max(horizontal,verticalFit))
     }
   }else{
     const away=smooth(abs(play.az)*3+abs(play.el-.188)*3+dog.position.length()/12+down*2)
     const base=desired
     for(const item of play.toys){
       if(!item.placed&&!away)continue
       const point=play.holds.get(item.pointer)?.anchor??item.p
       const delta=point.clone().sub(center)
       const size=item.index===2?(item.placed?11:6.6):item.index===1?9:5
       const horizontal=(abs(delta.dot(right))+size)/(.233*aspect)
       const height=(abs(delta.dot(vertical))+size)/.219
       const fit=delta.dot(view)/camera.zoom+max(horizontal,height)
       desired=max(desired,item.placed?fit:mix(base,fit,away))
     }
   }
   if(scale<1){
     const focus=fetch?.carry?face.clone().lerp(play.active.p,.35):face
     center.lerp(focus,smooth((1-scale)/.56))
   }
   let safe=0
   for(const foot of feet){
     const delta=foot.clone().applyMatrix4(dog.matrixWorld).sub(center)
     safe=max(safe,delta.dot(view)/camera.zoom+(-delta.dot(vertical)+9)/.211)
   }
   desired=max(desired,safe)
   return {center,desired,view}
}
