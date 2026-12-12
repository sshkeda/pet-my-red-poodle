import {legs} from './decode.js'
export {V,M,Q,mix,clip,smooth} from './kinematics.js'
import {createSkeleton,V,mix,clip,smooth,rotate,place,segment,knee} from './kinematics.js'
const {cos,sin,PI,abs}=Math
export const {bones,feet,headP,neckP,anchor,jawP}=createSkeleton()
export function pose({time:t,sit:s,sitProgress=s,walk:w,phase:p,yaw,pitch,roll,bark,open,wag,sniff=0,lean=0,turn=0,paws=null,trot=0,scratch=0,spot=0,side=0,earLag=0,effort=0,lower=0,shift=0,liftPaw=0,playPaw=null,down=0}){
 let breath=sin(t*2.05)*.29+sin(t*4.1)*.05,cycle=2*PI*p
 let bob=w*((.55+trot*.63)*sin(2*cycle-.66)-.63),sway=w*(1.12-.69*trot)*sin(cycle-.35)
 let bank=turn*w*.027, scuff=scratch*sin(9.4*t)
 const brace=sin(PI*s)**2,leanIn=sin(PI*s)*smooth(s*1.65)
 let center=V(shift*1.3+sway*.68+side*scratch*.68,47-2.95*s-19*sniff+breath+bob+bark*.64-.5*effort-1.58*leanIn,20-1*s+lean*.9+2.36*brace)
 let rot=rotate(-.974*s+.48*sniff+.014*w*sin(2*cycle)+.008*breath+.03*effort, .035*w*cos(cycle-1.25)+bank,-.033*sway-bank)
 const pelvis=V(0,47,-22),hindPhase=cycle+2*PI*(.25+.25*trot)
 const seatedHip=down?pelvis.clone().sub(anchor).applyMatrix4(rot).add(center):null
 const sink=smooth((down-.06)/.58),curl=smooth((down-.23)/.6),sleep=smooth((down-.46)/.54)
 const settle=smooth(down/.63)
 if(down){
   center.lerp(V(-10*curl,14.5+breath*.73,18-7*curl),sink)
   rot=rotate(mix(-.974+.008*breath,.026+breath*.012,sink),.32*curl,.11*sink)
 }
 bones[0].copy(place(anchor,center,rot))
 let hip=seatedHip??pelvis.clone().applyMatrix4(bones[0])
 hip.x=mix(hip.x,-w*(1.39-.81*trot)*sin(hindPhase-.28)-bank*16+scuff*spot*1.45,1-s)
 hip.y+=w*(.55*sin(hindPhase*2-.68)-.37*sin(2*cycle-.66))+.19*spot*scuff
 hip.z+=w*.39*sin(2*hindPhase+.6)
 let pelvisRot=rotate(-.974*s+.48*sniff+.013*w*sin(2*hindPhase),
   (.051+.012*trot)*w*cos(hindPhase+.16)-bank*1.75+.053*spot*scuff,
   .083*w*sin(hindPhase+.33)-.74*bank+.02*scuff)
 if(down){
   hip.lerp(V(4*curl,11.6,-20+8*curl),settle)
   pelvisRot=rotate(-.974*(1-settle),-1.19*curl,.20*settle)
 }
 bones[23].copy(place(pelvis,hip,pelvisRot))
 let base=neckP.clone().applyMatrix4(bones[0])
 let bend=smooth((abs(yaw)-.24)/1.18)*(1-sniff)
 let reach=sin(yaw)*(.94+5.33*bend)*(1-.29*s)
 let head=V(shift*1.95+sway*.67+yaw*3.15+reach+side*scratch*1.2,65+s*.45-3.22*leanIn+2.32*bend-16.3*lower+breath*1.18+bob*.7-.49*w*sin(2*cycle-1.38)+scuff*.46+bark*1.35-42.6*sniff-lean*1.13,32-s*10.65+4.25*leanIn+7.6*lower-3.3*bend+.44*sin(t*2)+bark*1.08+sniff*10+lean*.5)
 if(down){
   head.lerp(V(5+3*sin(PI*curl),35+breath,31-15.2*curl),sink)
   head.y=mix(head.y,12.6+breath*.21,sleep)
   yaw=mix(yaw,2.22,smooth((down-.28)/.65))
   pitch=mix(pitch,.155,sleep)
   roll=mix(roll,-.12,sleep)
   open*=1-sink
 }
 bones[1].copy(segment(neckP,headP,base,head))
 bones[2].copy(place(headP,head,rotate(pitch-bark*.195+sniff*1.06+.024*w*sin(2*cycle),yaw,roll+.012*sway)))
 bones[3].copy(bones[2]).multiply(place(jawP,jawP,rotate(open)))
 for(let i=0;i<2;i++){
 let sign=i?1:-1,e=V(sign*6.4,68,31)
 let swing=w*(.105+.13*trot)*sin(2*cycle+.04+.16*i)+.026*cos(t*3.1+i)+bark*.22+earLag*.34+scuff*.079
 let fold=bend*smooth(sign*yaw/.88)*(1-sleep)
 swing=mix(swing,.12,sleep)
 bones[4+i].copy(bones[2]).multiply(place(e,e,rotate(swing-.205*fold-.77*(pitch-bark*.19+sniff*1.06),0,-roll*.74+sign*(abs(swing)*.36+.016+.055*fold+scratch*.035))))
 }
 let tail=V(0,52,-29),tp=tail.clone().applyMatrix4(bones[23])
 let lift=.28+.89*wag+.33*w+.077*sin(3*t)
 const sweep=(.11+wag*.78)*sin(t*8.6+1.35*sin(t*2.45)+.83*sin(t*.76))+.093*w*cos(hindPhase)-bank
 bones[6].copy(place(tail,tp,rotate(mix(mix(lift,.95,s),1.03,settle),mix(sweep,-.57-1.94*curl,settle),.16*wag*sin(t*8.8)*(1-settle))))
 for(let i=0;i<4;i++){
 let rear=i>=2,sign=i%2?1:-1,idx=7+i*4
 let [a,b,c,d]=legs[i].map(x=>V(...x)),A=a.clone().applyMatrix4(bones[rear?23:0])
 let f=(p+(i%2)*.5+(rear?.25+.25*trot:0))%1,stance=.614-.106*trot,air=clip((f-stance)/(1-stance))
 let stride=(f<stance?.5-f/stance:smooth(air)-.5)*(28+3*trot)*w
 let step=sin(PI*air)**1.44*w
 const footTime=clip((sitProgress-[.06,.54,.48,.02][i])/(rear?.46:.39))
 const tuck=smooth(footTime),raise=sin(PI*footTime)**2
 let D=V(mix(d.x,sign*(rear?12.9:8.66),tuck)+turn*w*1.4*sign,3.1+(rear?5.4:6.1)*step+(rear?2.8:2.1)*raise, mix(d.z,rear?-.3:30.35,tuck)+stride+sign*.85)
 step+=.42*raise
 if(i===0&&s>.99){D.y+=liftPaw*4.3;D.z+=liftPaw*2.6;step+=liftPaw*.64}
 if(paws&&s<.001){
   D.copy(paws[i].local);step=paws[i].lift;air=paws[i].swing;stride=D.z-d.z
 }
 if(playPaw?.leg===i){
   const {reach,raise,dx,dz}=playPaw
   D.y+=raise;D.z+=dz*reach;D.x+=dx*reach
   step+=raise*.085
   if(rear){A.y+=raise*.34;A.z+=dz*reach*.2}
 }
 if(!rear){A.z+=stride*.275;A.y+=.32*step-.006*stride*stride}
 else A.z+=stride*.075
 let C,B
 if(rear){
 C=D.clone().add(V(-sign*.14,mix(10.9,1.46,.54*s+.46*tuck),mix(-2.5,-11.3,.54*s+.46*tuck)-stride*.135-2.86*step))
 B=knee(A,C,18.01,19.07,1)
 B.lerp(V(sign*13.1,15.3,7.55),smooth((s-.34)/.66))
 }else{
 C=D.clone().add(V(0,4.9,-1.5-2.7*step-stride*.223));B=knee(A,C,15.26,23.18,-1)
 }
 let toe=sign*(.055+s*.12)+(paws?paws[i].angle*(1-s):0)
 if(down){
   const fold=smooth((down-[.15,.04,.11,0][i])/(rear?.67:.56))
   if(rear){
     B.lerp(i===2?V(15,8,-5):V(5,9,2),fold)
     C.lerp(i===2?V(9,4,-14):V(0,4,-10),fold)
     D.lerp(i===2?V(17,3.2,0):V(9,3.2,-3),fold)
     if(i===2){D.z-=10*sin(PI*fold);C.z-=5*sin(PI*fold);B.z-=8*sin(PI*fold)}
   }else{
     B.lerp(i?V(-9,4,5):V(-15,4.4,13),fold)
     C.lerp(i?V(3,4,11):V(5,4,19),fold)
     D.lerp(i?V(8,3.1,10):V(10,3.1,17),fold)
     D.y+=.78*sin(PI*fold)
     D.z+=5*sin(PI*fold);C.z+=4*sin(PI*fold)
   }
   toe=mix(toe,[1.85,1.96,.58,1.11][i],fold)
 }
 feet[i].copy(D)
 bones[idx].copy(segment(a,b,A,B));bones[idx+1].copy(segment(b,c,B,C));bones[idx+2].copy(segment(c,d,C,D))
 bones[idx+3].copy(place(d,D,rotate(step*.49*(1-air*1.5),toe,0)))
 }
}
