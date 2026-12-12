export const boundary=240

export function confine(p,v){
  const d=Math.hypot(p.x,p.z)
  if(d<=boundary)return
  const x=p.x/d,z=p.z/d
  p.x=x*boundary;p.z=z*boundary
  if(v){
    const impulse=1.32*Math.max(0,x*v.x+z*v.z)
    v.x-=x*impulse;v.z-=z*impulse
  }
}

export function wallHit(start,direction,range){
  const a=direction.lengthSq()
  if(!a)return
  const b=start.x*direction.x+start.z*direction.z
  const c=start.x**2+start.z**2-boundary**2
  const entry=Math.max(0,(Math.sqrt(Math.max(0,b*b-a*c))-b)/a)
  if(entry>=range)return
  const contact=start.clone().addScaledVector(direction,entry)
  const normal=contact.clone().setY(0).normalize()
  const reflected=direction.clone().addScaledVector(normal,-1.58*direction.dot(normal)).multiplyScalar(.75)
  return {contact,entry,reflected}
}
