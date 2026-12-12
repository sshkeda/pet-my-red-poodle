import * as still from './bones.js'
import * as moving from './travel.js'
export {V,M,Q,mix,clip,smooth,bones,feet,headP,neckP,anchor,jawP} from './bones.js'
function reshape(height,depth,angle){
 return still.M().makeTranslation(0,66.64,38.37)
  .multiply(still.M().makeRotationX(angle))
  .multiply(still.M().makeScale(1,height,depth))
  .multiply(still.M().makeTranslation(0,-66.64,-38.37))
}
const face=reshape(1.105,1,.043),ears=reshape(1.04,1,.022)
export function pose(options){
 const blend=still.smooth(options.walk/.55)
 if(blend<1)still.pose(options)
 if(blend>0){
  moving.pose(options)
  for(let i=0;i<24;i++){
   const a=still.bones[i],b=moving.bones[i]
   if(blend===1)a.copy(b)
   else for(let j=0;j<16;j++)a.elements[j]+=blend*(b.elements[j]-a.elements[j])
  }
  for(let i=0;i<4;i++)still.feet[i].lerp(moving.feet[i],blend)
 }
 still.bones[2].multiply(face)
 still.bones[3].multiply(face)
 still.bones[4].multiply(ears)
 still.bones[5].multiply(ears)
}
