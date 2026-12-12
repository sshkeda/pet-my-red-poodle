import * as T from 'three'
const {sqrt,min,max}=Math
export const V=(...p)=>new T.Vector3(...p), M=()=>new T.Matrix4(), Q=()=>new T.Quaternion(), mix=(a,b,x)=>a+(b-a)*x, clip=x=>min(1,max(0,x)), smooth=x=>clip(x)**2*(3-2*clip(x))
const trans=v=>M().makeTranslation(v.x,v.y,v.z)
const rotate=(x=0,y=0,z=0)=>M().makeRotationFromEuler(new T.Euler(x,y,z,'YXZ'))
const place=(a,b,rot)=>trans(b).multiply(rot).multiply(trans(a.clone().negate()))
function segment(a,b,c,d){
 let ab=b.clone().sub(a),cd=d.clone().sub(c)
 let ratio=cd.length()/ab.length()
 let q=Q().setFromUnitVectors(ab.normalize(),cd.normalize())
 let scale=M().makeBasis(V(1,0,0).addScaledVector(ab,(ratio-1)*ab.x),V(0,1,0).addScaledVector(ab,(ratio-1)*ab.y),V(0,0,1).addScaledVector(ab,(ratio-1)*ab.z))
 return place(a,c,M().makeRotationFromQuaternion(q).multiply(scale))
}
function knee(a,b,l,m,flip){
 let normal=b.clone().sub(a),dist=normal.length();normal.normalize()
 let forward=V(0,0,flip);forward.addScaledVector(normal,-forward.dot(normal)).normalize()
 let d=(dist**2+l*l-m*m)/(2*dist)
 let h=l*l-d*d
 return a.clone().addScaledVector(normal,d).addScaledVector(forward,sqrt(1.15+.5*(h+sqrt(h*h+13))))
}

export {rotate,place,segment,knee}
export function createSkeleton(){
 return {
   bones:Array.from({length:24},M),feet:[V(),V(),V(),V()],
   headP:V(0,65,32),neckP:V(0,49,20),anchor:V(0,47,20),jawP:V(0,60.4,36)
 }
}
