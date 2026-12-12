import {Vector3} from 'three'
const {sin,cos,hypot,PI,min,max}=Math
const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const point=(p,a,r)=>new Vector3(p.x+sin(a)*r,0,p.z+cos(a)*r)
export function toyFootprint(item,p=item.p){
 const radius=[4.4,8.6,item.placed?11.8:7.9][item.index]
 return {x:p.x,z:p.z,radius,clear:radius+27.5}
}
export function obstacles(play){
 const result=[]
 for(const item of play.toys){
   if(item.pointer!=null||item===play.active)continue
   const p=play.flights.has(item)?item.destination:item.p
   result.push(toyFootprint(item,p))
 }
 return result
}
export function clearPath(a,b,objects,margin=0){
 const x=b.x-a.x,z=b.z-a.z
 for(const o of objects){
   const dx=o.x-a.x,dz=o.z-a.z,along=dx*x+dz*z
   const t=max(0,min(1,along/max(.00001,x*x+z*z)))
   if(along<=0)continue
   if(hypot(dx-t*x,dz-t*z)<o.clear+margin-.0001)return false
 }
 return true
}
const free=(p,objects)=>objects.every(o=>distance(p,o)>=o.clear+.1)
export function safeGoal(goal,objects){
 if(free(goal,objects))return goal.clone()
 for(let r=3;r<=96;r+=3)for(let j=0;j<24;j++){
   const p=point(goal,j*PI/12,r)
   if(free(p,objects))return p
 }
 return goal.clone()
}
export function approach(root,toy,objects,heading,target){
 const barriers=target?[...objects,target]:objects
 const bearing=distance(toy,root)<1?heading:Math.atan2(toy.x-root.x,toy.z-root.z)
 let best,cost=Infinity
 for(let j=0;j<32;j++){
   const offset=(j%2?1:-1)*Math.ceil(j/2)*PI/16
   const p=point(toy,bearing+offset,-46)
   const turn=Math.abs(offset)*7
   let score=distance(p,root)+turn
   if(score>=cost||!free(p,objects))continue
   if(!clearPath(root,p,barriers)){
     const path=route(root,p,barriers)
     if(distance(path.at(-1),p)>.1)continue
     score=turn+path.reduce((d,v,i)=>d+distance(v,path[i-1]??root),0)
   }
   if(score<cost){best=p;cost=score}
 }
 return best||safeGoal(point(toy,bearing,-46),objects)
}
export function route(root,goal,objects){
 const end=safeGoal(goal,objects)
 if(clearPath(root,end,objects))return [end]
 const nodes=[root.clone(),end]
 for(const o of objects)for(let i=0;i<16;i++){
   const p=point(o,i*PI/8,o.clear+3.4)
   if(free(p,objects))nodes.push(p)
 }
 const costs=nodes.map(()=>Infinity),prev=[],seen=new Set()
 costs[0]=0
 for(;;){
   let k=-1
   for(let i=0;i<nodes.length;i++)if(!seen.has(i)&&costs[i]<Infinity&&(k<0||costs[i]<costs[k]))k=i
   if(k<0)return [root.clone()]
   if(k===1)break
   seen.add(k)
   for(let i=1;i<nodes.length;i++){
     if(seen.has(i))continue
     const d=costs[k]+distance(nodes[k],nodes[i])+.25
     if(d<costs[i]&&clearPath(nodes[k],nodes[i],objects)){costs[i]=d;prev[i]=k}
   }
 }
 const path=[]
 for(let i=1;i;i=prev[i])path.unshift(nodes[i])
 return path
}
export class Navigator{
 reset(){this.path=null}
 next(root,goal,objects){
   if(!this.path||this.goal.distanceToSquared(goal)>.01||this.objects.length!==objects.length||
     objects.some((o,i)=>distance(o,this.objects[i])>1||o.radius!==this.objects[i].radius)){
     this.objects=objects;this.goal=goal.clone()
     this.path=route(root,goal,objects)
   }
   while(this.path.length>1&&(distance(root,this.path[0])<4||
      clearPath(root,this.path[1],objects,1.6)))this.path.shift()
   return {delta:this.path[0].clone().sub(root),corner:this.path.length>1}
 }
}
export function clearStep(p,root,objects){
 for(const o of objects){
   const r=o.radius+5.7
   const d=distance(p,o)
   if(d>=r)continue
   const dx=root.x-o.x,dz=root.z-o.z
   const n=max(.001,hypot(dx,dz))
   const u=min(1,(r-d)/6)
   const x=(p.x-o.x)*(1-u)+u*r*dx/n,z=(p.z-o.z)*(1-u)+u*r*dz/n
   const k=r/max(.001,hypot(x,z))
   p.x=o.x+x*k;p.z=o.z+z*k
 }
 return p
}

export function seatHeading(root,preferred,objects){
 const close=objects.filter(o=>distance(o,root)<o.radius+41)
 if(!close.length)return preferred
 let best=preferred,most=-Infinity
 for(let i=0;i<64;i++){
   const a=preferred+(i%2?1:-1)*Math.ceil(i/2)*PI/32
   const c=cos(a),s=sin(a)
   let gap=Infinity
   for(const o of close){
     const dx=o.x-root.x,dz=o.z-root.z
     const x=dx*c-dz*s,z=dx*s+dz*c
     for(let side of [-1,1]){
       const front=hypot(x-side*8,z-max(21,min(31.3,z)))
       const back=hypot(x-side*10.6,z-max(-25,min(.6,z)))
       gap=min(gap,min(front,back)-o.radius-5)
     }
   }
   if(gap>=4)return a
   if(gap>most){best=a;most=gap}
 }
 return best
}
